// Reads a one-time pairing code on stdin and keeps the resulting secret out of the terminal.
import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';

const file = new URL('../.env.woo-sandbox.local', import.meta.url);
if (existsSync(file)) throw new Error('A sandbox connection file already exists.');
process.stdin.setEncoding('utf8');
let input = '';
for await (const chunk of process.stdin) {
  input += chunk;
  if (input.length > 128) throw new Error('Invalid pairing code.');
}
const code = input.trim();
if (!/^[a-f0-9]{48}$/.test(code)) throw new Error('Invalid pairing code.');
const response = await fetch('http://127.0.0.1:18491/wp-json/tradecity-connect/v1/pair', {
  method: 'POST', headers: { Authorization: 'Bearer ' + code },
  redirect: 'error', signal: AbortSignal.timeout(10000),
});
if (!response.ok) throw new Error('WooCommerce rejected the pairing request.');
const { token } = await response.json();
if (!/^[a-f0-9]{64}$/.test(token ?? '')) throw new Error('WooCommerce returned an invalid connection.');
await writeFile(file, `TRADECITY_WOO_SANDBOX=1\nTRADECITY_WOO_CONNECTOR_TOKEN=${token}\n`, { mode: 0o600, flag: 'wx' });
console.log('The sandbox is paired. The credential is in .env.woo-sandbox.local.');
