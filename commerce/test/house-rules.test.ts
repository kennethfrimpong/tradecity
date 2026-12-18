import assert from 'node:assert/strict';
import {it} from 'node:test';
import {testApp} from './helpers.ts';

it('only paid members can save and import, and shared rules copy independently',async()=>{
  const before=process.env.CITY_PAYSTACK;
  process.env.CITY_PAYSTACK="test";
  const old=process.env.BOUTIQUE_ROOM_KEY;
  process.env.BOUTIQUE_ROOM_KEY='T'.repeat(36);
  const ctx=await testApp();
  try{
    const base='/api/house-rules/',a=await ctx.signIn('host@example.com'),b=await ctx.signIn('guest@example.com');
    const settings={region:'NG',side:true,back:false,bank:false,stars:true};
    const setup={name:'Friday night',settings};
    assert.equal((await ctx.person().get(base+'mine')).status,401);
    assert.equal((await a.post(base+'save',setup)).status,403);
    const pay=async(id:number)=>ctx.sql`insert into xsolla_payments
      (transaction_id,user_id,product,subscription_id,paid_at,paid_through,paystack_test)
      values(${'pass'+id},${id},'clubhouse',${'sub'+id},now(),now()+interval '30 minutes',true)`;
    await pay(a.user.id);
    const saved=await a.post(base+'save',setup);
    assert.equal(saved.status,201,JSON.stringify(saved.body));
    const code=saved.body.code;
    assert.match(code,/^[A-F0-9]{12}$/);
    assert.equal((await a.post(base+'save',setup)).status,409);
    assert.equal((await b.post(base+'save',{code})).status,403);
    await pay(b.user.id);
    assert.equal((await b.post(base+'select',{code})).status,404);
    const copy=await b.post(base+'save',{code:code.toLowerCase()});
    assert.equal(copy.status,201);
    assert.notEqual(copy.body.code,code);
    assert.deepEqual(copy.body.settings,settings);
    const ticket=await a.post(base+'select',{code});
    assert.equal(ticket.status,200,JSON.stringify(ticket.body));
    assert.deepEqual(ticket.body.preset,{name:setup.name,...settings});
    assert.ok(ticket.body.token.length<=430);
    assert.equal((await a.post(base+'remove',{code})).status,200);
    assert.equal((await b.post(base+'save',{code})).status,404);
    assert.equal((await b.get(base+'mine')).body.presets.length,1);
    await ctx.sql`update xsolla_payments set refunded_at=now() where user_id=${b.user.id}`;
    assert.equal((await b.post(base+'select',{code:copy.body.code})).status,403);
    ctx.advance(31*60000);
    assert.equal((await a.get(base+'mine')).status,403);
  }finally{
    await ctx.close();
    if(before===undefined)delete process.env.CITY_PAYSTACK;else process.env.CITY_PAYSTACK=before;
    if(old===undefined)delete process.env.BOUTIQUE_ROOM_KEY;else process.env.BOUTIQUE_ROOM_KEY=old;
  }
});
