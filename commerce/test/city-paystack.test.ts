import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {testApp} from './helpers.ts';

test('Paystack city quotes lock GHS, verify the owner and grant each payment once',async t=>{
  process.env.BOUTIQUE_ROOM_KEY='local-test-only-rooms-for-paystack-123456';
  process.env.CITY_PAYSTACK='test';
  const app=await testApp();
  try{
    const host=await app.signIn('buyer@example.test'),other=await app.signIn('other@example.test');
    t.mock.method(globalThis,'fetch',async()=>Response.json({base_code:'USD',result:'success',
      time_last_update_unix:Math.floor(app.deps.now().getTime()/1000),rates:{GHS:12.345}}));
    const quote=(product:string)=>host.post('/api/cities/quote',{product});
    const start=(id:string)=>host.post('/api/cities/paystack',{id,adult:true});
    const event=async (reference:string,event:string)=>{
      const body=JSON.stringify({event,data:{reference,currency:'GHS',amount:app.paystack.transactions.get(reference)?.amount}});
      return app.app.request('/api/webhooks/paystack',{method:'POST',body,headers:{
        'x-paystack-signature':createHmac('sha512','sk_test_tradecity').update(body).digest('hex')}});
    };
    const first=await quote('private-city');
    assert.equal(first.status,200,JSON.stringify(first.body));
    app.advance(601000);
    assert.equal((await start(first.body.id)).status,409);
    for(const product of ['private-city','clubhouse']){
      const {id,ghs}= (await quote(product)).body;
      const ref='ps-'+id;
      assert.equal(ghs,Math.round((product==='clubhouse'?999:399)*12.345));
      assert.equal((await other.post('/api/cities/paystack',{id,adult:true})).status,409);
      assert.equal((await start(id)).status,201);
      assert.equal((await start(id)).status,409);
      const payment=app.paystack.transactions.get(ref)!;
      assert.equal(payment.amount,ghs);assert.equal(payment.currency,'GHS');
      const check='/api/cities/me?checkout='+id;
      assert.equal((await other.get(check)).body.checkout,'unknown');
      assert.equal((await host.get(check)).body.checkout,'pending');
      for(const terminal of ['abandoned','failed','reversed'] as const){
        payment.status=terminal;
        assert.equal((await host.get(check)).body.checkout,terminal);
      }
      app.paystack.pay(ref);
      payment.amount++;
      const read=()=>host.get('/api/cities/me?checkout='+id);
      assert.equal((await read()).status,409);
      payment.amount--;
      assert.equal((await event(ref,'charge.success')).status,200);
      assert.equal((await event(ref,'charge.success')).status,200);
      const state=(await read()).body;
      assert.equal(state.checkout,'paid');
      if(product==='private-city'){
        assert.equal(state.passes.length,1);
        const data={kind:product,pass:state.passes[0].id,settings:{hour:8,meetingSpot:'garden-pavilion'}};
        assert.equal((await host.post('/api/cities',data)).status,201);
        assert.equal((await host.post('/api/cities',data)).status,409);
      }else assert.equal(+new Date(state.clubhouse.through)-app.deps.now().getTime(),30*86400000);
      await event(ref,'refund.processed');
      await event(ref,'charge.success');
      assert.equal((await read()).body.checkout,'refunded');
      assert.equal((await read()).body.clubhouse.active,false);
    }
  }finally{await app.close();}
});
