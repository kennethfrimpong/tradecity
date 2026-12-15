import {bookingRoutes} from './ad-bookings.ts';
import { bodyLimit } from 'hono/body-limit';
import sharp from 'sharp';
import { z } from 'zod';
import type { Route } from './app.ts';
import { requireAdmin } from './auth.ts';
import { badRequest, notFound, conflict } from './lib/errors.ts';

export const adCountry=(value?:string)=>value&&/^[A-Z]{2}$/.test(value)&&value!=='XX'?value:'ZZ';
export const inAudience=(countries:string[],country:string)=>!countries.length||countries.includes(country);

export function inSchedule(row:{startsAt?:Date|null;endsAt?:Date|null},at:Date){
  return (!row.startsAt||row.startsAt<=at)&&(!row.endsAt||at<row.endsAt);
}

const creative = z.object({
  countries:z.array(z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/).refine(v=>!['XX','ZZ'].includes(v))).max(250).optional(),
  startsAt:z.iso.datetime().nullable().optional(),
  endsAt:z.iso.datetime().nullable().optional(),
  removeImage: z.boolean().optional(),
  enabled: z.boolean(),
  headline: z.string().trim().max(48),
  byline: z.string().trim().max(76),
  palette: z.enum(['forest','indigo','clay']),
  revision: z.number().int().min(0),
});

async function transcode(file: File) {
  if (!file.size || file.size > 2*1024*1024) throw badRequest('image_size','Choose an image up to 2 MB.');
  try {
    const image=sharp(Buffer.from(await file.arrayBuffer()), {limitInputPixels:16_000_000,failOn:'warning'});
    const meta=await image.metadata();
    if(!['jpeg','png','webp'].includes(meta.format) || (meta.pages??1)>1) throw Error();
    const bytes=await image.rotate().resize(1280,1280,{fit:'inside',withoutEnlargement:true})
      .webp({quality:85}).toBuffer();
    if(bytes.length<=524288)return bytes;
    return await sharp(bytes).resize(768,768,{fit:'inside'}).webp({quality:76}).toBuffer();
  } catch {
    throw badRequest('bad_image','Choose a valid still JPEG, PNG or WebP image up to 16 megapixels.');
  }
}

export const adPlacementRoutes: Route = (app,deps)=>{
  const {sql,now,config}=deps;
  const read=()=>sql`select id,enabled,headline,byline,palette,revision,countries, starts_at as "startsAt", ends_at as "endsAt", artwork is not null as "hasImage" from ad_placements order by id`;
  async function snapshotRows(){
    const boards=await read();
    const reserved=config.preview?await sql`select id,headline,byline,palette,revision,countries,true as enabled,
      starts_at as "startsAt",ends_at as "endsAt",artwork is not null as "hasImage"
      from paid_ad_creatives where ends_at>${now()} and starts_at<=${new Date(+now()+240000)}`:[];
    return {boards,reserved};
  }
  let snapshot: ReturnType<typeof snapshotRows> | undefined;
  bookingRoutes(transcode,()=>{snapshot=undefined;})(app,deps);
  let expires=0;
  app.get('/admin/ad-placements',async c=>{
    requireAdmin(c);
    return c.json({placements:await read()});
  });
  app.get('/ad-placements',async c=>{
    const country=adCountry(c.req.header('x-tradecity-country'));
    c.header('Cache-Control','private, no-store');
    if(!snapshot||+now()>=expires){
      expires=+now()+15_000;
      const pending=snapshotRows().catch(error=>{
        if(snapshot===pending)snapshot=undefined;
        throw error;
      });
      snapshot=pending;
    }
    const {boards,reserved}=await snapshot,at=now();
    let nextChangeMs:number|null=null;
    const selected=new Map(boards.map(row=>[row.id,row]));
    for(const row of [...boards,...reserved]){
      const eligible=inAudience(row.countries,country);
      if(eligible&&row.enabled){
        for(const boundary of [row.startsAt,row.endsAt]){
          if(!boundary||boundary<=at)continue;
          const delay=boundary.getTime()-at.getTime();
          if(nextChangeMs===null||delay<nextChangeMs)nextChangeMs=delay;
        }
      }
      if(eligible&&inSchedule(row,at))selected.set(row.id,row);
    }
    const placements=[...selected.values()].map(row=>{
      return inSchedule(row,at)&&inAudience(row.countries,country)
        ? {...row,countries:[]} : {id:row.id,enabled:false,revision:-1,headline:'',byline:'',hasImage:false};
    });
    return c.json({placements,nextChangeMs,serverTime:at});
  });
  app.get('/ad-placements/:id/image/:revision',async c=>{
    const revision=c.req.param('revision');
    if(!/^\d{1,9}$/.test(revision))throw notFound();
    const [row]=config.preview&&Number(revision)>=100000000
      ?await sql`select artwork,true as enabled,countries,starts_at as "startsAt",ends_at as "endsAt"
        from paid_ad_creatives where id=${c.req.param('id')} and revision=${Number(revision)}`
      :await sql`select artwork,enabled,countries,starts_at as "startsAt",ends_at as "endsAt" from ad_placements
      where id=${c.req.param('id')} and revision=${Number(revision)}`;
    if(!row?.artwork)throw notFound();
    if(!row.enabled||!inSchedule(row,now())||!inAudience(row.countries,adCountry(c.req.header('x-tradecity-country'))))requireAdmin(c);
    return new Response(new Uint8Array(row.artwork),{headers:{
      'Content-Type':'image/webp','X-Content-Type-Options':'nosniff',
      'Cache-Control':'private, no-store',
    }});
  });
  app.put('/admin/ad-placements/:id',bodyLimit({maxSize:2*1024*1024+8192}),async c=>{
    const admin=requireAdmin(c);
    const id=c.req.param('id');
    const multipart=c.req.header('content-type')?.startsWith('multipart/form-data');
    const form=multipart?await c.req.formData().catch(()=>null):null;
    const data=creative.parse(multipart
      ? await Promise.resolve().then(()=>JSON.parse(String(form?.get('creative')))).catch(()=>null)
      : await c.req.json().catch(()=>null));
    if((data.startsAt===undefined)!==(data.endsAt===undefined)||
      (data.startsAt&&data.endsAt&&Date.parse(data.startsAt)>=Date.parse(data.endsAt)))
      throw badRequest('schedule','Set an end after the start.');
    const file=form?.get('image');
    if(multipart && (!(file instanceof File)||data.removeImage))throw badRequest('bad_image','Choose one image.');
    const image=file instanceof File?await transcode(file):null;
    if(image && image.length>524288)throw badRequest('image_size','Try a smaller image.');
    const placement=await sql.begin(async tx=>{
      const [board]=await tx`select preview_daily_rate from ad_placements where id=${id} for update`;
      if(!board)throw notFound();
      if(board.preview_daily_rate)throw conflict('listed','Unlist this placement from bookings before editing.');
      const [held]=await tx`select 1 from ad_bookings where placement=${id} and ends_at>${now()}
        and (state='paid' or (state='approved' and hold_until>${now()})) limit 1`;
      if(held)throw conflict('reserved','This placement has a confirmed booking or active hold.');
      const [updated]=await tx`update ad_placements set enabled=${data.enabled}, headline=${data.headline},
      starts_at=case when ${data.startsAt!==undefined} then ${data.startsAt??null}::timestamptz else starts_at end,
      ends_at=case when ${data.endsAt!==undefined} then ${data.endsAt??null}::timestamptz else ends_at end,
      artwork=case when ${data.removeImage??false} then null else coalesce(${image}::bytea,artwork) end,
      countries=coalesce(string_to_array(${data.countries?[...new Set(data.countries)].join(','):null}::text,','),countries),
      byline=${data.byline},palette=${data.palette},revision=revision+1,updated_by=${admin.id},updated_at=${now()}
      where id=${id} and revision=${data.revision} returning id,enabled,headline,byline,palette,revision,countries, starts_at as "startsAt", ends_at as "endsAt", artwork is not null as "hasImage"`;
      return updated;
    });
    if(placement){snapshot=undefined;return c.json({placement});}
    const [existing]=await sql`select id from ad_placements where id=${id}`;
    if(!existing)throw notFound();
    throw conflict('placement_changed','Another operator changed this placement. Reload it before saving.');
  });
};
