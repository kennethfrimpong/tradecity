import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {syncReceipts} from '../src/woo-operations.ts';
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
  assert.equal((await user.post(base+'/request',{host})).status,200);
  assert.equal((await user.post(base+'/request',{host})).status,200);
  assert.equal((await admin.get('/api/admin/enquiries')).body.items.filter((i:any)=>i.label==='WooCommerce · '+host).length,1);
  const visible=async()=> (await user.get('/api/stores')).body.stores.find((s:any)=>s.slot===slot);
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
  assert.equal((await visible()).woo,true);
  assert.equal((await visible()).products[0].price,2000);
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
  assert.equal(await visible(),undefined);
  assert.equal(await refreshShop(a.deps,slot),false);
  assert.equal((await user.get(shop+'/catalog')).status,404);
  assert.equal((await user.get(shop+'/availability')).body.available,false);
});

test('large collections publish atomically, page consistently and bind foreign orders to store currency',async t=>{
  const a=await testApp();t.after(a.close);
  const admin=await a.signIn('admin@example.test',{admin:true}),shopper=await a.signIn('shopper@example.test');
  const slot='world-market',host='market.example.org',secret='b'.repeat(64);
  const manage='/api/admin/woo',path=manage+'/'+slot,base='/api/shops/woo/'+slot;
  await admin.post(manage,{slot,host,name:'World Market'});
  const code=(await admin.post(path+'/code')).body.code;
  assert.equal((await admin.post('/api/shops/woo/pair',{code,host,secret})).status,200);
  let changed=false,wrong=false,ordered=0;
  const lines=[{sku:'wc-245',qty:1}];
  const destination={type:'delivery',country:'GB',postcode:'SW1A 1AA',city:'London',address:'Market Street'};
  const rate='wbs:123_uk_delivery',quote='c'.repeat(64);
  a.deps.wooFetch=async(_,init)=>{
    const data=JSON.parse(String(init?.body));
    if(data.action==='quote'){
      assert.deepEqual(data.destination,destination);
      return Response.json({items:[{...lines[0],price:4300}],currency:wrong?'GHS':'EUR',rate,quote,
        shipping:750,service:'UK delivery',serviceFee:0,total:5050,methods:['bacs']});
    }
    if(data.action==='order'){
      assert.equal(data.currency,'EUR');ordered++;
      return Response.json({order:65,total:5050,method:'bacs',currency:'EUR',state:'on-hold'});
    }
    const n=Number(data.cursor.split(':')[0]);
    const products=Array.from({length:Math.min(48,245-n)},(_,i)=>({
      sku:'wc-'+(n+i+1),name:'Item '+(n+i+1),price:4300,form:'jar',shelf:n+i===244?1:0,
      images:[],specs:'',description:'',eta:'',state:'in'
    }));
    return Response.json({products,currency:'EUR',sandbox:false,next:n+48<245?(n+48)+':0':null,
      revision:changed&&n>0?'b':'a',markets:n?undefined:{base:'DE',countries:{GB:{name:'United Kingdom',state:'optional',postcode:'required',regions:{}}}},
      proof:createHmac('sha256',secret).update('catalog.'+data.challenge).digest('hex')});
  };
  assert.equal((await admin.post(path+'/publish')).status,200);
  const first=(await shopper.get(base+'/catalog')).body;
  assert.equal(first.products.length,48);
  assert.equal(first.products[0].sku,'wc-245');
  assert.equal(first.total,245);
  const all=[...first.products];
  for(let i=48;i<245;i+=48){
    const page=await shopper.get(base+'/catalog?offset='+i+'&generation='+first.generation);
    all.push(...page.body.products);
  }
  assert.equal(all.length,245);
  assert.equal(new Set(all.map(p=>p.sku)).size,245);
  assert.equal((await shopper.get(base+'/delivery')).body.markets.countries.GB.postcode,'required');
  changed=true;
  assert.equal(await refreshShop(a.deps,slot),false);
  assert.equal((await shopper.get(base+'/catalog')).body.generation,first.generation);
  changed=false;
  assert.equal(await refreshShop(a.deps,slot),true);
  assert.equal((await shopper.get(base+'/catalog?offset=48&generation='+first.generation)).status,409);
  wrong=true;
  assert.equal((await shopper.post(base+'/quote',{lines,destination})).status,503);
  wrong=false;
  assert.equal((await shopper.post(base+'/quote',{lines,destination})).body.service,'UK delivery');
  const order={account:shopper.user.id,first:'Sample',last:'Test',phone:'+442071234567',method:'bacs',currency:'EUR',
    attempt:crypto.randomUUID(),lines,destination,total:5050,quote,rate};
  assert.equal((await shopper.post(base+'/order',{...order,currency:'GHS'})).status,409);
  assert.equal((await shopper.post(base+'/order',order)).status,200);
  assert.equal(ordered,1);
  const [entry]=await a.sql`select * from woo_sales where slot=${slot}`;
  assert.equal(entry.state,'pending');
  assert.equal(entry.bps,0);
  assert.ok(!JSON.stringify(entry).includes('Market Street'));
});

test('a verified Woo-only owner can request a location and pair privately without a second vendor account',async t=>{
  const a=await testApp();t.after(a.close);
  const admin=await a.signIn('admin@example.test',{admin:true}),owner=await a.signIn('owner@example.test'),other=await a.signIn('other@example.test');
  const base='/api/shops/woo',host='new.example.org',manage='/api/admin/woo',slot='fresh-store';
  assert.equal((await owner.post(base+'/request',{host})).status,200);
  const [request]=(await admin.get(manage)).body.requests;
  assert.equal(request.host,host);
  const data={requestId:request.id,slot,host,name:'Fresh'};
  assert.equal((await admin.post(manage,{...data,host:'another.example.org'})).status,403);
  assert.equal((await owner.get(base+'/mine')).body.pending.length,1);
  assert.equal((await admin.post(manage,data)).status,200);
  assert.equal((await owner.get(base+'/mine')).body.pending.length,0);
  assert.equal((await owner.get(base+'/mine')).body.shops[0].host,host);
  assert.deepEqual((await other.get(base+'/mine')).body.shops,[]);
  assert.equal((await other.post(base+'/'+slot+'/code')).status,403);
  const code=(await owner.post(base+'/'+slot+'/code')).body.code;
  assert.equal((await owner.post(base+'/pair',{host,secret:'d'.repeat(64),code})).status,200);
  assert.equal((await owner.get(base+'/mine')).body.shops[0].paired,true);
  assert.equal((await owner.get(base+'/'+slot+'/catalog')).status,404);
  assert.equal((await owner.post(manage+'/'+slot+'/publish')).status,403);
  a.deps.wooFetch=async(_url,init)=>{
    const {challenge}=JSON.parse(String(init?.body));
    const proof=createHmac('sha256','d'.repeat(64)).update('catalog.'+challenge).digest('hex');
    return Response.json({currency:'GHS',sandbox:false,proof,checkoutReady:false,products:[
      {sku:'wc-12',price:2000,state:'in',name:'Test',specs:'',description:'',shelf:1,form:'jar',images:[],eta:''}]});
  };
  assert.equal((await admin.post(manage+'/'+slot+'/publish')).status,409);
  assert.equal((await owner.get(base+'/'+slot+'/catalog')).status,404);
});

test('only the operator can manage commissions, block connectors and review signed Woo receipts',async t=>{
  const a=await testApp();t.after(a.close);
  const owner=await a.signIn('owner@example.test',{admin:true}),other=await a.signIn('other@example.test',{admin:true});
  await a.sql`insert into woo_operator(user_id) values (${owner.user.id})`;
  const path='/api/admin/connector',slot='test-shop';
  assert.equal((await other.get(path+'/overview')).status,403);
  assert.equal((await other.get(path+'/download')).status,403);
  assert.equal((await other.post(path+'/release',{version:'legacy',retire:true})).status,403);
  await owner.post('/api/admin/woo',{slot,name:'Store',host:'store.example.org'});
  await a.sql`update woo_connections set published=true,encrypted_key='placeholder',catalog='{}' where slot=${slot}`;
  assert.equal((await owner.post(path+'/rate',{slot,bps:750})).status,200);
  const attempt='e'.repeat(64);
  await a.sql`insert into woo_sales(slot,attempt,placed,currency,method,gross,bps)
    select slot,${attempt},${a.deps.now()},'GHS','cod',13000,commission_bps from woo_connections`;
  await owner.post(path+'/rate',{slot,bps:900});
  const report=async(refunded:number,valid=true)=>{
    const sales=[{attempt,order:1,currency:'GHS',method:'cod',gross:13000,goods:10000,net:Math.max(0,10000-refunded),refunded,state:refunded===13000?'refunded':'paid'}];
    const attestation=createHmac('sha256','key').update('release.nonce.1.2.0.'+JSON.stringify(sales)).digest('hex');
    await syncReceipts(a.deps,slot,'key','nonce',{version:'1.2.0',sales,attestation:valid?attestation:'bad'},[attempt]);
  };
  const fees=async()=>Number((await owner.get(path+'/overview')).body.summary[0].commission);
  await assert.rejects(report(0,false));
  await report(0);await report(0);assert.equal(await fees(),750);
  await report(2000);assert.equal(await fees(),600);
  await report(13000);assert.equal(await fees(),0);
  assert.equal((await owner.post(path+'/isolation',{slot,isolate:true})).status,200);
  assert.equal(await refreshShop(a.deps,slot),false);
  assert.equal((await owner.post('/api/shops/woo/'+slot+'/order',{})).status,409);
  assert.equal((await owner.post(path+'/isolation',{slot,isolate:false})).status,200);
  assert.equal((await owner.post(path+'/release',{version:'legacy',retire:true})).status,200);
  assert.equal((await owner.get('/api/shops/woo/'+slot+'/catalog')).status,404);
  assert.equal((await owner.post('/api/shops/woo/'+slot+'/order',{})).status,409);
  assert.equal((await owner.post(path+'/release',{version:'1.2.0',retire:true})).status,200);
  assert.equal((await owner.get(path+'/download')).status,403);
  const lead={kind:'store',slot:'galleria-baobab-florist',label:'Shoe salon',brand:'Studio Seven'};
  assert.equal((await owner.post('/api/shops/showroom-request',{...lead,slot:'galleria-example'})).status,403);
  assert.equal((await owner.post('/api/shops/showroom-request',lead)).status,200);
  assert.equal((await owner.get('/api/admin/enquiries')).body.items[0].brand,lead.brand);
});
