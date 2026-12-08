import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { testApp } from './helpers.ts';

const secret='tradecity-xsolla-local-webhook-fixture';
const roomKey='tradecity-xsolla-local-rooms-fixture';
Object.assign(process.env,{
  XSOLLA_SANDBOX:'on',XSOLLA_MERCHANT_ID:'1234',XSOLLA_PROJECT_ID:'5678',XSOLLA_API_KEY:'fixture',
  XSOLLA_PRIVATE_CITY_SKU:'private-city-pass',XSOLLA_CLUBHOUSE_PLAN_ID:'clubhouse-test-1',
  XSOLLA_WEBHOOK_SECRET:secret,BOUTIQUE_ROOM_KEY:roomKey,
});

for (const sandbox of [true,false]) test(`${sandbox?'sandbox':'live'} checkout grants access once and enforces refunds and expiry`,async context=>{
  process.env.XSOLLA_SANDBOX=sandbox?'on':'off';
  process.env.XSOLLA_LIVE=sandbox?'off':'on';
  const t=await testApp(sandbox ? {} : {NODE_ENV:'production',EMAIL_DRIVER:'smtp',SMS_DRIVER:'arkesel'});
  try {
    const buyer=await t.signIn('host@example.test'), other=await t.signIn('other@example.test');
    const user={id:String(buyer.user.id)};
    const account={project_id:5678,merchant_id:1234};
    const roomHeaders={'x-tradecity-room-key':roomKey};
    const citySettings={hour:18,meetingSpot:'palm-court'};
    const checkoutHost=sandbox?'sandbox-secure.xsolla.com':'secure.xsolla.com';
    const checkout=(product:string)=>buyer.post('/api/xsolla/checkout',{product,country:'US',adult:true});
    const webhook=(data:object,valid=true)=>{
      const body=JSON.stringify(data), hash=createHash('sha1').update(body).update(secret).digest('hex');
      return t.app.request('/api/webhooks/xsolla',{method:'POST',headers:{
        'content-type':'application/json',authorization:'Signature '+(valid?hash:'0'.repeat(40)),
      },body});
    };
    const lookup=(code:string)=>buyer.call('GET','/api/internal/cities/'+code,undefined,roomHeaders);
    let order=490;
    context.mock.method(globalThis,'fetch',async (input:string,init:RequestInit)=>{
      const body=JSON.parse(String(init.body)), url=new URL(input);
      assert.equal(init.method,'POST');
      assert.equal(body.user.id.value,user.id);
      assert.match(body.custom_parameters.tradecity_checkout,/^[a-f\d-]{36}$/);
      assert.match(body.settings.return_url,/\?hosting=1&checkout=/);
      if (url.hostname==='store.xsolla.com'){
        assert.equal(body.sandbox,sandbox?true:undefined);
        assert.deepEqual(body.purchase.items,[{sku:'private-city-pass',quantity:1}]);
        return Response.json({token:'one-time-pass-token',order_id:++order});
      }
      assert.equal(url.hostname,'api.xsolla.com');
      assert.equal(body.settings.mode,sandbox?'sandbox':undefined);
      assert.equal(body.purchase.subscription.plan_id,'clubhouse-test-1');
      return Response.json({token:'clubhouse-test-token'});
    });
    assert.equal((await webhook({notification_type:'user_validation',settings:account,user})).status,204);
    assert.equal((await webhook({notification_type:'user_validation',user:{id:'9999'}})).status,400);
    assert.deepEqual((await buyer.get('/api/cities/status')).body,{enabled:true,sandbox});
    assert.equal((await t.person().post('/api/xsolla/checkout',{product:'private-city',country:'US',adult:true})).status,401);
    const initial=await checkout('private-city');
    assert.equal(initial.status,201,JSON.stringify(initial.body));
    assert.equal(new URL(initial.body.url).host,checkoutHost);
    const orderPaid={notification_type:'order_paid',user:{external_id:user.id},items:[{sku:'private-city-pass',quantity:1}],
      order:{id:order,mode:sandbox?'sandbox':'default',currency:'USD',currency_type:'real',amount:'3.99'},
      billing:{settings:account,transaction:{id:701}}};
    assert.equal((await webhook(orderPaid,false)).status,400);
    assert.equal((await webhook({...orderPaid,order:{...orderPaid.order,mode:sandbox?'default':'sandbox'}})).status,204);
    assert.deepEqual((await buyer.get('/api/cities/me')).body.passes,[]);
    for (const response of await Promise.all([webhook(orderPaid),webhook(orderPaid)])) assert.equal(response.status,204,await response.text());
    assert.deepEqual((await buyer.get('/api/cities/me?checkout='+initial.body.reference)).body.passes,[{id:'701'}]);
    assert.deepEqual((await other.get('/api/cities/me')).body.passes,[]);
    const input={kind:'private-city',pass:'701',settings:citySettings};
    const opens=await Promise.all([buyer.post('/api/cities',input),buyer.post('/api/cities',input)]);
    assert.deepEqual(opens.map(r=>r.status).sort(),[201,409],JSON.stringify(opens));
    const city=opens.find(r=>r.status===201)!.body;
    assert.equal((await t.person().get('/api/internal/cities/'+city.code)).status,403);
    assert.deepEqual((await lookup(city.code)).body.settings,citySettings);
    assert.equal((await webhook({...orderPaid,notification_type:'order_canceled'})).status,204);
    assert.equal((await lookup(city.code)).status,404);
    assert.equal((await webhook(orderPaid)).status,204);
    assert.equal((await lookup(city.code)).status,404);

    const club=await checkout('clubhouse');
    assert.equal(club.status,201);
    assert.equal(new URL(club.body.url).host,checkoutHost);
    const through=new Date(t.deps.now().getTime()+10*86400_000);
    const subscription={plan_id:'clubhouse-test-1',subscription_id:81,date_next_charge:through.toISOString(),amount:9.99,currency:'USD'};
    const clubPayment={notification_type:'payment',settings:account,user,purchase:{subscription},transaction:{id:802,dry_run:sandbox?1:undefined},
      custom_parameters:{tradecity_checkout:club.body.reference}};
    assert.equal((await webhook({...clubPayment,transaction:{id:802,dry_run:sandbox?undefined:1}})).status,204);
    assert.equal((await buyer.get('/api/cities/me')).body.clubhouse.active,false);
    assert.equal((await webhook(clubPayment)).status,204);
    assert.equal((await webhook(clubPayment)).status,204);
    const clubRoom=await buyer.post('/api/cities',{kind:'clubhouse',settings:citySettings});
    assert.equal(clubRoom.status,201,JSON.stringify(clubRoom.body));
    assert.equal((await checkout('clubhouse')).status,409);
    assert.equal((await webhook({notification_type:'cancel_subscription',settings:account,user,subscription})).status,204);
    assert.equal((await buyer.get('/api/cities/me')).body.clubhouse.canceled,true);
    assert.equal((await lookup(clubRoom.body.code)).status,200);
    t.advance(11*86400_000);
    assert.equal((await lookup(clubRoom.body.code)).status,404);
  } finally {await t.close();}
});
