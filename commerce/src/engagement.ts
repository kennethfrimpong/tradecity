import { createHmac } from 'node:crypto';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import type { Route } from './app.ts';
import { clientIp, limit, requireAdmin } from './auth.ts';

const event = z.object({
  kind: z.enum(['store_visit', 'counter_open', 'ad_impression']),
  entity: z.string().min(2).max(72).regex(/^[a-z0-9][a-z0-9-]+$/),
});
const intake = z.object({ session: z.uuid(), events: z.array(event).min(1).max(16) });
const period = z.enum(['7', '30', '90']).default('7');
const dayMs = 86_400_000;

export const engagementRoutes: Route = (app, deps) => {
  const { sql, now } = deps;
  app.post('/engagement', bodyLimit({ maxSize: 4096 }), async c => {
    const { session, events } = intake.parse(await c.req.json().catch(() => null));
    const at = now();
    const ipKey = createHmac('sha256', deps.config.keyEncryptionKey).update(at.toISOString().slice(0, 10)).update(clientIp(c)).digest('hex');
    await limit(sql, deps, 'engagement:' + ipKey, 100, 60_000);
    const rows = events.map(({ kind, entity }) => ({ session_id: session, kind, entity, occurred_at: at }));
    await sql`insert into engagement_events ${sql(rows)} on conflict do nothing`;
    return c.body(null, 204);
  });

  app.get('/admin/engagement', async c => {
    requireAdmin(c);
    const days = Number(period.parse(c.req.query('days')));
    const end = new Date(Date.parse(now().toISOString().slice(0, 10)) + dayMs);
    const start = new Date(end.getTime() - days * dayMs);
    const [entities, daily] = await Promise.all([
      sql`select entity, kind, count(*)::int as count
        from engagement_events where occurred_at >= ${start} and occurred_at < ${end}
        group by kind, entity order by kind, count desc, entity`,
      sql<{day: string; kind: string; count: number}[]>`select
        to_char(occurred_at at time zone 'UTC', 'YYYY-MM-DD') as day, kind, count(*)::int as count
        from engagement_events where occurred_at >= ${start} and occurred_at < ${end} group by 1, 2`,
    ]);
    const series = Array.from({length: days}, (_, index) => ({
      day: new Date(start.getTime() + dayMs * index).toISOString().slice(0, 10),
      store_visit: 0, counter_open: 0, ad_impression: 0,
    }));
    const byDate = new Map(series.map(point => [point.day, point]));
    for (const row of daily) {
      const point = byDate.get(row.day);
      if (point && (row.kind === 'store_visit' || row.kind === 'counter_open' || row.kind === 'ad_impression')) point[row.kind] = row.count;
    }
    return c.json({ entities, series });
  });
};
