import assert from 'node:assert/strict';
import {test} from 'node:test';
import {testApp} from './helpers.ts';

test('username policy covers onboarding, Friends, impersonation, admin exceptions and old handles',async()=>{
  const t=await testApp({EMAIL_DRIVER:'smtp',SMTP_URL:'smtp://example.test'});
  try{
    const admin=await t.signIn('owner@example.test',{admin:true});
    const user=await t.signIn('member@example.test'),other=await t.signIn('old@example.test');
    const api='/api/admin/usernames',friends='/api/friends/profile',claim='/api/player/claim';
    const available=async(handle:string,p=user)=>(await p.post('/api/player/availability',{handle})).body.available;
    const data={handle:'Tc',kind:'reserved',owner:'me'};
    assert.equal((await user.put(api,data)).status,403);
    assert.equal((await t.person().get(api)).status,401);
    for(const name of ['x','Ada','_a_','____','Trade_City','4dm1n','4dm1n123','tradecityadmin','ad_min007','OfficialNkutoHaven','tradecity_support','send_otp','Guest100','sh1t']){
      assert.equal(await available(name),false,name);
    }
    for(const name of ['Adah','Amina','Boateng','Admina','Classmate','Kwasi_Addai'])assert.equal(await available(name),true,name);
    assert.equal((await user.put('/api/player/profile',{name:'Trade City',plate:'regular'})).status,409);
    assert.equal((await user.put(friends,{handle:'aDa',allowRequests:true})).status,409);
    assert.equal((await admin.put(api,data)).status,200);
    assert.equal(await available('tc',admin),true);
    assert.equal(await available('tc'),false);
    assert.equal((await user.put(claim,{handle:'TC',look:1})).status,409);
    assert.equal((await admin.put(claim,{handle:'TC',look:1})).body.profile.handle,'tc');
    await t.sql`insert into friend_profiles (user_id,handle) values (${other.user.id},'ada')`;
    assert.equal((await other.put(friends,{handle:'Ada',allowRequests:false})).status,200);
    assert.equal((await admin.put(api,{...data,handle:'ada'})).status,409);
    assert.equal((await admin.put(api,{kind:'blocked',handle:'foo_bar'})).status,200);
    assert.equal(await available('foobar'),false);
    assert.equal((await user.put(friends,{handle:'Foo_Bar',allowRequests:true})).status,409);
    const rules=(await admin.get(api)).body.rules;
    const {revision}=rules.find((r:{handle:string})=>r.handle==='foo_bar');
    const edit={handle:'foo_bar',revision,kind:'reserved',owner:user.user.id};
    assert.equal((await admin.put(api,edit)).status,200);
    assert.equal((await admin.put(api,{handle:'foo_bar',kind:'release',revision})).status,409);
    assert.equal(await available('foo_bar'),true);
    assert.equal(await available('foo_bar',other),false);
    assert.equal((await user.put(friends,{handle:'Foo_Bar',allowRequests:true})).status,200);
    assert.equal((await user.post('/api/friends/requests',{handle:'tc'})).status,200);
    const changed=(await admin.get(api)).body.rules.find((r:{handle:string})=>r.handle==='foo_bar');
    assert.equal((await admin.put(api,{handle:'foo_bar',kind:'release',revision:changed.revision})).status,200);
    assert.equal(await available('foo_bar',other),false);
  }finally{await t.close();}
});

test('a username has a single winner even across Friends, onboarding and simultaneous holds',async()=>{
  const t=await testApp({EMAIL_DRIVER:'smtp',SMTP_URL:'smtp://example.test'});
  try{
    const owner=await t.signIn('studio@example.test',{admin:true});
    const a=await t.signIn('one@example.test'),b=await t.signIn('two@example.test');
    const [first,second]=await Promise.all([
      a.put('/api/player/claim',{handle:'takeme',look:1}),
      b.put('/api/friends/profile',{handle:'TakeMe',allowRequests:true})
    ]);
    assert.deepEqual([first.status,second.status].sort(),[200,409]);
    const free=first.status===200?b:a;
    const [held,requested]=await Promise.all([
      owner.put('/api/admin/usernames',{handle:'holdme',kind:'reserved'}),
      free.put('/api/friends/profile',{handle:'holdme',allowRequests:true})
    ]);
    assert.deepEqual([held.status,requested.status].sort(),[200,409]);
    assert.equal((await owner.put('/api/admin/usernames',{handle:'x',kind:'reserved',owner:'me'})).status,200);
    assert.equal((await owner.put('/api/friends/profile',{handle:'x',allowRequests:true})).status,200);
    assert.equal((await owner.put('/api/player/profile',{name:'x',plate:'regular'})).status,200);
    assert.equal((await free.put('/api/player/profile',{name:'x',plate:'regular'})).status,409);
  }finally{await t.close();}
});
