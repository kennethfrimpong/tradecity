import { z } from 'zod';
import type { Route } from './app.ts';
import { requireAdmin } from './auth.ts';

const featureKey = z.enum(['ordering', 'nearbyVoice', 'vendorVoice', 'multiplayer']);
const input = z.object({ enabled: z.boolean(), message: z.string().trim().max(220), maxOpenOrders: z.number().int().min(1).max(1000).nullable().optional() });

export const featureRoutes: Route = (app, { sql, now }) => {
  async function list() {
    return Object.fromEntries((await sql`select key, enabled, message, max_open_orders as "maxOpenOrders" from app_features order by key`)
      .map(({ key, ...feature }) => [key, feature]));
  }
  app.get('/features', async c => c.json({ features: await list() }));
  app.put('/admin/features/:key', async c => {
    const operator = requireAdmin(c);
    const key = featureKey.parse(c.req.param('key'));
    const data = input.parse(await c.req.json());
    await sql`update app_features set enabled = ${data.enabled}, message = ${data.message},
      max_open_orders = ${key === 'ordering' ? data.maxOpenOrders ?? null : null}, updated_by = ${operator.id}, updated_at = ${now()} where key = ${key}`;
    return c.json({ features: await list() });
  });
};
