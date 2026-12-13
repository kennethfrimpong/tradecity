import { createHmac, randomBytes } from 'node:crypto';
import { z } from 'zod';
import type { Route, Deps } from './app.ts';
import { limit, requireUser } from './auth.ts';
import { conflict, HttpError, notFound } from './lib/errors.ts';
import { paystackFor } from './payments.ts';
import catalog from './boutique-catalog.json' with { type: 'json' };

const key = z.string().max(32);
const receipt = z.string().regex(/^TCB-[0-9A-F]{24}$/);
const itemFor = (id: string) => catalog.find(item => item.id === id);
const signingKey = () => process.env.BOUTIQUE_ROOM_KEY;
function grant(body: object, expires: number) {
  const secret = signingKey();
  if (!secret || secret.length < 32) return null;
  const encoded = Buffer.from(JSON.stringify({ ...body, expires })).toString('base64url');
  return encoded + '.' + createHmac('sha256', secret).update(encoded).digest('base64url');
}
function testOnly(deps: Deps) {
  if (!deps.config.preview) throw new HttpError(503, 'boutique_preview', 'Boutique checkout is available in the friends preview.');
}

export const boutiqueRoutes: Route = (app, deps) => {
  const { sql, now } = deps;
  async function state(userId: number | undefined) {
    if (userId === undefined) return { owned: [], equipped: {}, roomToken: null };
    const [items, worn] = await Promise.all([
      sql<{ item: string }[]>`select item from boutique_receipts where user_id = ${userId} and paid_at is not null order by item`,
      sql<{ kind: string; item: string }[]>`select e.kind, e.item from boutique_equipped e join boutique_receipts r on r.user_id=e.user_id and r.item=e.item and r.paid_at is not null where e.user_id=${userId}`,
    ]);
    const equipped = Object.fromEntries(worn.map(({ kind, item }) => [kind, item]));
    return { owned: items.map(({ item }) => item), equipped,
      roomToken: grant({ kind: 'wardrobe', outfit: equipped.outfit ?? null }, now().getTime() + 3_600_000) };
  }
  app.get('/boutique', async c => c.json({ preview: deps.config.preview, canHost: Boolean(signingKey()), ...await state(c.get('user')?.id) }));
  app.post('/boutique/checkout', async c => {
    testOnly(deps);
    const user = requireUser(c);
    const id = key.parse((await c.req.json()).item);
    const item = itemFor(id);
    if(item?.kind==='vehicle'&&!user.email&&!user.phone)throw new HttpError(403,'account_required','Sign in to keep your vehicle.');
    if (!item || item.retired) throw notFound('This item is unavailable.');
    await limit(sql, deps, `boutique-checkout:${user.id}`, 30, 3_600_000);
    const origin = new URL(c.req.header('origin') ?? deps.config.publicOrigin);
    if (origin.protocol !== 'https:' && origin.protocol !== 'http:') {
      throw new HttpError(400, 'invalid_origin', 'Open TradeCity from its web address to check out.');
    }
    const checkout = await sql.begin(async tx => {
      await tx`select id from users where id = ${user.id} for update`;
      const [found] = await tx`select reference, checkout_url, paid_at from boutique_receipts where user_id = ${user.id} and item = ${id}`;
      if (found?.paid_at) throw conflict('already_owned', 'This item is already in your collection.');
      const payments = paystackFor(deps, 'tradecity', { own_secret_enc: null });
      if (found && await payments.verify(found.reference)) return { reference: found.reference, authorizationUrl: found.checkout_url };
      if (found) await tx`delete from boutique_receipts where reference = ${found.reference} and paid_at is null`;
      const reference = 'TCB-' + randomBytes(12).toString('hex').toUpperCase();
      const { authorizationUrl } = await payments.initialize({
        email: user.email ?? `u${user.id}@example.com`, amount: item.price, reference,
        callbackUrl: `${origin.origin}/?city=tradecity&boutique=1&receipt=${reference}`,
        metadata: { boutiqueItem: id },
      });
      await tx`insert into boutique_receipts(reference,user_id,item,amount,checkout_url) values(${reference},${user.id},${id},${item.price},${authorizationUrl})`;
      return { reference, authorizationUrl };
    });
    return c.json(checkout, 201);
  });
  app.post('/boutique/verify/:reference', async c => {
    testOnly(deps);
    const user = requireUser(c), reference = receipt.parse(c.req.param('reference'));
    const [order] = await sql`select amount, item, paid_at from boutique_receipts where reference = ${reference} and user_id = ${user.id}`;
    if (!order) throw notFound('Receipt not found.');
    if (!order.paid_at) {
      await limit(sql, deps, `boutique-verify:${user.id}`, 40, 900_000);
      const verified = await paystackFor(deps, 'tradecity', { own_secret_enc: null }).verify(reference);
      if (verified?.status !== 'success') return c.json({ paid: false, ...await state(user.id) });
      if (verified.reference !== reference || verified.amount !== order.amount || verified.currency !== 'GHS') {
        throw conflict('payment_mismatch', 'The payment could not be matched to this item.');
      }
      await sql`update boutique_receipts set paid_at = ${now()} where reference = ${reference} and paid_at is null`;
    }
    return c.json({ paid: true, item: order.item, ...await state(user.id) });
  });
  app.put('/boutique/equip/:kind', async c => {
    const user = requireUser(c);
    const kind = z.enum(['outfit', 'pet', 'escort']).parse(c.req.param('kind'));
    const id = key.nullable().parse((await c.req.json()).item);
    if (id === null) await sql`delete from boutique_equipped where user_id = ${user.id} and kind = ${kind}`;
    else {
      if (itemFor(id)?.kind !== kind) throw notFound('This item is unavailable.');
      const [owned] = await sql`select item from boutique_receipts where user_id = ${user.id} and item = ${id} and paid_at is not null`;
      if (!owned) throw notFound('This item is not in your collection.');
      await sql`insert into boutique_equipped(user_id,kind,item) values(${user.id},${kind},${id})
        on conflict (user_id,kind) do update set item=excluded.item`;
    }
    return c.json(await state(user.id));
  });
  app.get('/boutique/garage', async c => {
    const user = c.get('user');
    if (!user) return c.json({ vehicles: [], signedIn: false, preview: deps.config.preview });
    const owned = await sql`select r.item, p.x, p.y, p.z, p.facing, p.parked_at
      from boutique_receipts r left join vehicle_parking p on p.user_id=r.user_id and p.item=r.item
      where r.user_id=${user.id} and r.paid_at is not null
      order by r.paid_at`;
    return c.json({ vehicles: owned.filter(row=>itemFor(row.item)?.kind==='vehicle'),
      signedIn: Boolean(user.email || user.phone), preview: deps.config.preview });
  });
  app.put('/boutique/garage/:item', async c => {
    const user = requireUser(c), item = key.parse(c.req.param('item'));
    if (itemFor(item)?.kind !== 'vehicle') throw notFound('Vehicle is unavailable.');
    const point = z.object({
      x:z.number().min(-75).max(85), y:z.number().min(-2).max(1),
      z:z.number().min(-65).max(180), facing:z.number().min(-Math.PI).max(Math.PI),
    }).parse(await c.req.json());
    await limit(sql,deps,`park-vehicle:${user.id}`,50,60_000);
    const [parked] = await sql`insert into vehicle_parking (user_id,item,x,y,z,facing,parked_at)
      select user_id,item,${point.x},${point.y},${point.z},${point.facing},${now()}
      from boutique_receipts where user_id=${user.id} and item=${item} and paid_at is not null
      on conflict (user_id,item) do update set x=excluded.x,y=excluded.y,z=excluded.z,
        facing=excluded.facing,parked_at=excluded.parked_at
      returning item`;
    if (!parked) throw notFound('This vehicle is not in your garage.');
    return c.json({ parked: true });
  });
  app.post('/boutique/host', async c => {
    const user = requireUser(c);
    const theme = key.parse((await c.req.json()).item);
    if (itemFor(theme)?.kind !== 'room') throw notFound('This room theme is unavailable.');
    await limit(sql, deps, `boutique-host:${user.id}`, 15, 900_000);
    const [owned] = await sql`select item from boutique_receipts where user_id = ${user.id} and item = ${theme} and paid_at is not null`;
    if (!owned) throw notFound('This room theme is not in your collection.');
    const token = grant({ kind: 'host', theme, owner: user.id, claim: randomBytes(12).toString('hex') }, now().getTime() + 120_000);
    if (!token) throw new HttpError(503, 'hosting_unavailable', 'Private room hosting is unavailable right now.');
    return c.json({ token });
  });
};
