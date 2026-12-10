import { readFileSync, renameSync, writeFileSync } from 'node:fs';

const retention = 7 * 86400_000;
const keyOf = room => room.id + '/' + room.createdAt;

export function roomHistory(path) {
  const entries = new Map();
  try {
    const stored = JSON.parse(readFileSync(path, 'utf8'));
    for (const room of stored) entries.set(keyOf(room), room);
  } catch (error) {
    if (error.code !== 'ENOENT') console.warn('Could not read room history.');
  }
  let dirty = false, savedAt = 0;

  function save(at = Date.now()) {
    if (!dirty) return;
    try {
      writeFileSync(path + '.tmp', JSON.stringify([...entries.values()]), { mode: 0o600 });
      renameSync(path + '.tmp', path);
      dirty = false;
      savedAt = at;
    } catch { console.warn('Could not save room history.'); }
  }

  function record(room, at, closed = false) {
    const key = keyOf(room);
    let entry = entries.get(key);
    if (entry?.closedAt && !closed) return;
    if (!entry) {
      entry = { id: room.id, createdAt: room.createdAt, activity: [] };
      entries.set(key, entry);
    }
    const players = closed ? 0 : room.players.length;
    const last = entry.activity.at(-1);
    if (last?.players !== players || last?.joins !== room.joins) {
      entry.activity.push({ at, players, joins: room.joins ?? players });
      if (entry.activity.length > 40) entry.activity.shift();
      dirty = true;
    }
    const { name, capacity, kind, peak, joins } = room;
    if (entry.name !== name || entry.capacity !== capacity || entry.peak !== peak || entry.joins !== joins) dirty = true;
    Object.assign(entry, { name, capacity, kind, peak: peak ?? players, joins: joins ?? players, lastSeen: at });
    if (closed && !entry.closedAt) { entry.closedAt = at; dirty = true; }
  }

  function observe(rooms, at) {
    const active = new Set(rooms.map(keyOf));
    for (const room of rooms) record(room, at);
    for (const [key, entry] of entries) {
      if (active.has(key) || entry.closedAt) continue;
      entry.closedAt = entry.lastSeen;
      dirty = true;
    }
    const recent = [...entries].filter(([, entry]) => entry.closedAt).sort((a, b) => b[1].closedAt - a[1].closedAt);
    recent.forEach(([key, entry], index) => {
      if (index >= 500 || at - entry.closedAt > retention) { entries.delete(key); dirty = true; }
    });
    if (at - savedAt > 60_000) save(at);
  }

  return {
    observe, save,
    close: (room, at) => record(room, at, true),
    forRoom: room => entries.get(keyOf(room)),
    archived: () => [...entries.values()].filter(room => room.closedAt).sort((a, b) => b.closedAt - a.closedAt).slice(0, 100),
  };
}
