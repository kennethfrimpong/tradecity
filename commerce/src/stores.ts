import {adCountry} from './ad-placements.ts';
// Stores: the public list the game loads, photos, and everything a vendor manages from the
// dashboard (store settings, delivery zones, products, photos, staff). Every vendor route
// checks that the signed-in person belongs to that vendor.
import { mkdirSync, writeFileSync } from 'node:fs';
import { readFile, rename, unlink, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { z } from 'zod';
import type { Deps, Route } from './app.ts';
import { parseAddress, requireMember, requireUser, userFor } from './auth.ts';
import { serviceAreaInput, storeViews } from './catalogue.ts';
import { badRequest, conflict, forbidden, notFound } from './lib/errors.ts';
import { token } from './lib/secrets.ts';

const MAX_PHOTO = 2 * 1024 * 1024;
const THUMBNAIL_SIZE = 480;
const pendingThumbnails = new Map<string, Promise<Buffer | null>>();

async function createThumbnail(path: string, source: Buffer) {
  const thumbnail = await sharp(source, { limitInputPixels: 16_000_000 })
    .autoOrient()
    .resize({ width: THUMBNAIL_SIZE, height: THUMBNAIL_SIZE, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 74 }).toBuffer();
  const temporary = `${path}.${token(9)}`;
  try {
    await writeFile(temporary, thumbnail, { mode: 0o644, flag: 'wx' });
    await rename(temporary, path);
  } catch {
    await unlink(temporary).catch(() => {});
  }
  return thumbnail;
}

function thumbnailFor(path: string, source: Buffer) {
  let pending = pendingThumbnails.get(path);
  if (!pending) {
    pending = createThumbnail(path, source).catch(() => null).finally(() => pendingThumbnails.delete(path));
    pendingThumbnails.set(path, pending);
  }
  return pending;
}

// Only these image types, recognised from their first bytes rather than what the upload claims.
function imageType(bytes: Buffer): string | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (bytes.subarray(0, 4).toString('latin1') === 'RIFF' && bytes.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  return null;
}

const id = z.coerce.number().int().positive();
const pesewas = z.number().int().min(0).max(100_000_000);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const hours = z.partialRecord(z.enum(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']), z.array(z.tuple([time, time])).max(4));
const optionalText = (max: number) => z.string().trim().max(max).nullable().optional();

const settingsInput = z.object({
  acceptingOrders: z.boolean(), pickupEnabled: z.boolean(), pickupAddress: optionalText(300), pickupNotes: optionalText(300),
  deliveryEnabled: z.boolean(), minOrder: pesewas, notifyPhone: optionalText(30), hours, serviceArea: serviceAreaInput,
}).partial();
const profileInput = z.object({ tagline: optionalText(80), category: optionalText(60) }).partial();
const zoneInput = z.object({ name: z.string().trim().min(1).max(60), fee: pesewas, eta: optionalText(40), active: z.boolean().optional(), sort: z.number().int().optional() });
const productFields = z.object({
  name: z.string().trim().min(1).max(80), unit: z.string().trim().max(40), description: optionalText(500),
  price: z.number().int().min(1).max(100_000_000), stock: z.number().int().min(0).max(1_000_000).nullable(),
  photo: z.string().regex(/^[A-Za-z0-9_-]{10,40}$/).nullable(), kind: z.enum(['goods', 'food', 'service']),
  active: z.boolean(), sort: z.number().int(),
});
const productCreate = productFields.partial().required({ name: true, price: true });

// Turns a parsed patch into column → value, keeping only the fields that were sent.
function columns(patch: Record<string, unknown>, names: Record<string, string>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, column] of Object.entries(names)) if (patch[key] !== undefined) out[column] = patch[key];
  return out;
}
const PRODUCT_COLUMNS = { name: 'name', unit: 'unit', description: 'description', price: 'price_pesewas', stock: 'stock', photo: 'photo', kind: 'kind', active: 'active', sort: 'sort' };
const SETTINGS_COLUMNS = { acceptingOrders: 'accepting_orders', pickupEnabled: 'pickup_enabled', pickupAddress: 'pickup_address', pickupNotes: 'pickup_notes',
  deliveryEnabled: 'delivery_enabled', minOrder: 'min_order_pesewas', notifyPhone: 'notify_phone', hours: 'hours', serviceArea: 'service_area' };
const ZONE_COLUMNS = { name: 'name', fee: 'fee_pesewas', eta: 'eta', active: 'active', sort: 'sort' };

export const storeRoutes: Route = (app, deps: Deps) => {
  const { sql } = deps;

  // ── Public ──────────────────────────────────────────────────────────────────────────────
  app.get('/stores', async c => {
    c.header('Cache-Control','private, no-store');
    const country=adCountry(c.req.header('x-tradecity-country'));
    // WooCommerce owns its own stock and settlement. No shadow native inventory is needed.
    const [stores,woo]=await Promise.all([storeViews(sql,deps.now(),{live:true,country}),
      sql`select w.slot,w.name,w.vendor_id as "vendorId",w.catalog->>'currency' as currency,
        (select jsonb_agg(jsonb_build_object('name',p->>'name','unit',p->>'specs','price',p->'price','id',p->>'sku'))
          from jsonb_array_elements(w.catalog->'products') with ordinality as products(p,n) where n<=10) as products
        from woo_connections w left join vendors v on v.id=w.vendor_id
        where w.published and not w.isolated and not exists(select 1 from woo_retired where version=w.release_version) and not w.bridge and (w.vendor_id is null or
          (v.status<>'paused' and coalesce(v.market_slot,v.slot_id)=w.slot and (v.market_country is null or v.market_country=${country||null})))`]);
    const linked=woo.filter(w=>w.products?.length&&!deps.config.openingSoon.has(w.slot)
      &&!stores.some(s=>s.slot===w.slot&&s.vendorId!==w.vendorId)).map(w=>({...w,slot:w.slot,woo:true}));
    const native=stores.filter(s=>!linked.some(w=>w.slot===s.slot));
    // Own-mode and split details are nobody's business but the vendor's.
    return c.json({ stores: [...linked,...native.filter(s=>!deps.config.openingSoon.has(s.slot??'')).map(({ payoutMode, status, ...store }) =>
      deps.config.shopify?.vendor===store.vendorId&&store.slot&&!['ama','skin-gourmet'].includes(store.slot)
        ?{...store,shopify:true}:store)] });
  });

  app.get('/media/:id', async c => {
    const mediaId = c.req.param('id');
    if (!/^[A-Za-z0-9_-]{10,40}$/.test(mediaId)) throw notFound();
    const [row] = await sql<{ mime: string }[]>`select mime from media where id = ${mediaId}`;
    if (!row) throw notFound();
    const originalPath = `${deps.config.uploadsDir}/${mediaId}`;
    const wantsThumbnail = c.req.query('size') === String(THUMBNAIL_SIZE);
    const thumbnailPath = `${originalPath}.thumb-${THUMBNAIL_SIZE}.webp`;
    let thumbnail: Buffer | null = wantsThumbnail ? await readFile(thumbnailPath).catch(() => null) : null;
    let file = thumbnail;
    if (!file) {
      file = await readFile(originalPath).catch(() => null);
      if (!file) throw notFound();
      if (wantsThumbnail) thumbnail = await thumbnailFor(thumbnailPath, file);
    }
    return c.body(new Uint8Array(thumbnail ?? file), 200, {
      'content-type': thumbnail ? 'image/webp' : row.mime,
      'cache-control': 'public, max-age=31536000, immutable',
      'x-content-type-options': 'nosniff',
    });
  });

  // ── Vendor dashboard ────────────────────────────────────────────────────────────────────
  app.get('/vendor/:vendor', async c => {
    const vendorId = id.parse(c.req.param('vendor'));
    const role = await requireMember(c, vendorId);
    const [store] = await storeViews(sql, deps.now(), { vendorId });
    if (!store) throw notFound();
    const [v] = await sql<{ business_name: string; contact_phone: string | null; contact_email: string | null; commission_bps: number; fee_bearer: string; webhook_token: string | null }[]>`
      select business_name, contact_phone, contact_email, commission_bps, fee_bearer, webhook_token from vendors where id = ${vendorId}`;
    const [settings] = await sql<{ notify_phone: string | null; min_order_pesewas: number }[]>`select notify_phone, min_order_pesewas from store_settings where vendor_id = ${vendorId}`;
    const zones = await sql`select id, name, fee_pesewas as fee, eta, active, sort from delivery_zones where vendor_id = ${vendorId} order by sort, id`;
    return c.json({
      role, store: { ...store, delivery: { ...store.delivery, zones } }, notifyPhone: settings.notify_phone,
      business: { name: v.business_name, contactPhone: v.contact_phone, contactEmail: v.contact_email, commissionBps: v.commission_bps, feeBearer: v.fee_bearer },
      webhookUrl: store.payoutMode === 'own' && v.webhook_token ? `${deps.config.publicOrigin}/api/webhooks/paystack/${v.webhook_token}` : null,
    });
  });

  app.patch('/vendor/:vendor/settings', async c => {
    const vendorId = id.parse(c.req.param('vendor'));
    await requireMember(c, vendorId);
    const s = settingsInput.parse(await c.req.json());
    if (s.notifyPhone) s.notifyPhone = (() => { const a = parseAddress(s.notifyPhone!); if (a.channel !== 'sms') throw badRequest('bad_phone', 'Order alerts go to a Ghana phone number.'); return a.phone; })();
    const update = columns(s, SETTINGS_COLUMNS);
    if (update.hours) update.hours = sql.json(update.hours as never);
    if (s.serviceArea) update.service_area = sql.json(s.serviceArea);
    if (Object.keys(update).length) await sql`update store_settings set ${sql(update)} where vendor_id = ${vendorId}`;
    return c.json({ ok: true });
  });

  app.patch('/vendor/:vendor/profile', async c => {
    const vendorId = id.parse(c.req.param('vendor'));
    await requireMember(c, vendorId, true);
    const p = profileInput.parse(await c.req.json());
    await sql`update vendors set ${sql({ ...columns(p, { tagline: 'tagline', category: 'category' }), updated_at: deps.now() })} where id = ${vendorId}`;
    return c.json({ ok: true });
  });

  // Delivery zones
  app.post('/vendor/:vendor/zones', async c => {
    const vendorId = id.parse(c.req.param('vendor'));
    await requireMember(c, vendorId);
    const zIn = zoneInput.parse(await c.req.json());
    const [row] = await sql`insert into delivery_zones (vendor_id, name, fee_pesewas, eta, active, sort)
      values (${vendorId}, ${zIn.name}, ${zIn.fee}, ${zIn.eta ?? null}, ${zIn.active ?? true}, ${zIn.sort ?? 0}) returning id`;
    return c.json({ id: row.id }, 201);
  });
  app.patch('/vendor/:vendor/zones/:zone', async c => {
    const vendorId = id.parse(c.req.param('vendor')), zoneId = id.parse(c.req.param('zone'));
    await requireMember(c, vendorId);
    const zIn = zoneInput.partial().parse(await c.req.json());
    const update = columns(zIn, ZONE_COLUMNS);
    if (!Object.keys(update).length) throw badRequest('nothing', 'Nothing to change.');
    const rows = await sql`update delivery_zones set ${sql(update)} where id = ${zoneId} and vendor_id = ${vendorId} returning id`;
    if (!rows.length) throw notFound();
    return c.json({ ok: true });
  });
  app.delete('/vendor/:vendor/zones/:zone', async c => {
    const vendorId = id.parse(c.req.param('vendor')), zoneId = id.parse(c.req.param('zone'));
    await requireMember(c, vendorId);
    const rows = await sql`delete from delivery_zones where id = ${zoneId} and vendor_id = ${vendorId} returning id`;
    if (!rows.length) throw notFound();
    return c.json({ ok: true });
  });

  // Products (the dashboard sees inactive ones too)
  app.get('/vendor/:vendor/products', async c => {
    const vendorId = id.parse(c.req.param('vendor'));
    await requireMember(c, vendorId);
    const rows = await sql`select id, name, unit, description, price_pesewas as price, stock, photo, kind, active, sort
      from products where vendor_id = ${vendorId} order by sort, id`;
    return c.json({ products: rows.map(r => ({ ...r, photoUrl: r.photo ? `/api/media/${r.photo}` : null })) });
  });
  async function ownPhoto(vendorId: number, photo: string | null | undefined) {
    if (!photo) return;
    const [m] = await sql`select 1 from media where id = ${photo} and vendor_id = ${vendorId}`;
    if (!m) throw badRequest('bad_photo', 'That photo isn’t one of this store’s uploads.');
  }
  app.post('/vendor/:vendor/products', async c => {
    const vendorId = id.parse(c.req.param('vendor'));
    await requireMember(c, vendorId);
    const p = productCreate.parse(await c.req.json());
    await ownPhoto(vendorId, p.photo);
    const [row] = await sql`insert into products ${sql({ vendor_id: vendorId, kind: 'goods', unit: '', ...columns(p, PRODUCT_COLUMNS) })} returning id`;
    return c.json({ id: row.id }, 201);
  });
  app.patch('/vendor/:vendor/products/:product', async c => {
    const vendorId = id.parse(c.req.param('vendor')), productId = id.parse(c.req.param('product'));
    await requireMember(c, vendorId);
    const p = productFields.partial().parse(await c.req.json());
    await ownPhoto(vendorId, p.photo);
    const update = columns(p, PRODUCT_COLUMNS);
    if (!Object.keys(update).length) throw badRequest('nothing', 'Nothing to change.');
    const rows = await sql`update products set ${sql({ ...update, updated_at: deps.now() })} where id = ${productId} and vendor_id = ${vendorId} returning id`;
    if (!rows.length) throw notFound();
    return c.json({ ok: true });
  });
  app.delete('/vendor/:vendor/products/:product', async c => {
    const vendorId = id.parse(c.req.param('vendor')), productId = id.parse(c.req.param('product'));
    await requireMember(c, vendorId);
    // Products that appear in orders are hidden rather than deleted, so order history stays whole.
    const [used] = await sql`select 1 from order_items where product_id = ${productId} limit 1`;
    const rows = used
      ? await sql`update products set active = false, updated_at = ${deps.now()} where id = ${productId} and vendor_id = ${vendorId} returning id`
      : await sql`delete from products where id = ${productId} and vendor_id = ${vendorId} returning id`;
    if (!rows.length) throw notFound();
    return c.json({ ok: true, hidden: Boolean(used) });
  });

  // Photos: the dashboard resizes them first; this only checks and stores.
  app.post('/vendor/:vendor/media', async c => {
    const vendorId = id.parse(c.req.param('vendor'));
    await requireMember(c, vendorId);
    const form = await c.req.formData();
    const file = form.get('file');
    if (!(file instanceof File)) throw badRequest('no_file', 'Choose a photo to upload.');
    if (file.size > MAX_PHOTO) throw badRequest('too_big', 'That photo is over 2 MB.');
    const bytes = Buffer.from(await file.arrayBuffer()), mime = imageType(bytes);
    if (!mime) throw badRequest('not_image', 'Photos have to be JPEG, PNG or WebP.');
    const mediaId = token(18);
    mkdirSync(deps.config.uploadsDir, { recursive: true });
    writeFileSync(`${deps.config.uploadsDir}/${mediaId}`, bytes, { mode: 0o644 });
    await sql`insert into media (id, vendor_id, mime, bytes) values (${mediaId}, ${vendorId}, ${mime}, ${bytes.length})`;
    return c.json({ id: mediaId, url: `/api/media/${mediaId}` }, 201);
  });

  // Staff: owners add and remove people who can run orders.
  app.get('/vendor/:vendor/members', async c => {
    const vendorId = id.parse(c.req.param('vendor'));
    await requireMember(c, vendorId);
    const rows = await sql`select u.id, u.phone, u.email, u.name, m.role from vendor_members m join users u on u.id = m.user_id
      where m.vendor_id = ${vendorId} order by m.role, u.id`;
    return c.json({ members: rows });
  });
  app.post('/vendor/:vendor/members', async c => {
    const vendorId = id.parse(c.req.param('vendor'));
    await requireMember(c, vendorId, true);
    const body = z.object({ address: z.string().min(3).max(200), role: z.enum(['owner', 'staff']).default('staff') }).parse(await c.req.json());
    const user = await userFor(sql, parseAddress(body.address));
    await sql`insert into vendor_members (vendor_id, user_id, role) values (${vendorId}, ${user.id}, ${body.role})
      on conflict (vendor_id, user_id) do update set role = excluded.role`;
    return c.json({ id: user.id }, 201);
  });
  app.delete('/vendor/:vendor/members/:user', async c => {
    const vendorId = id.parse(c.req.param('vendor')), userId = id.parse(c.req.param('user'));
    await requireMember(c, vendorId, true);
    if (userId === requireUser(c).id) throw forbidden('You can’t remove yourself.');
    const [owners] = await sql<{ n: number }[]>`select count(*)::int as n from vendor_members where vendor_id = ${vendorId} and role = 'owner' and user_id <> ${userId}`;
    if (!owners.n) throw conflict('last_owner', 'A store needs at least one owner.');
    await sql`delete from vendor_members where vendor_id = ${vendorId} and user_id = ${userId}`;
    return c.json({ ok: true });
  });
};
