import type { Route } from './app.ts';

export const h5AdRoutes: Route = (app, { config, sql }) => {
  app.get('/h5-ads', async c => {
    const user = c.get('user');
    if (!config.h5AdsPublisher || !user || (!user.email && !user.phone) || user.isAdmin) return c.json({ publisher: null });

    const [row] = await sql<{ has_purchase: boolean }[]>`
      select exists (
        select 1 from xsolla_payments
        where user_id = ${user.id} and paid_at is not null and refunded_at is null
        union all
        select 1 from boutique_receipts
        where user_id = ${user.id} and paid_at is not null and returned_at is null
        union all
        select 1 from orders
        where user_id = ${user.id} and paid_at is not null and status <> 'refunded'
      ) as has_purchase
    `;
    return c.json({ publisher: row?.has_purchase === false ? config.h5AdsPublisher : null });
  });
};
