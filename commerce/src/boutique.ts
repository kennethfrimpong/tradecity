import {itemRoutes,itemSales} from './item-paystack.ts';
import { publicCity } from './config.ts';
import { createHmac, randomBytes } from 'node:crypto';
import { z } from 'zod';
import type { Route, Deps } from './app.ts';
import { accountEmail, limit, requireUser } from './auth.ts';
import { conflict, HttpError, notFound } from './lib/errors.ts';
import { paystackFor } from './payments.ts';
import catalog from './boutique-catalog.json' with { type: 'json' };

const key = z.string().max(32);
const receipt = z.string().regex(/^TCB-[0-9A-F]{24}$/);
const itemFor = (id: string) => catalog.find(item => item.id === id);
const signingKey = () => process.env.BOUTIQUE_ROOM_KEY;
export function grant(body: object, expires: number) {
  const secret = signingKey();
  if (!secret || secret.length < 32) return null;
  const encoded = Buffer.from(JSON.stringify({ ...body, expires })).toString('base64url');
  return encoded + '.' + createHmac('sha256', secret).update(encoded).digest('base64url');
}
function testOnly(deps: Deps) {
  if (!deps.config.preview || publicCity(deps.config)) throw new HttpError(503, 'boutique_closed', 'Digital item sales are currently unavailable.');
}

export const boutiqueRoutes: Route = (app, deps) => {
  itemRoutes(app,deps);
  const { sql, now } = deps;
  async function state(userId: number | undefined) {
    if (userId === undefined) return { owned: [], equipped: {}, roomToken: null };
    const [items, worn] = await Promise.all([
      sql<{ item: string }[]>`select item from boutique_ownership where user_id = ${userId} and paid_at is not null order by item`,
      sql<{ kind: string; item: string }[]>`select e.kind, e.item from boutique_equipped e join boutique_ownership r on r.user_id=e.user_id and r.item=e.item and r.paid_at is not null where e.user_id=${userId}`,
    ]);
    const equipped = Object.fromEntries(worn.map(({ kind, item }) => [kind, item]));
    return { owned: items.map(({ item }) => item), equipped,
      roomToken: grant({ kind: 'wardrobe', outfit: equipped.outfit ?? null }, now().getTime() + 3_600_000) };
  }
  app.get('/boutique',async c=>{
    const user=c.get('user');
    const receipts=deps.config.preview&&!publicCity(deps.config)&&user?await sql`select reference,item,amount,currency,paid_at is not null as paid
      from boutique_receipts where user_id=${user.id} and cancelled_at is null and returned_at is null`:[];
    const pending=user?await sql`select id,item from item_quotes where user_id=${user.id} and initialized_at is not null and closed_at is null`:[];
    c.header('Cache-Control','private, no-store');
    return c.json({sales:itemSales(deps),canPay:!!user?.email,pending,preview:deps.config.preview&&!publicCity(deps.config),canHost:Boolean(signingKey()),receipts,...await state(user?.id)});
  });
  app.post('/boutique/receipt/:reference/:action',async c=>{
    testOnly(deps);
    const user=requireUser(c),reference=receipt.parse(c.req.param('reference'));
    const action=z.enum(['cancel','return']).parse(c.req.param('action'));
    await limit(sql,deps,'test-return:'+user.id,30,3600000);
    await sql.begin(async tx=>{
      await tx`select id from users where id=${user.id} for update`;
      const [row]=await tx`select * from boutique_receipts where user_id=${user.id} and reference=${reference} for update`;
      if(!row)throw notFound();
      if(row.returned_at||row.cancelled_at)return;
      if(action==='cancel'){
        const verified=row.paid_at?null:await paystackFor(deps,'tradecity',{own_secret_enc:null}).verify(reference);
        if(row.paid_at||verified?.status==='success')throw conflict('paid','This test payment succeeded. Check the receipt before returning it.');
        await tx`update boutique_receipts set cancelled_at=${now()} where reference=${reference}`;
        return;
      }
      if(!row.paid_at)throw conflict('unpaid','Only completed test purchases can be returned.');
      // Preview-only inventory reset. Never issue or claim a cash refund.
      await tx`update boutique_receipts set returned_at=${now()} where reference=${reference}`;
      const items=[row.item,...row.included];
      await tx`delete from boutique_equipped where user_id=${user.id} and item in ${tx(items)}`;
      await tx`delete from vehicle_parking where user_id=${user.id} and item in ${tx(items)}`;
      if(items.includes('premium-nameplate'))
        await tx`update player_profiles set preview_nameplate=null where user_id=${user.id}`;
    });
    return c.json({ok:true});
  });
  app.post('/boutique/checkout', async c => {
    testOnly(deps);
    const user = requireUser(c);
    const id = key.parse((await c.req.json()).item);
    const item = itemFor(id);
    if(item?.kind==='vehicle'&&!user.email&&!user.phone)throw new HttpError(403,'account_required','Sign in to keep your vehicle.');
    if (!item || item.retired || (!deps.config.legacyPreview && !['pet','vehicle'].includes(item.kind))) throw notFound('This item is unavailable.');
    if(item.kind==='bundle'&&!accountEmail(deps.config,user))throw new HttpError(403,'account_required','Verify an email to keep all three rewards.');
    const included=item.includes??[];
    await limit(sql, deps, `boutique-checkout:${user.id}`, 30, 3_600_000);
    const origin = new URL(c.req.header('origin') ?? deps.config.publicOrigin);
    if (origin.protocol !== 'https:' && origin.protocol !== 'http:') {
      throw new HttpError(400, 'invalid_origin', 'Open TradeCity from its web address to check out.');
    }
    const checkout = await sql.begin(async tx => {
      await tx`select id from users where id = ${user.id} for update`;
      const [found] = await tx`select reference, checkout_url, paid_at, currency from boutique_receipts where user_id = ${user.id} and item = ${id} and cancelled_at is null and returned_at is null`;
      if (found?.paid_at) throw conflict('already_owned', 'This item is already in your collection.');
      // Serialize a bundle and its individual items on the same account lock.
      const [overlap]=await tx`select item,paid_at from boutique_receipts
        where user_id=${user.id} and item<>${id} and cancelled_at is null and returned_at is null
        and array_prepend(item,included) && ${[id,...included]}::text[] limit 1`;
      if(overlap)throw conflict('collection_overlap',overlap.paid_at
        ? 'You already own part of this selection.'
        : 'You have an unfinished test checkout for '+(itemFor(overlap.item)?.name??'this selection')+'. Open it to resume.');
      const payments = paystackFor(deps, 'tradecity', { own_secret_enc: null });
      if (found && found.currency !== 'USD')
        throw conflict('legacy_checkout','Check or cancel the earlier GHS test payment before starting a USD checkout.');
      if (found && await payments.verify(found.reference)) return { reference: found.reference, authorizationUrl: found.checkout_url };
      if (found) await tx`update boutique_receipts set cancelled_at=${now()} where reference = ${found.reference} and paid_at is null`;
      const reference = 'TCB-' + randomBytes(12).toString('hex').toUpperCase();
      const { authorizationUrl } = await payments.initialize({
        email: user.email ?? `u${user.id}@example.com`, amount: item.usdCents, currency: 'USD', reference,
        callbackUrl: `${origin.origin}/?city=tradecity&boutique=1&receipt=${reference}`,
        metadata: { boutiqueItem: id },
      });
      await tx`insert into boutique_receipts(reference,user_id,item,amount,checkout_url,included,currency) values(${reference},${user.id},${id},${item.usdCents},${authorizationUrl},${included}::text[],'USD')`;
      return { reference, authorizationUrl };
    });
    return c.json(checkout, 201);
  });
  app.post('/boutique/verify/:reference', async c => {
    testOnly(deps);
    const user = requireUser(c), reference = receipt.parse(c.req.param('reference'));
    const [order] = await sql`select amount,currency,item,paid_at,returned_at,cancelled_at from boutique_receipts where reference = ${reference} and user_id = ${user.id}`;
    if (!order) throw notFound('Receipt not found.');
    if(order.returned_at||order.cancelled_at)throw conflict('closed','This test checkout is closed.');
    if (!order.paid_at) {
      await limit(sql, deps, `boutique-verify:${user.id}`, 40, 900_000);
      const verified = await paystackFor(deps, 'tradecity', { own_secret_enc: null }).verify(reference);
      if (verified?.status !== 'success') return c.json({ paid: false, ...await state(user.id) });
      if (verified.reference !== reference || verified.amount !== order.amount || verified.currency !== order.currency) {
        throw conflict('payment_mismatch', 'The payment could not be matched to this item.');
      }
      const [active]=await sql`update boutique_receipts set paid_at=coalesce(paid_at,${now()})
        where reference=${reference} and cancelled_at is null and returned_at is null returning item`;
      if(!active)throw conflict('closed','This test checkout is closed.');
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
      const [owned] = await sql`select item from boutique_ownership where user_id = ${user.id} and item = ${id} and paid_at is not null`;
      if (!owned) throw notFound('This item is not in your collection.');
      await sql`insert into boutique_equipped(user_id,kind,item) values(${user.id},${kind},${id})
        on conflict (user_id,kind) do update set item=excluded.item`;
    }
    return c.json(await state(user.id));
  });
  app.get('/boutique/garage', async c => {
    const user = c.get('user');
    if (!user) return c.json({ vehicles: [], signedIn: false, preview: deps.config.preview&&!publicCity(deps.config) });
    const owned = await sql`select r.item, p.x, p.y, p.z, p.facing, p.parked_at
      from boutique_ownership r left join vehicle_parking p on p.user_id=r.user_id and p.item=r.item
      where r.user_id=${user.id} and r.paid_at is not null
      order by r.paid_at`;
    return c.json({ vehicles: owned.filter(row=>itemFor(row.item)?.kind==='vehicle'),
      signedIn: Boolean(user.email || user.phone), preview: deps.config.preview&&!publicCity(deps.config) });
  });
  app.put('/boutique/garage/:item', async c => {
    const user = requireUser(c), item = key.parse(c.req.param('item'));
    if (itemFor(item)?.kind !== 'vehicle') throw notFound('Vehicle is unavailable.');
    const point = z.object({
      x:z.number().min(-164).max(238), y:z.number().min(-2).max(1),
      z:z.number().min(-65).max(415), facing:z.number().min(-Math.PI).max(Math.PI),
    }).parse(await c.req.json());
    await limit(sql,deps,`park-vehicle:${user.id}`,50,60_000);
    const [parked] = await sql`insert into vehicle_parking (user_id,item,x,y,z,facing,parked_at)
      select user_id,item,${point.x},${point.y},${point.z},${point.facing},${now()}
      from boutique_ownership where user_id=${user.id} and item=${item} and paid_at is not null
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
    const [owned] = await sql`select item from boutique_ownership where user_id = ${user.id} and item = ${theme} and paid_at is not null`;
    if (!owned) throw notFound('This room theme is not in your collection.');
    const token = grant({ kind: 'host', theme, owner: user.id, claim: randomBytes(12).toString('hex') }, now().getTime() + 120_000);
    if (!token) throw new HttpError(503, 'hosting_unavailable', 'Private room hosting is unavailable right now.');
    return c.json({ token });
  });
};
