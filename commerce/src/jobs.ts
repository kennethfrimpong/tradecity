import {refreshDue} from "./woo.ts";
// Background work, every minute: expire orders nobody paid for (asking Paystack first, so a
// payment that's still landing isn't lost), re-check payments whose webhook never came, and
// clear out old sign-in codes and rate-limit records.
import type { Deps } from './app.ts';
import { confirm } from './payments.ts';
import { move, type OrderRow } from './orders/state.ts';

export async function reconcile(deps: Deps): Promise<number> {
  const now = deps.now().getTime();
  const open = await deps.sql<{ reference: string }[]>`select reference from payments
    where status = 'initialized' and created_at < ${new Date(now - 60_000)} and created_at > ${new Date(now - 86_400_000)}
    order by created_at limit 100`;
  let paid = 0;
  for (const { reference } of open) {
    try { if (await confirm(deps, reference, 'reconcile') === 'paid') paid++; }
    catch (error) { deps.log('reconcile failed', { reference, error: String((error as Error).message) }); }
  }
  return paid;
}

export async function expireOrders(deps: Deps): Promise<number> {
  const due = await deps.sql<{ id: number; reference: string | null }[]>`
    select o.id, (select reference from payments p where p.order_id = o.id order by p.id desc limit 1) as reference
    from orders o where o.status = 'pending_payment' and o.expires_at <= ${deps.now()} limit 100`;
  let expired = 0;
  for (const order of due) {
    if (order.reference) {
      try { if (await confirm(deps, order.reference, 'reconcile') === 'paid') continue; }
      catch (error) { deps.log('expiry check failed', { order: order.id, error: String((error as Error).message) }); continue; }
    }
    await deps.sql.begin(async tx => {
      const [o] = await tx<OrderRow[]>`select * from orders where id = ${order.id} for update`;
      if (o.status === 'pending_payment') { await move(tx, o, 'expired', 'system', { now: deps.now() }); expired++; }
    });
  }
  return expired;
}

export async function tidy(deps: Deps) {
  const cutoff=new Date(deps.now().getTime()-89*86400000).toISOString().slice(0,10);
  await deps.sql`delete from city_journeys where visit in
    (select visit from city_journeys where started<${new Date(cutoff)} order by started limit 10000)`;
  await deps.sql`delete from city_visits where seq in
    (select seq from city_visits where started<${new Date(cutoff)} order by started limit 10000)`;
  await deps.sql`delete from client_health where day < ${cutoff}`;
  const old = new Date(deps.now().getTime() - 2 * 86_400_000);
  await deps.sql`delete from meal_treats where (order_id is null and expires_at <= ${deps.now()}) or expires_at < ${old}`;
  await deps.sql`delete from rate_events where at < ${old}`;
  await deps.sql`delete from login_codes where created_at < ${old}`;
  await deps.sql`delete from sessions where expires_at < ${deps.now()}`;
}

export function startJobs(deps: Deps): () => void {
  let running = false, ticks = 0;
  const timer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await expireOrders(deps);
      await refreshDue(deps);
      if (ticks % 5 === 0) await reconcile(deps);
      if (ticks % 60 === 0) await tidy(deps);
    } catch { deps.log('jobs failed'); }
    finally { running = false; ticks++; }
  }, 60_000);
  return () => clearInterval(timer);
}
