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
