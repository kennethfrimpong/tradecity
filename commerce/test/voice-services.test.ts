import assert from 'node:assert/strict';
import { test } from 'node:test';
import { testApp } from './helpers.ts';

const key = 'tradecity-voice-room-test-key-do-not-use';
const relay = 'turn:relay.example.test:3478';
const roomHeaders = { 'x-tradecity-room-key': key };
process.env.BOUTIQUE_ROOM_KEY = key;
process.env.ROOMS_VOICE_TURN_URL = relay;
process.env.ROOMS_VOICE_TURN_SECRET = 'tradecity-voice-turn-test-key';

test('vendor desk keeps calls private, picks the first arrival, and supports offline messages and shop blocks', async () => {
  const t = await testApp();
  try {
    const admin = await t.signIn('admin@example.test', { admin: true });
    const first = await t.signIn('ada@example.test');
    const second = await t.signIn('ekua@example.test');
    const firstOtherDevice = await t.signIn('ada@example.test');
    const member = 'kojo@example.test';
    async function makeShop(name: string) {
      const result = await admin.post('/api/admin/vendors', {
        businessName: name, displayName: name, commissionBps: 0, feeBearer: 'vendor', owner: member,
      });
      assert.equal(result.status, 201, JSON.stringify(result.body));
      const {id} = result.body;
      await t.sql`update vendors set status = 'live' where id = ${id}`;
      return id;
    }
    const shop = await makeShop('Market Goods');
    const other = await makeShop('Craft Market');
    const host = await t.signIn(member);
    const hostOtherDevice = await t.signIn(member);
    const store = `/api/shops/${shop}/voice`;
    const desk = `/api/vendor/${shop}/voice`;
    const otherStore = `/api/shops/${other}/voice`;
    const online = { online: true };
    const customer = { name: 'Ada', topic: 'Are the garden eggs in stock?' };
    const post = (caller: typeof first, id: string, action: string, rest = {}) =>
      caller.post(`/api/voice/calls/${id}`, { action, ...rest });

    assert.equal((await first.get('/api/admin/vendor-voice')).status, 403);
    assert.equal((await first.get(store)).body.enabled, false);
    assert.equal((await host.post(desk + '/availability', online)).status, 403);
    assert.equal((await admin.put(`/api/admin/vendor-voice/${shop}`, { enabled: true })).status, 200);
    assert.equal((await admin.put(`/api/admin/vendor-voice/${other}`, { enabled: true })).status, 200);
    assert.equal((await first.get(store)).body.online, false);
    assert.equal((await first.post(store + '/queue', customer)).body.error, 'vendor_offline');
    assert.equal((await first.post(store + '/messages', { name: customer.name, text: customer.topic })).status, 201);
    const { body: offline } = await host.get(desk);
    assert.equal(offline.inbox[0].body, customer.topic);
    assert.equal((await second.get(store + '/messages')).body.messages.length, 0);
    assert.equal((await second.get(desk)).status, 403);
    assert.equal((await host.post(desk + '/messages/' + offline.inbox[0].id, { text: 'Yes, until 4pm.' })).status, 200);
    assert.equal((await first.get(store + '/messages')).body.messages[0].reply, 'Yes, until 4pm.');

    assert.equal((await host.post(desk + '/availability', online)).status, 200);
    assert.equal((await hostOtherDevice.post(desk + '/availability', online)).body.error, 'other_host');
    assert.equal((await hostOtherDevice.get(desk)).body.hosting, false);
    assert.equal((await first.get(store)).body.online, true);
    const firstQueue = await first.post(store + '/queue', customer);
    assert.equal(firstQueue.status, 201, JSON.stringify(firstQueue.body));
    const {id: firstId} = firstQueue.body;
    const secondQueue = await second.post(store + '/queue', { name: 'Ekua', topic: 'Where is pickup?' });
    assert.equal(secondQueue.status, 201, JSON.stringify(secondQueue.body));
    const {id: secondId} = secondQueue.body;
    assert.equal((await first.post(store + '/queue', customer)).body.id, firstId);
    assert.equal((await firstOtherDevice.post(store + '/queue', customer)).body.error, 'already_queued');
    assert.equal((await post(firstOtherDevice, firstId, 'poll')).status, 404);
    assert.equal((await post(first, secondId, 'poll')).status, 404);
    assert.equal((await post(first, firstId, 'poll')).body.position, 1);
    assert.equal((await post(second, secondId, 'poll')).body.position, 2);

    const { body: invite } = await host.post(desk + '/next');
    assert.equal(invite.id, firstId);
    assert.equal(invite.ice.urls[0], relay + '?transport=udp');
    assert.equal((await hostOtherDevice.post(desk + '/next')).status, 403);
    assert.equal((await post(first, firstId, 'poll')).body.state, 'offered');
    assert.equal((await post(first, firstId, 'poll')).body.ice, undefined);
    const joined = await post(first, firstId, 'join');
    assert.equal(joined.status, 200, JSON.stringify(joined.body));
    assert.equal(joined.body.state, 'active');
    assert.ok(joined.body.ice.credential);
    const offer = { type: 'offer', sdp: 'v=0\r\n' };
    const answer = { type: 'answer', sdp: 'v=0\r\n' };
    assert.equal((await post(first, firstId, 'signal', { signal: offer })).status, 403);
    assert.equal((await post(host, firstId, 'signal', { signal: offer })).status, 200);
    assert.equal((await post(first, firstId, 'signal', { signal: answer })).status, 200);
    assert.deepEqual((await post(first, firstId, 'poll')).body.signals.map((s: { payload: object }) => s.payload), [offer]);
    assert.deepEqual((await post(host, firstId, 'poll')).body.signals.map((s: { payload: object }) => s.payload), [answer]);
    assert.equal((await post(second, firstId, 'report', { reason: 'Harassment' })).status, 404);
    const report = await post(first, firstId, 'report', { reason: 'Harassment', details: 'Unwanted abuse.' });
    assert.equal(report.status, 200);
    const { body: cases } = await admin.get('/api/admin/voice/cases?source=vendor&state=pending');
    assert.equal(cases.cases[0].id, report.body.id);
    assert.equal(cases.cases[0].targetId, String(host.user.id));
    assert.equal((await post(first, firstId, 'block')).status, 403);
    assert.equal((await post(host, firstId, 'block')).body.state, 'ended');
    assert.equal((await t.sql`select id from vendor_voice_signals`).length, 0);
    assert.equal((await first.post(store + '/queue', customer)).status, 403);
    assert.equal((await first.post(store + '/messages', { name: customer.name, text: customer.topic })).status, 403);
    assert.equal((await first.post(otherStore + '/messages', { name: customer.name, text: customer.topic })).status, 201);
    assert.equal((await host.post(desk + '/next')).body.id, secondId);

    await admin.put('/api/admin/features/vendorVoice', { enabled: false, message: 'The voice team is offline.' });
    assert.equal((await first.get(store)).body.message, 'The voice team is offline.');
    assert.equal((await post(second, secondId, 'poll')).body.state, 'missed');
    assert.equal((await second.post(store + '/messages', { name: 'Ekua', text: 'Could I still pick up today?' })).status, 201);
  } finally { await t.close(); }
});

test('two on-duty staff handle the same queue and only assigned staff can update a shared basket', async () => {
  const t = await testApp();
  try {
    const admin = await t.signIn('admin@example.test', { admin: true });
    const owner = await t.signIn('owner@example.test');
    const staff = await t.signIn('staff@example.test');
    const first = await t.signIn('first@example.test');
    const second = await t.signIn('second@example.test');
    const { body: {id: vendor} } = await admin.post('/api/admin/vendors', {
      businessName: 'Lunch Counter', displayName: 'Lunch Counter', commissionBps: 0, feeBearer: 'vendor', owner: 'owner@example.test',
    });
    await t.sql`update vendors set status='live' where id=${vendor}`;
    await t.sql`insert into vendor_members(vendor_id,user_id,role) values(${vendor},${staff.user.id},'staff')`;
    const shop='/api/shops/'+vendor, desk='/api/vendor/'+vendor;
    const product=await owner.post(desk+'/products',{name:'Jollof',price:2100,stock:4});
    assert.equal(product.status,201);
    const items=[{productId:Number(product.body.id),qty:2}];
    await admin.put('/api/admin/vendor-voice/'+vendor,{enabled:true});
    for(const member of [owner,staff])assert.equal((await member.post(desk+'/voice/availability',{online:true})).status,200);
    assert.equal((await staff.get(desk+'/voice')).body.staff,2);
    const a=await first.post(shop+'/voice/queue',{name:'First',topic:'Two bowls, please.',room:'Mango Lane'});
    const b=await second.post(shop+'/voice/queue',{name:'Second',topic:'Is lunch still available?',room:'Palm Court'});
    assert.equal((await owner.post(desk+'/voice/next')).body.id,a.body.id);
    assert.equal((await staff.post(desk+'/voice/next')).body.id,b.body.id);
    const call='/api/voice/calls/'+a.body.id;
    assert.equal((await first.post(call,{action:'join'})).body.state,'active');
    assert.equal((await staff.post(call,{action:'basket',items,version:0,ready:false})).status,404);
    assert.equal((await first.post(call,{action:'basket',items,version:0,ready:false})).status,403);
    assert.equal((await owner.post(call,{action:'basket',items,version:0,ready:false})).status,200);
    assert.equal((await owner.post(call,{action:'basket',items,version:0,ready:true})).status,409);
    assert.deepEqual((await first.post(call,{action:'poll'})).body.basket,items);
    assert.equal((await owner.post(call,{action:'basket',items,version:1,ready:true})).body.basketReady,true);
    assert.equal((await first.post(call,{action:'poll'})).body.basketReady,true);
    assert.equal((await owner.get(desk+'/customers')).body.visits.length,2);
    const block=desk+'/customers/'+first.user.id+'/block';
    assert.equal((await staff.put(block,{blocked:true})).status,403);
    assert.equal((await owner.put(block,{blocked:true})).status,200);
    const blocked=await first.post(call,{action:'poll'});
    assert.equal(blocked.body.state,'ended');
    assert.equal(blocked.body.basketReady,false);
    assert.equal((await owner.put(block,{blocked:false})).status,200);
    assert.equal((await first.post(shop+'/voice/queue',{name:'First',topic:'Another question'})).status,201);
  } finally { await t.close(); }
});

test('account moderation stores the review and appeal and follows the player across browsers', async () => {
  const t = await testApp();
  try {
    const admin = await t.signIn('admin@example.test', { admin: true });
    const ada = await t.signIn('ada@example.test');
    const secondDevice = await t.signIn('ada@example.test');
    const ekua = await t.signIn('ekua@example.test');
    const data = {
      reporter: ekua.user.id, target: ada.user.id, reporterName: 'Ekua', targetName: 'Ada',
      reason: 'Threats', details: 'Threats in the market.', reference: 'market-a',
    };
    const initial = await ada.get('/api/voice/account');
    const same = await secondDevice.get('/api/voice/account');
    const identity = (value: string) => JSON.parse(Buffer.from(value.split('.')[0], 'base64url').toString()).id;
    assert.equal(identity(initial.body.token), identity(same.body.token));
    assert.equal((await ada.get('/api/admin/voice/cases')).status, 403);
    assert.equal((await ada.post('/api/internal/voice/report', data)).status, 403);
    assert.equal((await ada.post('/api/internal/voice/report', { ...data, reporter: ada.user.id }, roomHeaders)).status, 403);
    const created = await ada.post('/api/internal/voice/report', data, roomHeaders);
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const id = created.body.id;
    const review = `/api/admin/voice/cases/${id}/decision`;
    const appeal = `/api/voice/cases/${id}/appeal`;
    const decision = { action: 'restrict', reason: 'Repeated threats.', minutes: 15 };
    assert.equal((await ada.post(review, decision)).status, 403);
    assert.equal((await admin.post(review, { ...decision, reason: '' })).status, 400);
    assert.equal((await admin.post(review, decision)).status, 200);
    assert.equal((await admin.post(review, decision)).status, 409);
    assert.equal((await secondDevice.get('/api/voice/account')).body.restriction.id, id);
    const active = await admin.call('GET', '/api/internal/voice/restrictions', undefined, roomHeaders);
    assert.deepEqual(active.body.restrictions.map((entry: { account: string }) => entry.account), [String(ada.user.id)]);
    assert.equal((await ekua.get('/api/voice/cases')).body.cases.length, 0);
    assert.equal((await ekua.post(appeal, { text: 'This was a misunderstanding.' })).status, 409);
    assert.equal((await ada.post(appeal, { text: 'This was a misunderstanding.' })).status, 200);
    assert.equal((await ada.post(appeal, { text: 'Duplicate appeal.' })).status, 409);
    const before = await admin.get('/api/admin/voice/cases?state=pending&source=street');
    assert.equal(before.body.cases[0].appeal, 'This was a misunderstanding.');
    assert.equal((await admin.post(review, { action: 'lifted', reason: 'Context reviewed with both parties.' })).status, 200);
    const cleared = await secondDevice.get('/api/voice/account');
    assert.equal(identity(cleared.body.token), identity(initial.body.token));
    const closed = await admin.get('/api/admin/voice/cases?state=closed');
    assert.equal(closed.body.cases[0].appealDecision, 'lifted');
    assert.equal(closed.body.cases[0].decidedBy, String(admin.user.id));
    assert.equal(closed.body.cases[0].appealBy, String(admin.user.id));
    assert.equal(closed.body.cases[0].appealReason, 'Context reviewed with both parties.');

    const renewed = await admin.post('/api/internal/voice/report', data, roomHeaders);
    assert.equal((await admin.post(`/api/admin/voice/cases/${renewed.body.id}/decision`, decision)).status, 200);
    t.advance(16 * 60_000);
    assert.ok((await secondDevice.get('/api/voice/account')).body.token);
  } finally { await t.close(); }
});
