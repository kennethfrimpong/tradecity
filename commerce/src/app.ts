import { publicCity } from './config.ts';
// The commerce API. Everything lives under /api and is called from the same origin as the game
// and the dashboards, so the session cookie never has to cross sites.
import { Hono } from 'hono';
import { ZodError } from 'zod';
import type { Config } from './config.ts';
import type { Sql } from './db.ts';
import { HttpError, forbidden } from './lib/errors.ts';
import type { Mailer, Sms } from './notify.ts';
import type { PaystackFactory } from './paystack/client.ts';

export interface User { id: number; phone: string | null; email: string | null; name: string | null; isAdmin: boolean }

export interface Deps {
  sql: Sql;
  config: Config;
  sms: Sms;
  mail: Mailer;
  loginMail: Mailer;
  paystack: PaystackFactory;
  nkutoFetch?:typeof fetch;
  wooFetch?:typeof fetch;
  shopifyFetch?:typeof fetch;
  testPayment?: (reference: string) => Promise<boolean>;
  now: () => Date;
  log: (message: string, detail?: Record<string, unknown>) => void;
}

export type AppEnv = { Variables: { deps: Deps; user: User | null; sessionHash: string | null } };
export type Route = (app: Hono<AppEnv>, deps: Deps) => void;

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

export function createApp(deps: Deps, routes: Route[] = []): Hono<AppEnv> {
  const app = new Hono<AppEnv>().basePath('/api');

  app.onError((error, c) => {
    if (error instanceof HttpError) return c.json({ error: error.code, message: error.message }, error.status as 400);
    if (error instanceof ZodError) {
      const issue = error.issues[0];
      return c.json({ error: 'invalid', message: `${issue.path.join('.') || 'input'}: ${issue.message}`, field: issue.path.join('.') }, 400);
    }
    deps.log('unhandled error', { method: c.req.method, category: error instanceof TypeError ? 'type' : 'internal' });
    return c.json({ error: 'server_error', message: 'Something went wrong on our side. Please try again.' }, 500);
  });

  app.use(async (c, next) => {
    c.set('deps', deps);
    c.set('user', null);
    c.set('sessionHash', null);
    // Writes must come from our own pages: a browser always sends Origin on a POST, and it has
    // to match the host the request came to (or the configured public origin). Paystack's
    // webhooks are server-to-server and are checked by signature instead.
    if (!SAFE.has(c.req.method) && !c.req.path.startsWith('/api/webhooks/')) {
      const origin = c.req.header('origin');
      let host: string | null = null;
      try { host = origin ? new URL(origin).host : null; } catch {}
      const allowed = host && (host === c.req.header('host') || origin === deps.config.publicOrigin);
      if (!allowed) throw forbidden('This request has to come from TradeCity itself.');
    }
    if (deps.config.preview && publicCity(deps.config) && c.req.method==='POST' &&
        /^\/api\/(?:orders(?:\/[^/]+\/(?:test-checkout|pay)|\/treats\/(?:new|accept))?|shops\/[^/]+\/shopify\/checkout)$/.test(c.req.path)) {
      return c.json({error:'checkout_closed',message:'Ordering is unavailable here.'},403);
    }
    await next();
    if (!c.res.headers.has('cache-control')) c.header('cache-control', 'no-store');
  });

  app.get('/health', async c => {
    await deps.sql`select 1`;
    return c.json({ ok: true });
  });

  for (const route of routes) route(app, deps);
  return app;
}
