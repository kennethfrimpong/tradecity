import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import type { Route } from './app.ts';
import { requireAdmin } from './auth.ts';
import { notFound, conflict } from './lib/errors.ts';

const creative = z.object({
  enabled: z.boolean(),
  headline: z.string().trim().max(48),
  byline: z.string().trim().max(76),
  palette: z.enum(['forest','indigo','clay']),
  revision: z.number().int().min(0),
});

export const adPlacementRoutes: Route = (app,{sql,now})=>{
  const read=()=>sql`select id,enabled,headline,byline,palette,revision from ad_placements order by id`;
  let snapshot: Promise<Awaited<ReturnType<typeof read>>> | undefined;
  let expires=0;
  app.get('/ad-placements',async c=>{
    if(!snapshot||Date.now()>=expires){
      expires=Date.now()+15_000;
      const pending=read().catch(error=>{
        if(snapshot===pending)snapshot=undefined;
        throw error;
      });
      snapshot=pending;
    }
    return c.json({placements:await snapshot});
  });
  app.put('/admin/ad-placements/:id',bodyLimit({maxSize:1600}),async c=>{
    const admin=requireAdmin(c);
    const id=c.req.param('id');
    const data=creative.parse(await c.req.json().catch(()=>null));
    const [placement]=await sql`update ad_placements set enabled=${data.enabled}, headline=${data.headline},
      byline=${data.byline},palette=${data.palette},revision=revision+1,updated_by=${admin.id},updated_at=${now()}
      where id=${id} and revision=${data.revision} returning id,enabled,headline,byline,palette,revision`;
    if(placement){snapshot=undefined;return c.json({placement});}
    const [existing]=await sql`select id from ad_placements where id=${id}`;
    if(!existing)throw notFound();
    throw conflict('placement_changed','Another operator changed this placement. Reload it before saving.');
  });
};
