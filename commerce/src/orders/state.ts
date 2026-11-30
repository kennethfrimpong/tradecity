// The order lifecycle. Every status change goes through move(): it checks the change is
// allowed for who's asking, keeps stock right, stamps the times and writes an order_event.
import type { Tx } from '../db.ts';
import { conflict } from '../lib/errors.ts';

export type Status = 'pending_payment' | 'paid' | 'accepted' | 'declined' | 'ready' | 'out_for_delivery' | 'completed' | 'cancelled' | 'expired' | 'refunded';
export type Actor = 'shopper' | 'vendor' | 'admin' | 'system' | 'paystack';

const MOVES: Record<Status, Partial<Record<Status, Actor[]>>> = {
  pending_payment: { paid: ['paystack', 'system'], expired: ['system'], cancelled: ['shopper', 'admin'] },
  // Paystack can confirm a payment after the order timed out; the order comes back to life.
  expired: { paid: ['paystack', 'system'] },
  paid: { accepted: ['vendor', 'admin'], declined: ['vendor', 'admin'], cancelled: ['admin'] },
  accepted: { ready: ['vendor', 'admin'], out_for_delivery: ['vendor', 'admin'], cancelled: ['vendor', 'admin'] },
  ready: { completed: ['vendor', 'admin'] },
  out_for_delivery: { completed: ['vendor', 'admin'] },
  declined: { refunded: ['system', 'paystack'] },
  cancelled: { refunded: ['system', 'paystack'] },
  completed: {},
  refunded: {},
};
// Statuses in which a paid order still counts as a sale.
export const SOLD: Status[] = ['paid', 'accepted', 'ready', 'out_for_delivery', 'completed'];
const RELEASES_STOCK: Status[] = ['expired', 'declined', 'cancelled'];

export interface OrderRow {
  id: number; code: string; status: Status; fulfilment: 'pickup' | 'delivery'; vendor_id: number; user_id: number;
  [key: string]: unknown;
}

export function canMove(order: Pick<OrderRow, 'status' | 'fulfilment'>, to: Status, actor: Actor): boolean {
  if (!MOVES[order.status][to]?.includes(actor)) return false;
  if (to === 'ready' && order.fulfilment !== 'pickup') return false;
  if (to === 'out_for_delivery' && order.fulfilment !== 'delivery') return false;
  return true;
}

// Must run inside a transaction that has the order row locked (select … for update).
export async function move(tx: Tx, order: OrderRow, to: Status, actor: Actor, opts: { now: Date; userId?: number | null; note?: string | null }): Promise<OrderRow> {
  if (!canMove(order, to, actor)) throw conflict('bad_move', `This order is ${order.status.replace(/_/g, ' ')}; it can’t be marked ${to.replace(/_/g, ' ')}.`);
  if (RELEASES_STOCK.includes(to) && order.status !== 'expired') await releaseStock(tx, order.id);
  let note = opts.note ?? null;
  // Coming back from expiry: take the stock again if it's still there.
  if (order.status === 'expired' && to === 'paid') {
    try { await tx.savepoint(sp => takeStock(sp as unknown as Tx, order.id)); }
    catch { note = [note, 'Paid after the order expired, and some items had sold out meanwhile.'].filter(Boolean).join(' '); }
  }
  const stamps: Record<string, unknown> = { status: to, updated_at: opts.now };
  if (to === 'paid') stamps.paid_at = opts.now;
  if (to === 'completed') stamps.completed_at = opts.now;
  const [updated] = await tx<OrderRow[]>`update orders set ${tx(stamps)} where id = ${order.id} returning *`;
  await tx`insert into order_events (order_id, from_status, to_status, actor, actor_user_id, note, at)
    values (${order.id}, ${order.status}, ${to}, ${actor}, ${opts.userId ?? null}, ${note}, ${opts.now})`;
  return updated;
}

// Products with tracked stock go down by the quantity. Throws (rolling the caller back) if any
// no longer has enough.
export async function takeStock(tx: Tx, orderId: number): Promise<void> {
  const items = await tx<{ product_id: number; qty: number; name: string }[]>`select product_id, qty, name from order_items where order_id = ${orderId}`;
  for (const item of items) {
    const rows = await tx`update products set stock = stock - ${item.qty}
      where id = ${item.product_id} and (stock is null or stock >= ${item.qty}) returning id`;
    if (!rows.length) throw conflict('out_of_stock', `Sorry, there isn’t enough ${item.name} left.`);
  }
}
async function releaseStock(tx: Tx, orderId: number) {
  await tx`update products p set stock = p.stock + i.qty from order_items i
    where i.order_id = ${orderId} and p.id = i.product_id and p.stock is not null`;
}
