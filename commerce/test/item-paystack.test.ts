import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHmac} from 'node:crypto';
import {testApp} from './helpers.ts';
import catalog from '../src/boutique-catalog.json' with {type:'json'};

test('only eligible items get locked quotes, resumable payments and refundable account grants',async t=>{
  const db=await testApp();
  const prior=process.env.ITEM_PAYSTACK;
  t.after(async()=>{if(prior===undefined)delete process.env.ITEM_PAYSTACK;else process.env.ITEM_PAYSTACK=prior;await db.close();});
  const buyer=await db.signIn('buyer@example.test'),other=await db.signIn('other@example.test');
  const admin=await db.signIn('studio@example.test',{admin:true});
  const report=async()=>(await admin.get('/api/admin/digital-sales')).body;
  assert.equal((await buyer.get('/api/admin/digital-sales')).status,403);
  const route='/api/boutique',price=(item:string)=>buyer.post(route+'/price',{item});
  const pay=(id:string)=>buyer.post(route+'/pay',{id,adult:true});
  const check=(id:string)=>buyer.post(route+'/payment',{id});
  const state=async()=>(await buyer.get(route)).body;
  const secret='sk_live_fake_for_local_stub_only';
  const event=(id:string,type:string,amount=db.paystack.transactions.get('item-'+id)?.amount,key?:string)=>{
    const body=JSON.stringify({event:type,data:{reference:'item-'+id,amount:String(amount),currency:'GHS',refund_reference:key}});
    return db.app.request('/api/webhooks/paystack',{method:'POST',body,headers:{
      'x-paystack-signature':createHmac('sha512',secret).update(body).digest('hex')}});
  };
  t.mock.method(globalThis,'fetch',async()=>Response.json({base_code:'USD',result:'success',
    time_last_update_unix:Math.floor(db.deps.now().getTime()/1000),rates:{GHS:12.345}}));
  process.env.ITEM_PAYSTACK='live';
  assert.equal((await state()).sales,false);
  Object.assign(db.deps.config,{production:true,publicOrigin:'https://local.test',paystackSecretKey:secret});
  delete process.env.ITEM_PAYSTACK;
  assert.equal((await price('street-scooter')).status,503);
  process.env.ITEM_PAYSTACK='live';
  assert.equal((await state()).sales,true);
  assert.equal((await price('kaba-coral')).status,404);
  assert.equal((await price('koko-beagle')).status,404);
  const stale=await price('street-bicycle');
  db.advance(601000);
  assert.equal((await pay(stale.body.id)).status,409);
  const products=catalog.filter(i=>['pet','vehicle'].includes(i.kind)&&!i.retired);
  assert.equal(products.length,7);
  for(const item of products){
    const quote=await price(item.id),{id,ghs}=quote.body;
    assert.equal(quote.status,200,JSON.stringify(quote.body));
    assert.equal(ghs,Math.round(item.usdCents*12.345));
    const second=await price(item.id);
    assert.equal((await other.post(route+'/pay',{id,adult:true})).status,409);
    assert.equal((await pay(id)).status,201);
    assert.equal((await pay(second.body.id)).status,409);
    assert.equal((await price(item.id)).body.pending,id);
    assert.equal((await other.post(route+'/payment',{id})).status,404);
    assert.equal((await check(id)).body.status,'pending');
    assert.equal((await state()).owned.length,0);
    const ref='item-'+id,txn=db.paystack.transactions.get(ref)!;
    db.paystack.pay(ref);
    txn.amount++;
    assert.equal((await check(id)).status,409);
    txn.amount--;
    delete process.env.ITEM_PAYSTACK;
    assert.equal((await event(id,'charge.success')).status,200);
    assert.equal((await event(id,'charge.success')).status,200);
    const receipt=(await check(id)).body;
    assert.equal(receipt.status,'paid');
    const summary=(await report()).rows.find((r:any)=>r.product===item.name);
    assert.equal(summary.gross,ghs);
    assert.equal(summary.paid,1);
    assert.equal(receipt.accessCode,undefined);
    assert.deepEqual((await state()).owned,[item.id]);
    assert.equal((await state()).pending.length,0);
    if(item.kind==='pet')assert.equal((await buyer.put(route+'/equip/pet',{item:item.id})).status,200);
    else assert.equal((await buyer.get(route+'/garage')).body.vehicles.length,1);
    if(item.kind==='vehicle'){
      await event(id,'refund.processed',1,'first');
      await event(id,'refund.processed',1,'first');
      assert.equal((await report()).rows.find((row:any)=>row.product===item.name).gross,ghs-1);
      assert.deepEqual((await state()).owned,[item.id]);
      await event(id,'refund.processed',ghs-1,'second');
    }else{
      await event(id,'refund.processed',1);
      assert.equal((await report()).rows.find((row:any)=>row.product===item.name).review,1);
      assert.deepEqual((await state()).owned,[item.id]);
      assert.equal((await event(id,'refund.processed')).status,200);
    }
    assert.equal((await event(id,'charge.success')).status,200);
    assert.equal((await check(id)).body.status,'refunded');
    assert.equal((await state()).owned.length,0);
    assert.equal((await state()).equipped.pet,undefined);
    assert.equal((await buyer.get(route+'/garage')).body.vehicles.length,0);
    process.env.ITEM_PAYSTACK='live';
  }
  assert.ok((await report()).rows.every((r:any)=>r.refunded===1&&r.gross===0&&r.paid===0));
  db.advance(3600001);
  const {id}=(await price('street-scooter')).body;
  assert.equal((await pay(id)).status,201);
  await event(id,'refund.processed');
  db.paystack.pay('item-'+id);
  await event(id,'charge.success');
  assert.equal((await check(id)).body.status,'refunded');
  assert.deepEqual((await state()).owned,[]);
});
