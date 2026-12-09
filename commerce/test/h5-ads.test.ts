import assert from 'node:assert/strict';
import { test } from 'node:test';
import { testApp } from './helpers.ts';

const publisher = 'ca-pub-1234567890123456';

test('H5 ad eligibility follows verified purchases and refunds', async () => {
  const app = await testApp({ GOOGLE_H5_ADS:'on', GOOGLE_H5_PUBLISHER_ID:publisher });
  try {
    const player = await app.signIn('player@example.com');
    const settings = async () => {
      const response = await player.get('/api/h5-ads');
      assert.equal(response.status,200);
      assert.equal(response.headers.get('cache-control'),'no-store');
      return response.body.publisher;
    };
    assert.equal((await app.person().get('/api/h5-ads')).body.publisher,null);
    assert.equal(await settings(),publisher);

    await app.sql`insert into xsolla_payments(transaction_id,user_id,product,paid_at)
      values('payment',${player.user.id},'private-city',now())`;
    assert.equal(await settings(),null);
    await app.sql`update xsolla_payments set refunded_at=now() where transaction_id='payment'`;
    assert.equal(await settings(),publisher);

    await app.sql`insert into boutique_receipts(reference,user_id,item,amount,checkout_url)
      values('outfit',${player.user.id},'outfit',100,'https://example.com')`;
    assert.equal(await settings(),publisher);
    await app.sql`update boutique_receipts set paid_at=now() where reference='outfit'`;
    assert.equal(await settings(),null);
  } finally {
    await app.close();
  }
});

test('only a confirmed vehicle buyer can save or read their parking spot', async () => {
  const app = await testApp();
  try {
    const owner = await app.signIn('owner@example.com'), other = await app.signIn('other@example.com');
    const spot = { x:30, y:0, z:50, facing:0 };
    const save = '/api/boutique/garage/street-scooter';
    assert.equal((await owner.put(save,spot)).status,404);
    await app.sql`insert into boutique_receipts(reference,user_id,item,amount,checkout_url,paid_at)
      values('scooter',${owner.user.id},'street-scooter',1400,'https://example.com',now())`;
    assert.equal((await owner.put(save,spot)).status,200);
    assert.equal((await other.put(save,spot)).status,404);
    assert.equal((await other.get('/api/boutique/garage')).body.vehicles.length,0);
    assert.deepEqual((await owner.get('/api/boutique/garage')).body.vehicles.map(({item,x,z}:{item:string;x:number;z:number})=>({item,x,z})),
      [{item:'street-scooter',x:30,z:50}]);
  } finally {
    await app.close();
  }
});
