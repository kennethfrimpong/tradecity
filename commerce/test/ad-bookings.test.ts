import {test} from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {testApp} from './helpers.ts';

const preview={LEGACY_STUDIO_DEMO:'on',TRADECITY_PREVIEW:'on',TRADECITY_PREVIEW_EMAIL_ACCOUNTS:'on',
  PUBLIC_ORIGIN:'https://isolated.example.test', PAYSTACK_BASE_URL:'http://standin:8788',
  PAYSTACK_SECRET_KEY:'sk_test_tradecity_preview',EMAIL_DRIVER:'smtp',SMTP_URL:'smtp://example.test'};
const placement='ludo-yard-red',day=86400000;
const adminPath='/api/admin/bookings';
const rate=adminPath+'/rates/'+placement;
async function setup(){
  const t=await testApp(preview);
  const admin=await t.signIn('admin@example.com',{admin:true}),owner=await t.signIn('brand@example.com');
  const staff=await t.signIn('staff@example.com');
  const [store]=await t.sql`insert into vendors(slug,business_name,display_name,status,slot_id)
    values('pearl','Pearl','Pearl','live','produce-mat') returning id`;
  await t.sql`insert into vendor_members (vendor_id,user_id,role)
    values(${store.id},${owner.user.id},'owner'),(${store.id},${staff.user.id},'staff')`;
  const path='/api/vendor/'+store.id+'/bookings';
  const date=(days:number)=>new Date(+t.deps.now()+days*day).toISOString().slice(0,10);
  const body={placement,start:date(3),days:2,country:'GH',expectedAmount:2000,headline:'Pearl',byline:'Visit us',palette:'forest'};
  return {t,admin,owner,staff,path,body,date};
}
test('booking checkout is not installed outside the isolated preview',async()=>{
  const t=await testApp();
  try{
    const admin=await t.signIn('admin@example.com',{admin:true});
    assert.equal((await admin.get(adminPath)).status,404);
    assert.equal((await admin.post('/api/vendor/1/bookings/1/test-pay')).status,404);
  }finally{await t.close();}
});

test('review, verified test billing, targeted delivery, artwork and session reporting',async()=>{
  const {t,admin,owner,staff,path,body}=await setup();
  try{
    const guest=t.person(),gh={'x-tradecity-country':'GH'};
    const board=async(headers={})=>(await guest.call('GET','/api/ad-placements',undefined,headers))
      .body.placements.find((p:any)=>p.id===placement);
    assert.equal((await guest.get(path)).status,401);
    assert.equal((await staff.post(path,body)).status,403);
    assert.equal((await owner.put(rate,{rate:1})).status,403);
    assert.equal((await owner.post(path,body)).status,409);
    assert.equal((await admin.put(rate,{rate:1000})).status,200);
    assert.equal((await owner.post(path,{...body,expectedAmount:1})).status,409);
    const art=new FormData();
    art.set('creative',JSON.stringify(body));
    const png=await sharp({create:{width:80,height:80,channels:3,background:'blue'}}).png().toBuffer();
    art.set('image',new File([new Uint8Array(png)],'art.png',{type:'image/png'}));
    const response=await owner.post(path,art);
    assert.equal(response.status,201,JSON.stringify([response.body,t.logs]));
    const key=response.body.id,revision=100000000+key;
    const url='/api/ad-placements/'+placement+'/image/'+revision;
    assert.equal((await guest.get(url)).status,404);
    assert.equal((await admin.get(adminPath+'/'+key+'/artwork')).status,200);
    assert.equal((await owner.get(adminPath+'/'+key+'/artwork')).status,403);
    assert.equal((await owner.get(path+'/'+key+'/artwork')).status,200);
    assert.equal((await staff.get(path+'/'+key+'/artwork')).status,403);
    const pay=path+'/'+key+'/test-pay';
    assert.equal((await owner.post(pay)).status,409);
    assert.equal((await owner.patch(adminPath+'/'+key,{decision:'approve'})).status,403);
    assert.equal((await admin.patch(adminPath+'/'+key,{decision:'approve'})).status,200);
    assert.equal((await staff.post(pay)).status,403);
    const settled=await Promise.all([owner.post(pay),owner.post(pay)]);
    assert.ok(settled.every(r=>r.body.paid),JSON.stringify([settled,t.logs]));
    assert.equal(t.paystack.transactions.size,1);
    assert.equal([...t.paystack.transactions.values()][0].currency,'USD');
    assert.equal([...t.paystack.transactions.values()][0].amount,2000);
    assert.equal((await board(gh)).headline,'');
    t.advance(3*day);
    assert.equal((await board(gh)).revision,revision);
    assert.equal((await board()).headline,'');
    assert.equal((await guest.get(url)).status,401);
    assert.equal((await guest.call('GET',url,undefined,gh)).status,200);
    const batch={session:crypto.randomUUID(),events:[{kind:'ad_impression',entity:placement,revision}]};
    for(const headers of [gh,gh,{}])await guest.post('/api/engagement',batch,headers);
    await guest.post('/api/engagement',{...batch,session:crypto.randomUUID()});
    const result=await owner.get(path);
    assert.equal(result.status,200,JSON.stringify(t.logs));
    assert.equal(result.body.bookings[0].views,1);
    assert.equal(result.body.bookings[0].status,'live');
    assert.equal((await admin.patch(adminPath+'/'+key,{decision:'stop',note:'Test ended'})).status,200);
    assert.equal((await board(gh)).headline,'');
    assert.equal((await guest.call('GET',url,undefined,gh)).status,404);
  }finally{await t.close();}
});

test('overlapping audiences, adjacent dates, expired holds and Studio edits',async()=>{
  const {t,admin,owner,path,body,date}=await setup();
  try{
    await admin.put(rate,{rate:1000});
    async function propose(country:string|null,start=body.start){
      const result=await owner.post(path,{...body,country,start});
      assert.equal(result.status,201,JSON.stringify(result.body));
      return result.body.id;
    }
    const approve=(key:number)=>admin.patch(adminPath+'/'+key,{decision:'approve'});
    const keys=await Promise.all([propose('GH'),propose('GH')]);
    const replies=await Promise.all(keys.map(approve));
    assert.deepEqual(replies.map(r=>r.status).sort(),[200,409]);
    const held=keys[replies.findIndex(r=>r.status===200)];
    assert.equal((await owner.post(path,{...body,country:null})).status,409);
    assert.equal((await approve(await propose('NG'))).status,200);
    assert.equal((await approve(await propose(null,date(5)))).status,200);
    assert.equal((await owner.post(path,{...body,country:'KE',start:date(5)})).status,409);
    assert.equal((await admin.put(rate,{rate:null})).status,200);
    const edit={enabled:true,headline:'Studio',byline:'',palette:'forest',revision:0};
    assert.equal((await admin.put('/api/admin/ad-placements/'+placement,edit)).status,409);
    t.advance(day);
    assert.equal((await owner.post(path+'/'+held+'/test-pay')).status,409);
    assert.equal((await admin.put('/api/admin/ad-placements/'+placement,edit)).status,200);
    assert.equal((await admin.put(rate,{rate:100})).status,409);
  }finally{await t.close();}
});
