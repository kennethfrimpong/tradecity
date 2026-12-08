import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

process.env.ROOMS_VOICE_SECRET = 'test-secret-for-room-voice-credentials';
process.env.ROOMS_VOICE_TURN_SECRET = 'test-secret-for-turn-voice-credentials';
process.env.ROOMS_VOICE_TURN_URL = 'turn:relay.example.test:3478';
const { voiceWorker } = await import('./voice-pilot.mjs');

test('nearby voice pairs accepted friends or verified adults who choose the public audience', () => {
  const messages = [];
  const account = (number, adult) => ({ id:randomUUID(), account:String(number), adult, expires:Date.now()+3600_000 });
  const identities = new Map([['first',account(1,true)],['second',account(2,false)],['third',account(3,true)]]);
  const room = { players:new Map() };
  const player = id => ({ id, name:`Player ${id}`, socket:id, room, at:[0,0,10] });
  const first=player(1), second=player(2), third=player(3), guest=player(4);
  for (const entry of [first,second,third,guest]) room.players.set(entry.id,entry);
  const voice = voiceWorker((socket, message)=>messages.push({socket,...message}), ()=>{}, token=>identities.get(token));
  const join = (entry, identity, audience='all') => voice.receive(entry,{t:'voice-join',identity,audience});
  const pairs = (friends,blocks=[]) => {
    voice.relationships([1,2,3],{friends,blocks});
    voice.refresh(room);
  };
  join(guest,undefined);
  assert.equal(messages.at(-1).t,'voice-error');
  assert.equal(guest.voice,undefined);
  join(first,'first');
  join(second,'second');
  join(third,'third','friends');
  pairs([]);
  assert.deepEqual(first.voice.peers,[]);
  pairs([[1,2]]);
  assert.deepEqual(first.voice.peers,[2]);
  assert.deepEqual(second.voice.peers,[1]);
  voice.receive(third,{t:'voice-audience',audience:'all'});
  assert.deepEqual(first.voice.peers,[2,3]);
  pairs([[1,2]],[[2,1],[1,3]]);
  assert.deepEqual(first.voice.peers,[]);
  assert.deepEqual(second.voice.peers,[]);
  assert.deepEqual(third.voice.peers,[]);
});
