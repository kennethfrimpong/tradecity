import assert from 'node:assert/strict';
import { test } from 'node:test';
import { testApp } from './helpers.ts';

test('Studio protects admin data and links account, order and overview records', async () => {
  const t = await testApp();
  try {
    const owner = await t.signIn('owner@example.test', { admin: true });
    const shopper = await t.signIn('shopper@example.test');
    const routes = ['/api/admin/overview', '/api/admin/people', `/api/admin/people/${shopper.user.id}`];
    for (const route of routes) {
      assert.equal((await t.person().get(route)).status, 401);
      assert.equal((await shopper.get(route)).status, 403);
    }

    const store = await owner.post('/api/admin/vendors', {
      businessName: 'Market Goods', displayName: 'Market Goods', commissionBps: 0, feeBearer: 'vendor', owner: 'merchant@example.test',
    });
    assert.equal(store.status, 201);
    const now = t.deps.now();
    const [order] = await t.sql`insert into orders (code, user_id, vendor_id, status, fulfilment, contact_phone,
      subtotal_pesewas, total_pesewas, payout_mode, commission_bps, commission_pesewas, fee_bearer, paid_at, created_at)
      values ('TC-QQQQQQ', ${shopper.user.id}, ${store.body.id}, 'paid', 'pickup', '0200000000',
        1250, 1250, 'managed', 0, 0, 'vendor', ${now}, ${now}) returning id`;
    const [payment] = await t.sql`insert into payments (order_id, reference, account, amount_pesewas, status)
      values (${order.id}, 'test-studio-order', 'tradecity', 1250, 'success') returning id`;
    await t.sql`insert into refunds (payment_id, amount_pesewas, status)
      values (${payment.id}, 1250, 'failed'), (${payment.id}, 1250, 'pending')`;

    const overview = await owner.get('/api/admin/overview?days=7');
    assert.equal(overview.status, 200);
    assert.equal(overview.body.trend.length, 7);
    assert.deepEqual(overview.body.trend.at(-1), { day: now.toISOString().slice(0, 10), orders: 1, gross: 1250 });
    assert.equal(overview.body.failedRefunds, 0);
    assert.equal(overview.body.pendingRefunds, 1);
    assert.equal(overview.body.awaitingStore, 1);
    assert.equal(overview.body.recent[0].code, 'TC-QQQQQQ');
    assert.equal((await owner.get('/api/admin/overview?days=8')).status, 400);

    const { body: accounts } = await owner.get('/api/admin/people?role=merchant&session=none');
    assert.equal(accounts.people.length, 1);
    assert.equal(accounts.people[0].email, 'merchant@example.test');
    const { body: found } = await owner.get('/api/admin/people?q=SHOPPER%40example.test&session=open');
    assert.equal(found.people[0].id, shopper.user.id);
    const { body: details } = await owner.get(`/api/admin/people/${shopper.user.id}`);
    assert.equal(details.person.role, 'shopper');
    assert.equal(details.orders[0].code, 'TC-QQQQQQ');
    const { body: orders } = await owner.get('/api/admin/orders?status=all&refund=pending&q=Goods&page=1');
    assert.deepEqual(orders.orders.map((order: { code: string }) => order.code), ['TC-QQQQQQ']);
    assert.equal(orders.hasNext, false);
    const { body: secondPage } = await owner.get('/api/admin/orders?status=all&page=2');
    assert.equal(secondPage.orders.length, 0);
  } finally { await t.close(); }
});
