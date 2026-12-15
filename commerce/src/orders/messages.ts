// What shoppers and vendors are told as an order moves along. Short enough for one SMS.
import {orderSms} from '../launch.ts';
import type { Deps } from '../app.ts';
import { shopPrice } from '../lib/merchant-money.ts';
import type { Status } from './state.ts';

export interface OrderSummary {
  code: string; status: Status; fulfilment: 'pickup' | 'delivery'; total: number; items: number;
  store: string; pickupAddress: string | null; shopper: { phone: string | null; email: string | null }; vendorPhone: string | null;
}

const toShopper: Partial<Record<Status, (o: OrderSummary) => string>> = {
  paid: o => `TradeCity: payment received for order ${o.code} at ${o.store} (${shopPrice(o.total)}). We'll text you when they accept it.`,
  accepted: o => `TradeCity: ${o.store} has accepted order ${o.code}. ${o.fulfilment === 'pickup' ? 'We’ll tell you when it’s ready to collect.' : 'We’ll tell you when it’s on its way.'}`,
  ready: o => `TradeCity: order ${o.code} is ready to collect at ${o.store}${o.pickupAddress ? `, ${o.pickupAddress}` : ''}. Show this code when you pick it up.`,
  out_for_delivery: o => `TradeCity: order ${o.code} from ${o.store} is on its way to you.`,
  declined: o => `TradeCity: sorry, ${o.store} couldn't take order ${o.code}. Your ${shopPrice(o.total)} refund has started; it can take a few days to reach you.`,
  cancelled: o => `TradeCity: order ${o.code} at ${o.store} was cancelled. If you paid, your ${shopPrice(o.total)} refund has started.`,
};
const toVendor: Partial<Record<Status, (o: OrderSummary, origin: string) => string>> = {
  paid: (o, origin) => `New TradeCity order ${o.code}: ${o.items} item${o.items === 1 ? '' : 's'}, ${shopPrice(o.total)}, ${o.fulfilment}. Open ${origin}/vendor.html to accept it.`,
};

// Never throws: a failed text shouldn't undo an order.
export async function announce(deps: Deps, order: OrderSummary, status: Status) {
  const shopperText = toShopper[status]?.(order), vendorText = toVendor[status]?.(order, deps.config.publicOrigin);
  const jobs: Promise<void>[] = [];
  if (shopperText) {
    if (order.shopper.phone) jobs.push(orderSms(deps,order.shopper.phone, shopperText));
    else if (order.shopper.email) jobs.push(deps.mail.send(order.shopper.email, `Your TradeCity order ${order.code}`, shopperText));
  }
  if (vendorText && order.vendorPhone) jobs.push(orderSms(deps,order.vendorPhone, vendorText));
  for (const result of await Promise.allSettled(jobs))
    if (result.status === 'rejected') deps.log('notification failed', { order: order.code, status, error: 'delivery unavailable' });
}

export async function summary(deps: Deps, orderId: number): Promise<OrderSummary> {
  const [o] = await deps.sql`
    select o.code, o.status, o.fulfilment, o.total_pesewas, v.display_name, s.pickup_address,
      coalesce(s.notify_phone, v.contact_phone) as vendor_phone, case when o.sms_updates then o.contact_phone when u.email is null then u.phone end as phone, u.email,
      (select coalesce(sum(qty), 0)::int from order_items where order_id = o.id) as items
    from orders o join vendors v on v.id = o.vendor_id join store_settings s on s.vendor_id = v.id join users u on u.id = o.user_id
    where o.id = ${orderId}`;
  return {
    code: o.code, status: o.status, fulfilment: o.fulfilment, total: o.total_pesewas, items: o.items, store: o.display_name,
    pickupAddress: o.pickup_address, shopper: { phone: o.phone, email: o.email }, vendorPhone: o.vendor_phone,
  };
}
