// Signing in with a one-time code: by SMS for Ghana phone numbers, by email for everyone else.
// No passwords. A session is a random token in an HttpOnly cookie; only its hash is stored.
import { createHmac } from 'node:crypto';
import type { Context, Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { z } from 'zod';
import type { AppEnv, Deps, Route, User } from './app.ts';
import type { Config } from './config.ts';
import { adminAccessVerifier } from './admin-access.ts';
import type { Sql, Tx } from './db.ts';
import { cityPostcardImage, cityPostcardPath, signInEmail } from './sign-in-email.ts';
import { badRequest, forbidden, tooMany, unauthorized } from './lib/errors.ts';
import { sameText, sha256, sixDigits, token } from './lib/secrets.ts';

const COOKIE = 'tc_session';
const CODE_MINUTES = 10, CODE_TRIES = 5, SESSION_DAYS = 30;

export type Address = { channel: 'sms'; phone: string } | { channel: 'email'; email: string };

// "024 123 4567", "0241234567", "241234567", "233241234567", "+233 24 123 4567" → +233241234567
export function parseAddress(input: string): Address {
  const text = input.trim();
  if (text.includes('@')) {
    const email = text.toLowerCase();
    if (!z.email().safeParse(email).success || email.length > 200) throw badRequest('bad_email', 'That email address doesn’t look right.');
    return { channel: 'email', email };
  }
  const digits = text.replace(/[\s\-().]/g, '');
  if (!/^\+?\d+$/.test(digits)) throw badRequest('bad_address', 'Enter a Ghana phone number or an email address.');
  let local: string | null = null;
  if (/^0\d{9}$/.test(digits)) local = digits.slice(1);
  else if (/^\d{9}$/.test(digits)) local = digits;
  else if (/^\+?233\d{9}$/.test(digits)) local = digits.replace(/^\+?233/, '');
  if (!local || !/^[235]/.test(local)) throw badRequest('not_ghana', 'Phone sign-in works with Ghana numbers. Use your email address instead.');
  return { channel: 'sms', phone: '+233' + local };
}
const addressOf = (a: Address) => a.channel === 'sms' ? a.phone : a.email;
const masked = (a: Address) => a.channel === 'sms' ? a.phone.slice(0, 4) + ' ••• ••' + a.phone.slice(-3) : a.email.replace(/^(.).*?(.)?@/, (_, x, y) => `${x}•••${y ?? ''}@`);
const demoEmail = (email: string) => email.endsWith('@example.test');

export function accountEmail(config: Config, user: User | null) {
  const email = user?.email;
  return email && (!config.preview || (config.previewEmailAccounts && !demoEmail(email))) ? email : null;
}

export function clientIp(c: Context): string {
  return c.req.header('cf-connecting-ip') || c.req.header('x-forwarded-for')?.split(',')[0].trim() || 'local';
}

// Sliding-window limit: at most `max` events per `windowMs` for this key.
export async function limit(sql: Sql | Tx, deps: Deps, key: string, max: number, windowMs: number) {
  const now = deps.now(), since = new Date(now.getTime() - windowMs);
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from rate_events where key = ${key} and at > ${since}`;
  if (n >= max) throw tooMany();
  await sql`insert into rate_events (key, at) values (${key}, ${now})`;
}

const codeHash = (deps: Deps, address: string, code: string) =>
  createHmac('sha256', deps.config.keyEncryptionKey).update(`${address}:${code}`).digest('hex');

type UserRow = { id: number; phone: string | null; email: string | null; name: string | null; is_admin: boolean };
const toUser = (r: UserRow): User => ({ id: r.id, phone: r.phone, email: r.email, name: r.name, isAdmin: r.is_admin });

// Finds or creates the account for a phone number or email.
export async function userFor(sql: Sql | Tx, address: Address): Promise<User> {
  const rows = address.channel === 'sms'
    ? await sql<UserRow[]>`insert into users (phone) values (${address.phone}) on conflict (phone) do update set phone = excluded.phone returning *`
    : await sql<UserRow[]>`insert into users (email) values (${address.email}) on conflict (email) do update set email = excluded.email returning *`;
  return toUser(rows[0]);
}

export async function sessionUser(deps: Deps, raw: string | undefined): Promise<{ user: User; hash: string } | null> {
  if (!raw || raw.length > 100) return null;
  const hash = sha256(raw), now = deps.now();
  const rows = await deps.sql<(UserRow & { last_seen_at: Date })[]>`
    select u.*, s.last_seen_at from sessions s join users u on u.id = s.user_id
    where s.token_hash = ${hash} and s.expires_at > ${now}`;
  if (!rows.length) return null;
  // Touch at most once an hour.
  if (now.getTime() - rows[0].last_seen_at.getTime() > 3_600_000) await deps.sql`update sessions set last_seen_at = ${now} where token_hash = ${hash}`;
  return { user: toUser(rows[0]), hash };
}

export function requireUser(c: Context<AppEnv>): User {
  const user = c.get('user');
  if (!user) throw unauthorized();
  return user;
}
export function requireAdmin(c: Context<AppEnv>): User {
  const user = requireUser(c);
  if (!user.isAdmin) throw forbidden();
  return user;
}

export const PREVIEW_VENDOR_EMAIL = 'preview-vendor@example.test';

async function createSession(tx: Sql | Tx, user: User, now: Date) {
  const raw = token();
  await tx`insert into sessions (token_hash, user_id, last_seen_at, expires_at)
    values (${sha256(raw)}, ${user.id}, ${now}, ${new Date(now.getTime() + SESSION_DAYS * 86_400_000)})`;
  return raw;
}
// The signed-in person's role at this vendor; throws unless they belong to it (admins pass).
export async function requireMember(c: Context<AppEnv>, vendorId: number, owner = false): Promise<'owner' | 'staff' | 'admin'> {
  const user = requireUser(c), { sql } = c.get('deps');
  const [row] = await sql<{ role: 'owner' | 'staff' }[]>`select role from vendor_members where vendor_id = ${vendorId} and user_id = ${user.id}`;
  if (row && (!owner || row.role === 'owner')) return row.role;
  if (user.isAdmin) return 'admin';
  throw forbidden();
}

export const authRoutes: Route = (app: Hono<AppEnv>, deps: Deps) => {
  const sessionCookie = { httpOnly: true, sameSite: 'Lax' as const, secure: deps.config.production || deps.config.publicOrigin.startsWith('https://'), path: '/', maxAge: SESSION_DAYS * 86_400 };
  const access = deps.config.adminAccess;
  const verifyAccess = access && adminAccessVerifier(access);
  function checkSignIn(address: Address) {
    if (!deps.config.preview) return;
    if (!deps.config.previewEmailAccounts) throw forbidden('Use a demo sign-in in this preview.');
    if (address.channel !== 'email' || demoEmail(address.email)) throw forbidden('Use your email address to sign in.');
  }
  // Mail clients fetch the same public image for every recipient, without a session.
  app.get(cityPostcardPath, () => new Response(cityPostcardImage, {
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400' },
  }));
  // Loads the session for every route registered after this one.
  app.use(async (c, next) => {
    if (access && verifyAccess && c.req.header('host') === access.host) {
      const email = await verifyAccess(c.req.header('cf-access-jwt-assertion'));
      if (!email) throw unauthorized();
      const [admin] = await deps.sql<UserRow[]>`select * from users where email = ${email} and is_admin`;
      if (!admin) throw forbidden();
      c.set('user', toUser(admin));
      return next();
    }
    const found = await sessionUser(deps, getCookie(c, COOKIE));
    if (found) {
      c.set('user', access && found.user.isAdmin ? { ...found.user, isAdmin: false } : found.user);
      c.set('sessionHash', found.hash);
    }
    await next();
  });

  app.get('/auth/admin-access', c => {
    if (!access || c.req.header('host') !== access.host) throw forbidden();
    const user = requireAdmin(c);
    c.header('X-TradeCity-Operator', String(user.id));
    return c.body(null, 204);
  });

  app.post('/auth/code', async c => {
    const body = z.object({ address: z.string().min(3).max(200) }).parse(await c.req.json());
    const address = parseAddress(body.address), key = addressOf(address);
    checkSignIn(address);
    await limit(deps.sql, deps, `ip:${clientIp(c)}`, 20, 3_600_000);
    await limit(deps.sql, deps, `code:${key}`, 3, 10 * 60_000);
    await limit(deps.sql, deps, `code-day:${key}`, 10, 24 * 3_600_000);
    const code = sixDigits(), now = deps.now();
    await deps.sql`insert into login_codes (channel, address, code_hash, expires_at)
      values (${address.channel}, ${key}, ${codeHash(deps, key, code)}, ${new Date(now.getTime() + CODE_MINUTES * 60_000)})`;
    const text = `Your TradeCity code is ${code}. It expires in ${CODE_MINUTES} minutes. Don't share it with anyone.`;
    try {
      if (address.channel === 'sms') await deps.sms.send(address.phone, text);
      else await deps.loginMail.send(address.email, `${code} is your TradeCity code`, text, signInEmail(deps.config.publicOrigin, code, CODE_MINUTES));
    } catch (error) {
      deps.log('code delivery failed', { channel: address.channel, error: String(error) });
      throw badRequest('delivery_failed', `We couldn’t send the code just now. Please try again${address.channel === 'sms' ? ', or use your email' : ''}.`);
    }
    return c.json({ ok: true, channel: address.channel, sentTo: masked(address) });
  });

  app.post('/auth/verify', async c => {
    const body = z.object({ address: z.string().min(3).max(200), code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code') }).parse(await c.req.json());
    const address = parseAddress(body.address), key = addressOf(address), now = deps.now();
    checkSignIn(address);
    await limit(deps.sql, deps, `verify-ip:${clientIp(c)}`, 60, 3_600_000);
    const result = await deps.sql.begin(async tx => {
      const [row] = await tx<{ id: number; code_hash: string; attempts: number }[]>`
        select id, code_hash, attempts from login_codes
        where address = ${key} and used_at is null and expires_at > ${now}
        order by created_at desc limit 1 for update`;
      if (!row) return { error: badRequest('code_expired', 'That code has expired. Ask for a new one.') };
      if (row.attempts >= CODE_TRIES) return { error: tooMany('Too many wrong tries. Ask for a new code.') };
      if (!sameText(row.code_hash, codeHash(deps, key, body.code))) {
        await tx`update login_codes set attempts = attempts + 1 where id = ${row.id}`;
        const left = CODE_TRIES - row.attempts - 1;
        return { error: badRequest('wrong_code', left ? `That code isn’t right. ${left} ${left === 1 ? 'try' : 'tries'} left.` : 'That code isn’t right. Ask for a new one.') };
      }
      await tx`update login_codes set used_at = ${now} where id = ${row.id}`;
      const user = await userFor(tx, address), raw = await createSession(tx, user, now);
      return { user, raw };
    });
    if ('error' in result) throw result.error;
    setCookie(c, COOKIE, result.raw!, sessionCookie);
    const user = access && result.user?.isAdmin ? { ...result.user, isAdmin: false } : result.user;
    return c.json({ user });
  });

  async function previewSignIn(c: Context<AppEnv>, role: 'shopper' | 'vendor') {
    await limit(deps.sql, deps, `preview:${clientIp(c)}`, 30, 3_600_000);
    const email = role === 'vendor' ? PREVIEW_VENDOR_EMAIL : `shopper-${token().toLowerCase()}@example.test`;
    const { user, raw } = await deps.sql.begin(async tx => {
      const user = await userFor(tx, { channel: 'email', email });
      if (user.isAdmin) throw forbidden();
      const oldSession = c.get('sessionHash');
      if (oldSession) await tx`delete from sessions where token_hash = ${oldSession}`;
      return { user, raw: await createSession(tx, user, deps.now()) };
    });
    setCookie(c, COOKIE, raw, sessionCookie);
    return c.json({ user });
  }
  if (deps.config.preview) {
    app.post('/auth/guest', c => previewSignIn(c, 'shopper'));
    app.post('/auth/preview', async c => {
      const { role } = z.object({ role: z.enum(['shopper', 'vendor']) }).parse(await c.req.json());
      return previewSignIn(c, role);
    });
  }

  app.post('/auth/signout', async c => {
    const hash = c.get('sessionHash');
    if (hash) await deps.sql`delete from sessions where token_hash = ${hash}`;
    deleteCookie(c, COOKIE, { path: '/' });
    return c.json({ ok: true });
  });

  app.get('/auth/me', async c => {
    const user = c.get('user');
    const mode = {
      ...(deps.config.vendorApplications?{vendorApplications:true}:{}),
      ...(deps.config.preview ? { preview: true } : {}),
      ...(deps.config.previewEmailAccounts ? { emailSignIn: true } : {}),
      ...(access && c.req.header('host') === access.host ? { cloudflareAccess: true } : {}),
    };
    if (!user) return c.json({ user: null, vendors: [], ...mode });
    const vendors = await deps.sql`
      select v.id, v.display_name as name, v.status, m.role from vendor_members m join vendors v on v.id = m.vendor_id
      where m.user_id = ${user.id} order by v.display_name`;
    return c.json({ user, vendors, ...mode });
  });

  app.patch('/auth/me', async c => {
    const user = requireUser(c);
    const body = z.object({ name: z.string().trim().min(1).max(60) }).parse(await c.req.json());
    await deps.sql`update users set name = ${body.name} where id = ${user.id}`;
    return c.json({ user: { ...user, name: body.name } });
  });
};
