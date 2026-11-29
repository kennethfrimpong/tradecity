// TradeCity rooms: a small WebSocket relay for players walking the same copy of Mango Junction.
//
// The server knows nothing about the game beyond where people are. Each player sends where they
// stand about ten times a second; ten times a second the server sends everyone in the room where
// everyone else is. Rooms fill up to CAPACITY and then a new one opens. Plain `ws`, no framework,
// so the same logic can move into a Cloudflare Durable Object later (one room per object).
//
// Messages, all JSON:
//   client → server  {t:'hi', name, look}              once, after connecting
//                    {t:'at', p:[x, y, z, yaw, speed]} position updates
//   server → client  {t:'welcome', id, room, cap}
//                    {t:'roster', players:[[id, name, look], ...]}   when someone joins or leaves
//                    {t:'s', p:[[id, x, y, z, yaw, speed], ...]}     snapshot, every TICK ms
import http from 'node:http';
import { WebSocketServer } from 'ws';

const PORT = Number(process.env.PORT) || 2567;
const CAPACITY = Number(process.env.CAPACITY) || 24;
const TICK = 100;               // ms between snapshots
const BUDGET = 25;              // messages a player may send per second before they're ignored
const LIMIT = 120;              // messages in one second that get a player disconnected
const LOOKS = 12;               // the client picks an outfit by number
// Generous bounds around the walkable district, so a bad client can't place someone in the sky.
const BOUNDS = { x: [-75, 85], y: [-2, 30], z: [-65, 115] };
const MAX_STEP = 1.2;           // metres per update (a sprint at 10 Hz is about .35)

const rooms = new Map();        // room id → { id, players: Map<id, player>, dirty }
let nextPlayer = 1, nextRoom = 1;
const stats = { started: Date.now(), joined: 0, dropped: 0, ticks: 0, tickMs: 0, lagMs: 0, sent: 0, received: 0 };

const clean = name => String(name ?? '').replace(/[^\p{L}\p{N} '._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Visitor';
const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));
const round = v => Math.round(v * 100) / 100;

function roomFor() {
  for (const room of rooms.values()) if (room.players.size < CAPACITY) return room;
  const room = { id: 'r' + nextRoom++, players: new Map(), dirty: false };
  rooms.set(room.id, room);
  return room;
}
function send(socket, message) {
  if (socket.readyState !== 1) return;
  socket.send(typeof message === 'string' ? message : JSON.stringify(message));
  stats.sent++;
}
function roster(room) {
  room.dirty = true;   // a newcomer needs everyone's position, even people standing still
  const message = JSON.stringify({ t: 'roster', players: [...room.players.values()].filter(p => p.name).map(p => [p.id, p.name, p.look]) });
  for (const p of room.players.values()) send(p.socket, message);
}

function join(socket) {
  const room = roomFor();
  const player = { id: nextPlayer++, socket, room, name: null, look: 0, at: null, heard: 0, budget: BUDGET, alive: true };
  room.players.set(player.id, player);
  stats.joined++;
  send(socket, { t: 'welcome', id: player.id, room: room.id, cap: CAPACITY });
  return player;
}
function leave(player) {
  const { room } = player;
  if (!room.players.delete(player.id)) return;
  if (room.players.size === 0) rooms.delete(room.id);
  else roster(room);
}

function receive(player, data) {
  stats.received++;
  if (++player.heard > LIMIT) { stats.dropped++; player.socket.terminate(); return; }
  if (player.budget <= 0) return;
  player.budget--;
  let message;
  try { message = JSON.parse(data); } catch { return; }
  if (message?.t === 'hi' && !player.name) {
    player.name = clean(message.name);
    player.look = Number.isInteger(message.look) ? Math.abs(message.look) % LOOKS : 0;
    roster(player.room);
  } else if (message?.t === 'at' && player.name && Array.isArray(message.p) && message.p.length === 5) {
    const [x, y, z, yaw, speed] = message.p.map(Number);
    if (![x, y, z, yaw, speed].every(Number.isFinite)) return;
    const next = [clamp(x, BOUNDS.x), clamp(y, BOUNDS.y), clamp(z, BOUNDS.z)];
    // A jump bigger than a step is allowed (lifts and the map move you), but it is not blended:
    // the client snaps, so nobody is seen sliding through walls.
    const was = player.at;
    const jump = was && Math.hypot(next[0] - was[0], next[2] - was[2]) > MAX_STEP ? 1 : 0;
    player.at = [round(next[0]), round(next[1]), round(next[2]), round(Math.atan2(Math.sin(yaw), Math.cos(yaw))), round(clamp(speed, [0, 4])), jump];
    player.room.dirty = true;
  }
}

function tick() {
  const begun = performance.now();
  stats.lagMs = Math.max(0, begun - expected);
  expected = begun + TICK;
  stats.ticks++;
  for (const room of rooms.values()) {
    if (!room.dirty) continue;
    room.dirty = false;
    const p = [];
    for (const player of room.players.values()) if (player.at) p.push([player.id, ...player.at]);
    const message = JSON.stringify({ t: 's', p });
    for (const player of room.players.values()) send(player.socket, message);
  }
  stats.tickMs = performance.now() - begun;
}
// Budgets refill once a second; the hard limit counter resets with them.
setInterval(() => { for (const room of rooms.values()) for (const p of room.players.values()) { p.budget = BUDGET; p.heard = 0; } }, 1000);
let expected = performance.now() + TICK;
setInterval(tick, TICK);

const server = http.createServer((req, res) => {
  if (req.url === '/health') {
    let players = 0;
    for (const room of rooms.values()) players += room.players.size;
    const memory = process.memoryUsage();
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size, players, ...stats, tickMs: round(stats.tickMs), lagMs: round(stats.lagMs), rssMb: Math.round(memory.rss / 1048576), uptimeS: Math.round((Date.now() - stats.started) / 1000) }));
  } else { res.writeHead(404); res.end(); }
});
const wss = new WebSocketServer({ server, path: '/rooms', maxPayload: 1024, perMessageDeflate: false });
wss.on('connection', socket => {
  const player = join(socket);
  socket.player = player;
  socket.on('message', data => receive(player, data));
  socket.on('pong', () => { player.alive = true; });
  socket.on('close', () => leave(player));
  socket.on('error', () => socket.terminate());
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

server.listen(PORT, () => console.log(`tradecity rooms on :${PORT}, ${CAPACITY} per room`));
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => { wss.close(); server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 2000).unref(); });
