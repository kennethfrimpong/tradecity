import {test} from 'node:test';
import assert from 'node:assert/strict';
import {testApp} from './helpers.ts';
import {naloSend} from '../src/launch.ts';

test('only admins manage interest and write-only Nalo credentials',async()=>{
  const a=await testApp();
  try{
    const customer=await a.signIn('shop@example.test'),admin=await a.signIn('owner@example.test',{admin:true});
    const enquiry='/api/enquiries',inbox='/api/admin/enquiries',sms='/api/admin/order-sms';
    const item={kind:'store',slot:'shop-11',label:'North Hall'};
    assert.equal((await a.person().post(enquiry,item)).status,401);
    assert.equal((await customer.post(enquiry,{...item,slot:'ama'})).status,400);
    for(let i=0;i<2;i++)assert.equal((await customer.post(enquiry,item)).status,200);
    assert.equal((await customer.get(inbox)).status,403);
    const {items}=(await admin.get(inbox)).body;
    assert.equal(items.length,1);
    assert.equal((await admin.post(inbox+'/'+items[0].id+'/close')).status,200);
    assert.deepEqual((await admin.get(inbox)).body.items,[]);
    const settings={key:'dummy-nalo-credential',sender:'TCAPP',enabled:false};
    assert.equal((await customer.put(sms,settings)).status,403);
    assert.equal((await admin.put(sms,settings)).status,200);
    assert.equal((await admin.put(sms,{...settings,enabled:true})).status,403);
    assert.deepEqual((await admin.get(sms)).body,{sender:'TCAPP',available:false,enabled:false,configured:true});
    assert.ok(!(await a.sql`select key_cipher from city_sms`)[0].key_cipher.includes(settings.key));
  }finally{await a.close();}
});
test('Nalo SMS requires Ghana numbers and an accepted response',async t=>{
  let accepted=true;
  t.mock.method(globalThis,'fetch',async (url:string,opts:RequestInit)=>{
    assert.equal(new URL(url).host,'sms.nalosolutions.com');
    assert.equal(JSON.parse(String(opts.body)).msisdn,'233200000000');
    return Response.json({status:accepted?'1701':'1702'});
  });
  await naloSend('fake','TCAPP','+233200000000','Ready');
  accepted=false;
  await assert.rejects(naloSend('fake','TCAPP','+233200000000','Ready'),/not accept/);
  await assert.rejects(naloSend('fake','TCAPP','+447000000000','Ready'),/Ghana/);
});
test('launch catalog accepts pets and vehicles only and does not sell ad placements',async()=>{
  const app=await testApp({TRADECITY_PREVIEW:'on',TRADECITY_PREVIEW_EMAIL_ACCOUNTS:'on',
    PUBLIC_ORIGIN:'https://isolated.example.test',PAYSTACK_BASE_URL:'http://standin:8788',
    PAYSTACK_SECRET_KEY:'sk_test_tradecity_preview',EMAIL_DRIVER:'smtp',SMTP_URL:'smtp://example.test'});
  try{
    const buyer=await app.signIn('buyer@example.com');
    for(const item of ['kaba-coral','city-starter','street-assistant','garden-reception','miso-calico'])
      assert.equal((await buyer.post('/api/boutique/checkout',{item})).status,404);
    for(const item of ['street-bicycle','biscuit-pug'])
      assert.equal((await buyer.post('/api/boutique/checkout',{item})).status,201);
    assert.equal((await buyer.get('/api/vendor/1/bookings')).status,404);
  }finally{await app.close();}
});
