import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {testApp} from './helpers.ts';
import {publicAddress,refreshDue,refreshShop} from '../src/woo.ts';

test('only public IPv4 addresses are eligible for merchant DNS pinning',()=>{
  for(const ip of ['::1','0.0.0.0','127.0.0.1','10.0.16.1','169.254.169.254','172.20.1.2','192.168.1.1','100.70.1.1','224.0.0.2'])
    assert.equal(publicAddress(ip),false);
  assert.equal(publicAddress('8.8.8.8'),true);
});
test('approved shop pairing, catalog lifecycle, signed changes, checkout and revocation',async t=>{
  const a=await testApp();t.after(a.close);
  const admin=await a.signIn('owner@example.test',{admin:true}),user=await a.signIn('shopper@example.test');
  const base='/api/shops/woo',manage='/api/admin/woo',slot='sample-shop',path=manage+'/'+slot,shop=base+'/'+slot;
  const host='store.example.org',secret='a'.repeat(64),setup={host,slot,name:'Sample'};
  assert.equal((await user.post(manage,setup)).status,403);
  assert.equal((await admin.post(manage,{...setup,host:'https://example.org/'})).status,400);
  assert.equal((await admin.post(manage,setup)).status,200);
  assert.equal((await user.post(shop+'/code')).status,403);
  const first=(await admin.post(path+'/code')).body.code;
  a.advance(601000);
  assert.equal((await user.post(base+'/pair',{host,secret,code:first})).status,403);
  const code=(await admin.post(path+'/code')).body.code;
  assert.equal((await user.post(base+'/pair',{host:'other.example.org',secret,code})).status,403);
  const pair=()=>user.post(base+'/pair',{host,secret,code});
  assert.deepEqual((await Promise.all([pair(),pair()])).map(r=>r.status).sort(),[200,403]);
  const [stored]=await a.sql`select * from woo_connections`;
  assert.ok(stored.encrypted_key&&!JSON.stringify(stored).includes(secret)&&!stored.code_hash);
  assert.equal((await user.get(shop+'/catalog')).status,404);
  let stock='low',fail=false,count=0;
  const sign=(msg:string)=>createHmac('sha256',secret).update(msg).digest('hex');
  a.deps.wooFetch=async(url,init)=>{
    assert.equal(url,'https://store.example.org/wp-json/tradecity/v2/checkout');
    const h=new Headers(init?.headers),body=String(init?.body);
    assert.equal(h.get('x-tc-signature'),sign(h.get('x-tc-time')+'.'+body));
    const data=JSON.parse(body);
    if(data.action==='quote')return Response.json({currency:'GHS',rate:'flat_rate:1',shipping:1000,serviceFee:0,total:3000,methods:['cod'],
      quote:'b'.repeat(64),items:[{sku:'wc-12',qty:1,price:2000,eta:'One week'}]});
    count++;
    if(fail)throw new Error('offline');
    return Response.json({currency:'GHS',sandbox:false,proof:sign('catalog.'+data.challenge),products:[{sku:'wc-12',price:2000,state:stock,name:'Test',specs:'Blue',description:'',
      shelf:1,form:'jar',images:['https://external.example.org/photo.jpg','https://store.example.org/wp-content/uploads/12/photo.webp'],eta:''}]});
  };
  assert.equal((await admin.post(path+'/publish')).status,200);
  const get=async()=> (await user.get(shop+'/catalog')).body;
  assert.equal((await get()).products[0].images.length,1);
  const quote=await user.post(shop+'/quote',{lines:[{sku:'wc-12',qty:1}],destination:{type:'delivery',city:'Accra',region:'AA',address:'Sample'}});
  assert.equal(quote.body.items[0].eta,'One week');
  stock='out';
  const when=String(Math.floor(a.deps.now().getTime()/1000)),msg={slot,event:'e'.repeat(32)};
  const headers={'x-tc-time':when,'x-tc-signature':sign('event.'+when+'.'+JSON.stringify(msg))};
  assert.equal((await user.post(base+'/event',{...msg,slot:'other-shop'},headers)).status,403);
  assert.equal((await user.post(base+'/event',msg,headers)).status,200);
  for(let i=0;i<20&&(await get()).products[0].state!=='out';i++)await new Promise(r=>setTimeout(r,10));
  assert.equal((await get()).products[0].state,'out');
  await user.post(base+'/event',msg,headers);
  assert.equal(count,2);
  fail=true;a.advance(920000);await refreshDue(a.deps);
  assert.equal((await get()).stale,true);
  assert.equal((await user.post(base+'/event',msg,headers)).status,403);
  fail=false;stock='in';a.advance(61000);await refreshDue(a.deps);
  assert.equal((await get()).products[0].state,'in');
  assert.equal((await admin.post(path+'/revoke')).status,200);
  assert.equal(await refreshShop(a.deps,slot),false);
  assert.equal((await user.get(shop+'/catalog')).status,404);
  assert.equal((await user.get(shop+'/availability')).body.available,false);
});
