import { strict as assert } from 'node:assert';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { test } from 'node:test';
import { roomHistory } from './room-history.mjs';

test('room history preserves a closed session and separates IDs reused after a restart', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'tradecity-room-history-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const path = join(dir, 'rooms.json');
  const archive = roomHistory(path);
  const started = Date.now();
  const room = {
    id: 'w1r1', name: 'Garden Gate', createdAt: started, capacity: 24,
    code: 'THISCODE', blocked: [{ name: 'Guest' }],
    players: [{ name: 'First player' }], joins: 1, peak: 1,
  };
  archive.observe([room], started);
  archive.observe([{ ...room, players: [{}, {}], joins: 2, peak: 2 }], started + 1000);
  archive.close({ ...room, players: [], joins: 2, peak: 2 }, started + 1200);
  archive.observe([{ ...room, players: [{}, {}], joins: 2, peak: 2 }], started + 1500);
  archive.save();
  const saved = roomHistory(path);
  const [closed] = saved.archived();
  assert.deepEqual(closed.activity.map(point => point.players), [1, 2, 0]);
  assert.equal(closed.closedAt, started + 1200);
  assert.equal(closed.joins, 2);
  assert.equal(closed.peak, 2);
  assert.equal('players' in closed || 'blocked' in closed || 'code' in closed, false);

  const reused = { ...room, createdAt: started + 3000 };
  saved.observe([reused], started + 3500);
  assert.equal(saved.forRoom(reused).closedAt, undefined);
  assert.equal(saved.archived().length, 1);
});
