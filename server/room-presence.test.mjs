import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activity, AWAY_AFTER, IDLE_WARNING, movementCounts, presence, RELEASE_AFTER } from './room-presence.mjs';

const player = () => ({ lastActivity: 0, away: false, idleDeadline: 0 });

test('away players keep their seats while capacity is available', () => {
  const person=player();
  assert.equal(presence(person, AWAY_AFTER-1, false), 'unchanged');
  assert.equal(presence(person, AWAY_AFTER, false), 'away');
  assert.equal(presence(person, RELEASE_AFTER*2, false), 'unchanged');
  assert.equal(activity(person, RELEASE_AFTER*2), true);
  assert.equal(person.away,false);
});

test('pressure triggers a full warning window and relaxed capacity cancels it', () => {
  const person=player();
  const late=RELEASE_AFTER+200_000;
  assert.equal(presence(person,late,true),'warning');
  assert.equal(person.idleDeadline,late+IDLE_WARNING);
  assert.equal(presence(person,late+IDLE_WARNING-1,true),'unchanged');
  assert.equal(presence(person,late+IDLE_WARNING-1,false),'away');
  assert.equal(presence(person,late+IDLE_WARNING,true),'warning');
  assert.equal(presence(person,late+2*IDLE_WARNING,true),'release');
});

test('duplicate positions are idle but walking, changing pose and turning are activity', () => {
  const standing=[4,0,8,0,0,0];
  assert.equal(movementCounts(standing,standing),false);
  assert.equal(movementCounts(standing,[4.3,0,8,0,2,0]),true);
  assert.equal(movementCounts(standing,[4,0,8,0,0,1]),true);
  assert.equal(movementCounts(standing,[4,0,8,.8,0,0]),true);
  assert.equal(movementCounts([4,0,8,Math.PI-.01,0,0],[4,0,8,-Math.PI+.01,0,0]),false);
});
