// Taking payment for an order, confirming it, and refunding it.
//
// Which Paystack account takes the money depends on how the vendor is paid:
//   managed  TradeCity's account; TradeCity pays the vendor later.
//   split    TradeCity's account with the vendor's subaccount: Paystack settles the vendor's share
//            directly and TradeCity keeps the commission (transaction_charge).
//   own      the vendor's own account; the commission goes on their monthly statement.
//
// confirm() is the only place an order becomes paid. The game's verify call, Paystack's webhook
// and the reconciliation job all end up here, possibly at the same moment: it asks Paystack
// itself (never trusting the caller), then locks the payment row, so a payment is counted once.
import type { Deps } from './app.ts';
import { conflict, HttpError } from './lib/errors.ts';
import { vendorShare } from './lib/money.ts';
import { decrypt } from './lib/secrets.ts';
import { announce, summary } from './orders/messages.ts';
import { move, type OrderRow } from './orders/state.ts';
import type { Paystack } from './paystack/client.ts';

interface Vendor { id: number; payout_mode: 'own' | 'split' | 'managed'; paystack_subaccount: string | null; own_secret_enc: string | null; fee_bearer: string }

// The Paystack client for the account an order is paid into.
export function paystackFor(deps: Deps, account: 'tradecity' | 'vendor', vendor: Pick<Vendor, 'own_secret_enc'>): Paystack {
  if (account === 'vendor') {
    if (!vendor.own_secret_enc) throw new HttpError(503, 'vendor_paystack', 'This store’s payment account isn’t set up.');
    return deps.paystack(decrypt(deps.config.keyEncryptionKey, vendor.own_secret_enc));
  }
  if (!deps.config.paystackSecretKey) throw new HttpError(503, 'paystack_not_configured', 'Payments aren’t set up yet.');
  return deps.paystack(deps.config.paystackSecretKey);
}

// Starts (or restarts) payment for a pending order. Returns what the Paystack popup needs.
export async function startPayment(deps: Deps, orderId: number): Promise<{ reference: string; accessCode: string; authorizationUrl: string }> {
  const { sql } = deps;
  const [o] = await sql<(OrderRow & Vendor & { email: string | null; total_pesewas: number; commission_pesewas: number })[]>`
    select o.*, v.paystack_subaccount, v.own_secret_enc, u.email
    from orders o join vendors v on v.id = o.vendor_id join users u on u.id = o.user_id where o.id = ${orderId}`;
  if (o.status !== 'pending_payment') throw conflict('not_payable', 'This order isn’t waiting for payment.');
  if (o.expires_at && (o.expires_at as Date) <= deps.now()) throw conflict('expired', 'This order timed out. Please place it again.');
  const mode = o.payout_mode as Vendor['payout_mode'], account = mode === 'own' ? 'vendor' : 'tradecity';
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from payments where order_id = ${orderId}`;
  const reference = `${o.code}-${n + 1}`;
  const paystack = paystackFor(deps, account, o);
  // Paystack needs an email. People who signed in by phone get a placeholder at a reserved
  // domain, so Paystack's receipts never go to a real stranger's inbox.
  const email = o.email ?? `u${o.user_id}@${process.env.PAYSTACK_PLACEHOLDER_EMAIL_DOMAIN || 'example.com'}`;
  const split = mode === 'split' ? {
    subaccount: o.paystack_subaccount!, transactionCharge: o.commission_pesewas,
    bearer: (o.fee_bearer === 'vendor' ? 'subaccount' : 'account') as 'subaccount' | 'account',
  } : {};
  if (mode === 'split' && !o.paystack_subaccount) throw new HttpError(503, 'vendor_paystack', 'This store’s payment account isn’t set up.');
  const started = await paystack.initialize({
    email, amount: o.total_pesewas, reference, callbackUrl: `${deps.config.publicOrigin}/?order=${o.code}`,
    metadata: { order: o.code, vendor: o.vendor_id }, ...split,
  });
  await sql`insert into payments (order_id, reference, account, amount_pesewas, access_code)
    values (${orderId}, ${reference}, ${account}, ${o.total_pesewas}, ${started.accessCode})`;
  return { reference, ...started };
}

export type Confirmation = 'paid' | 'already' | 'pending' | 'failed' | 'unknown' | 'mismatch';

export async function confirm(deps: Deps, reference: string, source: 'shopper' | 'webhook' | 'reconcile'): Promise<Confirmation> {
  const { sql } = deps;
  const [p] = await sql<{ id: number; order_id: number; account: 'tradecity' | 'vendor'; status: string; amount_pesewas: number; own_secret_enc: string | null }[]>`
    select p.*, v.own_secret_enc from payments p join orders o on o.id = p.order_id join vendors v on v.id = o.vendor_id
    where p.reference = ${reference}`;
  if (!p) return 'unknown';
  if (p.status === 'success') return 'already';
  const verified = await paystackFor(deps, p.account, p).verify(reference);
  if (!verified) return 'unknown';
  if (verified.status !== 'success') {
    if (['failed', 'abandoned', 'reversed'].includes(verified.status))
      await sql`update payments set status = ${verified.status === 'abandoned' ? 'abandoned' : 'failed'}, updated_at = ${deps.now()} where id = ${p.id} and status = 'initialized'`;
    return verified.status === 'failed' || verified.status === 'reversed' ? 'failed' : 'pending';
  }
  if (verified.amount !== p.amount_pesewas || verified.currency !== 'GHS') {
    deps.log('payment amount mismatch', { reference, expected: p.amount_pesewas, got: verified.amount, currency: verified.currency });
    return 'mismatch';
  }
  const now = deps.now();
  const outcome = await sql.begin(async tx => {
    const [locked] = await tx<{ status: string }[]>`select status from payments where id = ${p.id} for update`;
    if (locked.status === 'success') return null;
    const [order] = await tx<OrderRow[]>`select * from orders where id = ${p.order_id} for update`;
    await tx`update payments set ${tx({ status: 'success', fees_pesewas: verified.fees, channel: verified.channel, paid_at: verified.paidAt ? new Date(verified.paidAt) : now,
      verified_payload: tx.json(verified.raw as never), updated_at: now })} where id = ${p.id}`;
    const share = vendorShare({ total: order.total_pesewas as number, commission: order.commission_pesewas as number, fees: verified.fees, feeBearer: order.fee_bearer as string });
    await tx`update orders set fees_pesewas = ${verified.fees}, vendor_share_pesewas = ${share} where id = ${order.id}`;
    if (order.status === 'pending_payment' || order.status === 'expired')
      return { closed: null, paid: await move(tx, order, 'paid', source === 'webhook' ? 'paystack' : 'system', { now, note: `Paid by ${verified.channel ?? 'Paystack'}` }) };
    // Paid for an order that was already cancelled (the popup was still open): give it back.
    return { closed: order, paid: null };
  });
  if (!outcome) return 'already';
  if (outcome.closed) {
    const closed = outcome.closed;
    deps.log('payment for a closed order, refunding', { reference, status: closed.status });
    if (closed.status === 'cancelled') await refund(deps, closed.id, 'Paid after the order was cancelled');
    return 'already';
  }
  await announce(deps, await summary(deps, outcome.paid!.id), 'paid');
  return 'paid';
}

// Refunds the order's successful payment in full, then marks it refunded. If Paystack refuses,
// the order stays declined/cancelled with a failed refund on record for an admin to retry.
export async function refund(deps: Deps, orderId: number, reason: string): Promise<boolean> {
  const { sql } = deps;
  const [p] = await sql<{ id: number; reference: string; account: 'tradecity' | 'vendor'; amount_pesewas: number; own_secret_enc: string | null }[]>`
    select p.id, p.reference, p.account, p.amount_pesewas, v.own_secret_enc from payments p
    join orders o on o.id = p.order_id join vendors v on v.id = o.vendor_id
    where p.order_id = ${orderId} and p.status = 'success'`;
  if (!p) return false;
  const [open] = await sql`select 1 from refunds where payment_id = ${p.id} and status in ('pending', 'processed')`;
  if (open) return true;
  const now = deps.now();
  try {
    const result = await paystackFor(deps, p.account, p).refund(p.reference);
    await sql.begin(async tx => {
      await tx`insert into refunds (payment_id, amount_pesewas, status, paystack_id, reason, created_at, updated_at)
        values (${p.id}, ${p.amount_pesewas}, 'pending', ${result.id}, ${reason}, ${now}, ${now})`;
      const [order] = await tx<OrderRow[]>`select * from orders where id = ${orderId} for update`;
      if (order.status === 'declined' || order.status === 'cancelled') await move(tx, order, 'refunded', 'system', { now, note: reason });
    });
    return true;
  } catch (error) {
    deps.log('refund failed', { order: orderId, error: String((error as Error).message) });
    await sql`insert into refunds (payment_id, amount_pesewas, status, reason, created_at, updated_at)
      values (${p.id}, ${p.amount_pesewas}, 'failed', ${reason}, ${now}, ${now})`;
    return false;
  }
}
