import {adCountry,inAudience,inSchedule} from './ad-placements.ts';
import { createHmac } from 'node:crypto';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import type { Route } from './app.ts';
import { clientIp, limit, requireAdmin, requireMember } from './auth.ts';

const event = z.object({
  revision:z.number().int().min(0).optional(),
  productId:z.number().int().positive().max(2147483647).optional(),
  vendorId:z.number().int().positive().optional(),
  kind: z.enum(['store_visit', 'counter_open', 'ad_impression','basket_add','product_view','checkout_start']),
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
    const placements=[...(ids.length?await sql`select id, revision, countries,starts_at as "startsAt",ends_at as "endsAt" from ad_placements where enabled and id in ${sql(ids)}`:[])];
    if(ids.length&&deps.config.preview){
      const bookings=await sql`select id,revision,countries,starts_at as "startsAt",ends_at as "endsAt"
        from paid_ad_creatives where id in ${sql(ids)} and starts_at<=${at} and ends_at>${at}`;
      placements.unshift(...bookings.filter(row=>inAudience(row.countries,country)));
    }
    const shops=events.filter(e=>e.kind!=='ad_impression').map(e=>e.entity);
    const assigned=shops.length?await sql`select id,coalesce(market_slot,slot_id) as slot from vendors
      where status='live' and (market_country=${country} and market_slot in ${sql(shops)}
        or slot_id in ${sql(shops)}) order by market_country nulls last`:[];
    const productIds=events.flatMap(e=>e.productId?[e.productId]:[]);
    const products=productIds.length?await sql`select id,vendor_id from products where active and id in ${sql(productIds)}`:[];
    const rows=events.flatMap(({kind,entity,revision,vendorId,productId})=>{
      const owner=kind==='ad_impression'?null:assigned.find(v=>v.slot===entity)?.id??null;
      if(vendorId!==undefined&&vendorId!==owner)return [];
      if((kind==='basket_add'||kind==='checkout_start')&&!owner)return [];
      if(kind==='product_view'&&!productId)return [];
      if(productId){
        if(!owner||!['product_view','basket_add'].includes(kind)||
          !products.some(p=>p.id===productId&&p.vendor_id===owner))return [];
        // The primary key deduplicates one product action per session.
        entity='product-'+productId;
      }
      const ad=placements.find(p=>p.id===entity);
      if(kind==='ad_impression'&&(!ad||!inSchedule(ad,at)||!inAudience(ad.countries,country)||
        (revision??0)!==ad.revision))return [];
      return [{product_id:productId??null,vendor_id:owner,session_id:session,kind,entity,occurred_at:at,country,creative_revision:kind==='ad_impression'?ad!.revision:-1}];
    });
    if(!rows.length)return c.body(null,204);
    await sql`insert into engagement_events ${sql(rows)} on conflict do nothing`;
    return c.body(null, 204);
  });

  app.get('/vendor/:vendor/insights',async c=>{
    const vendor=z.coerce.number().int().positive().parse(c.req.param('vendor'));
    await requireMember(c,vendor);
    const days=Number(period.parse(c.req.query('days')??'7'));
    const end=new Date(Date.parse(now().toISOString().slice(0,10))+dayMs);
    const start=new Date(end.getTime()-days*dayMs);
    const [traffic]=await sql`with sessions as (
      select session_id,bool_or(kind='store_visit') as visited,
        min(occurred_at) filter(where kind='counter_open') as opened_at,
        bool_or(kind='basket_add') as added,
        min(occurred_at) filter(where kind='checkout_start') as checkout_at
      from engagement_events where vendor_id=${vendor} and occurred_at>=${start} and occurred_at<${end}
      group by session_id
    ) select count(*) filter(where visited)::int visits,
      count(opened_at)::int opened,count(*) filter(where added)::int baskets,
      count(checkout_at)::int checkouts,count(*) filter(where checkout_at>=opened_at)::int opened_to_checkout
      from sessions`;
    const [orders]=await sql`select count(*)::int created,
      count(*) filter(where paid_at is not null)::int paid,
      count(*) filter(where status='completed')::int completed,
      count(*) filter(where status='refunded')::int refunded,
      count(*) filter(where status in ('paid','accepted','out_for_delivery','ready'))::int outstanding
      from orders where vendor_id=${vendor} and created_at>=${start} and created_at<${end}`;
    // Aggregate the two sources independently. No browser-to-order identifier.
    const products=await sql`with interest as (
      select product_id,count(*) filter(where kind='product_view')::int views,
        count(*) filter(where kind='basket_add')::int baskets
      from engagement_events where vendor_id=${vendor} and product_id is not null
        and occurred_at>=${start} and occurred_at<${end} group by product_id
    ), fulfilled as (
      select i.product_id,sum(i.qty)::int units from orders o join order_items i on o.id=i.order_id
      where o.vendor_id=${vendor} and o.created_at>=${start} and o.created_at<${end}
        and o.status='completed' group by i.product_id
    )
    select p.name,coalesce(views,0) as views,coalesce(baskets,0) as baskets,coalesce(units,0) as units
      from interest full join fulfilled using(product_id) join products p on p.id=product_id
      where p.vendor_id=${vendor} order by units desc,baskets desc,views desc,p.id limit 10`;
    c.header('Cache-Control','private, no-store');
    return c.json({traffic,orders,products,days,preview:deps.config.preview});
  });

  // Store only aggregate daily counts, with bounded dimensions.
  app.post('/offer-events',bodyLimit({maxSize:256}),async c=>{
    const {placement,action}=z.object({
      placement:z.enum(['ludo-results','game-results','street-travel','ludo-yard-yellow','ludo-yard-blue','ludo-yard-green','ludo-yard-red','street-board','ludo-board']),
      action:z.enum(['view','plans','details','enquire']),
    }).parse(await c.req.json().catch(()=>null));
    const day=now().toISOString().slice(0,10);
    const key=createHmac('sha256',deps.config.keyEncryptionKey).update(day+clientIp(c)).digest('hex');
    await limit(sql,deps,'offers:'+key,45,60_000);
    await sql`insert into offer_counts(day,placement,action,total) values (${day},${placement},${action},1)
      on conflict(day,placement,action) do update set total=offer_counts.total+1`;
    return c.body(null,204);
  });

  app.get('/admin/engagement', async c => {
    requireAdmin(c);
    const days = Number(period.parse(c.req.query('days')));
    const end = new Date(Date.parse(now().toISOString().slice(0, 10)) + dayMs);
    const start = new Date(end.getTime() - days * dayMs);
    const [entities, daily, activity, [players], campaigns, merchants] = await Promise.all([
      sql`select entity, kind, count(*)::int as count
        from engagement_events where occurred_at >= ${start} and occurred_at < ${end} and kind in ('counter_open','store_visit','ad_impression')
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
      sql`select vendor_id as id,country,count(*) filter(where kind='store_visit')::int visits,
        count(*) filter(where kind='counter_open')::int counters
        from engagement_events where vendor_id is not null and occurred_at>=${start} and occurred_at<${end}
        and kind in ('store_visit','counter_open') group by vendor_id,country order by visits desc,counters desc`,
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
    const offers=await sql`select placement,action,sum(total)::int as count from offer_counts
      where day>=${start} and day<${end} group by placement,action order by placement,action`;
    return c.json({ entities, series, players, traffic, campaigns, merchants, offers });
  });
};
