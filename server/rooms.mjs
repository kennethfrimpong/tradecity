import { diceFlick,diceToss,warmLudoDice } from '../src/ludo-dice-physics.js';
import { boardReaction, boardSound, contactDelay } from '../src/recreation-sound.js';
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
import { admission } from './admission.mjs';
import cluster from 'node:cluster';
import http from 'node:http';
import { createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { WebSocketServer } from 'ws';
import { activity, movementCounts, presence, RECONNECT_WINDOW } from './room-presence.mjs';
import { normalizeRoomCode, roomCodeAlphabet, roomName } from './room-names.mjs';
import { decodePosition, encodeSnapshot, EMOTES, EMOTE_GAP_MS, EMOTE_REACH } from './protocol.mjs';
import { resourceSampler, startRoomOperations } from './room-ops.mjs';
import { voiceEnabled, voiceOperator, voiceWorker } from './voice-pilot.mjs';
import { venueVerdicts } from './venue-verdict.mjs';
import { createHideSeek, huntActive, huntCanSend } from './hide-seek.mjs';
import {createArenaMatches} from './arena-matches.mjs';
import { createParkEvents, rankingKey } from './park-events.mjs';
import { rankingsClient, personalBoard } from './ranked-board.mjs';
import { createRecreationBoard } from './recreation-board.mjs';
import { createFameBoard } from './wall-of-fame.mjs';
import { createTerraceGames } from './terrace-games.mjs';
import { createTableAudience } from './table-audience.mjs';
import { openingSoon } from '../src/accra-brand-catalog.js';
import { createDining } from './wura-service.mjs';
import { createTableChairs } from './table-chairs.mjs';
import { createParkMaze } from './park-maze.mjs';
import { createMazeBoard } from './park-maze-board.mjs';

const PORT = Number(process.env.PORT) || 2567;
const WORKERS = Math.max(1, Number(process.env.WORKERS) || 1);
const CAPACITY = Math.max(1, Math.floor(Number(process.env.CAPACITY) || 24));
const configuredReserve = Number(process.env.ROOM_INVITE_SEATS ?? 4);
const INVITE_SEATS = Math.max(0, Math.min(CAPACITY - 1, Number.isFinite(configuredReserve) ? Math.floor(configuredReserve) : 4));
const AUTO_CAPACITY = CAPACITY - INVITE_SEATS;
const INVITE_TTL = 5 * 60_000;
const TICK = 100;               // ms between snapshots
const BUDGET = 25;              // messages a player may send per second before they're ignored
const LIMIT = 120;              // messages in one second that get a player disconnected
const LOOKS = 34; // 12 original looks, 8 playable animals, 14 locals (src/player-look-catalog.js)
const MAX_STEP = 2.0;           // metres per update (a sprint at 10 Hz is about .5, a motorbike about 1.1)
const OPS_KEY = process.env.ROOMS_OPS_KEY;
const FEATURES_URL = process.env.ROOMS_FEATURES_URL;
const REGION = process.env.ROOMS_REGION || 'global';
const DIRECTORY_URL = process.env.ROOMS_DIRECTORY_URL || FEATURES_URL;
const REGION_KEY = process.env.ROOMS_REGION_KEY || '';
const MAX_CUSTOM_CAPACITY = Math.min(512,Math.max(1,Math.floor(Number(process.env.ROOMS_MAX_CUSTOM_CAPACITY)||96)));
const ROOM_ORIGIN = process.env.ROOMS_ALLOWED_ORIGIN;
const studioCode = /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{14}$/;
const paidCityCode = /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{10}$/;
const capacityOf = room => room.city?.kind==='custom' ? room.city.capacity : room.city ? 24 : CAPACITY;
const displayName = room => room.city?.name ?? roomName(room.id);

const defaultAccess = { multiplayer: { enabled: true, message: '' }, nearbyVoice: { enabled: false, message: '', audience: 'friends' } };
const round = v => Math.round(v * 100) / 100;
const boutiqueKey = process.env.BOUTIQUE_ROOM_KEY;
const themes = new Set(['garden-reception', 'palm-after-dark']);
const looks = new Set(['kaba-coral', 'fugu-indigo', 'kente-occasion', 'linen-court', 'accra-kente-drape', 'ankara-dashiki', 'mens-kente-wrapper']);
function checkBoutique(token, kind) {
  if (!boutiqueKey || typeof token !== 'string' || token.length > 430 || !/^[\w-]+\.[\w-]{43}$/.test(token)) return null;
  const [body, digest] = token.split('.');
  const expected = createHmac('sha256', boutiqueKey).update(body).digest('base64url');
  if (!timingSafeEqual(Buffer.from(digest), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(Buffer.from(body, 'base64url').toString());
    return data.kind === kind && data.expires > Date.now() ? data : null;
  } catch { return null; }
}
function wardrobe(token) {
  const data = checkBoutique(token, 'wardrobe');
  return looks.has(data?.outfit) ? data.outfit : null;
}


if (cluster.isPrimary) primary(); else worker();

// ── The primary: hands out connections, gathers figures for /health. ──────────────────────────
function primary() {
  const gate=admission();
  const started = Date.now();
  const workers = new Map();   // worker id → { proc, players, seats, stats }
  const pending = new Map();
  const transfers = new Map();
  const invitations = new Map();
  const roomCodes = new Map();
  const hostClaims = new Map(), hostedRooms = new Map();
  const paidRoomWorkers = new Map();
  async function loadPaidCity(code) {
    const custom=studioCode.test(code);
    const url=new URL(custom ? '/api/internal/studio-rooms/'+REGION+'/'+code : '/api/internal/cities/'+code,custom?DIRECTORY_URL:FEATURES_URL);
    const headers=custom?{authorization:'Bearer '+REGION_KEY}:{'x-tradecity-room-key':boutiqueKey};
    const response=await fetch(url,{headers,redirect:'error',signal:AbortSignal.timeout(2500)});
    if (response.status===404 || response.status===403) return null;
    if (!response.ok) throw Error('City lookup failed');
    const city=await response.json();
    if(city.code!==code||!(Date.parse(city.expiresAt)>Date.now()))return null;
    if(custom){
      if(city.kind!=='custom'||city.region!==REGION||!Number.isInteger(city.capacity)||city.capacity<1)return null;
      city.capacity=Math.min(city.capacity,MAX_CUSTOM_CAPACITY);
    }
    return city;
  }
  const mazeBoard=createMazeBoard(process.env.MAZE_SCORES_PATH);
  const recreation=createRecreationBoard(process.env.RECREATION_SCORES_PATH);
  const fameBoard=createFameBoard(recreation,mazeBoard);
  const rankings=rankingsClient(FEATURES_URL,boutiqueKey,fetch,{directory:process.env.RANKED_OUTBOX_PATH??(process.env.NODE_ENV==='production'?'/ops/ranked-outbox':undefined)});
  const sampleResources = resourceSampler();
  let health, resources;
  let stopping = false, access = defaultAccess, accountRestrictions = [];
  const voice = voiceOperator(process.env.ROOMS_VOICE_LOG || './voice-review.jsonl', (user, until) => {
    for (const { proc } of workers.values()) if (proc.isConnected()) proc.send({ t: 'voice-restrict', user, until });
  });
  async function voiceRequest(path,body) {
    const url=new URL('/api/internal/voice/'+path,FEATURES_URL);
    const response=await fetch(url,{method:body?'POST':'GET',headers:{
      'x-tradecity-room-key':boutiqueKey,
      ...(body?{'content-type':'application/json',origin:url.origin}:{}),
    },body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(3000)});
    if(!response.ok)throw new Error('Voice case service unavailable');
    return response.json();
  }
  async function saveVoiceReport(proc,message) {
    let result='Report sent to Studio.';
    try {
      const entry=message.report;
      if(entry.reporterAccount && entry.targetAccount){
        await voiceRequest('report',{reporter:entry.reporterAccount,target:entry.targetAccount,reporterName:entry.reporterName,
          targetName:entry.name,reference:entry.room,reason:entry.reason,details:entry.details});
      }else voice?.report(entry);
    }catch{result='The report could not be saved. Try again shortly.';}
    if(proc.isConnected())proc.send({t:'voice-note',...message.returnTo,message:result});
  }
  async function refreshVoiceRestrictions() {
    try {
      const {restrictions}=await voiceRequest('restrictions');
      accountRestrictions=restrictions;
      for(const {proc} of workers.values())if(proc.isConnected())proc.send({t:'voice-account-policy',restrictions});
    }catch{}
  }
  if(FEATURES_URL && boutiqueKey){void refreshVoiceRestrictions();setInterval(refreshVoiceRestrictions,5000);}
  function fork() {
    const proc = cluster.fork();
    workers.set(proc.id, { proc, players: 0, seats: 0, stats: null, rooms: [] });
    proc.on('message', message => {
      const w = workers.get(proc.id);
      // Cluster 'online' fires before imports and dice warmup. Send the current
      // snapshot on the first ready report, before routing any sockets here.
      if (w && message?.t === 'load' && !w.lastReport && proc.isConnected()) {
        proc.send({ t: 'feature-policy', access });
        proc.send({ t:'voice-account-policy', restrictions:accountRestrictions });
        for (const [user, until] of voice?.restrictions() ?? []) proc.send({ t: 'voice-restrict', user, until });
      }
      if(message?.t==='released')gate.release(message.lease,proc.id);
      if (w && message?.t === 'load') { w.lastReport=Date.now(); w.players = message.players; w.seats = message.seats; w.stats = message.stats; w.rooms = message.rooms ?? w.rooms; }
      if (message?.t === 'room-ended') operations?.roomClosed(message.room, message.at);
      if (message?.t === 'moderated' && pending.get(message.request)?.worker === proc.id) pending.get(message.request).done(message.result);
      if (message?.t === 'voice-report') void saveVoiceReport(proc,message);
      if(message?.t==='fame-read' && proc.isConnected()){
        if(rankings){
          void rankings.wall().then(board=>{
            if(proc.isConnected())proc.send({t:'fame-result',recipient:message.recipient,
              board:message.updated===board.updated?null:board,updated:board.updated});
          });
          return;
        }
        const board=fameBoard.read(Date.now());
        proc.send({t:'fame-result',recipient:message.recipient,
          board:message.updated===board.updated?null:board,updated:board.updated});
      }
      if(message?.t==='recreation-board'){
        const time=Date.now(), {game,mode,entries,keys,recipients}=message;
        if(rankings){
          void rankings.board(message).then(board=>{
            if(proc.isConnected())proc.send({t:'recreation-result',recipients,board,saved:board.saved});
          });
          return;
        }
        const saved=entries?recreation.save(time,game,mode,entries):undefined;
        if(saved)fameBoard.invalidate();
        if(proc.isConnected())proc.send({t:'recreation-result',recipients,board:recreation.board(time,game,mode,keys,recipients.map(([, ,key])=>key)),saved});
      }
      if (message?.t === 'maze-board-read' || message?.t === 'maze-board-write') {
        const time=Date.now();
        if(rankings){
          const {score,recipients,roomAccounts}=message;
          void Promise.all(['solo','team'].map(mode=>rankings.board({game:'maze',mode,recipients,roomAccounts,
            entries:score?.mode===mode?[{members:recipients.map(r=>r[2]),looks:score.looks,points:0,ms:score.ms}]:undefined}))).then(([solo,team])=>{
            const result=score?.mode==='team'?team:solo;
            if(proc.isConnected())proc.send({t:'maze-board-result',recipients,board:{solo:solo.city,team:team.city,week:solo.week,
              rankedBoard:true,divisions:{solo,team},mode:result.mode},saved:score?result.saved:undefined});
          });
          return;
        }
        const saved=message.score ? mazeBoard.save(time,message.score) : undefined;
        if(saved)fameBoard.invalidate();
        if(proc.isConnected())proc.send({t:'maze-board-result',recipients:message.recipients,board:mazeBoard.board(time),placement:saved?mazeBoard.placement(time,message.score):null,saved});
      }
      if (message?.t === 'hosted-room-closed' && hostedRooms.get(message.key) === proc.id) hostedRooms.delete(message.key);
      if (message?.t === 'paid-room-closed') {
        const routing=paidRoomWorkers.get(message.code);
        if (routing?.worker===proc.id && routing.revision===message.revision) paidRoomWorkers.delete(message.code);
      }
      if (message?.t === 'room-code-open') roomCodes.set(message.code, { worker: proc.id, room: message.room });
      if (message?.t === 'room-code-close' && roomCodes.get(message.code)?.worker === proc.id) roomCodes.delete(message.code);
      if (message?.t === 'room-invitation') invitations.set(message.ticket, { worker: proc.id, expires: message.expires });
      if (message?.t === 'room-invitation-cancel' && invitations.get(message.ticket)?.worker === proc.id) invitations.delete(message.ticket);
      if (message?.t === 'arrived') {
        const transfer = transfers.get(message.ticket);
        if (transfer?.target.proc.id === proc.id && transfer.used) {
          transfer.source.proc.send({ t: 'moderate', command: 'finish', event: transfer.event });
          transfer.done({ ok: true, room: transfer.event.destination });
        }
      }
    });
  }
  for (let i = 0; i < WORKERS; i++) fork();
  // A worker that dies takes its rooms with it; the players' games reconnect on their own.
  cluster.on('exit', (proc, code, signal) => {
    gate.lost(proc.id);
    workers.delete(proc.id);
    for (const [code, claim] of roomCodes) if (claim.worker === proc.id) roomCodes.delete(code);
    for (const [key, worker] of hostedRooms) if (worker === proc.id) hostedRooms.delete(key);
    for (const [code, routing] of paidRoomWorkers) if (routing.worker === proc.id) paidRoomWorkers.delete(code);
    for (const [ticket, claim] of invitations) if (claim.worker === proc.id) invitations.delete(ticket);
    for (const transfer of transfers.values()) if ([transfer.source.proc.id, transfer.target.proc.id].includes(proc.id)) {
      transfer.done({ error: 'A room worker disconnected during the move.' });
    }
    if (!stopping) { console.error(`worker ${proc.id} exited (${signal || code}), starting another`); setTimeout(fork, 1000); }
  });

  const ready=w=>w?.proc.isConnected()&&Date.now()-w.lastReport<5000;
  function pick() {
    let best = null;
    for (const w of workers.values()) {
      if (!ready(w)) continue;
      // Prefer a worker with a free seat in an open room, the fuller the better; otherwise the emptiest.
      const score = w.seats > 0 ? 1e6 + w.players : -w.players;
      if (!best || score > best.score) best = { w, score };
    }
    return best?.w;
  }
  let lastPolicy=0;
  async function fetchPolicy() {
    try {
      const response = await fetch(FEATURES_URL, { signal: AbortSignal.timeout(2500) });
      if (!response.ok) return;
      const { features } = await response.json();
      const next = Object.fromEntries(Object.keys(defaultAccess).map(key => [key, {
        ...(key==='nearbyVoice'?{audience:features[key].audience==='adults'?'adults':'friends'}:{}),
        enabled: features[key].enabled === true, message: String(features[key].message ?? '').slice(0, 220),
      }]));
      lastPolicy=Date.now();
      if (JSON.stringify(next) === JSON.stringify(access)) return;
      access = next;
      for (const { proc } of workers.values()) if (proc.isConnected()) proc.send({ t: 'feature-policy', access });
    } catch {} finally {
      // Pause voice if we can no longer refresh the operator's policy.
      if(access.nearbyVoice.enabled && Date.now()-lastPolicy>20000){
        access={...access,nearbyVoice:defaultAccess.nearbyVoice};
        for(const {proc} of workers.values())if(proc.isConnected())proc.send({t:'feature-policy',access});
      }
    }
  }
  if (FEATURES_URL) { fetchPolicy(); setInterval(fetchPolicy, 5000); }
  const server = http.createServer({ headersTimeout: 10_000, requestTimeout: 15_000, maxHeaderSize: 8192 }, (request, response) => {
    if (request.url === '/health') {
      response.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      response.end(JSON.stringify(health ?? { ok: false }));
    } else { response.writeHead(404); response.end(); }
  });
  server.on('upgrade', async (request, socket, head) => {
    if (!access.multiplayer.enabled) { socket.end('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\nContent-Length: 0\r\n\r\n'); return; }
    let url;
    try { url = new URL(request.url, 'http://localhost'); } catch { socket.destroy(); return; }
    if (url.pathname !== '/rooms' || head.length > 1024 || (ROOM_ORIGIN && request.headers.origin!==ROOM_ORIGIN)) { socket.destroy(); return; }
    const ticket = url.searchParams.get('transfer');
    const invitedBy = url.searchParams.get('invite');
    const joinCode = url.searchParams.get('code');
    const cityCode = url.searchParams.get('privateCity');
    const headers = { 'sec-websocket-key': request.headers['sec-websocket-key'], 'sec-websocket-version': request.headers['sec-websocket-version'],
      upgrade: request.headers.upgrade, 'x-tradecity-country': request.headers['x-tradecity-country'] };
    if(request.headers.upgrade?.toLowerCase()!=='websocket'||!/^([A-Za-z0-9+/]{22})==$/.test(headers['sec-websocket-key']??'')){socket.destroy();return;}
    const lease=gate.take(request,socket,head,url);
    if(!lease)return;
    if (cityCode !== null) {
      const allowed=studioCode.test(cityCode)?Boolean(DIRECTORY_URL&&REGION_KEY.length>=32):
        Boolean(REGION==='global'&&FEATURES_URL&&boutiqueKey&&paidCityCode.test(cityCode));
      if (!allowed ||
          !/^[A-Za-z0-9+/]{22}==$/.test(headers['sec-websocket-key'] ?? '') ||
          ticket || invitedBy || joinCode !== null || url.searchParams.has('host')) { socket.destroy(); return; }
      socket.pause();
      socket.on('error', () => socket.destroy());
      try {
        const city=await loadPaidCity(cityCode);
        if (!city || socket.destroyed) { socket.destroy(); return; }
        const worker=workers.get(paidRoomWorkers.get(cityCode)?.worker) ?? [...workers.values()]
          .filter(ready).sort((a,b)=>a.players-b.players)[0];
        if (!ready(worker)) { socket.destroy(); return; }
        const revision=randomUUID();
        paidRoomWorkers.set(cityCode,{worker:worker.proc.id,revision});
        gate.handoff(lease,worker.proc,socket,{t:'upgrade',city,revision,headers,head:head.toString('base64')});
      } catch { socket.destroy(); }
      return;
    }
    const codeRoom = joinCode && roomCodes.get(normalizeRoomCode(joinCode));
    if (joinCode !== null && (!codeRoom || ticket || invitedBy || url.searchParams.has('host'))) {
      socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\nContent-Length: 0\r\n\r\n'); return;
    }
    const hostToken = url.searchParams.get('host');
    const host = hostToken && checkBoutique(hostToken, 'host');
    if (hostToken && (ticket || invitedBy || !host || !themes.has(host.theme) || !Number.isInteger(host.owner) ||
      typeof host.claim !== 'string' || hostClaims.has(host.claim))) { socket.destroy(); return; }
    const hostKey = host ? host.owner + ':' + host.theme : null;
    const claim = invitedBy && invitations.get(invitedBy);
    if (invitedBy && (ticket || !claim || claim.expires <= Date.now())) { socket.destroy(); return; }
    const transfer = ticket && transfers.get(ticket);
    if (ticket && (!transfer || transfer.used || !transfer.target.proc.isConnected())) { socket.destroy(); return; }
    const w = transfer ? transfer.target : claim ? workers.get(claim.worker) : codeRoom ? workers.get(codeRoom.worker) : workers.get(hostedRooms.get(hostKey)) ?? pick();
    if (!ready(w)) { socket.destroy(); return; }
    if (transfer) transfer.used = true;
    else if (claim) invitations.delete(invitedBy);
    else if (host) { hostClaims.set(host.claim, host.expires); hostedRooms.set(hostKey, w.proc.id); }
    else if (!codeRoom) {
      // Count the seat now; the worker's own report corrects it a moment later.
      if (w.seats > 0) w.seats--; else w.seats = AUTO_CAPACITY - 1;
      w.players++;
    }
    socket.pause();
    gate.handoff(lease,w.proc,socket,{ t: 'upgrade', headers, head: head.toString('base64'),
      ticket: transfer ? ticket : null, invite: claim ? invitedBy : null, codeRoom: codeRoom?.room, host: host ? { key: hostKey, theme: host.theme } : null, moved: transfer?.player });
  });
  server.listen(PORT, process.env.ROOMS_BIND_HOST || undefined, () => console.log(`tradecity rooms on :${PORT}, ${WORKERS} workers, ${AUTO_CAPACITY} automatic, ${CAPACITY} total per room`));
  let checkingPaidRooms=false;
  setInterval(async ()=>{
    if (checkingPaidRooms || !paidRoomWorkers.size) return;
    checkingPaidRooms=true;
    try {
      await Promise.allSettled([...paidRoomWorkers].map(async ([code,routing])=>{
        const city=await loadPaidCity(code), worker=workers.get(routing.worker);
        if (paidRoomWorkers.get(code)===routing && worker?.proc.isConnected()) {
          worker.proc.send({t:'paid-room-update',code,city});
        }
      }));
    } finally { checkingPaidRooms=false; }
  },5000).unref();

  function workerFor(room) { return [...workers.values()].find(w => w.rooms.some(entry => entry.id === room)); }
  function askWorker(worker, command, event) {
    if (!worker?.proc.isConnected()) return Promise.resolve({ error: 'This room is no longer active.' });
    const request = randomUUID();
    return new Promise(resolve => {
      const done = result => { clearTimeout(timer); pending.delete(request); resolve(result); };
      const timer = setTimeout(() => done({ error: 'The action could not be confirmed. Refresh the room before retrying.' }), 2000);
      pending.set(request, { worker: worker.proc.id, done });
      worker.proc.send({ t: 'moderate', command, event, request }, error => { if (error) done({ error: 'The room worker disconnected.' }); });
    });
  }
  async function moderate(event) {
    const source = workerFor(event.room);
    if (event.action !== 'move' || event.destination === 'new') return askWorker(source, 'local', event);
    const target = workerFor(event.destination);
    if (!target) return { error: 'The destination room is no longer active.' };
    if (source === target) return askWorker(source, 'local', event);
    if (!source?.proc.isConnected()) return { error: 'The player has already left.' };
    const ticket = randomBytes(24).toString('base64url');
    const command = { ...event, ticket };
    const reserved = await askWorker(target, 'reserve', command);
    if (reserved.error) return reserved;
    const captured = await askWorker(source, 'capture', command);
    if (captured.error) { target.proc.send({ t: 'moderate', command: 'release', event: command }); return captured; }
    return new Promise(resolve => {
      const done = result => {
        clearTimeout(timer);
        transfers.delete(ticket);
        if (target.proc.isConnected()) target.proc.send({ t: 'moderate', command: 'release', event: command });
        if (result.error && source.proc.isConnected()) source.proc.send({ t: 'moderate', command: 'cancel', event: command });
        resolve(result);
      };
      const timer = setTimeout(() => done({ error: 'The player did not reconnect to the destination.' }), 6500);
      transfers.set(ticket, { source, target, event: command, player: captured.player, done });
      source.proc.send({ t: 'moderate', command: 'handoff', event: command }, error => { if (error) done({ error: 'The source worker disconnected.' }); });
    });
  }
  const operations = OPS_KEY?.length >= 32 ? startRoomOperations({
    key: OPS_KEY, port: Number(process.env.ROOMS_OPS_PORT) || 2568, auditPath: process.env.ROOMS_AUDIT_PATH || './room-audit.jsonl', capacity: CAPACITY,
    analyticsPath: process.env.ROOMS_ANALYTICS_PATH || process.env.ROOMS_AUDIT_PATH && process.env.ROOMS_AUDIT_PATH+'.traffic.json' || './room-traffic.json',
    snapshot: () => ({ health, resources, rooms: [...workers.values()].flatMap(worker => worker.rooms) }),
    moderate, voice,
  }) : null;

  // Every second the workers get the whole server's figures, so any of them can answer /health.
  setInterval(() => {
    const all = [...workers.values()].filter(ready);
    const sum = key => all.reduce((n, w) => n + w.stats[key], 0);
    health = {
      rankedOutbox:rankings?.stats(),
      admission:gate.stats(), skippedSnapshots:sum('skippedSnapshots'), region:REGION, customCapacity:MAX_CUSTOM_CAPACITY, at: Date.now(), ok: all.length === WORKERS, workers: all.length, rooms: sum('rooms'), players: sum('players'),
      capacity: CAPACITY, autoCapacity: AUTO_CAPACITY, automaticOpenSeats: all.reduce((total, worker) => total + worker.seats, 0),
      joined: sum('joined'), dropped: sum('dropped'),
      tickMs: Math.max(0, ...all.map(w => w.stats.tickMs)), lagMs: Math.max(0, ...all.map(w => w.stats.lagMs)),
      rssMb: sum('rssMb') + Math.round(process.memoryUsage().rss / 1048576), uptimeS: Math.round((Date.now() - started) / 1000),
      each: all.map(w => ({ id: w.proc.id, players: w.stats.players, rooms: w.stats.rooms, tickMs: w.stats.tickMs, lagMs: w.stats.lagMs, rssMb: w.stats.rssMb })),
    };
    for (const [ticket, claim] of invitations) if (claim.expires <= Date.now()) invitations.delete(ticket);
    for (const [claim, expires] of hostClaims) if (expires <= Date.now()) hostClaims.delete(claim);
    if (operations) { resources = sampleResources(); operations.record(health,all.map(w=>[w.proc.id,w.stats]),all.flatMap(w=>w.rooms)); }
  }, 1000);

  for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => {
    stopping = true; gate.close(); server.close(); operations?.close();
    for (const w of workers.values()) w.proc.kill('SIGTERM');
    setTimeout(() => process.exit(0), 2500).unref();
    cluster.on('exit', () => { if (!Object.keys(cluster.workers).length) process.exit(0); });
  });
}

// ── A worker: its own rooms and players. ──────────────────────────────────────────────────────
async function worker() {
  await warmLudoDice();
  const rooms = new Map();        // room id → { id, players: Map<id, player>, dirty }
  const recipients=players=>players.map(p=>[p.room.id,p.id,rankingKey(p),p.account??null]);
  const roomAccounts=room=>[...room.players.values()].map(p=>p.account).filter(Boolean);
  const activeKeys=room=>[...room.players.values()].filter(p=>p.name).map(rankingKey);
  function readRank(player,game,mode,keys=activeKeys(player.room)){
    process.send({t:'recreation-board',game,mode,keys,roomAccounts:roomAccounts(player.room),recipients:recipients([player])});
  }
  function rankResults(players,game,mode,entries,keys){
    if(!players.length)return;
    keys??=activeKeys(players[0].room);
    const looks=new Map(players.map(player=>[rankingKey(player),player.look]));
    const results=entries.map(entry=>({...entry,looks:entry.members.map(member=>looks.get(member))}));
    process.send({t:'recreation-board',game,mode,entries:results,keys,roomAccounts:roomAccounts(players[0].room),recipients:recipients(players)});
  }
  const row=(players,points,ms)=>({members:players.map(rankingKey),names:players.map(p=>p.name),points,ms});
  function boardAudio(room,table,game,state) {
    const effect=state?boardSound(game,state):null;
    const reaction=state?boardReaction(game,state):'start';
    if(!effect&&!reaction)return;
    const delay=contactDelay(game,state);
    for(const p of room.players.values()){
      if(p.name&&!huntActive(p))send(p.socket,{t:'chair-audio',table,effect,reaction,delay});
    }
  }
  const audience=createTableAudience(send,{isolated:huntActive});
  // Cumulative totals leave each worker with its existing health sample.
  // Only server round transitions increment them, never spectators or polling.
  function countGame(game,phase){
    const key=game+'-'+phase;
    stats.games[key]=(stats.games[key]??0)+1;
  }
  const verdict=venueVerdicts(send,huntCanSend);
  const terrace=createTerraceGames(send,{verifyPreset:token=>checkBoutique(token,'house'),verdict,boardAudio,audience,countGame,
    physicalDice(input){
      const seed=randomBytes(4).readUInt32LE(),flick=diceFlick(input??[55,-25]);
      const {face,duration}=diceToss(seed,flick);
    return {face,launch:{seed,flick,duration}};
    },
    requestBoard(player,game){readRank(player,game,'multiplayer');},
    record(players,game,winner,ms){
      rankResults(players,game,'multiplayer',players.map((player,index)=>row([player],winner===index?3:winner===-1?1:0,ms)));
    },
  });
  const hunt=createHideSeek({send,verdict,countGame,requestBoard:readRank,record:rankResults,
    onIsolation(room){roster(room);if(canUseVoice(room))voice.refresh(room);},
  });
  const arena=createArenaMatches({send,verdict,countGame,requestBoard:readRank,
    record(kind,people,rows){
      if(people.length)rankResults(people,kind,'multiplayer',rows.map(({player,points,ms})=>row([player],points,ms)));
    }
  });
  const recreation=createParkEvents({send,verdict,countGame,boardAudio,audience,requestBoard:readRank,record:rankResults});
  const dining=createDining(send,Date.now,p=>Boolean(huntActive(p)||p.arena||p.chair||p.parkEvent||p.inTaxi));
  const chairs=createTableChairs(send,terrace,recreation,Date.now,audience);
  const maze=createParkMaze({send,countGame,
    requestBoard(player){process.send({t:'maze-board-read',roomAccounts:roomAccounts(player.room),recipients:recipients([player])});},
    record(score, players){process.send({t:'maze-board-write',roomAccounts:roomAccounts(players[0].room),score:{...score,looks:players.map(p=>p.look)},recipients:recipients(players)});},
  });
  let nextPlayer = 1, nextRoom = 1, access = defaultAccess;
  const canUseVoice = room => voiceEnabled && Boolean(boutiqueKey && FEATURES_URL) && access.nearbyVoice.enabled && room?.city?.voice!==false;
  const prefix = `w${cluster.worker.id}r`;
  const stats = { skippedSnapshots:0, joined: 0, dropped: 0, tickMs: 0, lagMs: 0, roomStarts:0, countryJoins:{}, entries:{}, games:{} };
  const voice = voiceWorker(send, (player, target, name, reason, targetAccount, details) => process.send({
    t: 'voice-report', returnTo: { room: player.room.id, player: player.id },
    report: { reporter:player.voice.id, reporterAccount:player.voice.account, reporterName:player.name, target,targetAccount,name,reason,details,room:player.room.id },
  }), boutiqueKey && FEATURES_URL ? token=>checkBoutique(token,'voice-account') : null, ()=>access.nearbyVoice.audience==='adults');

  const clean = name => String(name ?? '').replace(/[^\p{L}\p{M}\p{N} '._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Visitor';
  function applyPlayerProfile(player, message) {
    const profile=checkBoutique(message.profile,'player-profile');
    if(profile && typeof profile.name==='string' && ['regular','gold','lagoon','plum'].includes(profile.plate)) {
      if (player.room.blockedAccounts.has(profile.account)) {
        player.socket.close(4003, 'Account blocked from this room');
        leave(player);
        return false;
      }
      player.account=Number.isSafeInteger(profile.account) && profile.account > 0 ? profile.account : null;
      player.name=clean(profile.name);
      player.plate=profile.plate;
    } else if(!player.name) {
      player.name=typeof message.name==='string' && /^Guest \d{4}$/.test(message.name) ? message.name : 'Guest '+randomInt(1000,10000);
      player.plate='guest';
    }
    if ('extras' in message) player.extras=Number.isInteger(message.extras)&&message.extras>=0&&message.extras<12?message.extras:null;
    if (Number.isInteger(message.look)) player.look=Math.abs(message.look)%LOOKS;
    if(player.returnTicket){terrace.reconnect(player,player.returnTicket);player.returnTicket=null;}
    return true;
  }
  function roomFor() {
    for (const room of rooms.values()) if (!room.host && !room.city && room.players.size + room.held.size < AUTO_CAPACITY) return room;
    return newRoom();
  }
  function newRoom(host,city) {
    const code = host || city ? null : Array.from(randomBytes(8), byte => roomCodeAlphabet[byte & 31]).join('');
    const room = { host, city, code, id: prefix + nextRoom++, createdAt: Date.now(), players: new Map(), held: new Map(),
      blockedAccounts: new Map(), joins: 0, peak: 0, dirty: false };
    rooms.set(room.id, room);
    stats.roomStarts++;
    if (code) process.send({ t: 'room-code-open', code, room: room.id });
    return room;
  }
  function removeEmptyRoom(room) {
    if (room.players.size || room.held.size || !rooms.delete(room.id)) return false;
    if (OPS_KEY) process.send({ t: 'room-ended', room: roomSummary(room), at: Date.now() });
    if (room.code) process.send({ t: 'room-code-close', code: room.code });
    if (room.host) process.send({ t: 'hosted-room-closed', key: room.host.key });
    if (room.city) process.send({ t: 'paid-room-closed', code: room.city.code, revision:room.cityRevision });
    return true;
  }
  function send(socket, message) {
    // Drop stale movement first. Preserve reliable events for short stalls.
    if(socket.bufferedAmount>1024*1024){socket.terminate();return;}
    if(message instanceof ArrayBuffer && socket.bufferedAmount>65536){
      stats.skippedSnapshots++;
      if(socket.player?.room)socket.player.room.dirty=true;
      return;
    }
    if (socket.readyState === 1) socket.send(typeof message === 'string' || message instanceof ArrayBuffer ? message : JSON.stringify(message));
  }
  // An emote (or a pet's bark or meow) goes to the players near the sender, at most about one a second.
  function emote(player, id) {
    const time = Date.now();
    if (!EMOTES.includes(id) || !player.at || time - (player.emotedAt ?? -Infinity) < EMOTE_GAP_MS) return;
    player.emotedAt = time;
    markActive(player);
    const [x, y, z] = player.at, message = JSON.stringify({ t: 'emote', id: player.id, e: id });
    for (const other of player.room.players.values()) {
      if (other === player || !other.name || !other.at) continue;
      if (Math.hypot(other.at[0] - x, other.at[1] - y, other.at[2] - z) <= EMOTE_REACH) send(other.socket, message);
    }
  }
  function roster(room) {
    room.dirty = true;   // a newcomer needs everyone's position, even people standing still
    const message = JSON.stringify({ t: 'roster', players: [...room.players.values(),...(room.paused?.values()??[])].filter(p => p.name).map(p => [p.id, p.name, p.look, p.outfit ?? null, p.away, p.plate,p.extras??null]) });
    for (const p of room.players.values()) {
      if(!p.hunt?.practice||!huntActive(p)){send(p.socket,message);continue;}
      const players=[...p.hunt.players.keys()].map(a=>[a.id,a.name,a.look,a.outfit??null,false,a.plate,a.extras??null]);
      send(p.socket,{t:'roster',players});
    }
  }
  function roomSummary(room) {
    return { id: room.id, name: displayName(room), capacity: capacityOf(room), worker: cluster.worker.id,
      createdAt: room.createdAt, theme: room.host?.theme, kind: room.city?.kind, reserved: room.held.size,
      code: room.city?.code ?? room.code, joins: room.joins, peak: room.peak, blocked: [...room.blockedAccounts.values()],
      players: [...room.players.values()].map(p => ({ id: p.connection, name: p.name, joinedAt: p.joinedAt, country: p.country,
        zone: p.zone, rttMs: p.rttMs, away: p.away, account: Boolean(p.account) })),
    };
  }

  function recordJoin(room, player) {
    room.players.set(player.id, player);
    room.joins++;
    room.peak = Math.max(room.peak, room.players.size);
  }

  function load(includeRooms = false) {
    let players = 0, seats = 0;
    for (const room of rooms.values()) { players += room.players.size; if (!room.host && !room.city) seats += Math.max(0, AUTO_CAPACITY - room.players.size - room.held.size); }
    const roomList = includeRooms && OPS_KEY ? [...rooms.values()].map(roomSummary) : undefined;
    process.send({ t: 'load', players, seats, rooms: roomList, stats: { ...stats, players, rooms: rooms.size, tickMs: round(stats.tickMs), lagMs: round(stats.lagMs), rssMb: Math.round(process.memoryUsage().rss / 1048576) } });
  }

  function welcome(player) {
    const {room,socket}=player, cap=capacityOf(room);
    const entrySlot=room.entrySlot??0;
    room.entrySlot=(entrySlot+1)%6;
    send(socket,{ t:'welcome',entrySlot,id:player.id,room:room.id,roomName:displayName(room),code:room.code,city:room.city,
      resume:player.resume,cap,autoCap:room.city?cap:AUTO_CAPACITY,theme:room.host?.theme,voice:canUseVoice(room),voiceAudience:access.nearbyVoice.audience,
      maze:true,terrace:true,chairs:true,dining:!openingSoon('ama'),parkEvents:true,hideSeek:true,fame:true,voiceAccount:Boolean(boutiqueKey&&FEATURES_URL) });
  }

  function join(socket, country, room = roomFor(), moved) {
    const player = { lastActivity: Date.now(), away: false, idleDeadline: 0, resume: randomBytes(24).toString('base64url'), id: nextPlayer++, connection: randomUUID(), socket, room, name: null, look: 0, at: null,
      country: typeof country === 'string' && /^[A-Z]{2}$/.test(country) && country !== 'XX' ? country : null,
      zone: null, joinedAt: Date.now(), pingAt: null, rttMs: null, heard: 0, budget: BUDGET, alive: true };
    if (moved) Object.assign(player, moved, {entered:true});
    recordJoin(room, player);
    stats.joined++;
    if(!moved){
      const region=player.country??'ZZ';
      stats.countryJoins[region]=(stats.countryJoins[region]??0)+1;
    }
    welcome(player);
    if (player.name) roster(room);
    load();
    return player;
  }

  function moderate({ room, action, player: connection, destination, ticket }, command) {
    const source = rooms.get(room);
    const player = source && [...source.players.values()].find(p => p.connection === connection);
    const target = rooms.get(destination);
    if (command === 'reserve') {
      if (!target || target.players.size + target.held.size >= capacityOf(target)) return { error: 'The destination is full or closed.' };
      target.held.set(ticket, setTimeout(() => releaseSeat(target, ticket), 12_000));
      load(true);
      return { ok: true };
    }
    if (command === 'release') { if (target) releaseSeat(target, ticket); return { ok: true }; }
    if (action === 'unblock') {
      for (const [account, block] of source?.blockedAccounts ?? []) {
        if (block.id !== connection) continue;
        source.blockedAccounts.delete(account);
        load(true);
        return { ok: true };
      }
      return { error: 'This account is no longer blocked.' };
    }
    if (!player || player.socket.readyState !== 1) return { error: 'This player has already left the room.' };
    if (command === 'capture') {
      if (player.transfer) return { error: 'Another move is already underway.' };
      player.transfer = ticket;
      const { connection, name, plate, look, outfit, extras, at, country, zone, joinedAt, account } = player;
      return { player: { connection, name, plate, look, outfit, extras, at, country, zone, joinedAt, account } };
    }
    if (command === 'handoff' || command === 'cancel' || command === 'finish') {
      if (player.transfer !== ticket) return { error: 'This transfer expired.' };
      if (command === 'handoff') send(player.socket, { t: 'transfer', ticket });
      else if (command === 'cancel') player.transfer = null;
      else { player.socket.close(4004, 'Moved by moderator'); leave(player); load(true); }
      return { ok: true };
    }
    if (player.transfer) return { error: 'A move is already underway.' };
    if (action === 'kick' || action === 'block') {
      if (action === 'block') {
        if (!player.account) return { error: 'Guest connections can only be kicked.' };
        source.blockedAccounts.set(player.account, { id: connection, name: player.name, at: Date.now() });
      }
      for (const peer of source.players.values()) {
        if (peer !== player && !(action === 'block' && peer.account === player.account)) continue;
        peer.socket.close(4003, action === 'block' ? 'Account blocked from this room' : 'Removed by moderator');
        leave(peer);
      }
      load(true);
      return { ok: true };
    }
    const next = destination === 'new' ? newRoom() : target;
    if (!next || next === source || next.players.size + next.held.size >= capacityOf(next)) return { error: 'The destination is full or unavailable.' };
    if (next.blockedAccounts.has(player.account)) return { error: 'The account is blocked in that destination room.' };
    leave(player);
    activity(player, Date.now());
    player.room = next;
    recordJoin(next, player);
    player.voice=null;
    welcome(player);
    roster(next);
    load(true);
    return { ok: true, room: next.id };
  }

  function releaseSeat(room, ticket) {
    clearTimeout(room.held.get(ticket));
    room.held.delete(ticket);
    if(room.paused?.delete(ticket))roster(room);
    removeEmptyRoom(room);
    load(true);
  }
  function leave(player) {
    const { room } = player;
    if (!room.players.has(player.id)) return;
    audience.stop(player);
    dining.leave(player);
    chairs.leave(player);
    player.chairSnapshot=null;
    terrace.leave(player);
    arena.leave(player,true);
    recreation.leave(player);
    hunt.leave(player);
    maze.leave(player);
    if (!room.players.delete(player.id)) return;
    player.voice = null;
    if (player.invitation && room.held.has(player.invitation.ticket)) closeInvitation(room, player.invitation.ticket);
    player.invitation = null;
    if (!removeEmptyRoom(room)) roster(room);
    load();
  }

  function closeInvitation(room, ticket) {
    releaseSeat(room, ticket);
    process.send({ t: 'room-invitation-cancel', ticket });
  }
  function shareRoom(player) {
    const { room } = player;
    if (player.invitation && room.held.has(player.invitation.ticket)) {
      send(player.socket, { t: 'room-invite-ready', ...player.invitation, roomName: displayName(room) });
      return;
    }
    if (room.players.size + room.held.size >= capacityOf(room)) {
      send(player.socket, { t: 'room-invite-ready', error: 'This room is full. Try again when a seat opens.' });
      return;
    }
    const ticket = randomBytes(24).toString('base64url');
    const expires = Date.now() + INVITE_TTL;
    player.invitation = { ticket, expires };
    room.held.set(ticket, setTimeout(() => closeInvitation(room, ticket), INVITE_TTL));
    process.send({ t: 'room-invitation', ticket, expires });
    send(player.socket, { t: 'room-invite-ready', ticket, expires, roomName: displayName(room) });
    load(true);
  }

  // A room receipt only attests to observed play. A connected socket or an
  // initial spawn packet by itself does not qualify.
  function confirmActivity(player,position){
    if(!player.visit||Date.now()-player.joinedAt<3000)return;
    const previous=player.activityPose;
    const walked=position&&previous&&position[4]>0&&
      Math.hypot(position[0]-previous[0],position[2]-previous[2])>=.16;
    const playing=player.terraceTable?.phase==='playing'||player.parkEvent?.phase==='playing'||
      player.arena?.phase==='playing'&&!player.arena.spectators.has(player)||player.mazeRun||huntActive(player);
    if(!walked&&!playing)return;
    const at=Date.now();
    const signature=createHmac('sha256',boutiqueKey).update('activity/v1/'+player.visit+'/'+at).digest('base64url');
    player.visit=null;
    send(player.socket,{t:'room-activity-proof',proof:at+'.'+signature});
  }
  function markActive(player) {
    if(!activity(player,Date.now()))return;
    send(player.socket,{t:'room-presence',state:'active'});
    roster(player.room);
  }
  function measurePresence(room, now) {
    const needsSeat=!room.host;
    let changed=false;
    for(const player of room.players.values()){
      const state=presence(player,now,needsSeat);
      if(state==='unchanged')continue;
      if(state==='release'){
        player.socket.close(4005,'Seat released after inactivity');
        leave(player);
        continue;
      }
      send(player.socket,{t:'room-presence',state,deadline:player.idleDeadline});
      changed=true;
    }
    if(changed && rooms.has(room.id))roster(room);
  }

  function receive(player, data, binary) {
    if (++player.heard > LIMIT) { stats.dropped++; player.resume=null; player.socket.terminate(); return; }
    if (player.budget <= 0) return;
    player.budget--;
    if (binary) {
      if (player.inTaxi) return;
      const position = player.name && decodePosition(data);
      if (!position) return;
      if(!player.entered){
        player.entered=true;
        const key=player.country??'ZZ';
        stats.entries[key]=(stats.entries[key]??0)+1;
      }
      if(player.visit)confirmActivity(player,position);
      if(movementCounts(player.activityPose,position)){
        player.activityPose=position;
        markActive(player);
      }
      if(huntActive(player)){
        const accepted=hunt.position(player,position,Date.now());
        if(accepted){player.at=accepted;player.room.dirty=true;}
        return;
      }
      const [x, y, z, yaw, speed, pose = 0] = position, was = player.at;
      // A jump bigger than a step is allowed (lifts and the map move you), but it isn't blended:
      // the game shows them at the new spot, so nobody is seen sliding through walls.
      const jump = was && Math.hypot(x - was[0], z - was[2]) > MAX_STEP ? 1 : 0;
      player.at = [x, y, z, yaw, speed, jump | (pose << 1)];
      maze.track(player,position);
      recreation.track(player,position);
      player.room.dirty = true;
      return;
    }
    let message;
    try { message = JSON.parse(data); } catch { return; }
    if(!message||typeof message.t!=='string'||message.t.length>64)return;
    if(player.visit)confirmActivity(player);
    if (message?.t === 'hi' && !player.name) {
      if (!applyPlayerProfile(player,message)) return;
      if(boutiqueKey?.length>=32&&typeof message.visit==='string'&&/^[a-f0-9-]{36}$/.test(message.visit))player.visit=message.visit;
      if(typeof message.recreationId==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(message.recreationId))
        player.recreationId=message.recreationId;
      player.outfit = wardrobe(message.wardrobe);
      const zone = message.zone;
      player.zone = typeof zone === 'string' && zone.length <= 64 && /^(?:UTC|[A-Za-z_]+(?:\/[A-Za-z0-9_+\-]+)+)$/.test(zone) ? zone : null;
      roster(player.room);
    } else if (message?.t === 'player-profile' && player.name) {
      if (!applyPlayerProfile(player,message)) return;
      roster(player.room);
    } else if (message?.t === 'wardrobe' && player.name) {
      const outfit = wardrobe(message.token);
      if (player.outfit !== outfit) { player.outfit = outfit; roster(player.room); }
    } else if (message?.t === 'room-invite' && player.name) { markActive(player); shareRoom(player); }
    else if (message?.t === 'room-activity' && player.name) markActive(player);
    else if(message.t==='room-nudge'&&player.name&&player.at&&!player.away&&!huntActive(player)){
      const peer=player.room.players.get(message.id),time=Date.now();
      if(!peer?.away||!peer.at||huntActive(peer)||time<(player.nextNudge??0)||time<(peer.receiveNudge??0))return;
      if(Math.hypot(...peer.at.slice(0,3).map((v,i)=>v-player.at[i]))>3)return;
      player.nextNudge=time+30000;peer.receiveNudge=time+60000;
      send(peer.socket,{t:'room-nudge',name:player.name});
    }
    else if (message?.t === 'emote' && player.name && !huntActive(player)) emote(player, message.e);
    else if(message?.t==='fame-board' && player.name && !huntActive(player)){
      const time=Date.now();
      if(time-(player.fameAsked??-Infinity)>=3000){
        player.fameAsked=time;
        process.send({t:'fame-read',recipient:[player.room.id,player.id],updated:message.updated});
      }
    }
    else if(typeof message?.t==='string'&&message.t.startsWith('dine-')&&player.name){if(openingSoon('ama'))return send(player.socket,{t:'dine-error',error:'Waakye Wura is opening soon.'});markActive(player);dining.receive(player,message);}
    else if(message.t==='chair-escort'&&player.name&&!huntActive(player))verdict.begin(player,message);
    else if(message?.t==='park-arena'&&player.name&&!huntActive(player)){markActive(player);arena.receive(player,message);}
    else if(player.arena&&typeof message?.t==='string'&&/^(?:chair-|seek-|maze-|table-|park-)/.test(message?.t)&&!['park-sync','park-board'].includes(message.t))return;
    else if(typeof message?.t==='string'&&message.t.startsWith('seek-')&&player.name){markActive(player);hunt.receive(player,message);}
    else if ((message?.t==='chair-watch'||message?.t==='chair-unwatch')&&player.name){markActive(player);audience.receive(player,message);}
    else if (typeof message?.t === 'string' && message.t.startsWith('chair-') && player.name && !huntActive(player)) { markActive(player); chairs.receive(player,message); }
    else if (typeof message?.t === 'string' && message.t.startsWith('table-') && player.name && !huntActive(player) && !player.parkEvent) { markActive(player); terrace.receive(player,message); }
    else if (typeof message?.t === 'string' && message.t.startsWith('park-') && player.name && !huntActive(player)) {markActive(player);recreation.receive(player,message);}
    else if (typeof message?.t === 'string' && message.t.startsWith('maze-') && player.name && !huntActive(player) && !player.parkEvent && !player.terraceTable) {markActive(player);maze.receive(player,message);}
    else if (typeof message?.t === 'string' && message.t.startsWith('voice-') && canUseVoice(player.room)){
      if(message.t==='voice-talk' && message.active===true && player.voice)markActive(player);
      voice.receive(player, message);
    }
  }

  let expected = performance.now() + TICK;
  setInterval(() => {
    const begun = performance.now();
    stats.lagMs = Math.max(0, begun - expected);
    expected = begun + TICK;
    for (const room of rooms.values()) {
      const time=Date.now();
      terrace.tick(room,time);
      recreation.tick(room,time);
      arena.tick(room,time);
      audience.tick(room);
      chairs.tick(room);
      if(!openingSoon('ama'))dining.tick(room,time);
      hunt.tick(room,time);
      if (!room.dirty) {
        // Release the last delayed frame even if everyone stops moving.
        for(const round of room.hunts??[])if(round.phase==='seeking'){
          for(const [viewer,state] of round.players){
            if(state.frames?.[0]?.at<=time-4000){
              let frame=state.frames.shift();
              while(state.frames[0]?.at<=time-4000)frame=state.frames.shift();
              send(viewer.socket,encodeSnapshot(frame.list));
            }
          }
        }
        continue;
      }
      room.dirty = false;
      const placed=[...room.players.values(),...(room.paused?.values()??[])].filter(player=>player.at);
      if(placed.some(huntActive)){
        for(const viewer of room.players.values()){
          const candidates=viewer.hunt?.practice&&huntActive(viewer)?[...viewer.hunt.players.keys()]:placed;
          const list=candidates.filter(other=>huntCanSend(viewer,other)).map(player=>[player.id,...player.at]);
          if(huntActive(viewer)&&viewer.hunt.players.get(viewer)?.tagged){
            // Never transmit a live rival position to an eliminated client.
            const queue=viewer.hunt.players.get(viewer).frames??=[];
            queue.push({at:time,list});
            if(queue.length===1&&!viewer.hunt.players.get(viewer).watchReady){
              viewer.hunt.players.get(viewer).watchReady=true;
              send(viewer.socket,encodeSnapshot([]));
            }
            if(queue[0].at<=time-4000){
              let frame=queue.shift();
              while(queue[0]?.at<=time-4000)frame=queue.shift();
              send(viewer.socket,encodeSnapshot(frame.list));
            }
          }else send(viewer.socket,encodeSnapshot(list));
        }
      } else {
        const snapshot=encodeSnapshot(placed.map(player=>[player.id,...player.at]));
        for(const player of room.players.values())send(player.socket,snapshot);
      }
    }
    stats.tickMs = performance.now() - begun;
  }, TICK);
  // Budgets refill once a second; the hard limit counter resets with them.
  function endPaidRoom(room) {
    for (const player of room.players.values()) player.socket.close(4006,'This private city has ended.');
    for (const ticket of room.held.keys()) closeInvitation(room,ticket);
    removeEmptyRoom(room);
  }
  setInterval(() => {
    for (const room of rooms.values()) {
      if (room.city && Date.parse(room.city.expiresAt)<=Date.now()) endPaidRoom(room);
      for (const p of room.players.values()) { p.budget = BUDGET; p.heard = 0; }
    }
  },1000);
  setInterval(() => {
    const now=Date.now();
    for(const room of rooms.values()){
      measurePresence(room,now);
      for(const player of room.players.values())maze.expire(player,now);
    }
    load(true);
  }, 1000);
  if (voiceEnabled) setInterval(() => { for (const room of rooms.values()) if(canUseVoice(room))voice.refresh(room); }, 300);
  if (voiceEnabled && FEATURES_URL && boutiqueKey) {
    let loadingFriends=false;
    async function refreshVoiceFriends() {
      if (loadingFriends) return;
      const accounts=new Set();
      for (const room of rooms.values()) for (const player of room.players.values()) {
        if (player.voice?.account) accounts.add(Number(player.voice.account));
      }
      if (accounts.size<2) return;
      loadingFriends=true;
      try {
        const url=new URL('/api/internal/voice/friends',FEATURES_URL);
        const response=await fetch(url,{method:'POST',headers:{origin:url.origin,'content-type':'application/json',
          'x-tradecity-room-key':boutiqueKey},body:JSON.stringify({accounts:[...accounts]}),signal:AbortSignal.timeout(2000)});
        if (response.ok) voice.relationships(accounts,await response.json());
      } catch {
        // The room stops pairing voice when its last relationship snapshot expires.
      } finally { loadingFriends=false; }
    }
    setInterval(refreshVoiceFriends,3000);
  }

  const wss = new WebSocketServer({ noServer: true, path: '/rooms', maxPayload: voiceEnabled ? 8192 : 1024, perMessageDeflate: false });
  function measureRoundTrip(socket,player){
    player.pingAt=performance.now();
    player.probe=randomBytes(8);
    socket.ping(player.probe);
  }
  function attach(socket, player) {
    socket.player = player;
    const intro=setTimeout(()=>{if(!player.name)socket.close(4008,'Join timed out');},10000);
    socket.once('close',()=>clearTimeout(intro));
    socket.on('message', (data, binary) => receive(player, data, binary));
    socket.on('pong', payload=>{
      if(!player.probe||!payload.equals(player.probe))return;
      player.alive=true;
      player.probe=null;
      player.rttMs=Math.round(performance.now()-player.pingAt);
      send(socket,{t:'room-latency',ms:player.rttMs});
    });
    // Short rounds can finish before the first regular heartbeat.
    measureRoundTrip(socket,player);
    socket.on('close', code => {
      const {room, resume} = player;
      if(code===1006 && resume && !player.transfer && room.players.has(player.id)){
        // A suspended device can keep a visible, inert stand-in only for the
        // lifetime of its reserved seat. Never disclose a hidden hunt position.
        if(player.name&&player.at&&!huntActive(player)&&!player.inTaxi&&!player.parkEvent){
          const [x,y,z,yaw]=player.at;
          (room.paused??=new Map()).set(resume,{id:player.id,name:player.name,look:player.look,
            outfit:player.outfit,extras:player.extras,plate:player.plate,away:true,at:[x,y,z,yaw,0,0]});
        }
        room.held.set(resume,setTimeout(()=>closeInvitation(room,resume),RECONNECT_WINDOW));
        process.send({t:'room-invitation',ticket:resume,expires:Date.now()+RECONNECT_WINDOW});
      }
      leave(player);
    });
    socket.on('error', () => socket.terminate());
  }
  process.on('message', (message, socket) => {
    if (message?.t === 'upgrade' && socket) {
      socket.once('close',()=>{if(process.connected)process.send({t:'released',lease:message.lease});});
      const reserved = message.ticket || message.invite;
      const target = message.city
        ? [...rooms.values()].find(room=>room.city?.code===message.city.code) ?? newRoom(null,message.city)
        : reserved ? [...rooms.values()].find(room => room.held.has(reserved)) : message.host ?
        [...rooms.values()].find(room => room.host?.key === message.host.key) ?? newRoom(message.host) : message.codeRoom ? rooms.get(message.codeRoom) : undefined;
      if (message.city) { target.city=message.city; target.cityRevision=message.revision; }
      if ((message.host || message.codeRoom || message.city) &&
          (!target || target.players.size + target.held.size >= capacityOf(target))) { socket.destroy(); return; }
      if (reserved && !target) { socket.destroy(); return; }
      if (target?.blockedAccounts.has(message.moved?.account)) { socket.destroy(); return; }
      const request = new http.IncomingMessage(socket);
      Object.assign(request, { method: 'GET', url: '/rooms', headers: message.headers });
      wss.handleUpgrade(request, socket, Buffer.from(message.head, 'base64'), webSocket => {
        const player = join(webSocket, request.headers['x-tradecity-country'], target, message.moved);
        player.returnTicket=message.invite;
        attach(webSocket, player);
        if (reserved) releaseSeat(target, reserved);
        if (message.ticket) process.send({ t: 'arrived', ticket: message.ticket });
        socket.resume();
      });
    } else if (message?.t === 'paid-room-update') {
      const room=[...rooms.values()].find(entry=>entry.city?.code===message.code);
      if (room && !message.city) endPaidRoom(room);
      else if (room) {
        const before=canUseVoice(room);
        // Custom rooms refresh a short authorization lease regularly. Only send changes to settings.
        const {expiresAt:_old,...previous}=room.city;
        const {expiresAt:_new,...updated}=message.city;
        const changed=JSON.stringify(previous)!==JSON.stringify(updated);
        room.city=message.city;
        if(changed)for(const player of room.players.values()){
          send(player.socket,{t:'paid-city-settings',city:room.city});
          if(before!==canUseVoice(room)){
            if(!canUseVoice(room))player.voice=null;
            send(player.socket,{t:'voice-policy',roomVoiceOff:room.city?.voice===false,voiceAudience:access.nearbyVoice.audience,enabled:canUseVoice(room)});
          }
        }
      }
    } else if (message?.t === 'fame-result') {
      const [room,id]=message.recipient;
      const player=rooms.get(room)?.players.get(id);
      if(player)send(player.socket,{t:'fame-board',board:message.board,updated:message.updated});
    } else if (message?.t === 'recreation-result') {
      const game=message.board.game;
      const type=game==='hide-seek'?'seek-board':['chess','oware','ludo'].includes(game)?'table-board':'park-board';

      for(const [index,[room,id]] of message.recipients.entries()){
        const player=rooms.get(room)?.players.get(id);
        if(player)send(player.socket,{t:type,...personalBoard(message.board,index),saved:message.saved});
      }
    } else if (message?.t === 'maze-board-result') {
      for (const [index,[room,id]] of message.recipients.entries()) {
        const player=rooms.get(room)?.players.get(id);
        const {divisions,...board}=message.board;
        if(divisions){
          board.divisions={solo:personalBoard(divisions.solo,index),team:personalBoard(divisions.team,index)};
          const {placement,unavailable,unranked}=board.divisions[board.mode];
          Object.assign(board,{placement,unavailable,unranked});
        }else board.placement=message.placement;
        if(player)send(player.socket,{t:'maze-board',...board,saved:message.saved});
      }
    } else if (message?.t === 'feature-policy') {
      const oldVoice = canUseVoice(), oldAudience=access.nearbyVoice.audience;
      access = message.access;
      if (!access.multiplayer.enabled) {
        for (const peer of wss.clients) peer.close(4010, 'Shared street paused');
      } else if (oldVoice !== canUseVoice() || oldAudience!==access.nearbyVoice.audience) {
        for(const room of rooms.values())if(canUseVoice(room))voice.refresh(room);
        for (const room of rooms.values()) for (const player of room.players.values()) {
          if (!canUseVoice(room)) player.voice = null;
          send(player.socket, { t: 'voice-policy', roomVoiceOff:room.city?.voice===false, voiceAudience:access.nearbyVoice.audience, enabled: canUseVoice(room), message: access.nearbyVoice.message });
        }
      }
    } else if (message?.t === 'voice-account-policy') {
      voice.accountPolicy(message.restrictions);
    } else if (message?.t === 'voice-restrict') {
      voice.restrict(message.user, message.until);
    } else if (message?.t === 'voice-note') {
      const player = rooms.get(message.room)?.players.get(message.player);
      if (player) send(player.socket, { t: 'voice-note', message: message.message });
    } else if (message?.t === 'moderate') {
      const result = moderate(message.event, message.command);
      if (message.request) process.send({ t: 'moderated', request: message.request, result });
    }
  });
  // Drop connections that stopped answering (a phone that went to sleep, a closed laptop).
  setInterval(() => {
    for (const socket of wss.clients) {
      const { player } = socket;
      if (!player.alive) { socket.terminate(); continue; }
      player.alive = false;
      measureRoundTrip(socket,player);
    }
  }, 20000);
  process.on('SIGTERM', () => { for (const socket of wss.clients) socket.close(1001, 'restarting'); setTimeout(() => process.exit(0), 300); });
  process.on('SIGINT', () => {});   // the primary decides when to stop
}
