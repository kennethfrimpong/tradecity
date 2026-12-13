import assert from 'node:assert/strict';
import { it } from 'node:test';
import { testApp } from './helpers.ts';

it('only grants a paid catalog item to its owner and protects private-room passes', async () => {
  const oldKey = process.env.BOUTIQUE_ROOM_KEY;
  process.env.BOUTIQUE_ROOM_KEY = 'boutique-test-signing-key'.repeat(2);
  const t = await testApp({
    TRADECITY_PREVIEW: 'on', PAYSTACK_BASE_URL: 'http://standin:8788', PAYSTACK_SECRET_KEY: 'sk_test_tradecity_preview',
  });
  try {
    const buyer = t.person(), bystander = t.person();
    const endpoint = '/api/boutique';
    assert.equal((await buyer.post(endpoint + '/checkout', { item: 'kaba-coral' })).status, 401);
    assert.equal((await buyer.post('/api/auth/guest')).status, 200);
    assert.equal((await bystander.post('/api/auth/guest')).status, 200);
    assert.equal((await buyer.put(endpoint + '/equip/outfit', { item: 'kaba-coral' })).status, 404);
    assert.equal((await buyer.post(endpoint + '/checkout', { item: 'koko-beagle' })).status, 404);
    const checkout = await buyer.post(endpoint + '/checkout', { item: 'kaba-coral', amount: 1 });
    assert.equal(checkout.status, 201);
    const { reference } = checkout.body;
    assert.equal(t.paystack.transactions.get(reference)?.amount, 4500);
    assert.equal((await buyer.post(endpoint + '/checkout', { item: 'kaba-coral' })).body.reference, reference);
    assert.equal((await bystander.post(endpoint + '/verify/' + reference)).status, 404);
    assert.equal((await buyer.post(endpoint + '/verify/' + reference)).body.paid, false);
    t.paystack.pay(reference);
    assert.equal((await buyer.post(endpoint + '/verify/' + reference)).body.paid, true);
    assert.deepEqual((await buyer.post(endpoint + '/verify/' + reference)).body.owned, ['kaba-coral']);
    const equipped = await buyer.put(endpoint + '/equip/outfit', { item: 'kaba-coral' });
    assert.equal(equipped.body.equipped.outfit, 'kaba-coral');
    const decode = (token: string) => JSON.parse(Buffer.from(token.split('.')[0], 'base64url').toString());
    assert.equal(decode(equipped.body.roomToken).outfit, 'kaba-coral');
    assert.equal((await buyer.post(endpoint + '/host', { item: 'garden-reception' })).status, 404);
    const room = await buyer.post(endpoint + '/checkout', { item: 'garden-reception' });
    t.paystack.pay(room.body.reference);
    assert.equal((await buyer.post(endpoint + '/verify/' + room.body.reference)).body.paid, true);
    const { body } = await buyer.post(endpoint + '/host', { item: 'garden-reception' });
    assert.equal(decode(body.token).theme, 'garden-reception');
    assert.equal(decode(body.token).kind, 'host');
    const wrapper = await buyer.post(endpoint + '/checkout', { item: 'mens-kente-wrapper' });
    assert.equal(wrapper.status, 201);
    assert.equal(t.paystack.transactions.get(wrapper.body.reference)?.amount, 6900);
    t.paystack.pay(wrapper.body.reference);
    assert.equal((await buyer.post(endpoint + '/verify/' + wrapper.body.reference)).body.paid, true);
    const worn = await buyer.put(endpoint + '/equip/outfit', { item: 'mens-kente-wrapper' });
    assert.equal(decode(worn.body.roomToken).outfit, 'mens-kente-wrapper');
  } finally {
    await t.close();
    if (oldKey === undefined) delete process.env.BOUTIQUE_ROOM_KEY;
    else process.env.BOUTIQUE_ROOM_KEY = oldKey;
  }
});
