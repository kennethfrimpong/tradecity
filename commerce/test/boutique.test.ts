import assert from 'node:assert/strict';
import { it } from 'node:test';
import { testApp } from './helpers.ts';

it('only grants a paid catalog item to its owner and protects private-room passes', async () => {
  const oldKey = process.env.BOUTIQUE_ROOM_KEY;
  process.env.BOUTIQUE_ROOM_KEY = 'boutique-test-signing-key'.repeat(2);
  const t = await testApp({
    LEGACY_STUDIO_DEMO:'on',TRADECITY_PREVIEW: 'on', PAYSTACK_BASE_URL: 'http://standin:8788', PAYSTACK_SECRET_KEY: 'sk_test_tradecity_preview',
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
    assert.equal(t.paystack.transactions.get(reference)?.amount, 376);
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
    assert.equal(t.paystack.transactions.get(wrapper.body.reference)?.amount, 576);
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

it('a preview bundle grants one companion, vehicle and profile perk only after verification',async()=>{
  const t=await testApp({
    LEGACY_STUDIO_DEMO:'on',TRADECITY_PREVIEW:'on',TRADECITY_PREVIEW_EMAIL_ACCOUNTS:'on',PUBLIC_ORIGIN:'https://isolated.example.test',
    PAYSTACK_BASE_URL:'http://standin:8788',PAYSTACK_SECRET_KEY:'sk_test_tradecity_preview',
    EMAIL_DRIVER:'smtp',SMTP_URL:'smtp://example.test',
  });
  try{
    const path='/api/boutique',bundle={item:'city-starter'},bike={item:'street-bicycle'};
    const buyer=await t.signIn('player@example.com'),other=await t.signIn('other@example.com'),guest=t.person();
    await guest.post('/api/auth/guest');
    assert.equal((await guest.post(path+'/checkout',bundle)).status,403);
    const order=await buyer.post(path+'/checkout',{...bundle,amount:1,includes:['vip-detail']});
    assert.equal(order.status,201,JSON.stringify(t.logs));
    const {reference}=order.body;
    assert.equal(t.paystack.transactions.get(reference)?.amount,326);
    assert.equal((await buyer.post(path+'/checkout',bike)).status,409);
    assert.deepEqual((await buyer.get(path)).body.owned,[]);
    assert.equal((await buyer.put('/api/player/profile',{name:'Rose',plate:'gold'})).status,403);
    t.paystack.pay(reference);
    assert.equal((await other.post(path+'/verify/'+reference)).status,404);
    const expected=['city-starter','clementine-tabby','premium-nameplate','street-bicycle'];
    for(let i=0;i<2;i++)assert.deepEqual((await buyer.post(path+'/verify/'+reference)).body.owned,expected);
    assert.equal((await buyer.put(path+'/equip/pet',{item:'clementine-tabby'})).body.equipped.pet,'clementine-tabby');
    assert.equal((await buyer.get(path+'/garage')).body.vehicles[0].item,bike.item);
    assert.equal((await buyer.put(path+'/garage/'+bike.item,{x:1,y:0,z:3,facing:0})).status,200);
    assert.equal((await buyer.put('/api/player/profile',{name:'Rose',plate:'gold'})).status,200);
    assert.equal((await buyer.get('/api/player/profile')).body.profile.plate,'gold');
    assert.equal((await buyer.post(path+'/checkout',bike)).status,409);
    const [profile]=await t.sql`select premium_nameplate from player_profiles where user_id=${buyer.user.id}`;
    assert.equal(profile.premium_nameplate,false);
    const undo=path+'/receipt/'+reference+'/return';
    assert.equal((await other.post(undo)).status,404);
    assert.equal((await buyer.post(undo)).status,200);
    assert.equal((await buyer.post(undo)).status,200);
    assert.equal((await buyer.post(path+'/verify/'+reference)).status,409);
    const reset=(await buyer.get(path)).body;
    assert.deepEqual(reset.owned,[]);
    assert.deepEqual(reset.equipped,{});
    assert.deepEqual(reset.receipts,[]);
    assert.deepEqual((await buyer.get(path+'/garage')).body.vehicles,[]);
    assert.equal((await buyer.get('/api/player/profile')).body.profile.premium,false);
    assert.equal((await buyer.post(path+'/checkout',bike)).status,201);
    assert.equal((await other.post(path+'/checkout',bike)).status,201);
    assert.equal((await other.post(path+'/checkout',bundle)).status,409);
    const [pending]=(await other.get(path)).body.receipts;
    assert.equal((await other.post(path+'/receipt/'+pending.reference+'/cancel')).status,200);
    const newBundle=await other.post(path+'/checkout',bundle);
    assert.equal(newBundle.status,201);
    t.paystack.pay(pending.reference);
    assert.equal((await other.post(path+'/verify/'+pending.reference)).status,409);
    t.paystack.pay(newBundle.body.reference);
    assert.equal((await other.post(path+'/receipt/'+newBundle.body.reference+'/cancel')).status,409);
    assert.equal((await other.post(path+'/verify/'+newBundle.body.reference)).body.paid,true);
  }finally{await t.close();}
});

it('keeps legacy receipts in their original currency and rejects a mismatched settlement', async () => {
  const t = await testApp({
    LEGACY_STUDIO_DEMO:'on',TRADECITY_PREVIEW:'on', PAYSTACK_BASE_URL:'http://standin:8788', PAYSTACK_SECRET_KEY:'sk_test_tradecity_preview'
  });
  try {
    const buyer = t.person();
    assert.equal((await buyer.post('/api/auth/guest')).status,200);
    const path='/api/boutique/checkout',item='kaba-coral';
    const {body:{reference}} = await buyer.post(path,{item});
    const tx=t.paystack.transactions.get(reference)!;
    assert.equal(tx.currency,'USD');
    tx.currency='GHS';
    t.paystack.pay(reference);
    const verify='/api/boutique/verify/'+reference;
    assert.equal((await buyer.post(verify)).status,409);
    assert.deepEqual((await buyer.get('/api/boutique')).body.owned,[]);
    await t.sql`update boutique_receipts set currency='GHS',amount=4500 where reference=${reference}`;
    tx.amount=4500;
    assert.equal((await buyer.post(path,{item})).status,409);
    assert.equal((await buyer.post(verify)).body.paid,true);
  } finally { await t.close(); }
});

it('public TradeCity keeps the collection visible and blocks preview purchases', async()=>{
  const t=await testApp({
    PUBLIC_ORIGIN:'https://tradecity.app',TRADECITY_PREVIEW:'on',
    PAYSTACK_BASE_URL:'http://standin:8788',PAYSTACK_SECRET_KEY:'sk_test_tradecity_preview',
  });
  try {
    const buyer=t.person();
    assert.equal((await buyer.get('/api/boutique')).body.preview,false);
    assert.equal((await buyer.post('/api/boutique/checkout',{item:'street-bicycle'})).status,503);
    for(const path of ['orders','orders/xyz/pay','orders/xyz/test-checkout','orders/treats/new','shops/1/shopify/checkout']){
      assert.equal((await buyer.post('/api/'+path,{})).status,403);
    }
    assert.equal(t.paystack.transactions.size,0);
  } finally {await t.close();}
});
