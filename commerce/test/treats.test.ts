import {test} from 'node:test';
import assert from 'node:assert/strict';
import {testApp} from './helpers.ts';
import {diningFixture} from '../scripts/dining-fixture.ts';

for(const preview of [true,false])test('Treat a friend, restaurant privacy and fulfilment, preview='+preview,async()=>{
  const t=await testApp(preview?{TRADECITY_PREVIEW:'on',PAYSTACK_BASE_URL:'http://standin:8788',PAYSTACK_SECRET_KEY:'sk_test_tradecity_preview'}:{});
  try{
    const login=async(name:string)=>{
      if(!preview)return t.signIn(name+'@food.test');
      const p=t.person(),{user}=(await p.post('/api/auth/guest')).body;
      return Object.assign(p,{user});
    };
    const [a,b,c,k]=[await login('payer'),await login('friend'),await login('other'),await login('owner')];
    await t.sql.begin(tx=>diningFixture(tx,k.user.id));
    assert.deepEqual((await a.get('/api/stores')).body.stores,[]);
    t.deps.config.openingSoon.delete('ama');
    const [s]=(await a.get('/api/stores')).body.stores;
    const p=s.products.find((x:{name:string})=>x.name==='Waakye Silver Pack');
    const z=s.delivery.zones.find((x:{fee:number})=>x.fee===700);
    const cart={vendorId:s.vendorId,items:[{productId:p.id,qty:1}]};
    const base='/api/orders/treats/';
    t.deps.config.openingSoon.add('ama');
    assert.equal((await a.post(base+'new',cart)).status,409);
    t.deps.config.openingSoon.delete('ama');
    const r=await a.post(base+'new',cart);
    assert.equal(r.status,201,JSON.stringify([r.body,t.logs]));
    const {token,id}=r.body.treat;
    const data={token,fulfilment:'delivery',contactPhone:'0245556666',address:'Private Lane 12',zoneId:z.id};
    const check={treatId:id,expectedTotal:4300};
    assert.equal((await a.post('/api/orders',check)).status,404);
    assert.equal((await a.post(base+'accept',data)).status,403);
    assert.equal((await b.post(base+'accept',data)).status,200);
    assert.equal((await c.post(base+'accept',data)).status,404);
    assert.equal((await c.post(base+'view',{token})).status,404);
    assert.equal((await b.post('/api/orders',check)).status,404);
    const current=(await a.get(base+'current')).body.treat;
    assert.equal(current.fee,700);
    assert.equal(current.token,null);
    assert.equal(current.matchCode,(await b.post(base+'view',{token})).body.matchCode);
    assert.equal((await a.post('/api/orders',{...check,expectedTotal:3600})).status,409);
    const result=await a.post('/api/orders',check);
    assert.equal(result.status,201,JSON.stringify([result.body,t.logs]));
    const path='/api/orders/'+result.body.code;
    assert.equal((await a.post('/api/orders',check)).status,404);
    assert.equal((await c.get(path)).status,404);
    const queue='/api/vendor/'+s.vendorId+'/orders';
    assert.equal((await k.get(queue)).body.orders.length,0);
    if(preview)assert.equal((await a.post(path+'/test-checkout')).status,200);
    else t.paystack.pay([...t.paystack.transactions.keys()][0]);
    const order=(await a.post(path+'/verify')).body.order;
    assert.equal(order.status,'paid');
    for(const view of [order,(await a.get(path)).body.order]){
      assert.equal(view.address,null);assert.equal(view.contactPhone,null);assert.equal(view.zone,null);
    }
    const ticket=queue+'/'+order.code;
    assert.equal((await k.get(ticket)).body.order.address,preview?'12 Sample Street':data.address);
    assert.equal((await a.get(ticket)).status,403);
    if(preview){
      assert.equal((await c.get('/api/admin/test-kitchen')).status,403);
      await t.sql`update users set is_admin=true where id=${k.user.id}`;
      assert.equal((await k.get('/api/admin/test-kitchen')).body.orders[0].code,order.code);
    }
    for(const to of ['accepted','out_for_delivery','completed']){
      assert.equal((await k.post(ticket+'/status',{to})).status,200);
      assert.equal((await b.post(base+'view',{token})).body.status,to);
    }
    const next=(await a.post(base+'new',cart)).body.treat;
    assert.equal((await c.post(base+'cancel',{id:next.id})).status,404);
    assert.equal((await a.post(base+'cancel',{id:next.id})).status,200);
    assert.equal((await b.post(base+'accept',{...data,token:next.token})).status,404);
    const last=(await a.post(base+'new',cart)).body.treat;
    t.advance(21*60000);
    assert.equal((await b.post(base+'accept',{...data,token:last.token})).status,404);
  }finally{await t.close();}
});
