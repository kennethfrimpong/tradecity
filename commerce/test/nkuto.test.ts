import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac,randomUUID} from 'node:crypto';
import {testApp} from './helpers.ts';
import {loadConfig} from '../src/config.ts';

const env={NKUTO_CHECKOUT_SANDBOX:'on',NKUTO_CHECKOUT_SECRET:'sandbox-only'.repeat(5),
  NKUTO_CHECKOUT_URL:'http://127.0.0.1:8000/wp-json/tc-haven/v1/checkout'};
const base='/api/nkuto/',quote=base+'quote',submit=base+'order';
const item={sku:'big-jar-500g',qty:2};
const cart={lines:[item],destination:{type:'delivery',region:'BE',city:'Techiman',address:'1 Market Road'}};
const prices={items:[{...item,price:4500}],currency:'GHS',rate:'flat_rate:1',shipping:1500,serviceFee:0,total:10500,
  methods:['cheque'],quote:'b'.repeat(64)};
const order={...cart,first:'Example',last:'Shopper',phone:'0200000000',attempt:randomUUID(),
  rate:prices.rate,total:prices.total,quote:prices.quote,method:'cheque'};

test('Haven rejects incomplete settings, remote test targets and live endpoints in development',()=>{
  const key={KEY_ENCRYPTION_KEY:Buffer.alloc(32,2).toString('base64')};
  assert.equal(loadConfig(key).nkuto,undefined);
  for(const other of [{NKUTO_CHECKOUT_SECRET:'short'},{NKUTO_CHECKOUT_URL:'https://example.test/'},
    {NKUTO_CHECKOUT_URL:'https://nkutohaven.com/wp-json/tc-haven/v1/checkout',NKUTO_CHECKOUT_SANDBOX:'off'}])
    assert.throws(()=>loadConfig({...key,...env,...other}),/connector/);
});

test('Haven validates the account, delivery fields and cart before contacting WooCommerce',async t=>{
  const a=await testApp(env);t.after(a.close);
  let hits=0;
  a.deps.nkutoFetch=async()=>{hits++;return Response.json(prices)};
  assert.equal((await a.person().post(quote,cart)).status,401);
  const shopper=await a.signIn('shopper@example.test');
  assert.equal((await shopper.get(base+'availability')).body.sandbox,true);
  for(const invalid of [{...cart,lines:[item,item]},{...cart,lines:[{...item,qty:21}]},
    {...cart,lines:[{...item,sku:'unknown'}]},{...cart,price:0},{...cart,destination:{type:'pickup',city:'Accra'}}])
    assert.equal((await shopper.post(quote,invalid)).status,400);
  const valid={...order,account:shopper.user.id};
  assert.equal((await shopper.post(submit,{...valid,account:valid.account+1})).status,409);
  for(const invalid of [{...valid,email:'other@example.test'},{...valid,method:'cod'},{...valid,phone:'1234'}])
    assert.equal((await shopper.post(submit,invalid)).status,400);
  assert.equal(hits,0);
});

test('Haven signs requests, rejects incorrect totals and retries with the same merchant key',async t=>{
  const a=await testApp(env);t.after(a.close);
  const shopper=await a.signIn('shopper@example.test');
  const valid={...order,account:shopper.user.id};
  const requests:Request[]=[];
  let reply=Response.json(prices);
  a.deps.nkutoFetch=async(url,init)=>{requests.push(new Request(url,init));return reply.clone()};
  assert.deepEqual((await shopper.post(quote,cart)).body,prices);
  reply=Response.json({...prices,serviceFee:205,total:10705});
  assert.equal((await shopper.post(quote,cart)).body.total,10705);
  for(const bad of [{serviceFee:1},{total:1},{currency:'USD'},{items:[]},{rate:'local_pickup:9'},{methods:['cod']}]){
    reply=Response.json({...prices,...bad});
    assert.equal((await shopper.post(quote,cart)).status,503);
  }
  reply=Response.json({code:'changed'},{status:409});
  assert.equal((await shopper.post(submit,valid)).body.error,'changed');
  reply=new Response('No connection',{status:502});
  assert.equal((await shopper.post(submit,valid)).status,503);
  const receipt={order:51,currency:'GHS',method:'cheque',state:'on-hold',total:10500};
  reply=Response.json({...receipt,total:1});
  assert.equal((await shopper.post(submit,valid)).status,503);
  reply=Response.json({...receipt,email:'private@example.test'});
  assert.deepEqual((await shopper.post(submit,valid)).body,receipt);
  const attempts=new Set();
  for(const request of requests){
    assert.equal(request.url,env.NKUTO_CHECKOUT_URL);
    assert.equal(request.redirect,'error');
    const raw=await request.text(),body=JSON.parse(raw);
    const mac=createHmac('sha256',env.NKUTO_CHECKOUT_SECRET).update(request.headers.get('x-tc-time')+'.'+raw).digest('hex');
    assert.equal(request.headers.get('x-tc-signature'),mac);
    assert.equal(body.account,undefined);
    if(body.action==='quote'){assert.equal(body.email,undefined);continue;}
    assert.equal(body.email,'shopper@example.test');
    assert.notEqual(body.attempt,order.attempt);
    attempts.add(body.attempt);
  }
  assert.equal(attempts.size,1);
  assert.ok(!JSON.stringify(a.logs).includes(cart.destination.address));
});

test('Paystack attempts belong to one account and only pending receipts expose an access code',async t=>{
  const a=await testApp(env);t.after(a.close);
  const shopper=await a.signIn('customer@example.test'),second=await a.signIn('second@example.test');
  // Exercise the live contract only against an in-process response fixture.
  a.deps.config.nkuto!.sandbox=false;
  const attempts:string[]=[];
  const card={order:75,method:'paystack',currency:'GHS',total:10500,state:'pending',accessCode:'demoaccess123'};
  let response:unknown=card;
  a.deps.nkutoFetch=async(url,init)=>{
    const body=JSON.parse(String(init?.body));
    attempts.push(body.attempt);
    if(body.action==='status')assert.deepEqual(Object.keys(body).sort(),['action','attempt']);
    return Response.json(response);
  };
  const ref={attempt:order.attempt};
  const path=base+'status';
  const submitOrder={...order,account:shopper.user.id,method:'paystack'};
  assert.deepEqual((await shopper.post(submit,submitOrder)).body,card);
  assert.deepEqual((await shopper.post(path,ref)).body,card);
  await second.post(path,ref);
  assert.equal(attempts[0],attempts[1]);
  assert.notEqual(attempts[0],attempts[2]);
  assert.equal((await shopper.post(path,{...ref,order:75})).status,400);
  for(const invalid of [{state:'processing'},{state:'on-hold',accessCode:undefined},{accessCode:undefined},{total:-1}]){
    response={...card,...invalid};
    assert.equal((await shopper.post(path,ref)).status,503);
  }
  response={...card,state:'processing',accessCode:undefined};
  assert.equal((await shopper.post(path,ref)).body.state,'processing');
});
