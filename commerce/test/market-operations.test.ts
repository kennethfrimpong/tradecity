import { test } from 'node:test';
import assert from 'node:assert/strict';
import { testApp } from './helpers.ts';

test('review creates a single private draft for the applicant, never the contact address',async()=>{
  const t=await testApp({VENDOR_APPLICATIONS:'on'});
  try{
    const admin=await t.signIn('admin@example.test',{admin:true});
    const owner=await t.signIn('owner@example.test'),other=await t.signIn('contact@example.test');
    const application={businessName:'Pear Studio',contactEmail:'contact@example.test'};
    const a=await owner.post('/api/applications',application);
    assert.equal(a.status,201);
    assert.equal((await owner.post('/api/applications',application)).status,409);
    assert.equal((await other.get('/api/applications/mine')).body.latest,null);
    const path='/api/admin/applications/'+a.body.id;
    assert.equal((await other.patch(path,{status:'approved'})).status,403);
    const approved=await admin.patch(path,{status:'approved'});
    assert.equal(approved.status,200,JSON.stringify(t.logs));
    const id=approved.body.vendorId;
    assert.equal((await admin.patch(path,{status:'approved'})).status,409);
    assert.equal((await owner.get('/api/applications/mine')).body.latest.vendor,id);
    assert.equal((await owner.get('/api/auth/me')).body.vendors[0].id,id);
    assert.equal((await other.get('/api/vendor/'+id+'/insights')).status,403);
    assert.equal((await owner.get('/api/vendor/'+id+'/orders?fulfilment=delivery&offset=0')).status,200);
    assert.equal((await owner.get('/api/vendor/'+id+'/orders?offset=-1')).status,400);
    assert.equal((await admin.patch('/api/admin/vendors/'+id,{status:'live'})).status,409);
    assert.deepEqual((await t.person().get('/api/stores')).body.stores,[]);
  }finally{await t.close();}
});

test('live local storefronts take precedence and a change of tenant never transfers analytics',async()=>{
  const t=await testApp();
  try{
    const admin=await t.signIn('admin@example.test',{admin:true}),guest=t.person();
    const owner=await t.signIn('owner@example.test'),headers={'x-tradecity-country':'GH'};
    const make=async(name:string,market?:string)=>admin.post('/api/admin/vendors',{
      businessName:name,displayName:name,slot:'produce-mat',market,commissionBps:500,feeBearer:'vendor',owner:'owner@example.test'});
    const global=await make('Global'),local=await make('Ghana','GH');
    assert.equal(global.status,201);
    assert.equal(local.status,201,JSON.stringify(local.body));
    assert.equal((await make('Second','GH')).status,409);
    await t.sql`update vendors set status='live'`;
    const stores=async (h={})=>(await guest.call('GET','/api/stores',undefined,h)).body.stores.map((v:any)=>v.name);
    assert.deepEqual(await stores(),['Global']);
    assert.deepEqual(await stores(headers),['Ghana']);
    for (const country of ['GH','US','NG']) {
      const response = await guest.call('GET','/api/stores',undefined,{'x-tradecity-country':country});
      assert.equal(response.body.stores[0].currency,'GHS');
    }
    const [item,foreign]=await t.sql`insert into products(vendor_id,name,price_pesewas)
      values(${local.body.id},'Pear',400),(${global.body.id},'Lime',500) returning id`;
    const visit={session:crypto.randomUUID(),events:[
      {kind:'basket_add',entity:'produce-mat',vendorId:local.body.id,productId:item.id},
      {kind:'product_view',entity:'produce-mat',vendorId:local.body.id,productId:item.id},
      {kind:'product_view',entity:'produce-mat',vendorId:local.body.id,productId:foreign.id},
      {kind:'checkout_start',entity:'produce-mat',vendorId:global.body.id}]};
    for(let i=0;i<2;i++)assert.equal((await guest.post('/api/engagement',visit,headers)).status,204);
    await guest.post('/api/engagement',{session:crypto.randomUUID(),events:[
      {kind:'counter_open',entity:'produce-mat'},{kind:'checkout_start',entity:'produce-mat'}]},headers);
    await guest.post('/api/engagement',{session:crypto.randomUUID(),events:[{kind:'counter_open',entity:'produce-mat'}]},headers);
    assert.equal((await admin.patch('/api/admin/vendors/'+local.body.id,{status:'paused'})).status,200);
    assert.deepEqual(await stores(headers),['Global']);
    const report=async(id:number)=>(await owner.get('/api/vendor/'+id+'/insights?days=30')).body.traffic;
    assert.deepEqual(await report(local.body.id),{visits:0,opened:2,baskets:1,checkouts:1,opened_to_checkout:1});
    assert.equal((await report(global.body.id)).checkouts,0);
    const activity=(await owner.get('/api/vendor/'+local.body.id+'/insights')).body;
    assert.deepEqual(activity.products,[{name:'Pear',views:1,baskets:1,units:0}]);
    const stats=(await admin.get('/api/admin/engagement')).body;
    assert.deepEqual(stats.merchants,[{id:local.body.id,country:'GH',visits:0,counters:2}]);
    assert.equal((await admin.patch('/api/admin/vendors/'+local.body.id,{market:'GH',slot:'ama'})).status,400);
  }finally{await t.close();}
});

test('ad delivery and impression intake agree at both UTC boundaries',async()=>{
  const t=await testApp();
  try{
    const admin=await t.signIn('admin@example.test',{admin:true}),guest=t.person();
    const id='east-junction-roof', path='/api/admin/ad-placements/'+id;
    const iso=(ms:number)=>new Date(t.deps.now().getTime()+ms).toISOString();
    const body={enabled:true,revision:0,palette:'forest',headline:'Shop',byline:'',startsAt:iso(1000),endsAt:iso(2000)};
    assert.equal((await admin.put(path,{...body,endsAt:body.startsAt})).status,400);
    assert.equal((await admin.put(path,body)).status,200);
    const check=async(enabled:boolean,delay:number|null)=>{
      const response=await guest.get('/api/ad-placements');
      assert.equal(response.body.nextChangeMs,delay);
      const row=response.body.placements.find((p:any)=>p.id===id);
      assert.equal(row.enabled,enabled);
      if(!enabled)assert.equal(row.headline,'');
      await guest.post('/api/engagement',{session:crypto.randomUUID(),events:[{kind:'ad_impression',entity:id,revision:1}]});
    };
    await check(false,1000); t.advance(1000); await check(true,1000); t.advance(1000); await check(false,null);
    assert.equal((await t.sql`select * from engagement_events`).length,1);
  }finally{await t.close();}
});
