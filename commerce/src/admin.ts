// The admin console: onboarding vendors by hand, assigning them a shop in the street, setting
// up how they get paid, and taking them live. Also the vendor application form, which stays
// closed until VENDOR_APPLICATIONS=on.
import { z } from 'zod';
import type { Deps, Route } from './app.ts';
import regions from './regions.json' with {type:'json'};
import { accountEmail, limit, parseAddress, requireAdmin, requireUser, userFor } from './auth.ts';
import { HttpError, badRequest, conflict, notFound } from './lib/errors.ts';
import { encrypt, token } from './lib/secrets.ts';
import { PaystackError, type Paystack } from './paystack/client.ts';

const id = z.coerce.number().int().positive();
const codes=new Set(Object.values(regions).flat());
const market=z.string().toUpperCase().refine(v=>codes.has(v),'Choose a country.').nullable().optional();
function validateAssignment(country?:string|null,slot?:string|null){
  if(!country)return;
  if(!slot)throw badRequest('slot','Choose a storefront for this country.');
  if(['ama','skin-gourmet'].includes(slot))throw badRequest('slot','This branded interior is reserved worldwide.');
}
const slot = z.string().regex(/^[a-z0-9-]{2,40}$/, 'not a shop id');
const text = (max: number) => z.string().trim().min(1).max(max);
const optional = (max: number) => z.string().trim().max(max).nullable().optional();

const vendorFields = z.object({
  businessName: text(120), displayName: text(40), tagline: optional(80), category: optional(60),
  contactPhone: optional(30), contactEmail: optional(200), slot: slot.nullable().optional(),
  commissionBps: z.number().int().min(0).max(5000), feeBearer: z.enum(['vendor', 'tradecity']),
});
const VENDOR_COLUMNS: Record<string, string> = {
  businessName: 'business_name', displayName: 'display_name', tagline: 'tagline', category: 'category',
  contactPhone: 'contact_phone', contactEmail: 'contact_email', slot: 'slot_id', commissionBps: 'commission_bps', feeBearer: 'fee_bearer',
};

const payoutInput = z.discriminatedUnion('mode', [
  // TradeCity collects; these are where TradeCity sends the vendor's money.
  z.object({ mode: z.literal('managed'), method: z.enum(['momo', 'bank']), accountName: text(120), accountNumber: text(30), provider: text(60) }),
  // Paystack settles the vendor automatically to this bank or MoMo account.
  z.object({ mode: z.literal('split'), bankCode: text(20), accountNumber: text(30) }),
  // The vendor's own Paystack account.
  z.object({ mode: z.literal('own'), publicKey: z.string().regex(/^pk_(test|live)_[A-Za-z0-9]{10,}$/, 'not a Paystack public key'),
    secretKey: z.string().regex(/^sk_(test|live)_[A-Za-z0-9]{10,}$/, 'not a Paystack secret key') }),
]);

const slugify = (name: string) => name.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_-]+/g, '-').slice(0, 40) || 'store';
const keyMode = (key: string) => key.includes('_live_') ? 'live' : 'test';

export const adminRoutes: Route = (app, deps: Deps) => {
  const { sql } = deps;

  function tradecityPaystack(): Paystack {
    if (!deps.config.paystackSecretKey) throw new HttpError(503, 'paystack_not_configured', 'TradeCity’s Paystack key isn’t set (PAYSTACK_SECRET_KEY).');
    return deps.paystack(deps.config.paystackSecretKey);
  }
  async function paystackCall<T>(work: () => Promise<T>): Promise<T> {
    try { return await work(); } catch (error) {
      if (error instanceof PaystackError) throw badRequest('paystack', `Paystack: ${error.message}`);
      throw error;
    }
  }

  app.get('/admin/vendors', async c => {
    requireAdmin(c);
    const rows = await sql`
      select v.id, v.slug, v.business_name, v.display_name, v.tagline, v.category, v.contact_phone, v.contact_email, coalesce(v.market_slot,v.slot_id) as slot_id, v.market_country, v.status,
        v.payout_mode, v.commission_bps, v.fee_bearer, v.paystack_subaccount, v.own_public_key, v.payout_details,
        (v.own_secret_enc is not null) as has_own_key, v.created_at,
        (select count(*)::int from products p where p.vendor_id = v.id and p.active) as products,
        (select count(*)::int from orders o where o.vendor_id = v.id and o.status not in ('pending_payment', 'expired')) as orders,
        (select coalesce(json_agg(json_build_object('id', u.id, 'phone', u.phone, 'email', u.email, 'role', m.role)), '[]')
           from vendor_members m join users u on u.id = m.user_id where m.vendor_id = v.id) as members
      from vendors v order by v.created_at desc`;
    return c.json({ vendors: rows });
  });

  app.post('/admin/vendors', async c => {
    requireAdmin(c);
    const body = vendorFields.partial({ tagline: true, category: true, contactPhone: true, contactEmail: true, slot: true })
      .extend({ owner: z.string().min(3).max(200), market }).parse(await c.req.json());
    const owner = parseAddress(body.owner);
    validateAssignment(body.market,body.slot);
    const vendor = await sql.begin(async tx => {
      if (body.slot) {
        const [taken] = await tx`select display_name from vendors where coalesce(market_slot,slot_id) = ${body.slot}
          and market_country is not distinct from ${body.market??null}::text`;
        if (taken) throw conflict('slot_taken', `That shop is already ${taken.display_name}’s.`);
      }
      let slug = slugify(body.displayName);
      const [{ n }] = await tx<{ n: number }[]>`select count(*)::int as n from vendors where slug = ${slug} or slug like ${slug + '-%'}`;
      if (n) slug = `${slug}-${n + 1}`;
      const [row] = await tx<{ id: number }[]>`insert into vendors ${tx({
        slug, business_name: body.businessName, display_name: body.displayName, tagline: body.tagline ?? null, category: body.category ?? null,
        contact_phone: body.contactPhone ?? null, contact_email: body.contactEmail ?? null, slot_id: body.market?null:body.slot??null, market_country:body.market??null,market_slot:body.market?body.slot:null,
        commission_bps: body.commissionBps, fee_bearer: body.feeBearer,
      })} returning id`;
      await tx`insert into store_settings (vendor_id) values (${row.id})`;
      const user = await userFor(tx, owner);
      await tx`insert into vendor_members (vendor_id, user_id, role) values (${row.id}, ${user.id}, 'owner')`;
      return { id: row.id, slug };
    });
    const message = `You're the owner of ${body.displayName} on TradeCity. Sign in with this ${owner.channel === 'sms' ? 'number' : 'email'} at ${deps.config.publicOrigin}/vendor.html to add your products.`;
    try {
      if (owner.channel === 'sms') await deps.sms.send(owner.phone, message);
      else await deps.mail.send(owner.email, `Your store on TradeCity: ${body.displayName}`, message);
    } catch (error) { deps.log('owner invite failed', { vendor: vendor.id, error: String(error) }); }
    return c.json(vendor, 201);
  });

  app.patch('/admin/vendors/:vendor', async c => {
    requireAdmin(c);
    const vendorId = id.parse(c.req.param('vendor'));
    const body = vendorFields.partial().extend({ market, status: z.enum(['draft', 'live', 'paused']).optional() }).parse(await c.req.json());
    const update: Record<string, unknown> = {};
    for (const [key, column] of Object.entries(VENDOR_COLUMNS)) if ((body as Record<string, unknown>)[key] !== undefined) update[column] = (body as Record<string, unknown>)[key];
    if(body.market!==undefined&&body.slot===undefined)throw badRequest('slot','Include the storefront with its country.');
    if(body.slot!==undefined){
      validateAssignment(body.market,body.slot);
      const [current]=await sql`select status,market_country from vendors where id=${vendorId}`;
      if(!current)throw notFound();
      if(current.market_country&&body.market===undefined)throw conflict('market','Reload the country assignment before saving.');
      if(!body.slot&&(body.status??current.status)==='live')throw conflict('slot','Pause this store before removing its storefront.');
      update.market_country=body.market??null;
      update.market_slot=body.market?body.slot:null;
      if(body.market)update.slot_id=null;
    }
    if (body.status === 'live') await readyToGoLive(vendorId, update);
    if (body.status) update.status = body.status;
    if (!Object.keys(update).length) throw badRequest('nothing', 'Nothing to change.');
    try {
      const rows = await sql`update vendors set ${sql({ ...update, updated_at: deps.now() })} where id = ${vendorId} returning id`;
      if (!rows.length) throw notFound();
    } catch (error) {
      if ((error as { code?: string }).code === '23505') throw conflict('slot_taken', 'That shop already belongs to another vendor.');
      throw error;
    }
    return c.json({ ok: true });
  });

  // Everything a store needs before shoppers can buy from it.
  async function readyToGoLive(vendorId: number, pending: Record<string, unknown>) {
    const [v] = await sql`select v.*, s.pickup_enabled, s.delivery_enabled from vendors v join store_settings s on s.vendor_id = v.id where v.id = ${vendorId}`;
    if (!v) throw notFound();
    const missing: string[] = [];
    if (!(pending.market_slot ?? pending.slot_id ?? v.market_slot ?? v.slot_id)) missing.push('a shop in the street');
    const paid = v.payout_mode === 'managed' ? Boolean(v.payout_details) : v.payout_mode === 'split' ? Boolean(v.paystack_subaccount) : Boolean(v.own_secret_enc);
    if (!paid) missing.push('payout details');
    const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from products where vendor_id = ${vendorId} and active`;
    if (!n) missing.push('at least one product');
    const [{ z: zones }] = await sql<{ z: number }[]>`select count(*)::int as z from delivery_zones where vendor_id = ${vendorId} and active`;
    if (!v.pickup_enabled && !(v.delivery_enabled && zones)) missing.push('pickup, or delivery with a zone');
    if (missing.length) throw conflict('not_ready', `Before going live this store needs ${missing.join(', ')}.`);
  }

  // Banks and MoMo providers Paystack can settle to, and checking an account's name before use.
  app.get('/admin/paystack/banks', async c => {
    requireAdmin(c);
    const type = z.enum(['mobile_money', 'ghipss']).parse(c.req.query('type') ?? 'mobile_money');
    return c.json({ banks: await paystackCall(() => tradecityPaystack().banks(type)) });
  });
  app.get('/admin/paystack/resolve', async c => {
    requireAdmin(c);
    const q = z.object({ bank: text(20), account: text(30) }).parse(c.req.query());
    return c.json({ accountName: await paystackCall(() => tradecityPaystack().resolveAccount(q.account, q.bank)) });
  });

  app.put('/admin/vendors/:vendor/payout', async c => {
    requireAdmin(c);
    const vendorId = id.parse(c.req.param('vendor'));
    const p = payoutInput.parse(await c.req.json());
    const [v] = await sql<{ business_name: string; commission_bps: number; webhook_token: string | null }[]>`select business_name, commission_bps, webhook_token from vendors where id = ${vendorId}`;
    if (!v) throw notFound();
    let update: Record<string, unknown>, result: Record<string, unknown> = {};
    if (p.mode === 'managed') {
      update = { payout_mode: 'managed', payout_details: sql.json({ method: p.method, accountName: p.accountName, accountNumber: p.accountNumber, provider: p.provider }) };
    } else if (p.mode === 'split') {
      const paystack = tradecityPaystack();
      const accountName = await paystackCall(() => paystack.resolveAccount(p.accountNumber, p.bankCode));
      const code = await paystackCall(() => paystack.createSubaccount({
        businessName: v.business_name, bankCode: p.bankCode, accountNumber: p.accountNumber, percentageCharge: v.commission_bps / 100,
      }));
      update = { payout_mode: 'split', paystack_subaccount: code };
      result = { accountName, subaccount: code };
    } else {
      const tradecityKey = deps.config.paystackSecretKey;
      if (keyMode(p.publicKey) !== keyMode(p.secretKey)) throw badRequest('key_mismatch', 'The public and secret keys are from different modes (test / live).');
      if (tradecityKey && keyMode(tradecityKey) !== keyMode(p.secretKey))
        throw badRequest('key_mode', `TradeCity is running with ${keyMode(tradecityKey)} keys; this vendor's keys must be ${keyMode(tradecityKey)} keys too.`);
      // A cheap call proves the secret key is real before it's stored.
      await paystackCall(() => deps.paystack(p.secretKey).banks('mobile_money'));
      const webhookToken = v.webhook_token ?? token(24);
      update = { payout_mode: 'own', own_public_key: p.publicKey, own_secret_enc: encrypt(deps.config.keyEncryptionKey, p.secretKey), webhook_token: webhookToken };
      result = { webhookUrl: `${deps.config.publicOrigin}/api/webhooks/paystack/${webhookToken}` };
    }
    await sql`update vendors set ${sql({ ...update, updated_at: deps.now() })} where id = ${vendorId}`;
    deps.log('payout set', { vendor: vendorId, mode: p.mode });
    return c.json({ ok: true, mode: p.mode, ...result });
  });

  // ── Applications ────────────────────────────────────────────────────────────────────────
  app.get('/applications/mine',async c=>{
    const user=requireUser(c);
    const [latest]=await sql`select business_name as name,status,vendor_id as vendor,created_at as submitted
      from vendor_applications where user_id=${user.id} order by created_at desc,id desc limit 1`;
    return c.json({open:deps.config.vendorApplications,latest:latest??null});
  });
  app.post('/applications', async c => {
    if (!deps.config.vendorApplications) throw new HttpError(404, 'closed', 'Vendor applications aren’t open yet.');
    const user = requireUser(c);
    if(deps.config.preview&&!accountEmail(deps.config,user))throw new HttpError(403,'account','Sign in with a verified email.');
    await limit(sql,deps,'store-application:'+user.id,5,86400000);
    const a = z.object({ businessName: text(120), category: optional(60), contactPhone: optional(30), contactEmail: optional(200), location: optional(200), about: optional(1000) })
      .parse(await c.req.json());
    const row=await sql.begin(async tx=>{
      await tx`select id from users where id=${user.id} for update`;
      const [pending]=await tx`select id from vendor_applications where user_id=${user.id} and status='new'`;
      if(pending)throw conflict('pending','Your application is already under review.');
      const [created] = await tx`insert into vendor_applications ${tx({
      user_id: user.id, business_name: a.businessName, category: a.category ?? null, contact_phone: a.contactPhone ?? null,
      contact_email: a.contactEmail ?? null, location: a.location ?? null, about: a.about ?? null,
    })} returning id`;
      return created;
    });
    return c.json({ id: row.id }, 201);
  });
  app.get('/admin/applications', async c => {
    requireAdmin(c);
    return c.json({ applications: await sql`select * from vendor_applications order by created_at desc`, open: deps.config.vendorApplications });
  });
  app.patch('/admin/applications/:application', async c => {
    requireAdmin(c);
    const applicationId = id.parse(c.req.param('application'));
    const {status}=z.object({status:z.enum(['approved','rejected'])}).parse(await c.req.json());
    const vendorId=await sql.begin(async tx=>{
      const [a]=await tx`select * from vendor_applications where id=${applicationId} for update`;
      if(!a)throw notFound();
      if(a.status!=='new')throw conflict('reviewed','This application has already been reviewed.');
      let vendor=null;
      if(status==='approved'){
        if(!a.user_id)throw conflict('account','A signed-in applicant is required.');
        // The applicant owns the draft. Contact fields never grant access.
        const [draft]=await tx`insert into vendors(slug,business_name,display_name,category,contact_email,contact_phone)
          values(${'application-'+a.id+'-'+token(6).toLowerCase()},${a.business_name},left(${a.business_name},40),
            ${a.category},${a.contact_email},${a.contact_phone}) returning id`;
        vendor=draft.id;
        await tx`insert into store_settings(vendor_id) values(${vendor})`;
        await tx`insert into vendor_members(vendor_id,user_id,role) values(${vendor},${a.user_id},'owner')`;
      }
      await tx`update vendor_applications set status=${status},vendor_id=${vendor} where id=${applicationId}`;
      return vendor;
    });
    return c.json({ok:true,vendorId});
  });
};
