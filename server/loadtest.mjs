// Fills the room server with bot players walking up and down Junction Road, then reports how
// the server held up. Usage: node loadtest.mjs <ws url> <players> <seconds>
//   node loadtest.mjs ws://127.0.0.1:2567/rooms 500 60
import WebSocket from 'ws';
import { encodePosition, SNAPSHOT } from './protocol.mjs';

const [url = 'ws://127.0.0.1:2567/rooms', count = '100', seconds = '30'] = process.argv.slice(2);
const total = Number(count), duration = Number(seconds) * 1000;
const health = url.replace(/^ws/, 'http').replace(/\/rooms$/, '/health');
let open = 0, failed = 0, snapshots = 0, bytes = 0;
const gaps = [];

function bot(i) {
  const socket = new WebSocket(url, { perMessageDeflate: false });
  let x = -60 + Math.random() * 75, z = 4 + Math.random() * 16, heading = Math.random() * Math.PI * 2, last = 0, timer;
  socket.on('open', () => {
    open++;
    socket.send(JSON.stringify({ t: 'hi', name: 'Bot ' + i, look: i % 12 }));
    timer = setInterval(() => {
      heading += (Math.random() - .5) * .4;
      x = Math.min(14, Math.max(-62, x + Math.sin(heading) * .16));
      z = Math.min(21, Math.max(3, z + Math.cos(heading) * .16));
      socket.send(encodePosition(x, 0, z, heading, 1.58));
    }, 100);
  });
  socket.on('message', (data, binary) => {
    bytes += data.length;
    if (!binary || data[0] !== SNAPSHOT) return;
    snapshots++;
    const now = performance.now();
    if (last) gaps.push(now - last);
    last = now;
  });
  socket.on('error', () => { failed++; });
  socket.on('close', () => { clearInterval(timer); });
  return socket;
}

const bots = [];
// Join gradually, like people arriving, at about 200 a second.
for (let i = 0; i < total; i++) { bots.push(bot(i)); if (i % 20 === 19) await new Promise(r => setTimeout(r, 100)); }
const samples = [];
const started = Date.now();
while (Date.now() - started < duration) {
  await new Promise(r => setTimeout(r, 5000));
  try { samples.push(await (await fetch(health)).json()); } catch {}
  const s = samples.at(-1);
  console.log(`${Math.round((Date.now() - started) / 1000)}s  open ${open}  failed ${failed}  rooms ${s?.rooms}  tick ${s?.tickMs}ms  lag ${s?.lagMs}ms  rss ${s?.rssMb}MB`);
}
gaps.sort((a, b) => a - b);
const pct = q => gaps.length ? gaps[Math.floor(gaps.length * q)].toFixed(0) : '-';
const perBot = bytes / Math.max(1, open) / (duration / 1000);
console.log(JSON.stringify({
  players: total, connected: open, failed,
  snapshotGapMs: { p50: pct(.5), p95: pct(.95), p99: pct(.99) },
  downKBpsPerPlayer: +(perBot / 1024).toFixed(1),
  worstTickMs: Math.max(...samples.map(s => s.tickMs)), worstLagMs: Math.max(...samples.map(s => s.lagMs)),
  rssMb: Math.max(...samples.map(s => s.rssMb)),
}));
for (const socket of bots) socket.close();
setTimeout(() => process.exit(0), 500);
