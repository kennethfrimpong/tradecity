// A fresh in-memory database, migrated, and the app wired to fakes for SMS, email and Paystack.
import { createApp, type Deps } from '../src/app.ts';
import { loadConfig } from '../src/config.ts';
import { openDatabase } from '../src/db.ts';
import { migrate } from '../src/migrate.ts';
import { recorder } from '../src/notify.ts';
import { routes } from '../src/routes.ts';
import { fakePaystack } from './fake-paystack.ts';

export const ORIGIN = 'http://localhost:5173';

export async function testApp(env: Record<string, string> = {}) {
  const db = await openDatabase({ databaseUrl: null, memory: true });
  await migrate(db.sql);
  const sent = recorder(), paystack = fakePaystack();
  let clock = Date.now();
  const config = loadConfig({
    KEY_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'), PAYSTACK_SECRET_KEY: 'sk_test_tradecity',
    UPLOADS_DIR: `./data/test-uploads-${process.pid}`, ...env,
  });
  const logs: { message: string; detail?: Record<string, unknown> }[] = [];
  const deps: Deps = {
    sql: db.sql, config, sms: sent.smsDriver, mail: sent.mailDriver, loginMail: sent.mailDriver, paystack: paystack.factory,
    testPayment: config.preview ? async reference => {
      if (!paystack.transactions.has(reference)) return false;
      paystack.pay(reference);
      return true;
    } : undefined,
    now: () => new Date(clock), log: (message, detail) => { logs.push({ message, detail }); },
  };
  const app = createApp(deps, routes);

  // A small browser: keeps cookies per "person", sends our Origin on writes.
  function person() {
    const jar = new Map<string, string>();
    async function call(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
      const res = await app.request(path, {
        method,
        headers: {
          host: 'localhost:5173', origin: ORIGIN,
          cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '),
          ...(body !== undefined && !(body instanceof FormData) ? { 'content-type': 'application/json' } : {}),
          ...headers,
        },
        body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
      });
      for (const line of res.headers.getSetCookie()) {
        const [pair] = line.split(';'), [name, value] = pair.split('=');
        if (/max-age=0/i.test(line) || value === '') jar.delete(name); else jar.set(name, value);
      }
      const text = await res.text();
      let json: any = null;
      try { json = text ? JSON.parse(text) : null; } catch { json = text; }
      return { status: res.status, body: json, headers: res.headers };
    }
    return {
      jar,
      get: (path: string) => call('GET', path),
      post: (path: string, body?: unknown, headers?: Record<string, string>) => call('POST', path, body ?? {}, headers),
      put: (path: string, body?: unknown) => call('PUT', path, body ?? {}),
      patch: (path: string, body?: unknown) => call('PATCH', path, body ?? {}),
      delete: (path: string) => call('DELETE', path),
      call,
    };
  }

  // Signs someone in by phone or email, reading the code from the recorded message.
  async function signIn(address: string, extra: { admin?: boolean } = {}) {
    const p = person();
    const start = await p.post('/api/auth/code', { address });
    if (start.status !== 200) throw new Error(`code request failed: ${JSON.stringify(start.body)}`);
    const message = address.includes('@') ? sent.mail.at(-1)!.text : sent.sms.at(-1)!.text;
    const code = message.match(/\b(\d{6})\b/)![1];
    const done = await p.post('/api/auth/verify', { address, code });
    if (done.status !== 200) throw new Error(`verify failed: ${JSON.stringify(done.body)}`);
    if (extra.admin) await db.sql`update users set is_admin = true where id = ${done.body.user.id}`;
    return Object.assign(p, { user: done.body.user as { id: number } });
  }

  return {
    app, deps, sql: db.sql, sent, paystack, logs, person, signIn,
    advance(ms: number) { clock += ms; },
    close: () => db.close(),
  };
}
