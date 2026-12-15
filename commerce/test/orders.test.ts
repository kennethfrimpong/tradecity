import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import { expireOrders, reconcile } from '../src/jobs.ts';
import { confirm } from '../src/payments.ts';
import { testApp } from './helpers.ts';
import { diningFixture } from '../scripts/dining-fixture.ts';
import { userFor, PREVIEW_VENDOR_EMAIL } from '../src/auth.ts';

type T = Awaited<ReturnType<typeof testApp>>;
type Person = Awaited<ReturnType<T['signIn']>>;

// A live store, onboarded the way an admin and its owner would through the API.
async function liveStore(t: T, admin: Person, o: { name: string; slot: string; owner: string; commissionBps: number; feeBearer?: 'vendor' | 'tradecity';
  payout: Record<string, unknown>; products: { name: string; price: number; stock?: number | null }[]; delivery?: boolean }) {
  const created = await admin.post('/api/admin/vendors', { businessName: o.name + ' Ltd', displayName: o.name, slot: o.slot, commissionBps: o.commissionBps, feeBearer: o.feeBearer ?? 'vendor', owner: o.owner });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const vendorId = created.body.id, owner = await t.signIn(o.owner);
  const products: number[] = [];
  for (const p of o.products) products.push((await owner.post(`/api/vendor/${vendorId}/products`, { ...p, unit: 'each' })).body.id);
  if (o.delivery) {
    await owner.patch(`/api/vendor/${vendorId}/settings`, { deliveryEnabled: true, notifyPhone: o.owner });
    await owner.post(`/api/vendor/${vendorId}/zones`, { name: 'Osu', fee: 1500 });
  } else await owner.patch(`/api/vendor/${vendorId}/settings`, { notifyPhone: o.owner, pickupAddress: 'Junction Road' });
  assert.equal((await admin.put(`/api/admin/vendors/${vendorId}/payout`, o.payout)).status, 200);
  assert.equal((await admin.patch(`/api/admin/vendors/${vendorId}`, { status: 'live' })).status, 200);
  return { vendorId, owner, products };
}
const sign = (key: string, body: string) => createHmac('sha512', key).update(body).digest('hex');
async function webhook(t: T, body: object, key: string, path = '/api/webhooks/paystack') {
  const raw = JSON.stringify(body);
  return t.app.request(path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-paystack-signature': sign(key, raw) }, body: raw });
}

describe('orders and payments', () => {
  let t: T, admin: Person, shopper: Person, other: Person, buyer: Person;
  let afia: Awaited<ReturnType<typeof liveStore>>, efe: Awaited<ReturnType<typeof liveStore>>, kojo: Awaited<ReturnType<typeof liveStore>>;
  const smsTo = (phone: string) => t.sent.sms.filter(m => m.to === phone);

  before(async () => {
    t = await testApp();
    admin = await t.signIn('0200000001', { admin: true });
    // managed: TradeCity collects and pays Afia out
    afia = await liveStore(t, admin, { name: 'Afia’s Produce', slot: 'produce-mat', owner: '0245550001', commissionBps: 500,
      payout: { mode: 'managed', method: 'momo', accountName: 'Afia', accountNumber: '0245550001', provider: 'MTN' },
      products: [{ name: 'Garden eggs', price: 800, stock: 5 }, { name: 'Tomatoes', price: 1200, stock: null }] });
    // split: Paystack settles Efe directly
    efe = await liveStore(t, admin, { name: 'Efe’s Prints', slot: 'cotton-mat', owner: '0245550002', commissionBps: 1000, feeBearer: 'tradecity',
      payout: { mode: 'split', bankCode: 'MTN', accountNumber: '0245550002' }, products: [{ name: 'Printed cotton', price: 3200 }], delivery: true });
    // own: Kojo's own Paystack account
    kojo = await liveStore(t, admin, { name: 'Kojo’s Grill', slot: 'kojo-grill', owner: '0245550003', commissionBps: 800,
      payout: { mode: 'own', publicKey: 'pk_test_kojopublic00', secretKey: 'sk_test_kojosecret000' }, products: [{ name: 'Tilapia & banku', price: 6500 }] });
    shopper = await t.signIn('0271112222');
    other = await t.signIn('visitor@example.com');
    // A second shopper: one person may place only 10 orders an hour.
    buyer = await t.signIn('0271113333');
  });
  after(async () => { await t.close(); });

  it('limits proximity voice to friends by default and only allows admin changes', async () => {
    const path = '/api/admin/features/nearbyVoice';
    const options = { enabled: true, message: '', audience: 'adults' };
    assert.equal((await shopper.get('/api/features')).body.features.nearbyVoice.audience,'friends');
    assert.equal((await shopper.put(path,options)).status,403);
    assert.equal((await admin.put(path,{...options,audience:'everyone'})).status,400);
    assert.equal((await admin.put(path,options)).body.features.nearbyVoice.audience,'adults');
    assert.equal((await admin.put(path,{...options,enabled:false})).body.features.nearbyVoice.enabled,false);
    assert.equal((await admin.put(path,{enabled:true,message:''})).body.features.nearbyVoice.audience,'friends');
  });

  it('pauses new orders and applies an open-order limit without hiding existing orders', async () => {
    const store = await liveStore(t, admin, { name: 'Capacity test', slot: 'capacity-test', owner: '0245550004', commissionBps: 500,
      payout: { mode: 'managed', method: 'momo', accountName: 'Capacity test', accountNumber: '0245550004', provider: 'MTN' },
      products: [{ name: 'Tea', price: 800, stock: 8 }] });
    const guest = await t.signIn('0271112223');
    const path = '/api/admin/features/ordering';
    const request = { vendorId: store.vendorId, fulfilment: 'pickup', contactPhone: '0271112223', items: [{ productId: store.products[0], qty: 1 }] };
    try {
      assert.equal((await guest.put(path, { enabled: false, message: 'Closed' })).status, 403);
      assert.equal((await admin.put(path, { enabled: true, message: '', maxOpenOrders: 1 })).status, 200);
      const orders = await Promise.all([guest.post('/api/orders', request), guest.post('/api/orders', request)]);
      const placed = orders.find(result => result.status === 201);
      assert.ok(placed, JSON.stringify(orders));
      assert.equal(orders.find(result => result.status === 409)?.body.error, 'store_busy');
      assert.equal((await admin.put(path, { enabled: false, message: 'Back after lunch' })).status, 200);
      const paused = await guest.post('/api/orders', request);
      assert.equal(paused.body.error, 'ordering_paused');
      assert.equal(paused.body.message, 'Back after lunch');
      const active = await guest.get('/api/orders/active');
      assert.equal(active.body.orders[0].code, placed.body.code);
      assert.deepEqual((await other.get('/api/orders/active')).body.orders, []);
    } finally { await admin.put(path, { enabled: true, message: '' }); }
  });

  it('rejects an order quoted in a different currency before payment', async () => {
    const before=t.paystack.transactions.size;
    const result=await other.post('/api/orders',{
      vendorId:afia.vendorId,fulfilment:'pickup',contactPhone:'027 111 2222',
      items:[{productId:afia.products[0],qty:1}],expectedCurrency:'USD',
    });
    assert.equal(result.status,409);
    assert.equal(result.body.error,'currency_changed');
    assert.equal(t.paystack.transactions.size,before);
  });

  it('checks out at server prices, takes stock and starts a Paystack payment', async () => {
    const res = await shopper.post('/api/orders', {
      vendorId: afia.vendorId, fulfilment: 'pickup', contactPhone: '027 111 2222',
      items: [{ productId: afia.products[0], qty: 2, price: 1 }, { productId: afia.products[1], qty: 1 }],
    });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.match(res.body.code, /^TC-[2-9A-HJ-NP-Z]{6}$/);
    assert.equal(res.body.currency, 'GHS');
    assert.equal(res.body.total, 2 * 800 + 1200);
    assert.ok(res.body.accessCode);
    const tx = t.paystack.transactions.get(res.body.reference)!;
    assert.equal(tx.key, 'sk_test_tradecity');
    assert.equal(tx.currency, 'GHS');
    assert.equal(tx.amount, 2800);
    assert.equal(tx.email, `u${shopper.user.id}@example.com`);
    assert.equal(tx.subaccount, undefined);
    const [stock] = await t.sql`select stock from products where id = ${afia.products[0]}`;
    assert.equal(stock.stock, 3);
    // Not paid yet: the order waits.
    const early = await shopper.post(`/api/orders/${res.body.code}/verify`);
    assert.equal(early.body.payment, 'pending');
    assert.equal(early.body.order.status, 'pending_payment');
    // Paid in the popup → verified → paid, and both sides are told.
    t.paystack.pay(res.body.reference);
    const done = await shopper.post(`/api/orders/${res.body.code}/verify`);
    assert.equal(done.body.payment, 'paid');
    assert.equal(done.body.order.status, 'paid');
    assert.equal(done.body.order.commission, 140);                       // 5% of ₵28
    assert.equal(done.body.order.fees, Math.round(2800 * .0195));
    assert.equal(done.body.order.vendorShare, 2800 - 140 - 55);          // vendor bears the fee
    assert.match(smsTo('+233245550001').at(-1)!.text, new RegExp(String.raw`New TradeCity order ${res.body.code}: 3 items, GHS 28\.00, pickup`));
    assert.match(smsTo('+233271112222').at(-1)!.text, /payment received/);
  });

  it('refuses baskets it can’t honour, without keeping any stock', async () => {
    const short = await shopper.post('/api/orders', { vendorId: afia.vendorId, fulfilment: 'pickup', contactPhone: '0271112222',
      items: [{ productId: afia.products[1], qty: 2 }, { productId: afia.products[0], qty: 4 }] });
    assert.equal(short.status, 409);
    assert.equal(short.body.error, 'out_of_stock');
    const [stock] = await t.sql`select stock from products where id = ${afia.products[0]}`;
    assert.equal(stock.stock, 3);
    const foreign = await shopper.post('/api/orders', { vendorId: afia.vendorId, fulfilment: 'pickup', contactPhone: '0271112222', items: [{ productId: efe.products[0], qty: 1 }] });
    assert.equal(foreign.body.error, 'bad_item');
    const noDelivery = await shopper.post('/api/orders', { vendorId: afia.vendorId, fulfilment: 'delivery', contactPhone: '0271112222', items: [{ productId: afia.products[1], qty: 1 }] });
    assert.equal(noDelivery.body.error, 'no_delivery');
    const signedOut = await t.person().post('/api/orders', { vendorId: afia.vendorId, fulfilment: 'pickup', contactPhone: '0271112222', items: [{ productId: afia.products[1], qty: 1 }] });
    assert.equal(signedOut.status, 401);
  });

  it('splits with Paystack: delivery fee added, commission on goods only, settled to the subaccount', async () => {
    const zone = (await t.person().get('/api/stores')).body.stores.find((s: any) => s.vendorId === efe.vendorId).delivery.zones[0];
    const missing = await other.post('/api/orders', { vendorId: efe.vendorId, fulfilment: 'delivery', zoneId: zone.id, contactPhone: '+447700900123', items: [{ productId: efe.products[0], qty: 1 }] });
    assert.equal(missing.body.error, 'no_address');
    const res = await other.post('/api/orders', { vendorId: efe.vendorId, fulfilment: 'delivery', zoneId: zone.id, address: '12 Oxford St, Osu',
      contactPhone: '+44 7700 900123', items: [{ productId: efe.products[0], qty: 2 }] });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.equal(res.body.total, 6400 + 1500);
    const tx = t.paystack.transactions.get(res.body.reference)!;
    assert.equal(tx.email, 'visitor@example.com');
    assert.equal(tx.subaccount, 'ACCT_1');
    assert.equal(tx.transactionCharge, 640);                             // 10% of ₵64, not of the delivery fee
    assert.equal(tx.bearer, 'account');                                  // TradeCity bears the fee for Efe
    t.paystack.pay(res.body.reference);
    const done = await other.post(`/api/orders/${res.body.code}/verify`);
    assert.equal(done.body.order.vendorShare, 7900 - 640);
    // An email-only shopper is told by email.
    assert.match(t.sent.mail.at(-1)!.text, /payment received/);
  });

  it('charges an own-Paystack vendor’s account and puts the commission on their statement', async () => {
    const res = await shopper.post('/api/orders', { vendorId: kojo.vendorId, fulfilment: 'pickup', contactPhone: '0271112222', items: [{ productId: kojo.products[0], qty: 1 }] });
    const tx = t.paystack.transactions.get(res.body.reference)!;
    assert.equal(tx.key, 'sk_test_kojosecret000');
    t.paystack.pay(res.body.reference);
    // Kojo's webhook, signed with Kojo's key, at Kojo's own URL.
    const [{ webhook_token }] = await t.sql`select webhook_token from vendors where id = ${kojo.vendorId}`;
    const event = { event: 'charge.success', data: { reference: res.body.reference } };
    const forged = await webhook(t, event, 'sk_test_tradecity', `/api/webhooks/paystack/${webhook_token}`);
    assert.equal(forged.status, 401);
    const real = await webhook(t, event, 'sk_test_kojosecret000', `/api/webhooks/paystack/${webhook_token}`);
    assert.equal(real.status, 200);
    const sales = await kojo.owner.get(`/api/vendor/${kojo.vendorId}/sales`);
    assert.equal(sales.body.statements.length, 1);
    assert.equal(sales.body.statements[0].amount, 520);                  // 8% of ₵65
    assert.equal(sales.body.statements[0].status, 'open');
    const period = sales.body.statements[0].period;
    await admin.put(`/api/admin/vendors/${kojo.vendorId}/statements/${period}`, { status: 'paid' });
    const balances = (await admin.get('/api/admin/balances')).body.balances;
    assert.equal(balances.find((b: any) => b.id === kojo.vendorId).commissionDue, 0);
  });

  it('counts a payment once when the shopper, the webhook and the reconciler arrive together', async () => {
    const res = await shopper.post('/api/orders', { vendorId: afia.vendorId, fulfilment: 'pickup', contactPhone: '0271112222', items: [{ productId: afia.products[1], qty: 1 }] });
    t.paystack.pay(res.body.reference);
    const before = smsTo('+233245550001').length;
    const results = await Promise.all([
      shopper.post(`/api/orders/${res.body.code}/verify`),
      webhook(t, { event: 'charge.success', data: { reference: res.body.reference } }, 'sk_test_tradecity'),
      confirm(t.deps, res.body.reference, 'reconcile'),
      confirm(t.deps, res.body.reference, 'reconcile'),
    ]);
    assert.equal(results[1].status, 200);
    const [{ n }] = await t.sql`select count(*)::int as n from order_events e join orders o on o.id = e.order_id where o.code = ${res.body.code} and e.to_status = 'paid'`;
    assert.equal(n, 1);
    assert.equal(smsTo('+233245550001').length, before + 1);
  });

  it('ignores webhooks with a bad signature', async () => {
    const res = await shopper.post('/api/orders', { vendorId: afia.vendorId, fulfilment: 'pickup', contactPhone: '0271112222', items: [{ productId: afia.products[1], qty: 1 }] });
    t.paystack.pay(res.body.reference);
    const bad = await webhook(t, { event: 'charge.success', data: { reference: res.body.reference } }, 'sk_test_wrong');
    assert.equal(bad.status, 401);
    const [o] = await t.sql`select status from orders where code = ${res.body.code}`;
    assert.equal(o.status, 'pending_payment');
    const [logged] = await t.sql`select signature_ok, payload from webhook_events order by id desc limit 1`;
    assert.equal(logged.signature_ok, false);
    assert.equal(logged.payload, null);
    // A paid-looking webhook for a payment Paystack says isn't paid changes nothing either.
    const unpaid = await shopper.post('/api/orders', { vendorId: afia.vendorId, fulfilment: 'pickup', contactPhone: '0271112222', items: [{ productId: afia.products[1], qty: 1 }] });
    await webhook(t, { event: 'charge.success', data: { reference: unpaid.body.reference } }, 'sk_test_tradecity');
    const [u] = await t.sql`select status from orders where code = ${unpaid.body.code}`;
    assert.equal(u.status, 'pending_payment');
  });

  it('expires unpaid orders and gives the stock back — but asks Paystack first', async () => {
    const lost = await shopper.post('/api/orders', { vendorId: afia.vendorId, fulfilment: 'pickup', contactPhone: '0271112222', items: [{ productId: afia.products[0], qty: 3 }] });
    const landing = await shopper.post('/api/orders', { vendorId: afia.vendorId, fulfilment: 'pickup', contactPhone: '0271112222', items: [{ productId: afia.products[1], qty: 1 }] });
    assert.equal((await t.sql`select stock from products where id = ${afia.products[0]}`)[0].stock, 0);
    assert.equal(landing.status,201,JSON.stringify(landing.body));
    t.paystack.pay(landing.body.reference);           // paid, but no webhook or verify ever came
    t.advance(31 * 60_000);
    await expireOrders(t.deps);
    const status = async (code: string) => (await t.sql`select status from orders where code = ${code}`)[0].status;
    assert.equal(await status(lost.body.code), 'expired');
    assert.equal(await status(landing.body.code), 'paid');
    assert.equal((await t.sql`select stock from products where id = ${afia.products[0]}`)[0].stock, 3);
    // Too late to pay through the game…
    assert.equal((await shopper.post(`/api/orders/${lost.body.code}/pay`)).status, 409);
    // …but if the popup's payment lands anyway, the reconciler brings the order back.
    t.paystack.pay(lost.body.reference);
    t.advance(2 * 60_000);
    assert.equal(await reconcile(t.deps), 1);
    assert.equal(await status(lost.body.code), 'paid');
    assert.equal((await t.sql`select stock from products where id = ${afia.products[0]}`)[0].stock, 0);
  });

  it('runs an order through accept → ready → completed, in order only', async () => {
    const res = await buyer.post('/api/orders', { vendorId: afia.vendorId, fulfilment: 'pickup', contactPhone: '0271112222', items: [{ productId: afia.products[1], qty: 1 }] });
    t.paystack.pay(res.body.reference);
    await buyer.post(`/api/orders/${res.body.code}/verify`);
    const step = (to: string, who = afia.owner, vendorId = afia.vendorId) => who.post(`/api/vendor/${vendorId}/orders/${res.body.code}/status`, { to });
    const list = await afia.owner.get(`/api/vendor/${afia.vendorId}/orders?list=new`);
    assert.ok(list.body.orders.some((o: any) => o.code === res.body.code));
    const base='/api/vendor/'+afia.vendorId;
    const pickup=await afia.owner.get(base+'/orders?list=new&fulfilment=pickup');
    const deliveries=await afia.owner.get(base+'/orders?list=new&fulfilment=delivery');
    assert.ok(pickup.body.orders.some((o:any)=>o.code===res.body.code));
    assert.ok(!deliveries.body.orders.some((o:any)=>o.code===res.body.code));
    const queue=await afia.owner.get(base+'/queue');
    assert.equal(queue.body.latest,res.body.code);
    assert.deepEqual(queue.body.counts,list.body.counts);
    assert.equal((await efe.owner.get(base+'/queue')).status,403);
    const before=(await afia.owner.get(base+'/insights')).body.orders;
    assert.equal((await step('completed')).status, 409);
    assert.equal((await step('accepted', efe.owner, efe.vendorId)).status, 404);    // Efe can't touch Afia's order
    assert.equal((await step('accepted', efe.owner)).status, 403);
    assert.equal((await step('accepted')).status, 200);
    assert.equal((await step('out_for_delivery')).status, 409);                      // it's a pickup
    assert.equal((await step('ready')).status, 200);
    assert.match(smsTo('+233271113333').at(-1)!.text, /ready to collect at Afia’s Produce, Junction Road/);
    assert.equal((await step('completed')).status, 200);
    const view = await buyer.get(`/api/orders/${res.body.code}`);
    assert.deepEqual(view.body.order.events.map((e: any) => e.status), ['pending_payment', 'paid', 'accepted', 'ready', 'completed']);
    const after=(await afia.owner.get(base+'/insights')).body.orders;
    const items=(await afia.owner.get(base+'/insights')).body.products;
    assert.ok(items.some((p:any)=>p.name==='Tomatoes'&&p.units>0));
    assert.equal(after.completed,before.completed+1);
    assert.equal(after.outstanding,before.outstanding-1);
    // Nobody else can read it.
    assert.equal((await other.get(`/api/orders/${res.body.code}`)).status, 404);
  });

  it('refunds a declined order in full and puts the stock back', async () => {
    const res = await buyer.post('/api/orders', { vendorId: afia.vendorId, fulfilment: 'pickup', contactPhone: '0271112222', items: [{ productId: afia.products[1], qty: 2 }] });
    t.paystack.pay(res.body.reference);
    await buyer.post(`/api/orders/${res.body.code}/verify`);
    const declined = await afia.owner.post(`/api/vendor/${afia.vendorId}/orders/${res.body.code}/status`, { to: 'declined', note: 'Out of tomatoes today' });
    assert.equal(declined.body.status, 'refunded');
    assert.equal(t.paystack.transactions.get(res.body.reference)!.refunded, 2400);
    assert.match(smsTo('+233271113333').at(-1)!.text, /couldn't take order .* GHS 24\.00 refund has started/);
    const view = await buyer.get(`/api/orders/${res.body.code}`);
    assert.equal(view.body.order.status, 'refunded');
    assert.equal(view.body.order.refund, 'pending');
    // Paystack reports the refund done.
    await webhook(t, { event: 'refund.processed', data: { transaction_reference: res.body.reference } }, 'sk_test_tradecity');
    assert.equal((await buyer.get(`/api/orders/${res.body.code}`)).body.order.refund, 'processed');
  });

  it('refunds a payment that lands on an order the shopper already cancelled', async () => {
    const res = await buyer.post('/api/orders', { vendorId: afia.vendorId, fulfilment: 'pickup', contactPhone: '0271112222', items: [{ productId: afia.products[1], qty: 1 }] });
    assert.equal((await buyer.post(`/api/orders/${res.body.code}/cancel`)).status, 200);
    t.paystack.pay(res.body.reference);
    t.advance(2 * 60_000);
    await reconcile(t.deps);
    assert.equal(t.paystack.transactions.get(res.body.reference)!.refunded, 1200);
    assert.equal((await t.sql`select status from orders where code = ${res.body.code}`)[0].status, 'refunded');
  });

  it('keeps managed vendors’ balances: earned minus paid out', async () => {
    const sales = async () => (await afia.owner.get(`/api/vendor/${afia.vendorId}/sales`)).body;
    const s = await sales();
    assert.ok(s.managed.earned > 0);
    assert.equal(s.managed.owed, s.managed.earned);
    assert.equal((await admin.post(`/api/admin/vendors/${afia.vendorId}/payouts`, { amount: 1000, method: 'momo', reference: 'MP123' })).status, 201);
    const after = await sales();
    assert.equal(after.managed.owed, s.managed.earned - 1000);
    assert.equal(after.managed.payouts[0].reference, 'MP123');
    // Refunded and expired orders don't count as earnings.
    const [{ n }] = await t.sql`select count(*)::int as n from orders where vendor_id = ${afia.vendorId} and status in ('paid','accepted','ready','out_for_delivery','completed')`;
    assert.equal(after.orders, n);
    assert.equal((await afia.owner.get(`/api/vendor/${efe.vendorId}/sales`)).status, 403);
  });
});

describe('Waakye Wura personal checkout', () => {
  it('lets only the diner settle their outstanding test bill in the isolated preview', async () => {
    const t = await testApp({
      TRADECITY_PREVIEW:'on', PAYSTACK_BASE_URL:'http://standin:8788',
      PAYSTACK_SECRET_KEY:'sk_test_tradecity_preview',
    });
    try {
      await t.sql.begin(async tx => {
        const owner = await userFor(tx, { channel:'email', email:PREVIEW_VENDOR_EMAIL });
        await diningFixture(tx, owner.id);
      });
      const guest = t.person(), other = t.person();
      for (const diner of [guest, other]) assert.equal((await diner.post('/api/auth/guest')).status, 200);
      // Public launches hide the counter. Explicitly reopen it in this isolated fixture.
      assert.equal((await guest.get('/api/stores')).body.stores.length,0);
      t.deps.config.openingSoon.delete('ama');
      const store = (await guest.get('/api/stores')).body.stores[0];
      const silver = store.products.find((p: { name:string }) => p.name === 'Waakye Silver Pack');
      t.deps.config.openingSoon.add('ama');
      const stale = await guest.post('/api/orders', {
        vendorId:store.vendorId, items:[{ productId:silver.id, qty:1 }],
        fulfilment:'pickup', contactPhone:'0200000000', expectedTotal:3600,
      });
      assert.equal(stale.status,404);
      t.deps.config.openingSoon.delete('ama');
      const order = await guest.post('/api/orders', {
        vendorId:store.vendorId, items:[{ productId:silver.id, qty:1 }],
        fulfilment:'pickup', contactPhone:'0200000000', expectedTotal:3600,
      });
      assert.equal(order.status, 201);
      const path = '/api/orders/' + order.body.code;
      assert.equal((await other.post(path+'/test-checkout')).status, 404);
      assert.equal((await guest.post(path+'/test-checkout')).status, 200);
      assert.equal((await guest.post(path+'/verify')).body.order.status, 'paid');
      assert.equal((await guest.post(path+'/test-checkout')).status, 404);
    } finally { await t.close(); }
  });

  it('rechecks totals, isolates two diners and only sends verified meals to the kitchen', async () => {
    const t = await testApp();
    try {
      const admin = await t.signIn('0200000001', { admin: true });
      t.deps.config.openingSoon.delete('ama');
      const store = await liveStore(t, admin, { name: 'Waakye Wura', owner:'0245550081', slot:'ama', commissionBps:500,
        payout:{mode:'managed',method:'momo',accountName:'Kitchen',accountNumber:'0245550081',provider:'MTN'},
        products:[{name:'Waakye Gold Pack',price:7000,stock:2},{name:'Water',price:800,stock:1}],delivery:true });
      const first = await t.signIn('0271112282'), second = await t.signIn('0271112283');
      const zone = (await first.get('/api/stores')).body.stores[0].delivery.zones[0];
      const base = { vendorId:store.vendorId, fulfilment:'pickup', contactPhone:'0271112282',
        items:[{productId:store.products[0],qty:1}] };
      assert.equal((await first.post('/api/orders',{...base,expectedTotal:6900})).body.error,'total_changed');
      const pickup=await first.post('/api/orders',{...base,expectedTotal:7000});
      assert.equal(pickup.status,201);
      const delivery=await second.post('/api/orders',{...base,fulfilment:'delivery',zoneId:zone.id,address:'Test address',
        contactPhone:'0271112283',items:[...base.items,{productId:store.products[1],qty:1}],expectedTotal:7800+zone.fee});
      assert.equal(delivery.status,201);
      const path='/api/orders/'+pickup.body.code;
      assert.equal((await second.get(path)).status,404);
      assert.equal((await second.post(path+'/verify',{})).status,404);
      assert.equal((await first.post(path+'/test-checkout',{})).status,404);
      t.paystack.pay(pickup.body.reference);
      assert.equal((await first.post(path+'/verify',{})).body.order.status,'paid');
      const other='/api/orders/'+delivery.body.code;
      assert.equal((await second.get(other)).body.order.status,'pending_payment');
      t.paystack.pay(delivery.body.reference);
      const receipt=(await second.post(other+'/verify',{})).body.order;
      assert.equal(receipt.status,'paid');
      assert.equal(receipt.total,7800+zone.fee);
      assert.equal((await first.get(other)).status,404);
    } finally { await t.close(); }
  });
});
