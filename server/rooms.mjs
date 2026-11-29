// TradeCity rooms: a small WebSocket relay for players walking the same copy of Mango Junction.
//
// The server knows nothing about the game beyond where people are. Each player sends where they
// stand about ten times a second; ten times a second the server sends everyone in the room where
// everyone else is. Rooms fill up to CAPACITY and then a new one opens. Plain `ws`, no framework,
// so the same logic can move into a Cloudflare Durable Object later (one room per object).
//
// One Node process only ever uses one CPU core, so the server runs WORKERS processes. The primary
// accepts each connection and hands it to a worker: one that still has a seat in an open room if
// there is one (so rooms fill up), otherwise the least busy (which opens a new room there). A room
// lives entirely inside one worker.
//
// Messages:
//   game → server   JSON {t:'hi', name, look}            once, after connecting
//                   binary position                       see protocol.mjs
//   server → game   JSON {t:'welcome', id, room, cap}
//                   JSON {t:'roster', players:[[id, name, look], …]}   when someone joins or leaves
//                   binary snapshot, every TICK ms        see protocol.mjs
import cluster from 'node:cluster';
import http from 'node:http';
import net from 'node:net';
import { WebSocketServer } from 'ws';
import { decodePosition, encodeSnapshot } from './protocol.mjs';

const PORT = Number(process.env.PORT) || 2567;
const WORKERS = Math.max(1, Number(process.env.WORKERS) || 1);
const CAPACITY = Number(process.env.CAPACITY) || 24;
const TICK = 100;               // ms between snapshots
const BUDGET = 25;              // messages a player may send per second before they're ignored
const LIMIT = 120;              // messages in one second that get a player disconnected
const LOOKS = 12;               // the game picks an outfit by number
const MAX_STEP = 1.2;           // metres per update (a sprint at 10 Hz is about .35)
const round = v => Math.round(v * 100) / 100;

if (cluster.isPrimary) primary(); else worker();

// ── The primary: hands out connections, gathers figures for /health. ──────────────────────────
function primary() {
  const started = Date.now();
  const workers = new Map();   // worker id → { proc, players, seats, stats }
  function fork() {
    const proc = cluster.fork();
    workers.set(proc.id, { proc, players: 0, seats: 0, stats: null });
    proc.on('message', message => {
      const w = workers.get(proc.id);
      if (w && message?.t === 'load') { w.players = message.players; w.seats = message.seats; w.stats = message.stats; }
    });
  }
  for (let i = 0; i < WORKERS; i++) fork();
  // A worker that dies takes its rooms with it; the players' games reconnect on their own.
  cluster.on('exit', (proc, code, signal) => {
    workers.delete(proc.id);
    if (!stopping) { console.error(`worker ${proc.id} exited (${signal || code}), starting another`); setTimeout(fork, 1000); }
  });

  function pick() {
    let best = null;
    for (const w of workers.values()) {
      if (!w.proc.isConnected()) continue;
      // Prefer a worker with a free seat in an open room, the fuller the better; otherwise the emptiest.
      const score = w.seats > 0 ? 1e6 + w.players : -w.players;
      if (!best || score > best.score) best = { w, score };
    }
    return best?.w;
  }
  const server = net.createServer({ pauseOnConnect: true }, socket => {
    const w = pick();
    if (!w) { socket.destroy(); return; }
    // Count the seat now; the worker's own report corrects it a moment later.
    if (w.seats > 0) w.seats--; else w.seats = CAPACITY - 1;
    w.players++;
    w.proc.send('connection', socket);
  });
  server.listen(PORT, () => console.log(`tradecity rooms on :${PORT}, ${WORKERS} workers, ${CAPACITY} per room`));

  // Every second the workers get the whole server's figures, so any of them can answer /health.
  setInterval(() => {
    const all = [...workers.values()].filter(w => w.stats);
    const sum = key => all.reduce((n, w) => n + w.stats[key], 0);
    const health = {
      ok: all.length === WORKERS, workers: all.length, rooms: sum('rooms'), players: sum('players'),
      joined: sum('joined'), dropped: sum('dropped'),
      tickMs: Math.max(0, ...all.map(w => w.stats.tickMs)), lagMs: Math.max(0, ...all.map(w => w.stats.lagMs)),
      rssMb: sum('rssMb') + Math.round(process.memoryUsage().rss / 1048576), uptimeS: Math.round((Date.now() - started) / 1000),
      each: all.map(w => ({ players: w.stats.players, rooms: w.stats.rooms, tickMs: w.stats.tickMs, lagMs: w.stats.lagMs, rssMb: w.stats.rssMb })),
    };
    for (const w of workers.values()) if (w.proc.isConnected()) w.proc.send({ t: 'health', health });
  }, 1000);

  let stopping = false;
  for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => {
    stopping = true; server.close();
    for (const w of workers.values()) w.proc.kill('SIGTERM');
    setTimeout(() => process.exit(0), 2500).unref();
    cluster.on('exit', () => { if (!Object.keys(cluster.workers).length) process.exit(0); });
  });
}

// ── A worker: its own rooms and players. ──────────────────────────────────────────────────────
function worker() {
  const rooms = new Map();        // room id → { id, players: Map<id, player>, dirty }
  let nextPlayer = 1, nextRoom = 1, health = { ok: false };
  const prefix = `w${cluster.worker.id}r`;
  const stats = { joined: 0, dropped: 0, tickMs: 0, lagMs: 0 };

  const clean = name => String(name ?? '').replace(/[^\p{L}\p{N} '._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Visitor';
  function roomFor() {
    for (const room of rooms.values()) if (room.players.size < CAPACITY) return room;
    const room = { id: prefix + nextRoom++, players: new Map(), dirty: false };
    rooms.set(room.id, room);
    return room;
  }
  function send(socket, message) {
    if (socket.readyState === 1) socket.send(typeof message === 'string' || message instanceof ArrayBuffer ? message : JSON.stringify(message));
  }
  function roster(room) {
    room.dirty = true;   // a newcomer needs everyone's position, even people standing still
    const message = JSON.stringify({ t: 'roster', players: [...room.players.values()].filter(p => p.name).map(p => [p.id, p.name, p.look]) });
    for (const p of room.players.values()) send(p.socket, message);
  }
  function load() {
    let players = 0, seats = 0;
    for (const room of rooms.values()) { players += room.players.size; seats += CAPACITY - room.players.size; }
    process.send({ t: 'load', players, seats, stats: { ...stats, players, rooms: rooms.size, tickMs: round(stats.tickMs), lagMs: round(stats.lagMs), rssMb: Math.round(process.memoryUsage().rss / 1048576) } });
  }

  function join(socket) {
    const room = roomFor();
    const player = { id: nextPlayer++, socket, room, name: null, look: 0, at: null, heard: 0, budget: BUDGET, alive: true };
    room.players.set(player.id, player);
    stats.joined++;
    send(socket, { t: 'welcome', id: player.id, room: room.id, cap: CAPACITY });
    load();
    return player;
  }
  function leave(player) {
    const { room } = player;
    if (!room.players.delete(player.id)) return;
    if (room.players.size === 0) rooms.delete(room.id);
    else roster(room);
    load();
  }

  function receive(player, data, binary) {
    if (++player.heard > LIMIT) { stats.dropped++; player.socket.terminate(); return; }
    if (player.budget <= 0) return;
    player.budget--;
    if (binary) {
      const position = player.name && decodePosition(data);
      if (!position) return;
      const [x, y, z, yaw, speed] = position, was = player.at;
      // A jump bigger than a step is allowed (lifts and the map move you), but it isn't blended:
      // the game shows them at the new spot, so nobody is seen sliding through walls.
      const jump = was && Math.hypot(x - was[0], z - was[2]) > MAX_STEP ? 1 : 0;
      player.at = [x, y, z, yaw, speed, jump];
      player.room.dirty = true;
      return;
    }
    let message;
    try { message = JSON.parse(data); } catch { return; }
    if (message?.t === 'hi' && !player.name) {
      player.name = clean(message.name);
      player.look = Number.isInteger(message.look) ? Math.abs(message.look) % LOOKS : 0;
      roster(player.room);
    }
  }

  let expected = performance.now() + TICK;
  setInterval(() => {
    const begun = performance.now();
    stats.lagMs = Math.max(0, begun - expected);
    expected = begun + TICK;
    for (const room of rooms.values()) {
      if (!room.dirty) continue;
      room.dirty = false;
      const list = [];
      for (const player of room.players.values()) if (player.at) list.push([player.id, ...player.at]);
      const snapshot = encodeSnapshot(list);
      for (const player of room.players.values()) send(player.socket, snapshot);
    }
    stats.tickMs = performance.now() - begun;
  }, TICK);
  // Budgets refill once a second; the hard limit counter resets with them.
  setInterval(() => { for (const room of rooms.values()) for (const p of room.players.values()) { p.budget = BUDGET; p.heard = 0; } }, 1000);
  setInterval(load, 1000);

  const server = http.createServer((req, res) => {
    if (req.url === '/health') {
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify(health));
    } else { res.writeHead(404); res.end(); }
  });
  const wss = new WebSocketServer({ server, path: '/rooms', maxPayload: 1024, perMessageDeflate: false });
  wss.on('connection', socket => {
    const player = join(socket);
    socket.player = player;
    socket.on('message', (data, binary) => receive(player, data, binary));
    socket.on('pong', () => { player.alive = true; });
    socket.on('close', () => leave(player));
    socket.on('error', () => socket.terminate());
  });
  process.on('message', (message, socket) => {
    if (message === 'connection' && socket) { server.emit('connection', socket); socket.resume(); }
    else if (message?.t === 'health') health = message.health;
  });
  // Drop connections that stopped answering (a phone that went to sleep, a closed laptop).
  setInterval(() => {
    for (const socket of wss.clients) {
      const { player } = socket;
      if (!player.alive) { socket.terminate(); continue; }
      player.alive = false;
      socket.ping();
    }
  }, 20000);
  process.on('SIGTERM', () => { for (const socket of wss.clients) socket.close(1001, 'restarting'); setTimeout(() => process.exit(0), 300); });
  process.on('SIGINT', () => {});   // the primary decides when to stop
}
