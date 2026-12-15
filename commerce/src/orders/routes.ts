// Orders from three sides: the shopper (checkout, paying, their orders), the vendor (taking
// orders through to collected or delivered, and their sales), and the admin (every order,
// payouts to managed vendors, commission statements for own-Paystack vendors).
import { treatRoutes, forCheckout, redeem } from './treats.ts';
import { z } from 'zod';
import type { Context } from 'hono';
import type { AppEnv, Deps, Route } from '../app.ts';
import { clientIp, limit, parseAddress, requireAdmin, requireMember, requireUser } from '../auth.ts';
import { storeViews } from '../catalogue.ts';
import type { Tx } from '../db.ts';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors.ts';
import { commissionOf } from '../lib/money.ts';
import { nativeCurrency, shopPrice } from '../lib/merchant-money.ts';
import { readableCode } from '../lib/secrets.ts';
import { confirm, refund, startPayment } from '../payments.ts';
import { announce, summary } from './messages.ts';
import { move, SOLD, takeStock, type OrderRow, type Status } from './state.ts';

const id = z.coerce.number().int().positive();
const orderCode = z.string().regex(/^TC-[2-9A-HJ-NP-Z]{6}$/, 'not an order code');

const checkoutInput = z.object({
  vendorId: z.number().int().positive(),
  expectedTotal: z.number().int().nonnegative().optional(),
  items: z.array(z.object({ productId: z.number().int().positive(), qty: z.number().int().min(1).max(99) })).min(1).max(50),
  fulfilment: z.enum(['pickup', 'delivery']),
  zoneId: z.number().int().positive().optional(),
  address: z.string().trim().max(300).optional(),
  smsUpdates:z.boolean().optional(),
  contactPhone: z.string().trim().min(5).max(30),
  note: z.string().trim().max(500).optional(),
});

// A number the vendor or rider can call: any Ghana number, or an international one in +format.
function contactPhone(input: string): string {
  try {
    const a = parseAddress(input);
    if (a.channel === 'sms') return a.phone;
  } catch {}
  const digits = input.replace(/[\s\-().]/g, '');
  if (/^\+[1-9]\d{7,14}$/.test(digits)) return digits;
  throw badRequest('bad_phone', 'Enter a phone number the store can call (Ghana numbers, or +country code).');
}

// Everything about one order, for the shopper's or the vendor's screen.
async function orderView(deps: Deps, where: { code: string; userId?: number; vendorId?: number }) {
  const { sql } = deps;
  const [o] = await sql`
    select o.*, v.display_name as store, coalesce(v.market_slot,v.slot_id) as slot_id, s.pickup_address, s.pickup_notes, u.phone as shopper_phone, u.email as shopper_email, u.name as shopper_name
    from orders o join vendors v on v.id = o.vendor_id join store_settings s on s.vendor_id = v.id join users u on u.id = o.user_id
    where o.code = ${where.code}
      and ${where.userId ? sql`o.user_id = ${where.userId}` : sql`true`}
      and ${where.vendorId ? sql`o.vendor_id = ${where.vendorId}` : sql`true`}`;
  if (!o) throw notFound('No such order.');
  const items = await sql`select product_id as "productId", name, unit, price_pesewas as price, qty from order_items where order_id = ${o.id} order by name`;
  const events = await sql`select to_status as status, actor, note, at from order_events where order_id = ${o.id} order by at, id`;
  const [refundRow] = await sql`select r.status from refunds r join payments p on p.id = r.payment_id where p.order_id = ${o.id} order by r.id desc limit 1`;
  const privateGift = o.is_treat && where.userId !== undefined;
  return {
    currency: nativeCurrency, treat: o.is_treat, code: o.code, status: o.status as Status, store: o.store, slot: o.slot_id, vendorId: o.vendor_id,
    fulfilment: o.fulfilment, zone: privateGift ? null : o.zone_name, address: privateGift ? null : o.address,
    contactPhone: privateGift ? null : o.contact_phone, note: privateGift ? null : o.note,
    pickup: o.fulfilment === 'pickup' ? { address: o.pickup_address, notes: o.pickup_notes } : null,
    items, subtotal: o.subtotal_pesewas, deliveryFee: o.delivery_fee_pesewas, total: o.total_pesewas,
    commission: o.commission_pesewas, fees: o.fees_pesewas, vendorShare: o.vendor_share_pesewas, payoutMode: o.payout_mode,
    refund: refundRow?.status ?? null,
    shopper: { name: o.shopper_name, phone: where.vendorId?null:o.shopper_phone, email: where.vendorId?null:o.shopper_email },
    createdAt: o.created_at, paidAt: o.paid_at, expiresAt: o.status === 'pending_payment' ? o.expires_at : null,
    events: privateGift ? events.map(e=>({...e,note:null})) : events,
  };
}

const VENDOR_MOVES = ['accepted', 'declined', 'ready', 'out_for_delivery', 'completed', 'cancelled'] as const;
const OPEN: Status[] = ['pending_payment', 'paid', 'accepted', 'ready', 'out_for_delivery'];
const LISTS: Record<string, Status[]> = {
  new: ['paid'],
  active: ['accepted', 'ready', 'out_for_delivery'],
  done: ['completed', 'declined', 'cancelled', 'refunded'],
};

export const orderRoutes: Route = (app, deps: Deps) => {
  const { sql } = deps;

  treatRoutes(contactPhone)(app,deps);

  // ── Shopper ─────────────────────────────────────────────────────────────────────────────
  app.post('/orders', async c => {
    const user = requireUser(c);
    const raw = await c.req.json();
    const gift = raw?.treatId === undefined ? null : redeem.parse(raw);
    const treat = gift ? await forCheckout(deps,user.id,gift.treatId) : null;
    const input = checkoutInput.parse(treat ? {
      ...treat.details, vendorId:treat.vendorId, items:treat.items, expectedTotal:gift!.expectedTotal
    } : raw);
    await limit(sql, deps, `order:${user.id}`, 10, 3_600_000);
    await limit(sql, deps, `order-ip:${clientIp(c)}`, 30, 3_600_000);
    const now = deps.now();
    const [store] = await storeViews(sql, now, { vendorId: input.vendorId, live: true });
    if (!store||deps.config.openingSoon.has(store.slot??'')) throw notFound('That store isn’t taking orders on TradeCity right now.');
    if (raw.expectedCurrency !== undefined && raw.expectedCurrency !== store.currency)
      throw conflict('currency_changed','The store currency changed. Reopen the store before checking out.');
    if (!store.acceptingOrders) throw conflict('not_accepting', `${store.name} isn’t taking orders right now.`);
    if (!store.open) throw conflict('closed', `${store.name} is closed right now.`);

    // The preview kitchen never needs a real customer address or phone.
    const sample = deps.config.preview && store.slot === 'ama';
    const phone = contactPhone(sample ? '0200000000' : input.contactPhone);
    if (sample && input.fulfilment==='delivery') input.address='12 Sample Street';
    let zone: { id: number; name: string; fee: number } | null = null;
    if (input.fulfilment === 'pickup' && !store.pickup.enabled) throw badRequest('no_pickup', `${store.name} doesn’t offer pickup.`);
    if (input.fulfilment === 'delivery') {
      if (!store.delivery.enabled) throw badRequest('no_delivery', `${store.name} doesn’t deliver.`);
      zone = store.delivery.zones.find(z => z.id === input.zoneId) ?? null;
      if (!zone) throw badRequest('bad_zone', 'Choose where it should be delivered.');
      if (!input.address || input.address.length < 5) throw badRequest('no_address', 'Add the delivery address.');
    }
    // Prices come from the store, never from the request.
    const lines = new Map<number, number>();
    for (const item of input.items) lines.set(item.productId, (lines.get(item.productId) ?? 0) + item.qty);
    const items = [...lines].map(([productId, qty]) => {
      const product = store.products.find(p => p.id === productId);
      if (!product) throw badRequest('bad_item', 'Something in your basket is no longer sold here. Please check your basket.');
      if (qty > 99) throw badRequest('too_many', 'That’s more than we can take in one order.');
      return { product, qty };
    });
    const subtotal = items.reduce((sum, { product, qty }) => sum + product.price * qty, 0);
    if (subtotal < store.minOrder) throw badRequest('min_order', `${store.name}’s minimum order is ${shopPrice(store.minOrder)}.`);

    const [vendor] = await sql<{ payout_mode: string; commission_bps: number; fee_bearer: string }[]>`select payout_mode, commission_bps, fee_bearer from vendors where id = ${store.vendorId}`;
    const deliveryFee = zone?.fee ?? 0, total = subtotal + deliveryFee, commission = commissionOf(subtotal, vendor.commission_bps);
    if (treat && (store.slot !== 'ama' || !/^waakye wura\b/i.test(store.name) || treat.fee !== deliveryFee ||
      items.some(({product},i) => treat.items[i].price !== product.price || treat.items[i].name !== product.name)))
      throw conflict('meal_changed','The menu or delivery fee changed. Cancel this treat and start again.');
    if (input.expectedTotal !== undefined && input.expectedTotal !== total)
      throw conflict('total_changed', 'The price or delivery fee changed. Refresh the menu and check your order again.');
    const order = await sql.begin(async tx => {
      const [policy] = await tx<{ enabled: boolean; message: string; max_open_orders: number | null }[]>`
        select enabled, message, max_open_orders from app_features where key = 'ordering' for share`;
      if (!policy.enabled) throw conflict('ordering_paused', policy.message || 'New orders are paused. Please check back later.');
      await tx`select id from vendors where id = ${store.vendorId} for update`;
      const [blocked] = await tx`select 1 from vendor_voice_blocks where vendor_id=${store.vendorId} and shopper_id=${user.id}`;
      if (blocked) throw forbidden('This shop has restricted your account from making new orders.');
      if (policy.max_open_orders !== null) {
        const [work] = await tx<{ count: number }[]>`select count(*)::int as count from orders where vendor_id = ${store.vendorId}
          and status in ${tx(OPEN)} and (status <> 'pending_payment' or expires_at > ${now})`;
        if (work.count >= policy.max_open_orders) throw conflict('store_busy', `${store.name} has reached its order limit. Please check back shortly.`);
      }
      if (gift) {
        const [locked] = await tx`select recipient_id from meal_treats where id=${gift.treatId} and sender_id=${user.id}
          and recipient_id is not null and expires_at>${deps.now()} and order_id is null for update`;
        if (!locked) throw conflict('treat_closed','This invitation is no longer available.');
        const [restricted] = await tx`select 1 from vendor_voice_blocks where vendor_id=${store.vendorId} and shopper_id=${locked.recipient_id}`;
        if (restricted) throw forbidden('This treat is unavailable.');
      }
      let created: OrderRow | undefined;
      for (let attempt = 0; !created && attempt < 5; attempt++) {
        [created] = await tx<OrderRow[]>`insert into orders ${tx({
          code: 'TC-' + readableCode(), is_treat: Boolean(gift), user_id: user.id, vendor_id: store.vendorId, status: 'pending_payment', fulfilment: input.fulfilment,
          zone_id: zone?.id ?? null, zone_name: zone?.name ?? null, address: input.fulfilment === 'delivery' ? input.address : null,
          sms_updates: !deps.config.preview && !gift && input.smsUpdates===true && /^\+233\d{9}$/.test(phone),
          contact_phone: phone, note: input.note || null, subtotal_pesewas: subtotal, delivery_fee_pesewas: deliveryFee, total_pesewas: total,
          payout_mode: vendor.payout_mode, commission_bps: vendor.commission_bps, commission_pesewas: commission, fee_bearer: vendor.fee_bearer,
          expires_at: new Date(now.getTime() + deps.config.orderExpiryMinutes * 60_000), created_at: now, updated_at: now,
        })} on conflict (code) do nothing returning *`;
      }
      if (!created) throw new Error('could not make a unique order code');
      if (gift) await tx`update meal_treats set order_id=${created.id},private_details=null,token_enc='' where id=${gift.treatId}`;
      await tx`insert into vendor_customer_visits (vendor_id,shopper_id,name,last_seen)
        values (${store.vendorId},${user.id},${user.name??'Shopper #'+user.id},${now})
        on conflict (vendor_id,shopper_id) do update set last_seen=excluded.last_seen`;
      await tx`insert into order_items ${tx(items.map(({ product, qty }) => ({
        order_id: created!.id, product_id: product.id, name: product.name, unit: product.unit, price_pesewas: product.price, qty,
      })))}`;
      await takeStock(tx, created.id);
      await tx`insert into order_events (order_id, to_status, actor, actor_user_id, at) values (${created.id}, 'pending_payment', 'shopper', ${user.id}, ${now})`;
      return created;
    });
    const payment = await startPayment(deps, order.id);
    return c.json({ code: order.code, total, currency: store.currency, ...payment }, 201);
  });

  app.post('/orders/:code/pay', async c => {
    const user = requireUser(c), code = orderCode.parse(c.req.param('code'));
    const [o] = await sql<{ id: number }[]>`select id from orders where code = ${code} and user_id = ${user.id}`;
    if (!o) throw notFound('No such order.');
    await limit(sql, deps, `pay:${o.id}`, 10, 3_600_000);
    return c.json(await startPayment(deps, o.id));
  });

  // This route exists only in the isolated friends preview. Confirm still
  // checks the amount, currency and status with that environment's stand-in.
  if (deps.config.preview && !deps.config.production && deps.testPayment) {
    const testPayment = deps.testPayment;
    app.post('/orders/:code/test-checkout', async c => {
      const user = requireUser(c), code = orderCode.parse(c.req.param('code'));
      const [p] = await sql<{ reference: string }[]>`select p.reference from payments p join orders o on o.id = p.order_id
        where o.code = ${code} and o.user_id = ${user.id} and o.status = 'pending_payment'
        and o.expires_at > ${deps.now()} and p.status = 'initialized'
        order by p.id desc limit 1`;
      if (!p) throw notFound('No open test payment for this order.');
      if (!await testPayment(p.reference)) throw conflict('test_payment', 'Test payment unavailable.');
      return c.json({ ok:true });
    });
  }

  // After the popup closes: ask Paystack how it went (never trust the page) and return the order.
  app.post('/orders/:code/verify', async c => {
    const user = requireUser(c), code = orderCode.parse(c.req.param('code'));
    const [p] = await sql<{ reference: string }[]>`select p.reference from payments p join orders o on o.id = p.order_id
      where o.code = ${code} and o.user_id = ${user.id} order by p.id desc limit 1`;
    if (!p) throw notFound('No payment for that order yet.');
    await limit(sql, deps, `verify:${code}`, 30, 600_000);
    const result = await confirm(deps, p.reference, 'shopper');
    return c.json({ payment: result, order: await orderView(deps, { code, userId: user.id }) });
  });

  app.get('/orders', async c => {
    const user = requireUser(c);
    const rows = await sql`select o.code, o.status, o.total_pesewas as total, o.fulfilment, o.created_at as "createdAt", v.display_name as store, coalesce(v.market_slot,v.slot_id) as slot
      from orders o join vendors v on v.id = o.vendor_id where o.user_id = ${user.id} and o.status <> 'expired'
      order by o.created_at desc limit 50`;
    return c.json({ orders: rows });
  });
  app.get('/orders/active', async c => {
    const user = c.get('user');
    if (!user) return c.json({ orders: [] });
    const orders = await sql`select o.code, o.status, v.display_name as store, count(*) over ()::int as count
      from orders o join vendors v on v.id = o.vendor_id where o.user_id = ${user.id} and o.status in ${sql(OPEN)}
        and (o.status <> 'pending_payment' or o.expires_at > ${deps.now()})
      order by o.created_at desc, o.id desc limit 1`;
    return c.json({ orders });
  });
  app.get('/orders/:code', async c => {
    const user = requireUser(c);
    return c.json({ order: await orderView(deps, { code: orderCode.parse(c.req.param('code')), userId: user.id }) });
  });
  app.post('/orders/:code/cancel', async c => {
    const user = requireUser(c), code = orderCode.parse(c.req.param('code'));
    await sql.begin(async tx => {
      const [o] = await tx<OrderRow[]>`select * from orders where code = ${code} and user_id = ${user.id} for update`;
      if (!o) throw notFound('No such order.');
      if (o.status !== 'pending_payment') throw conflict('not_cancellable', 'This order is already paid. Ask the store if you need to change it.');
      await move(tx, o, 'cancelled', 'shopper', { now: deps.now(), userId: user.id });
    });
    return c.json({ ok: true });
  });

  // ── Vendor ──────────────────────────────────────────────────────────────────────────────
  // The desk polls frequently. Restrict the query to the open-order index
  // and skip basket lines, names and delivery details until a queue opens.
  async function queueCounts(vendorId:number){
    const [row]=await sql`select count(*) filter(where status='paid')::int as new,
      count(*) filter(where status<>'paid')::int as active
      from orders where vendor_id=${vendorId} and status in ('paid','accepted','ready','out_for_delivery')`;
    return row;
  }
  app.get('/vendor/:vendor/queue',async c=>{
    const vendorId=id.parse(c.req.param('vendor'));
    await requireMember(c,vendorId);
    const [latest]=await sql`select code from orders where vendor_id=${vendorId} and paid_at is not null
      order by paid_at desc,id desc limit 1`;
    return c.json({counts:await queueCounts(vendorId),latest:latest?.code??null});
  });
  app.get('/vendor/:vendor/orders', async c => {
    const vendorId = id.parse(c.req.param('vendor'));
    await requireMember(c, vendorId);
    const list = z.enum(['new', 'active', 'done']).parse(c.req.query('list') ?? 'new');
    const channel=z.enum(['','pickup','delivery']).parse(c.req.query('fulfilment')??'');
    const offset=z.coerce.number().int().min(0).max(100000).parse(c.req.query('offset')??0);
    const rows = await sql`select o.code, o.status, o.fulfilment, o.zone_name as zone, o.total_pesewas as total, o.created_at as "createdAt", o.paid_at as "paidAt",
        (select coalesce(sum(qty), 0)::int from order_items where order_id = o.id) as items
      from orders o where o.vendor_id = ${vendorId} and o.status = any(${LISTS[list]})
      ${channel?sql`and o.fulfilment=${channel}`:sql``}
      order by ${list === 'done' ? sql`o.updated_at desc` : sql`o.paid_at asc`},o.id limit 101 offset ${offset}`;
    const counts=await queueCounts(vendorId);
    return c.json({ orders: rows.slice(0,100), more:rows.length>100, counts });
  });
  app.get('/vendor/:vendor/orders/:code', async c => {
    const vendorId = id.parse(c.req.param('vendor'));
    await requireMember(c, vendorId);
    return c.json({ order: await orderView(deps, { code: orderCode.parse(c.req.param('code')), vendorId }) });
  });

  async function changeStatus(c: Context<AppEnv>, code: string, vendorId: number | null, actor: 'vendor' | 'admin') {
    const user = requireUser(c);
    const { to, note } = z.object({ to: z.enum(VENDOR_MOVES), note: z.string().trim().max(300).optional() }).parse(await c.req.json());
    const moved = await sql.begin(async (tx: Tx) => {
      const [o] = await tx<OrderRow[]>`select * from orders where code = ${code} and ${vendorId ? tx`vendor_id = ${vendorId}` : tx`true`} for update`;
      if (!o) throw notFound('No such order.');
      return move(tx, o, to, actor, { now: deps.now(), userId: user.id, note });
    });
    let refunded: boolean | null = null;
    if (to === 'declined' || to === 'cancelled') refunded = await refund(deps, moved.id, to === 'declined' ? 'Declined by the store' : 'Cancelled');
    await announce(deps, await summary(deps, moved.id), to);
    return c.json({ ok: true, status: refunded ? 'refunded' : to, refunded });
  }
  app.post('/vendor/:vendor/orders/:code/status', async c => {
    const vendorId = id.parse(c.req.param('vendor'));
    await requireMember(c, vendorId);
    return changeStatus(c, orderCode.parse(c.req.param('code')), vendorId, 'vendor');
  });

  // Sales, and for managed vendors what TradeCity owes them; for own-Paystack vendors, the
  // commission they owe TradeCity. Worked out from the orders every time, so refunds and
  // payouts can never leave a running total wrong.
  async function sales(vendorId: number) {
    const [t] = await sql`select count(*)::int as orders, coalesce(sum(total_pesewas), 0)::int as gross,
        coalesce(sum(commission_pesewas), 0)::int as commission, coalesce(sum(fees_pesewas), 0)::int as fees,
        coalesce(sum(vendor_share_pesewas), 0)::int as share,
        coalesce(sum(vendor_share_pesewas) filter (where payout_mode = 'managed'), 0)::int as managed_share
      from orders where vendor_id = ${vendorId} and status = any(${SOLD})`;
    const payouts = await sql`select id, amount_pesewas as amount, method, reference, note, paid_at as "paidAt" from payouts where vendor_id = ${vendorId} order by paid_at desc`;
    const paidOut = payouts.reduce((sum, p) => sum + p.amount, 0);
    const statements = await sql`
      select to_char(o.paid_at at time zone 'UTC', 'YYYY-MM') as period, sum(o.commission_pesewas)::int as amount, coalesce(max(s.status), 'open') as status
      from orders o left join commission_statements s on s.vendor_id = o.vendor_id and s.period = to_char(o.paid_at at time zone 'UTC', 'YYYY-MM')
      where o.vendor_id = ${vendorId} and o.payout_mode = 'own' and o.status = any(${SOLD})
      group by 1 order by 1 desc`;
    return {
      orders: t.orders, gross: t.gross, commission: t.commission, fees: t.fees, share: t.share,
      managed: { earned: t.managed_share, paidOut, owed: t.managed_share - paidOut, payouts },
      statements,
    };
  }
  app.get('/vendor/:vendor/sales', async c => {
    const vendorId = id.parse(c.req.param('vendor'));
    await requireMember(c, vendorId);
    return c.json(await sales(vendorId));
  });

  // Stream only confirmed test tickets to the protected Studio kitchen.
  if (deps.config.preview && !deps.config.production) {
    app.get('/admin/test-kitchen',async c=>{
      requireAdmin(c);
      const [store]=await sql`select id from vendors where slug='wura-preview' and slot_id='ama'`;
      if(!store)throw notFound('The test kitchen has not been provisioned yet.');
      const orders=await sql`select o.code,o.status,o.is_treat as treat,o.fulfilment,o.total_pesewas as total,
        o.delivery_fee_pesewas as fee,o.paid_at as "paidAt",o.zone_name as zone,o.address,o.contact_phone as phone,o.note,
        (select json_agg(json_build_object('name',name,'qty',qty) order by name) from order_items where order_id=o.id) as items
        from orders o where o.vendor_id=${store.id} and o.paid_at is not null
        and (o.status in ('paid','accepted','ready','out_for_delivery') or o.updated_at>${new Date(deps.now().getTime()-86400000)})
        order by o.paid_at asc`;
      return c.json({orders});
    });
  }
  // ── Admin ───────────────────────────────────────────────────────────────────────────────
  app.get('/admin/orders', async c => {
    requireAdmin(c);
    const q = z.object({
      vendor: id.optional(), status: z.string().max(40).optional(),
      q: z.string().trim().max(100).optional(), refund: z.enum(['failed', 'pending']).optional(),
      page: z.coerce.number().int().min(1).max(10000).optional(),
    }).parse(c.req.query());
    const size = q.page ? 30 : 200;
    const rows = await sql`select o.code, o.status, o.total_pesewas as total, o.commission_pesewas as commission, o.payout_mode as "payoutMode",
        o.fulfilment, o.created_at as "createdAt", v.display_name as store, v.id as "vendorId", latest.refund
      from orders o join vendors v on v.id = o.vendor_id
      left join lateral (select r.status as refund from refunds r join payments p on p.id = r.payment_id
        where p.order_id = o.id order by r.id desc limit 1) latest on true
      where ${q.vendor ? sql`o.vendor_id = ${q.vendor}` : sql`true`}
        and ${q.status === 'all' ? sql`true` : q.status ? sql`o.status = ${q.status}` : sql`o.status <> 'expired'`}
        and ${q.q ? sql`(strpos(lower(o.code), lower(${q.q})) > 0 or strpos(lower(v.display_name), lower(${q.q})) > 0)` : sql`true`}
        and ${q.refund ? sql`latest.refund = ${q.refund}` : sql`true`}
      order by o.created_at desc, o.id desc limit ${size + Number(Boolean(q.page))} offset ${((q.page ?? 1) - 1) * size}`;
    return c.json(q.page ? { orders: rows.slice(0, size), page: q.page, hasNext: rows.length > size } : { orders: rows });
  });
  app.get('/admin/orders/:code', async c => {
    requireAdmin(c);
    return c.json({ order: await orderView(deps, { code: orderCode.parse(c.req.param('code')) }) });
  });
  app.post('/admin/orders/:code/status', async c => {
    requireAdmin(c);
    return changeStatus(c, orderCode.parse(c.req.param('code')), null, 'admin');
  });
  app.post('/admin/orders/:code/refund', async c => {
    requireAdmin(c);
    const [o] = await sql<{ id: number; status: string }[]>`select id, status from orders where code = ${orderCode.parse(c.req.param('code'))}`;
    if (!o) throw notFound('No such order.');
    if (!['declined', 'cancelled'].includes(o.status)) throw conflict('not_refundable', 'Only declined or cancelled orders are refunded.');
    return c.json({ refunded: await refund(deps, o.id, 'Retried by admin') });
  });

  app.get('/admin/vendors/:vendor/sales', async c => {
    requireAdmin(c);
    return c.json(await sales(id.parse(c.req.param('vendor'))));
  });
  app.post('/admin/vendors/:vendor/payouts', async c => {
    const admin = requireAdmin(c), vendorId = id.parse(c.req.param('vendor'));
    const p = z.object({ amount: z.number().int().min(1).max(100_000_000), method: z.enum(['momo', 'bank', 'cash']), reference: z.string().trim().max(100).optional(), note: z.string().trim().max(300).optional() })
      .parse(await c.req.json());
    const [row] = await sql`insert into payouts (vendor_id, amount_pesewas, method, reference, note, paid_at, recorded_by)
      values (${vendorId}, ${p.amount}, ${p.method}, ${p.reference ?? null}, ${p.note ?? null}, ${deps.now()}, ${admin.id}) returning id`;
    return c.json({ id: row.id }, 201);
  });
  app.put('/admin/vendors/:vendor/statements/:period', async c => {
    requireAdmin(c);
    const vendorId = id.parse(c.req.param('vendor')), period = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).parse(c.req.param('period'));
    const { status } = z.object({ status: z.enum(['open', 'invoiced', 'paid']) }).parse(await c.req.json());
    await sql`insert into commission_statements (vendor_id, period, status, updated_at) values (${vendorId}, ${period}, ${status}, ${deps.now()})
      on conflict (vendor_id, period) do update set status = excluded.status, updated_at = excluded.updated_at`;
    return c.json({ ok: true });
  });
  // Every managed vendor's balance at a glance.
  app.get('/admin/balances', async c => {
    requireAdmin(c);
    const rows = await sql`
      select v.id, v.display_name as name, v.payout_mode as "payoutMode", v.payout_details as "payoutDetails",
        coalesce((select sum(vendor_share_pesewas) from orders o where o.vendor_id = v.id and o.payout_mode = 'managed' and o.status = any(${SOLD})), 0)::int
        - coalesce((select sum(amount_pesewas) from payouts p where p.vendor_id = v.id), 0)::int as owed,
        coalesce((select sum(commission_pesewas) from orders o where o.vendor_id = v.id and o.payout_mode = 'own' and o.status = any(${SOLD})
          and not exists (select 1 from commission_statements s where s.vendor_id = v.id and s.status = 'paid'
            and s.period = to_char(o.paid_at at time zone 'UTC', 'YYYY-MM'))), 0)::int as "commissionDue"
      from vendors v order by v.display_name`;
    return c.json({ balances: rows });
  });
};

