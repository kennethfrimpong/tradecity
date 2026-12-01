import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { get } from 'node:http';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { preview } from 'vite';

const email = process.argv[2]?.trim().toLowerCase();
const root = fileURLToPath(new URL('..', import.meta.url));
const hostname = 'tradecity-admin.localhost';
const port = 8792;
const origin = `http://${hostname}:${port}`;
const sshOptions = ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=8'];

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Usage: node tools/open-preview-admin.mjs <admin email>');
  process.exit(1);
}
if (!existsSync(new URL('../dist/admin.html', import.meta.url))) {
  console.error('Build TradeCity with npm run build before opening the admin console.');
  process.exit(1);
}

const quote = value => "'" + value.replaceAll("'", "'\\''") + "'";
const session = randomBytes(32).toString('base64url');
const hash = createHash('sha256').update(session).digest('hex');
const bootstrap = randomBytes(32).toString('base64url');
const signInPath = `/open-admin/${bootstrap}`;
const sessionHours = 8;
const tunnelDirectory = mkdtempSync('/tmp/tc-admin-');
const socketPath = `${tunnelDirectory}/api.sock`;
const roomsSocket = `${tunnelDirectory}/rooms.sock`;
const opsSocket = `${tunnelDirectory}/ops.sock`;
let used = false;
let server;
let tunnel;
process.once('exit', () => {
  tunnel?.kill();
  rmSync(tunnelDirectory, { recursive: true, force: true });
});

try {
  // OpenSSH authenticates the operator and the existing admin account supplies the API role.
  const [ip, opsKey] = execFileSync('ssh', [...sshOptions, 'onerun', `set -eu
api=$(docker ps -q --filter label=com.docker.compose.service=preview-api)
db=$(docker ps -q --filter label=com.docker.compose.service=preview-db)
test -n "$api" && test -n "$db" || exit 1
for ip in $(docker inspect --format '{{range .NetworkSettings.Networks}}{{.IPAddress}} {{end}}' "$api"); do
  if curl -fsS --max-time 2 "http://$ip:8787/api/health" >/dev/null; then break; fi
  ip=''
done
test -n "$ip"
created=$(docker exec -i "$db" psql -X -U tradecity_preview -d tradecity_preview -Atq -v ON_ERROR_STOP=1 -v email=${quote(email)} -v hash=${quote(hash)} <<'SQL'
insert into sessions (token_hash, user_id, last_seen_at, expires_at)
select :'hash', id, now(), now() + interval '${sessionHours} hours' from users where email = :'email' and is_admin
returning 1;
SQL
)
if [ "$created" != 1 ]; then echo 'This email has no preview admin account.' >&2; exit 1; fi
printf '%s\n' "$ip"
if [ -r /opt/tradecity-rooms/room-ops.env ]; then sed -n 's/^ROOMS_OPS_KEY=//p' /opt/tradecity-rooms/room-ops.env; fi`],
  { encoding: 'utf8', timeout: 15000 }).trimEnd().split('\n');
  if (!/^\d{1,3}(?:\.\d{1,3}){3}$/.test(ip)) throw new Error('The preview API did not return a private IPv4 address.');

  tunnel = spawn('ssh', [...sshOptions, '-o', 'ExitOnForwardFailure=yes', '-N',
    '-L', `${socketPath}:${ip}:8787`, '-L', `${roomsSocket}:127.0.0.1:2567`, '-L', `${opsSocket}:127.0.0.1:2568`, 'onerun'], { stdio: 'inherit' });
  for (let attempt = 0; attempt < 40 && tunnel.exitCode === null && !existsSync(socketPath); attempt++) await delay(250);
  if (!existsSync(socketPath) || tunnel.exitCode !== null) throw new Error('Could not connect to preview commerce through SSH.');

  server = await preview({
    root,
    configFile: false,
    appType: 'mpa',
    preview: {
      host: '127.0.0.1', port, strictPort: true, cors: false,
      proxy: {
        '/api': { target: { protocol: 'http:', host: 'localhost', socketPath } },
        '^/_ops/rooms$': { target: { protocol: 'http:', host: 'localhost', socketPath: roomsSocket },
          rewrite: () => '/health', configure(proxy) {
            proxy.on('proxyReq', request => request.removeHeader('cookie'));
            proxy.on('proxyRes', response => { response.headers['cache-control'] = 'no-store'; });
          } },
        '^/_ops/(snapshot|moderate|voice-reports|voice-invite|voice-review)$': { target: { protocol: 'http:', host: 'localhost', socketPath: opsSocket },
          rewrite: path => path.slice('/_ops'.length) },
      },
      headers: { 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY' },
    },
    plugins: [{
      name: 'local-admin-sign-in',
      configurePreviewServer({ middlewares }) {
        middlewares.use(async (req, res, next) => {
          const sameHost = req.headers.host === `${hostname}:${port}`;
          const crossSite = req.headers['sec-fetch-site'] === 'cross-site' || (req.headers.origin && req.headers.origin !== origin);
          if (!sameHost || (req.url?.startsWith('/api/') && crossSite)) {
            res.writeHead(403).end();
            return;
          }
          if (req.url === '/_ops/rooms') {
            const signedIn = req.headers.cookie?.split(';').some(cookie => cookie.trim() === `tc_session=${session}`);
            if (crossSite || req.method !== 'GET' || !signedIn) {
              res.writeHead(401, { 'Cache-Control': 'no-store' }).end();
              return;
            }
          }
          if (/^\/_ops\/(snapshot|moderate|voice-reports|voice-invite|voice-review)$/.test(req.url ?? '')) {
            const json = (status, error) => res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify({ error }));
            const expectedMethod = ['/_ops/moderate', '/_ops/voice-invite', '/_ops/voice-review'].includes(req.url) ? 'POST' : 'GET';
            if (crossSite || req.method !== expectedMethod || (expectedMethod === 'POST' && req.headers.origin !== origin)) return json(403, 'This request must come from Studio.');
            if (!/^[a-f0-9]{64}$/.test(opsKey ?? '')) return json(503, 'Room controls are unavailable.');
            const user = await authenticatedAdmin(req.headers.cookie);
            if (!user) return json(401, 'Sign in again to access room controls.');
            req.headers.authorization = `Bearer ${opsKey}`;
            req.headers['x-tradecity-operator'] = String(user.id);
            delete req.headers.cookie;
            return next();
          }
          if (!req.url?.startsWith('/open-admin/')) return next();
          const requested = Buffer.from(req.url);
          const expected = Buffer.from(signInPath);
          if (crossSite || req.method !== 'GET' || used || requested.length !== expected.length || !timingSafeEqual(requested, expected)) {
            res.writeHead(404, { 'Cache-Control': 'no-store' }).end();
            return;
          }
          used = true;
          res.writeHead(303, {
            'Cache-Control': 'no-store',
            'Referrer-Policy': 'no-referrer',
            'Set-Cookie': `tc_session=${session}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${sessionHours * 3600}`,
            Location: '/admin.html',
          }).end();
          console.log('Admin sign-in completed in the browser.');
        });
      },
    }],
  });
  const stop = () => { tunnel.kill(); void server.close(); };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  tunnel.once('exit', () => void server.close());
  setTimeout(stop, sessionHours * 3600_000).unref();

  try { execFileSync('open', [`${origin}${signInPath}`], { stdio: 'ignore' }); }
  catch { throw new Error('Could not open the admin console in your browser.'); }
  console.log(`TradeCity preview admin is open at ${origin}/admin.html`);
} catch (error) {
  tunnel?.kill();
  await server?.close();
  console.error(error.message);
  process.exitCode = 1;
}

function authenticatedAdmin(cookie) {
  if (!cookie?.split(';').some(value => value.trim() === `tc_session=${session}`)) return Promise.resolve(null);
  return new Promise(resolve => {
    const request = get({ socketPath, path: '/api/auth/me', headers: { cookie }, signal: AbortSignal.timeout(2000) }, async response => {
      try {
        let text = '';
        for await (const chunk of response) text += chunk;
        const user = JSON.parse(text).user;
        resolve(response.statusCode === 200 && user?.isAdmin && user.email === email ? user : null);
      } catch { resolve(null); }
    });
    request.on('error', () => resolve(null));
  });
}
