import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { test } from 'node:test';
import { testApp } from './helpers.ts';

const roomKey = 'tradecity-friends-test-room-key-not-for-production';
const roomHeaders = { 'x-tradecity-room-key':roomKey };
process.env.BOUTIQUE_ROOM_KEY = roomKey;

test('accepted friends share room invites and blocks remove access across sessions', async () => {
  const t = await testApp();
  try {
    const guest = t.person();
    const ada = await t.signIn('ada@example.test');
    const kwame = await t.signIn('kwame@example.test');
    const kwameAgain = await t.signIn('kwame@example.test');
    const snapshot = (headers: Record<string,string> = roomHeaders) =>
      guest.post('/api/internal/voice/friends', {accounts:[ada.user.id,kwame.user.id]}, headers);
    const profile = { handle:'Kwame', allowRequests:true };
    assert.equal((await guest.get('/api/friends')).status, 401);
    assert.equal((await snapshot({})).status, 403);
    assert.equal((await ada.put('/api/friends/profile', {...profile,handle:'Adah'})).status, 200);
    assert.equal((await kwame.put('/api/friends/profile', profile)).body.profile.handle, 'kwame');
    assert.equal((await kwame.put('/api/friends/profile', {...profile,handle:'aDah'})).status, 409);
    assert.equal((await ada.post('/api/friends/requests', { handle:'KWAME' })).status, 200);
    assert.equal((await ada.post('/api/friends/kwame/accept')).status, 404);
    assert.equal((await ada.post('/api/friends/kwame/invite', { roomCode:'ABCD2345' })).status, 403);
    assert.equal((await kwameAgain.get('/api/friends')).body.connections[0].state, 'incoming');
    assert.deepEqual((await snapshot()).body, { friends:[], blocks:[] });
    assert.equal((await kwameAgain.post('/api/friends/adah/accept')).status, 200);
    assert.deepEqual((await snapshot()).body.friends, [[ada.user.id,kwame.user.id]]);
    assert.equal((await ada.post('/api/friends/kwame/invite', { roomCode:'ABCD2345' })).status, 200);
    assert.equal((await kwame.get('/api/friends')).body.invites[0].roomCode, 'ABCD2345');
    t.advance(16*60_000);
    assert.deepEqual((await kwameAgain.get('/api/friends')).body.invites, []);
    await ada.post('/api/friends/kwame/invite', { roomCode:'ABCD2345' });
    assert.equal((await kwameAgain.put('/api/friends/adah/block', { blocked:true })).status, 200);
    assert.deepEqual((await kwame.get('/api/friends')).body.invites, []);
    assert.deepEqual((await ada.get('/api/friends')).body.connections, []);
    assert.deepEqual((await snapshot()).body, {friends:[],blocks:[[kwame.user.id,ada.user.id]]});
    assert.equal((await ada.post('/api/friends/requests', {handle:'kwame'})).status, 403);
    await kwame.put('/api/friends/adah/block', { blocked:false });
    await kwame.put('/api/friends/profile', {...profile,allowRequests:false});
    assert.equal((await ada.post('/api/friends/requests', {handle:'kwame'})).status, 403);
  } finally { await t.close(); }
});

test('only a valid Epic adult callback grants the voice age claim to the requesting account', async context => {
  process.env.KWS_AUTH_ORIGIN='https://auth.example.test';
  process.env.KWS_API_ORIGIN='https://api.example.test';
  process.env.KWS_CLIENT_ID='id';
  process.env.KWS_CLIENT_SECRET='secret';
  process.env.KWS_ADULT_WEBHOOK_SECRET='webhook-secret-for-test';
  const t = await testApp();
  try {
    const ada=await t.signIn('ada@example.test');
    const other=await t.signIn('other@example.test');
    assert.equal((await ada.get('/api/voice/account')).body.adult, false);
    let externalPayload: string | undefined;
    context.mock.method(globalThis,'fetch',async (input: string, init: RequestInit) => {
      const url = new URL(input);
      if (url.hostname==='auth.example.test') return Response.json({access_token:'test-token'});
      assert.equal(url.href,'https://api.example.test/v1/verifications/send-email');
      const payload=JSON.parse(String(init.body));
      assert.equal(payload.email,'ada@example.test');
      assert.equal(payload.location,'GH');
      assert.equal(payload.userContext,'adult');
      externalPayload=payload.externalPayload;
      return Response.json({});
    });
    const request=await ada.post('/api/voice/age-check',{country:'GH'});
    assert.equal(request.status, 200, JSON.stringify(request.body));
    assert.ok(externalPayload);
    const body=JSON.stringify({payload:{status:{verified:true},externalPayload}});
    const timestamp=String(Math.floor(Date.now()/1000));
    const digest=createHmac('sha256',process.env.KWS_ADULT_WEBHOOK_SECRET).update(`${timestamp}.${body}`).digest('hex');
    const callback=(signature:string)=>t.app.request('/api/webhooks/kws/adult',{method:'POST',body,
      headers:{'content-type':'application/json','x-kws-signature':`t=${timestamp},v1=${signature}`}});
    assert.equal((await callback('0'.repeat(64))).status, 403);
    assert.equal((await ada.get('/api/voice/account')).body.adult, false);
    assert.equal((await callback(digest)).status, 200);
    assert.equal((await callback(digest)).status, 200);
    const verified=(await ada.get('/api/voice/account')).body;
    assert.equal(verified.adult,true);
    assert.equal(JSON.parse(Buffer.from(verified.token.split('.')[0],'base64url').toString()).adult,true);
    assert.equal((await other.get('/api/voice/account')).body.adult,false);
    assert.equal((await t.sql`select * from voice_age_checks`).length,1);
  } finally { await t.close(); }
});
