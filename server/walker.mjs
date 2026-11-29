// One bot who paces back and forth in front of the mall, for checking the shared street by eye.
// Usage: node walker.mjs <ws url> <name> <seconds>
import WebSocket from 'ws';
import { encodePosition } from './protocol.mjs';
const [url = 'ws://127.0.0.1:5173/rooms', name = 'Ama', seconds = '60'] = process.argv.slice(2);
const socket = new WebSocket(url);
let t = 0;
socket.on('open', () => {
  socket.send(JSON.stringify({ t: 'hi', name, look: 4 }));
  const timer = setInterval(() => {
    t += .1;
    const phase = (t % 8) / 8, out = phase < .5;            // 4 s one way, 4 s back
    const x = out ? -3 + phase * 2 * 6 : 3 - (phase - .5) * 2 * 6;
    // Group yaw: 0 faces -z; walking +x means facing +x, which is rotation -π/2.
    socket.send(encodePosition(x, 0, 16, out ? -Math.PI / 2 : Math.PI / 2, 1.5));
  }, 100);
  setTimeout(() => { clearInterval(timer); socket.close(); }, Number(seconds) * 1000);
});
