import { publicCity } from './config.ts';
import {randomBytes} from 'node:crypto';
import {bodyLimit} from 'hono/body-limit';
import {z} from 'zod';
import type {Route} from './app.ts';
import type {Tx} from './db.ts';
import {requireMember,requireAdmin,requireUser,accountEmail,limit} from './auth.ts';
import {conflict,notFound,badRequest,forbidden} from './lib/errors.ts';
import regions from './regions.json' with {type:'json'};

const id=z.coerce.number().int().positive().max(899999999);
const countries=new Set(Object.values(regions).flat());
const day=86400000;
const proposal=z.object({
  placement:z.string().regex(/^[a-z0-9-]{2,72}$/),
  country:z.string().toUpperCase().refine(code=>countries.has(code),'Choose a valid country.').nullable(),
  start:z.iso.date(),days:z.number().int().min(1).max(30),
  headline:z.string().trim().min(1).max(48),byline:z.string().trim().max(76),
  palette:z.enum(['forest','indigo','clay']),expectedAmount:z.number().int().positive()
});

// Serialize every approval against one physical placement. Pending proposals
// never lock inventory. Worldwide campaigns conflict with every country.
async function reserve(tx:Tx,slot:string,start:Date,end:Date,country:string|null,now:Date){
  const [board]=await tx`select preview_daily_rate as rate from ad_placements where id=${slot} for update`;
  if(!board?.rate)throw conflict('closed','This placement is no longer offered.');
  const [taken]=await tx`select 1 from ad_bookings where placement=${slot}
    and (state='paid' or (state='approved' and hold_until>${now}))
    and starts_at<${end} and ends_at>${start}
    and (country is null or ${country}::text is null or country=${country}) limit 1`;
  if(taken)throw conflict('reserved','These dates are taken for that audience.');
  return board.rate as number;
}

export function bookingRoutes(transcode:(file:File)=>Promise<Buffer>,invalidate:()=>void):Route{
  return (app,deps)=>{
    const {sql,config,now}=deps;
    if(!config.preview||config.production||!config.legacyPreview||publicCity(config))return;
    async function list(vendor?:number){
      const at=now();
      const bookings=await sql`select b.id,b.placement,b.country,b.headline,b.byline,b.palette,
        b.starts_at as "startsAt",b.ends_at as "endsAt",b.hold_until as "holdUntil",
        b.amount,b.currency,b.artwork is not null as "hasImage",b.review_note as note,v.display_name as merchant,
        case when b.state='approved' and b.hold_until<=${at} then 'expired'
          when b.state='submitted' and b.starts_at<=${at} then 'expired'
          when b.state='paid' and b.ends_at<=${at} then 'ended'
          when b.state='paid' and b.starts_at<=${at} then 'live'
          when b.state='paid' then 'scheduled' else b.state end as status,
        (select count(*)::int from engagement_events e where e.entity=b.placement
          and e.kind='ad_impression' and e.creative_revision=100000000+b.id) as views
        from ad_bookings b join vendors v on v.id=b.vendor_id
        where ${vendor?sql`b.vendor_id=${vendor}`:sql`true`}
        order by (b.state='submitted' and b.starts_at>${at}) desc,b.id desc limit 100`;
      const boards=await sql`select id,preview_daily_rate as rate from ad_placements
        where preview_daily_rate is not null order by id`;
      return {bookings,boards};
    }
    app.get('/admin/bookings',async c=>{
      requireAdmin(c);
      return c.json(await list());
    });
    app.put('/admin/bookings/rates/:slot',async c=>{
      requireAdmin(c);
      const slot=c.req.param('slot');
      const {rate}=z.object({rate:z.number().int().min(1).max(1000000).nullable()}).parse(await c.req.json());
      const [row]=await sql`update ad_placements set preview_daily_rate=${rate}
        where id=${slot} and enabled and headline='' and byline='' and artwork is null
        and starts_at is null and ends_at is null and cardinality(countries)=0 returning id`;
      if(!row)throw conflict('manual','Choose a blank, enabled placement without country or date limits.');
      return c.json({ok:true});
    });
    async function owner(c:Parameters<typeof requireUser>[0],vendor:number){
      const user=requireUser(c);
      if(!accountEmail(config,user)||await requireMember(c,vendor,true)!=='owner')
        throw forbidden('Sign in as the verified store owner.');
      return user;
    }
    app.get('/vendor/:vendor/bookings',async c=>{
      const vendor=id.parse(c.req.param('vendor'));
      await owner(c,vendor);
      return c.json(await list(vendor));
    });
    app.post('/vendor/:vendor/bookings',bodyLimit({maxSize:2*1024*1024+8192}),async c=>{
      const vendor=id.parse(c.req.param('vendor')),user=await owner(c,vendor);
      await limit(sql,deps,'ad-proposal:'+user.id,12,day);
      const multipart=c.req.header('content-type')?.startsWith('multipart/form-data');
      const form=multipart?await c.req.formData().catch(()=>null):null;
      const input=proposal.parse(multipart
        ? await Promise.resolve().then(()=>JSON.parse(String(form?.get('creative')))).catch(()=>null)
        : await c.req.json().catch(()=>null));
      const at=now(),start=new Date(input.start),end=new Date(+start+input.days*day);
      if(start<=at||+start>+at+180*day)throw badRequest('dates','Choose a future start date within 180 days.');
      const file=form?.get('image');
      if(multipart&&!(file instanceof File))throw badRequest('image','Choose an image.');
      const artwork=file instanceof File?await transcode(file):null;
      if(artwork&&artwork.length>524288)throw badRequest('image_size','Try a smaller image.');
      const row=await sql.begin(async tx=>{
        const [store]=await tx`select id from vendors where id=${vendor} and status='live'`;
        if(!store)throw forbidden('Only published stores can request a placement.');
        const rate=await reserve(tx,input.placement,start,end,input.country,at);
        if(rate*input.days!==input.expectedAmount)throw conflict('quote','The price changed. Refresh before submitting.');
        const [created]=await tx`insert into ad_bookings(vendor_id,placement,country,starts_at,ends_at,
          headline,byline,palette,artwork,amount,submitted_by,created_at,currency) values
          (${vendor},${input.placement},${input.country},${start},${end},${input.headline},${input.byline},
           ${input.palette},${artwork},${rate*input.days},${user.id},${at},'USD') returning id,amount,currency`;
        return created;
      });
      return c.json(row,201);
    });
    app.get('/vendor/:vendor/bookings/:id/artwork',async c=>{
      const vendor=id.parse(c.req.param('vendor'));
      await owner(c,vendor);
      const [b]=await sql`select artwork from ad_bookings where id=${id.parse(c.req.param('id'))} and vendor_id=${vendor}`;
      if(!b?.artwork)throw notFound();
      return new Response(new Uint8Array(b.artwork),{headers:{'Content-Type':'image/webp','Cache-Control':'private, no-store'}});
    });
    app.get('/admin/bookings/:id/artwork',async c=>{
      requireAdmin(c);
      const [b]=await sql`select artwork from ad_bookings where id=${id.parse(c.req.param('id'))}`;
      if(!b?.artwork)throw notFound();
      return new Response(new Uint8Array(b.artwork),{headers:{'Content-Type':'image/webp','Cache-Control':'private, no-store'}});
    });
    app.patch('/admin/bookings/:id',async c=>{
      const admin=requireAdmin(c),key=id.parse(c.req.param('id'));
      const {decision,note}=z.object({decision:z.enum(['approve','decline','stop']),note:z.string().trim().max(240).default('')}).parse(await c.req.json());
      if(decision!=='approve'&&!note)throw badRequest('note','Explain the decision to the advertiser.');
      await sql.begin(async tx=>{
        const [b]=await tx`select * from ad_bookings where id=${key} for update`;
        if(!b)throw notFound();
        const at=now();
        if(decision==='stop'){
          if(!['approved','paid'].includes(b.state)||b.ends_at<=at)throw conflict('reviewed','This booking is no longer active.');
        }else if(b.state!=='submitted')throw conflict('reviewed','Already reviewed.');
        if(decision==='approve'){
          if(admin.id===b.submitted_by)throw forbidden('A different reviewer must approve this booking.');
          if(b.starts_at<=at)throw conflict('expired','This start date has passed.');
          await reserve(tx,b.placement,b.starts_at,b.ends_at,b.country,at);
        }
        const status=decision==='stop'?'cancelled':decision==='approve'?'approved':'declined';
        const until=decision==='approve'?new Date(Math.min(+at+day,+b.starts_at)):null;
        await tx`update ad_bookings set state=${status},hold_until=${until},reviewed_at=${at},
          reviewed_by=${admin.id},review_note=${note} where id=${key}`;
      });
      invalidate();
      return c.json({ok:true});
    });
    app.post('/vendor/:vendor/bookings/:id/:action',async c=>{
      const vendor=id.parse(c.req.param('vendor')),key=id.parse(c.req.param('id'));
      const user=await owner(c,vendor);
      const action=z.enum(['cancel','test-pay']).parse(c.req.param('action'));
      await limit(sql,deps,'ad-checkout:'+user.id,30,3600000);
      const result=await sql.begin(async tx=>{
        const [b]=await tx`select * from ad_bookings where vendor_id=${vendor} and id=${key} for update`;
        if(!b)throw notFound();
        if(action==='cancel'){
          if(!['submitted','approved'].includes(b.state))throw conflict('locked','This booking cannot be withdrawn.');
          await tx`update ad_bookings set state='cancelled' where id=${key}`;
          return {cancelled:true};
        }
        if(b.state==='paid')return {paid:true};
        if(b.state!=='approved'||b.hold_until<=now())throw conflict('expired','A current Studio approval is required.');
        const [store]=await tx`select id from vendors where id=${vendor} and status='live'`;
        if(!store)throw forbidden('This store is paused.');
        const provider=deps.paystack(config.paystackSecretKey!);
        const reference='TCA-'+randomBytes(12).toString('hex').toUpperCase();
        await provider.initialize({reference,currency:b.currency,amount:b.amount,email:user.email!});
        if(!await deps.testPayment?.(reference))throw conflict('payment','Test payment unavailable.');
        const payment=await provider.verify(reference);
        if(payment?.reference!==reference||payment.status!=='success'||payment.amount!==b.amount||payment.currency!==b.currency)
          throw conflict('payment','The simulated payment did not match this booking.');
        if(b.hold_until<=now())throw conflict('expired','The hold expired during checkout.');
        await tx`update ad_bookings set state='paid',paid_at=${now()},reference=${reference} where id=${key}`;
        return {paid:true};
      });
      invalidate();
      return c.json(result);
    });
  };
}
