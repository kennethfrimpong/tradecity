import {adCountry,inAudience} from './ad-placements.ts';
import { createHmac } from 'node:crypto';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import type { Route } from './app.ts';
import { clientIp, limit, requireAdmin } from './auth.ts';

const event = z.object({
  revision:z.number().int().min(0).optional(),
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
    const country=adCountry(c.req.header('x-tradecity-country'));
    const ids=events.filter(e=>e.kind==='ad_impression').map(e=>e.entity);
    const placements=ids.length?await sql`select id, revision, countries from ad_placements where enabled and id in ${sql(ids)}`:[];
    const rows=events.flatMap(({kind,entity,revision})=>{
      const ad=placements.find(p=>p.id===entity);
      if(kind==='ad_impression'&&(!ad||!inAudience(ad.countries,country)||
        (revision??0)!==ad.revision))return [];
      return [{session_id:session,kind,entity,occurred_at:at,country,creative_revision:kind==='ad_impression'?ad!.revision:-1}];
    });
    if(!rows.length)return c.body(null,204);
    await sql`insert into engagement_events ${sql(rows)} on conflict do nothing`;
    return c.body(null, 204);
  });

  app.get('/admin/engagement', async c => {
    requireAdmin(c);
    const days = Number(period.parse(c.req.query('days')));
    const end = new Date(Date.parse(now().toISOString().slice(0, 10)) + dayMs);
    const start = new Date(end.getTime() - days * dayMs);
    const [entities, daily, activity, [players], campaigns] = await Promise.all([
      sql`select entity, kind, count(*)::int as count
        from engagement_events where occurred_at >= ${start} and occurred_at < ${end}
        group by kind, entity order by kind, count desc, entity`,
      sql<{day: string; kind: string; count: number}[]>`select
        to_char(occurred_at at time zone 'UTC', 'YYYY-MM-DD') as day, kind, count(*)::int as count
        from engagement_events where occurred_at >= ${start} and occurred_at < ${end} group by 1, 2`,
      sql`select to_char(day,'YYYY-MM-DD') as day,
        count(*) filter(where kind='guest')::int as guests,
        count(*) filter(where kind='account')::int as accounts,
        count(*) filter(where kind='claim')::int as claims
        from player_activity where day >= ${start} and day < ${end} group by day`,
      sql`select count(*) filter(where kind='guest')::int as guests,
        count(*) filter(where kind='guest' and visits>1)::int as returning,
        count(*) filter(where kind='account')::int as accounts,
        count(*) filter(where kind='claim')::int as claims
        from (select kind, actor, count(*) visits from player_activity
          where day >= ${start} and day < ${end} group by kind,actor) counts`,
      sql`select entity,country,creative_revision as revision,count(*)::int as views
          from engagement_events where kind='ad_impression' and occurred_at >= ${start} and occurred_at < ${end}
          group by entity,country,creative_revision order by views desc`,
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
    const traffic=series.map(({day})=>activity.find(a=>a.day===day)??{day,accounts:0,guests:0,claims:0});
    return c.json({ entities, series, players, traffic, campaigns });
  });
};
