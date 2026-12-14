import assert from 'node:assert/strict';
import { test } from 'node:test';
import { testApp } from './helpers.ts';

const mail = { EMAIL_DRIVER:'smtp', SMTP_URL:'smtp://example.test' };

test('account name changes are limited to 30 days unless Premium is granted',async()=>{
  const t=await testApp(mail);
  try {
    const path='/api/player/profile';
    assert.equal((await t.person().get(path)).body.available,true);
    assert.equal((await t.person().put(path,{name:'Ama',plate:'regular'})).status,401);
    let player=await t.signIn('ama@example.test');
    assert.equal((await player.put(path,{name:'Guest 1234',plate:'regular'})).status,400);
    const created=await player.put(path,{name:'Ama',plate:'regular'});
    assert.equal(created.status,200);
    assert.equal(created.body.profile.name,'Ama');
    assert.equal((await player.put(path,{name:'Akosua',plate:'regular'})).status,409);
    assert.equal((await player.put(path,{name:'Ama',plate:'gold'})).status,403);
    t.advance(30*86_400_000);
    player=await t.signIn('ama@example.test');
    assert.equal((await player.put(path,{name:'Akosua',plate:'regular'})).status,200);
    await t.sql`update player_profiles set premium_nameplate=true where user_id=${player.user.id}`;
    const premium=await player.put(path,{name:'Ama',plate:'gold'});
    assert.equal(premium.status,200);
    assert.equal(premium.body.profile.plate,'gold');
    assert.equal(premium.body.profile.nextNameChangeAt,null);
  }finally{await t.close();}
});

test('world votes are public to read and counted once per verified mailbox',async()=>{
  const t=await testApp(mail);
  try {
    const path='/api/world-votes';
    const guest=t.person();
    const initial=await guest.get(path);
    assert.equal(initial.status,200);
    assert.equal(initial.body.canVote,false);
    assert.equal((await guest.put(path,{country:'GH'})).status,401);
    const phone=await t.signIn('0241234567');
    assert.equal((await phone.put(path,{country:'GH'})).status,403);
    const voter=await t.signIn('ama.person@gmail.com');
    const alias=await t.signIn('amaperson+alias@googlemail.com');
    assert.equal((await voter.put(path,{country:'INVALID'})).status,400);
    for(const account of [voter,voter,alias])assert.equal((await account.put(path,{country:'GH'})).status,200);
    assert.equal((await guest.get(path)).body.countries[0].votes,1);
    const changed=await alias.put(path,{country:'NG'});
    assert.deepEqual(changed.body.countries[0],{country:'NG',votes:1});
    assert.equal(changed.body.countries.find((entry:{country:string})=>entry.country==='GH').votes,0);
    assert.equal((await voter.get(path)).body.votedFor,'NG');
  }finally{await t.close();}
});

test('entry claims a single verified Friends handle, keeps the outfit, and counts distinct visitors',async()=>{
  const t=await testApp(mail);
  try{
    const a=await t.signIn('abby@example.test'), b=await t.signIn('bri@example.test');
    const guest=t.person(),path='/api/player/claim';
    const input={handle:'My_City',look:13,extras:2};
    assert.equal((await guest.put(path,input)).status,401);
    assert.equal((await guest.post('/api/player/availability',input)).body.available,true);
    assert.equal((await a.put(path,input)).body.profile.name,'my_city');
    assert.equal((await a.get('/api/friends')).body.profile.handle,'my_city');
    assert.equal((await a.get('/api/player/profile')).body.profile.handle,'my_city');
    assert.equal((await guest.post('/api/player/availability',input)).body.available,false);
    assert.equal((await b.put(path,{...input,handle:'my_city'})).status,409);
    assert.equal((await b.get('/api/player/profile')).body.profile.name,null);
    assert.equal((await a.put(path,{...input,handle:'other'})).status,409);
    assert.equal((await a.put('/api/player/look',{look:14,extras:3})).status,204);
    assert.equal((await a.get('/api/player/profile')).body.profile.look,14);
    const visitor=crypto.randomUUID();
    for(const client of [guest,guest,a,a])assert.equal((await client.post('/api/player/arrival',{visitor})).status,204);
    t.advance(86400000);
    await guest.post('/api/player/arrival',{visitor});
    const admin=await t.signIn('stats@example.test',{admin:true});
    const report=await admin.get('/api/admin/engagement');
    assert.deepEqual(report.body.players,{accounts:1,guests:1,claims:1,returning:1});
  }finally{await t.close();}
});
