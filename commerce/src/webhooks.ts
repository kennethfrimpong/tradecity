import {digitalRefund} from './digital-refund.ts';
import {verifyItem} from './item-paystack.ts';
import { verifyCityPayment } from './city-paystack.ts';
// Paystack's webhooks: TradeCity's account posts to /api/webhooks/paystack, and each
// own-Paystack vendor's account posts to /api/webhooks/paystack/<their token>. The signature
// (HMAC-SHA512 with that account's secret key) is checked against the raw body. Even then the
// event isn't trusted on its own: confirm() asks Paystack about the payment directly.
import type { Context } from 'hono';
import type { AppEnv, Deps, Route } from './app.ts';
import { clientIp } from './auth.ts';
import { decrypt, paystackSignatureOk } from './lib/secrets.ts';
import { confirm } from './payments.ts';

export const webhookRoutes: Route = (app, deps: Deps) => {
  const { sql } = deps;
  // Optional: PAYSTACK_WEBHOOK_IPS="52.31.139.75,52.49.173.169,52.214.14.220" (Paystack's published IPs).
  const allowed = (process.env.PAYSTACK_WEBHOOK_IPS || '').split(',').map(s => s.trim()).filter(Boolean);

  async function handle(c: Context<AppEnv>, vendorToken: string | null) {
    if (allowed.length && !allowed.includes(clientIp(c))) return c.json({ error: 'forbidden' }, 403);
    const raw = await c.req.text();
    let secret: string | null = null, source = 'tradecity';
    if (vendorToken) {
      const [v] = await sql<{ id: number; own_secret_enc: string | null }[]>`select id, own_secret_enc from vendors where webhook_token = ${vendorToken} and payout_mode = 'own'`;
      if (v?.own_secret_enc) { secret = decrypt(deps.config.keyEncryptionKey, v.own_secret_enc); source = `vendor:${v.id}`; }
    } else secret = deps.config.paystackSecretKey;
    const ok = Boolean(secret) && paystackSignatureOk(secret!, raw, c.req.header('x-paystack-signature'));
    let event: { event?: string; data?: Record<string, any> } = {};
    try { event = JSON.parse(raw); } catch {}
    const reference = event.event?.startsWith('refund.')
      ? event.data?.transaction_reference ?? event.data?.transaction?.reference ?? event.data?.reference ?? null
      : event.data?.reference ?? event.data?.transaction_reference ?? null;
    await sql`insert into webhook_events (source, event, reference, signature_ok, payload)
      values (${source}, ${event.event ?? null}, ${reference}, ${ok}, ${ok ? sql.json(event as never) : null})`;
    if (!ok) return c.json({ error: 'bad signature' }, 401);

    if(!vendorToken&&typeof reference==='string'&&/^(item|ps)-[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(reference)){
      if(event.event==='charge.success'){
        if(reference.startsWith('item-'))await verifyItem(deps,reference.slice(5));
        else await verifyCityPayment(deps,reference);
      }
      if(event.event==='refund.processed')await digitalRefund(deps,reference,event.data??{});
      return c.json({ok:true});
    }
    if (event.event === 'charge.success' && reference) {
      // An error here (Paystack unreachable) answers 500, so Paystack sends it again later.
      await confirm(deps, String(reference), 'webhook');
    } else if (event.event === 'refund.processed' || event.event === 'refund.failed') {
      const status = event.event === 'refund.processed' ? 'processed' : 'failed';
      await sql`update refunds r set status = ${status}, updated_at = ${deps.now()} from payments p
        where p.id = r.payment_id and p.reference = ${String(reference)} and r.status = 'pending'`;
    }
    return c.json({ ok: true });
  }

  app.post('/webhooks/paystack', c => handle(c, null));
  app.post('/webhooks/paystack/:token', c => handle(c, c.req.param('token')));
};
