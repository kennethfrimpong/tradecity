import { z } from 'zod';
import type { Route } from './app.ts';
import { requireAdmin } from './auth.ts';
import { notFound } from './lib/errors.ts';

const pageNumber = z.coerce.number().int().min(1).max(10000).default(1);
const PAGE_SIZE = 30;
const DAY = 86_400_000;

export const operationsRoutes: Route = (app, { sql, now }) => {
  app.get('/admin/overview', async c => {
    requireAdmin(c);
    const days = z.coerce.number().pipe(z.union([z.literal(7), z.literal(30), z.literal(90)])).default(7).parse(c.req.query('days'));
    const current = now();
    const end = Date.parse(current.toISOString().slice(0, 10)) + DAY;
    const start = new Date(end - days * DAY);
    const previous = new Date(end - days * 2 * DAY);
    const [summary, trend, recent] = await Promise.all([
      sql`with latest_refunds as (
        select distinct on (p.order_id) r.status from refunds r join payments p on p.id = r.payment_id
        order by p.order_id, r.id desc
      ) select
        (select count(*)::int from users) as accounts,
        (select count(*)::int from users where created_at >= ${start}) as "newAccounts",
        (select count(*)::int from users where created_at >= ${previous} and created_at < ${start}) as "previousAccounts",
        (select count(*)::int from vendors where status = 'live') as "liveStores",
        (select count(*)::int from vendors) as stores,
        (select count(*)::int from orders where status = 'paid') as "awaitingStore",
        (select count(*)::int from latest_refunds where status = 'failed') as "failedRefunds",
        (select count(*)::int from latest_refunds where status = 'pending') as "pendingRefunds",
        (select count(*)::int from vendor_applications where status = 'new') as "newApplications"`,
      sql<{ day: string; orders: number; gross: number }[]>`select to_char(paid_at at time zone 'UTC', 'YYYY-MM-DD') as day,
        count(*)::int as orders, sum(total_pesewas)::float8 as gross
        from orders where paid_at >= ${previous} and paid_at < ${new Date(end)} group by 1 order by 1`,
      sql`select o.code, o.status, o.total_pesewas as total, o.fulfilment,
        o.created_at as "createdAt", v.display_name as store
        from orders o join vendors v on v.id = o.vendor_id
        where o.status <> 'expired' order by o.created_at desc, o.id desc limit 6`,
    ]);
    const lookup = new Map(trend.map(point => [point.day, point]));
    const series = Array.from({ length: days * 2 }, (_, index) => {
      const day = new Date(previous.getTime() + index * DAY).toISOString().slice(0, 10);
      return lookup.get(day) ?? { day, orders: 0, gross: 0 };
    });
    return c.json({ ...summary[0], at: current.toISOString(), trend: series.slice(days), previous: series.slice(0, days), recent });
  });

  app.get('/admin/people', async c => {
    requireAdmin(c);
    const query = z.object({
      q: z.string().trim().max(100).default(''), page: pageNumber,
      role: z.enum(['admin', 'merchant', 'shopper', 'guest']).optional(),
      session: z.enum(['open', 'none']).optional(),
    }).parse(c.req.query());
    const at = now();
    const result = await sql`select * from (
      select u.id, u.name, u.email, u.phone, u.created_at as "createdAt",
        case when u.is_admin then 'admin'
          when exists (select 1 from vendor_members m where m.user_id = u.id) then 'merchant'
          when u.email like 'shopper-%@example.test' and ${c.get('deps').config.preview} then 'guest'
          else 'shopper' end as role,
        (select count(*)::int from sessions s where s.user_id = u.id and s.expires_at > ${at}) as "openSessions"
      from users u where (
        strpos(lower(coalesce(u.name, '')), lower(${query.q})) > 0 or
        strpos(lower(coalesce(u.email, '')), lower(${query.q})) > 0 or
        strpos(coalesce(u.phone, ''), ${query.q}) > 0 or u.id::text = ${query.q}
      )
    ) p where ${query.role ? sql`role = ${query.role}` : sql`true`}
      and ${query.session === 'open' ? sql`"openSessions" > 0` : query.session === 'none' ? sql`"openSessions" = 0` : sql`true`}
      order by "createdAt" desc, id desc limit ${PAGE_SIZE + 1} offset ${(query.page - 1) * PAGE_SIZE}`;
    return c.json({ people: result.slice(0, PAGE_SIZE), hasNext: result.length > PAGE_SIZE, page: query.page });
  });

  app.get('/admin/people/:id', async c => {
    requireAdmin(c);
    const id = z.coerce.number().int().min(1).max(2147483647).parse(c.req.param('id'));
    const [accounts, stores, orders] = await Promise.all([
      sql`select u.id, u.name, u.email, u.phone, u.is_admin as "isAdmin", u.created_at as "createdAt",
          (select count(*)::int from sessions where user_id = u.id and expires_at > ${now()}) as "openSessions"
        from users u where u.id = ${id}`,
      sql`select v.id, v.display_name as name, m.role from vendor_members m join vendors v on v.id = m.vendor_id
        where m.user_id = ${id} order by v.display_name`,
      sql`select code, status, total_pesewas as total, created_at as "createdAt" from orders
        where user_id = ${id} order by created_at desc, id desc limit 10`,
    ]);
    if (!accounts.length) throw notFound('Account not found.');
    const person = accounts[0];
    const guest = c.get('deps').config.preview && typeof person.email === 'string' && /^shopper-.*@example\.test$/.test(person.email);
    const role = person.isAdmin ? 'admin' : stores.length ? 'merchant' : guest ? 'guest' : 'shopper';
    return c.json({ person: { ...person, role }, stores, orders });
  });
};
