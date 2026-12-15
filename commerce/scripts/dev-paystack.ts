// A stand-in for Paystack's API on this machine, for trying the whole order flow without keys:
//   npm run dev-paystack            (listens on 127.0.0.1:8788)
//   PAYSTACK_BASE_URL=http://127.0.0.1:8788 PAYSTACK_SECRET_KEY=sk_test_devstandin000 npm run dev
// Its "checkout page" (the authorization URL) has a Pay button that marks the payment
// successful and returns to the callback URL; POST /dev/pay/:reference does the same.
// It holds everything in memory and never talks to the real Paystack.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';

type Tx = { currency: 'USD'|'GHS'; reference: string; amount: number; status: 'abandoned' | 'success' | 'failed'; callback: string | null; paidAt: string | null; fees: number | null };
const transactions = new Map<string, Tx>();
const checkoutOrigin = process.env.CHECKOUT_ORIGIN || 'http://127.0.0.1:8788';
let subaccounts = 0, refunds = 0;
const banks = {
  mobile_money: [{ name: 'MTN Mobile Money', code: 'MTN', type: 'mobile_money' }, { name: 'Telecel Cash', code: 'VOD', type: 'mobile_money' }, { name: 'AirtelTigo Money', code: 'ATL', type: 'mobile_money' }],
  ghipss: [{ name: 'GCB Bank', code: '040100', type: 'ghipss' }, { name: 'Ecobank Ghana', code: '130100', type: 'ghipss' }],
};

const send = (res: ServerResponse, status: number, body: unknown) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
const ok = (res: ServerResponse, data: unknown) => send(res, 200, { status: true, message: 'ok', data });
const fail = (res: ServerResponse, status: number, message: string) => send(res, status, { status: false, message });
async function json(req: IncomingMessage) { let text = ''; for await (const chunk of req) text += chunk; return text ? JSON.parse(text) : {}; }
const escape = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
function pay(tx: Tx) { tx.status = 'success'; tx.paidAt = new Date().toISOString(); tx.fees = Math.round(tx.amount * .0195); }

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const path = url.pathname;
  try {
    if (req.method === 'POST' && path === '/transaction/initialize') {
      const b = await json(req);
      if (transactions.has(b.reference)) return fail(res, 400, 'Duplicate Transaction Reference');
      if (!['USD','GHS'].includes(b.currency)) return fail(res,400,'Invalid currency');
      transactions.set(b.reference, { currency:b.currency, reference: b.reference, amount: b.amount, status: 'abandoned', callback: b.callback_url ?? null, paidAt: null, fees: null });
      const code = `dev_${b.reference}`;
      return ok(res, { access_code: code, authorization_url: `${checkoutOrigin}/checkout/${encodeURIComponent(b.reference)}`, reference: b.reference });
    }
    let m = path.match(/^\/transaction\/verify\/(.+)$/);
    if (req.method === 'GET' && m) {
      const tx = transactions.get(decodeURIComponent(m[1]));
      if (!tx) return fail(res, 400, 'Transaction reference not found');
      return ok(res, { status: tx.status, reference: tx.reference, amount: tx.amount, currency: tx.currency, fees: tx.fees, channel: tx.status === 'success' ? 'mobile_money' : null, paid_at: tx.paidAt });
    }
    if (req.method === 'POST' && path === '/refund') { await json(req); return ok(res, { id: ++refunds, status: 'pending' }); }
    if (req.method === 'GET' && path === '/bank') return ok(res, banks[url.searchParams.get('type') as keyof typeof banks] ?? []);
    if (req.method === 'GET' && path === '/bank/resolve') return ok(res, { account_name: 'TEST ACCOUNT HOLDER', account_number: url.searchParams.get('account_number') });
    if (req.method === 'POST' && path === '/subaccount') { await json(req); return ok(res, { subaccount_code: `ACCT_dev${++subaccounts}` }); }

    // The stand-in checkout page and its Pay button.
    m = path.match(/^\/checkout\/(.+)$/);
    if (m) {
      const tx = transactions.get(decodeURIComponent(m[1]));
      if (!tx) return fail(res, 404, 'No such transaction');
      if (req.method === 'POST') { pay(tx); res.writeHead(303, { location: tx.callback ?? '/' }); return res.end(); }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      return res.end(`<!doctype html><meta name="viewport" content="width=device-width"><title>Test checkout</title>
        <body style="font:16px system-ui;max-width:360px;margin:40px auto;padding:0 16px"><h1>Test checkout</h1>
        <p>Pretend payment of <b>${tx.currency} ${(tx.amount / 100).toFixed(2)}</b> for ${escape(tx.reference)}. No money moves.</p>
        <form method="post"><button style="font:inherit;padding:12px 20px">Pay (test)</button></form></body>`);
    }
    m = path.match(/^\/dev\/pay\/(.+)$/);
    if (req.method === 'POST' && m) {
      const tx = transactions.get(decodeURIComponent(m[1]));
      if (!tx) return fail(res, 404, 'No such transaction');
      pay(tx); return ok(res, { reference: tx.reference });
    }
    fail(res, 404, `Not in the stand-in: ${req.method} ${path}`);
  } catch (error) { fail(res, 500, String(error)); }
}).listen(8788, process.env.HOST || '127.0.0.1', () => console.log('Paystack stand-in on port 8788'));
