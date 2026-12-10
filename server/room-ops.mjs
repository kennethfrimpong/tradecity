import http from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { appendFileSync, closeSync, fstatSync, openSync, readFileSync, readSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { roomAnalytics } from './room-analytics.mjs';
import { roomHistory } from './room-history.mjs';

const read = path => { try { return readFileSync(`/sys/fs/cgroup/${path}`, 'utf8').trim(); } catch { return ''; } };
const numeric = value => value && /^\d+$/.test(value) ? Number(value) : null;
const round = value => Math.round(value * 100) / 100;

export function resourceSampler() {
  const [quota, period] = read('cpu.max').split(' ');
  const limitCores = numeric(quota) && numeric(period) ? Number(quota) / Number(period) : null;
  const memoryLimit = numeric(read('memory.max'));
  let previous;
  return () => {
    const at = performance.now();
    const usage = numeric(/^usage_usec\s+(\d+)$/m.exec(read('cpu.stat'))?.[1]);
    const usedCores = usage !== null && previous?.usage !== null && previous?.usage !== undefined
      ? round((usage - previous.usage) / ((at - previous.at) * 1000)) : null;
    previous = { usage, at };
    return { limitCores, availableCores: availableParallelism(), usedCores,
      memoryBytes: numeric(read('memory.current')), memoryLimit };
  };
}

function recentActions(path) {
  let file;
  try {
    file = openSync(path, 'r');
    const size = fstatSync(file).size;
    const data = Buffer.alloc(Math.min(size, 16384));
    readSync(file, data, 0, data.length, size - data.length);
    const lines = data.toString().trim().split('\n');
    if (size > data.length) lines.shift();
    return lines.filter(Boolean).slice(-30).map(line => JSON.parse(line)).filter(entry => entry.outcome !== 'requested').slice(-12).reverse();
  } catch { return []; } finally { if (file !== undefined) closeSync(file); }
}

function projection(history, current) {
  const sample = history.slice(-15);
  if (sample.length < 10) return null;
  const anchor = sample[0].at;
  const points = sample.map(point => [(point.at - anchor) / 60_000, point.players]);
  const meanX = points.reduce((sum, [x]) => sum + x, 0) / points.length;
  const meanY = points.reduce((sum, [, y]) => sum + y, 0) / points.length;
  const spread = points.reduce((sum, [x]) => sum + (x - meanX) ** 2, 0);
  if (!spread) return null;
  const slope = points.reduce((sum, [x, y]) => sum + (x - meanX) * (y - meanY), 0) / spread;
  return Math.max(current, Math.ceil(meanY + slope * ((Date.now() - anchor) / 60_000 + 30 - meanX)));
}

export function startRoomOperations({ key, port, auditPath, analyticsPath, capacity, snapshot, moderate, voice }) {
  const secret = Buffer.from(`Bearer ${key}`);
  const history = [];
  const analytics = roomAnalytics(analyticsPath);
  const archive = roomHistory(auditPath + '.rooms.json');
  let lastSample = 0;
  function record(health, counters = []) {
    analytics.observe(health,counters);
    if (!health.ok || health.at - lastSample < 60_000) return;
    lastSample = health.at;
    history.push({ at: health.at, players: health.players, rooms: health.rooms });
    if (history.length > 360) history.shift();
  }
  const server = http.createServer(async (req, res) => {
    const json = (status, body) => {
      res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify(body));
    };
    const token = Buffer.from(req.headers.authorization ?? '');
    if (token.length !== secret.length || !timingSafeEqual(token, secret)) return json(401, { error: 'Authorization required.' });
    if (req.method === 'GET' && req.url === '/snapshot') {
      const { health, rooms, resources } = snapshot();
      if (!health) return json(503, { error: 'Room workers are starting.' });
      return json(200, { ...health, roomList: rooms.map(room => ({ ...room, history: archive.forRoom(room) })), roomHistory: archive.archived(), capacity, openSeats: rooms.reduce((sum, room) => room.theme||room.kind ? sum : sum + Math.max(0,(room.capacity??capacity) - room.players.length - (room.reserved ?? 0)), 0),
        observedPeak: Math.max(health.players, ...history.map(point => point.players)), projectedPeak: projection(history, health.players),
        traffic: analytics.history(), activity: history, samples: history.length, since: history[0]?.at ?? health.at, resources, actions: recentActions(auditPath) });
    }
    if (req.method === 'GET' && req.url === '/voice-reports') return json(200, { enabled: Boolean(voice), reports: voice?.list() ?? [] });
    if (req.method !== 'POST' || !['/moderate', '/voice-invite', '/voice-review'].includes(req.url)) return json(404, { error: 'Not found.' });
    let input;
    try {
      let body = '';
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 2048) { json(413, { error: 'Request too large.' }); return; }
      }
      input = JSON.parse(body);
    } catch { return json(400, { error: 'Invalid request.' }); }
    const { action, room, player, destination, reason } = input ?? {};
    const operator = req.headers['x-tradecity-operator'];
    if (req.url.startsWith('/voice-')) {
      if (!voice) return json(503, { error: 'The voice pilot is disabled.' });
      if (typeof operator !== 'string' || !operator) return json(403, { error: 'Operator required.' });
      try {
        const result = req.url === '/voice-invite' ? voice.invite() : voice.decide(input ?? {}, operator);
        return json(result.error ? 409 : 200, result);
      } catch { return json(503, { error: 'The voice review log is unavailable.' }); }
    }
    const validRoom = value => typeof value === 'string' && /^w\d+r\d+$/.test(value);
    if (!['kick', 'move', 'block', 'unblock'].includes(action) || !validRoom(room) || typeof player !== 'string' || !/^[a-f0-9-]{36}$/.test(player)
      || (action === 'move' && destination !== 'new' && !validRoom(destination))
      || typeof reason !== 'string' || !reason.trim() || reason.length > 240 || typeof operator !== 'string' || !operator) {
      return json(400, { error: 'Choose a player and enter a reason.' });
    }
    const event = { at: new Date().toISOString(), operator, action, room, player, destination: action === 'move' ? destination : null, reason: reason.trim() };
    try { appendFileSync(auditPath, JSON.stringify({ ...event, outcome: 'requested' }) + '\n', { mode: 0o600 }); }
    catch { return json(503, { error: 'The moderation log is unavailable.' }); }
    const result = await moderate(event).catch(() => ({ error: 'The room worker did not respond.' }));
    try { appendFileSync(auditPath, JSON.stringify({ ...event, destination: result.room ?? event.destination, outcome: result.error ?? 'completed' }) + '\n'); }
    catch { console.error('Could not finish logging the room moderation action'); }
    return json(result.error ? 409 : 200, result);
  });
  server.requestTimeout = 5000;
  server.listen(port, () => console.log(`TradeCity room operations on :${port}`));
  return {
    record(health, counters, rooms = []) {
      record(health, counters);
      if (health.ok) archive.observe(rooms, health.at);
    },
    roomClosed: (room, at) => archive.close(room, at),
    close: () => { analytics.save(); archive.save(); server.close(); },
  };
}
