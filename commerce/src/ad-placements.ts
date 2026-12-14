import { bodyLimit } from 'hono/body-limit';
import sharp from 'sharp';
import { z } from 'zod';
import type { Route } from './app.ts';
import { requireAdmin } from './auth.ts';
import { badRequest, notFound, conflict } from './lib/errors.ts';

export const adCountry=(value?:string)=>value&&/^[A-Z]{2}$/.test(value)&&value!=='XX'?value:'ZZ';
export const inAudience=(countries:string[],country:string)=>!countries.length||countries.includes(country);

const creative = z.object({
  countries:z.array(z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/).refine(v=>!['XX','ZZ'].includes(v))).max(250).optional(),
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

export const adPlacementRoutes: Route = (app,{sql,now})=>{
  const read=()=>sql`select id,enabled,headline,byline,palette,revision,countries, artwork is not null as "hasImage" from ad_placements order by id`;
  let snapshot: Promise<Awaited<ReturnType<typeof read>>> | undefined;
  let expires=0;
  app.get('/admin/ad-placements',async c=>{
    requireAdmin(c);
    return c.json({placements:await read()});
  });
  app.get('/ad-placements',async c=>{
    const country=adCountry(c.req.header('x-tradecity-country'));
    c.header('Cache-Control','private, no-store');
    if(!snapshot||Date.now()>=expires){
      expires=Date.now()+15_000;
      const pending=read().catch(error=>{
        if(snapshot===pending)snapshot=undefined;
        throw error;
      });
      snapshot=pending;
    }
    return c.json({placements:(await snapshot).map(row=>inAudience(row.countries,country)
      ? {...row,countries:[]} : {id:row.id,enabled:false,revision:-1,headline:'',byline:'',hasImage:false})});
  });
  app.get('/ad-placements/:id/image/:revision',async c=>{
    const revision=c.req.param('revision');
    if(!/^\d{1,9}$/.test(revision))throw notFound();
    const [row]=await sql`select artwork,enabled,countries from ad_placements
      where id=${c.req.param('id')} and revision=${Number(revision)}`;
    if(!row?.artwork)throw notFound();
    if(!row.enabled||!inAudience(row.countries,adCountry(c.req.header('x-tradecity-country'))))requireAdmin(c);
    return new Response(new Uint8Array(row.artwork),{headers:{
      'Content-Type':'image/webp','X-Content-Type-Options':'nosniff',
      'Cache-Control':row.enabled&&!row.countries.length?'public, max-age=300':'private, no-store',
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
    const file=form?.get('image');
    if(multipart && (!(file instanceof File)||data.removeImage))throw badRequest('bad_image','Choose one image.');
    const image=file instanceof File?await transcode(file):null;
    if(image && image.length>524288)throw badRequest('image_size','Try a smaller image.');
    const [placement]=await sql`update ad_placements set enabled=${data.enabled}, headline=${data.headline},
      artwork=case when ${data.removeImage??false} then null else coalesce(${image}::bytea,artwork) end,
      countries=coalesce(string_to_array(${data.countries?[...new Set(data.countries)].join(','):null}::text,','),countries),
      byline=${data.byline},palette=${data.palette},revision=revision+1,updated_by=${admin.id},updated_at=${now()}
      where id=${id} and revision=${data.revision} returning id,enabled,headline,byline,palette,revision,countries, artwork is not null as "hasImage"`;
    if(placement){snapshot=undefined;return c.json({placement});}
    const [existing]=await sql`select id from ad_placements where id=${id}`;
    if(!existing)throw notFound();
    throw conflict('placement_changed','Another operator changed this placement. Reload it before saving.');
  });
};
