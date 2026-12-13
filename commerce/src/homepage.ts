import {z} from 'zod';
import {bodyLimit} from 'hono/body-limit';
import {requireAdmin} from './auth.ts';
import type {Route} from './app.ts';
import {conflict} from './lib/errors.ts';
import library from './homepage-library.json' with {type:'json'};

const country=z.string().regex(/^[A-Z]{2}$/).refine(v=>!['XX','ZZ'].includes(v));
const audience=z.union([z.literal('world'),country]);
const card=z.string().refine(v=>Object.hasOwn(library.cards,v),'Choose a listed destination.');
const layout=z.object({
  lead:z.array(card).min(1).max(5),
  tiles:z.array(z.union([card,z.literal('next')])).length(4),
  seconds:z.number().int().min(6).max(30),
  background:z.string().refine(v=>Object.hasOwn(library.backgrounds,v))
}).strict().refine(v=>new Set([...v.lead,...v.tiles]).size===v.lead.length+4,'Use each destination only once.')
  .refine(v=>v.lead.length>1||!v.tiles.includes('next'),'Choose a second feature or replace the rotating side tile.');
const edit=z.object({revision:z.number().int().min(0),action:z.enum(['draft','publish','withdraw']),layout:layout.optional()})
  .strict().refine(v=>v.action==='withdraw'||v.layout!=null,'Choose a layout.');
export const homepageRoutes:Route=(app,{sql,now})=>{
  app.get('/homepage',async c=>{
    // Set by the edge proxy. No request parameters, cookies or client coordinates.
    const code=country.safeParse(c.req.header('x-tradecity-country'));
    const region=code.success?code.data:'world';
    c.header('Cache-Control','private, no-store');
    const rows=await sql`select published from homepage_editions
      where audience in ('world',${region}) and published is not null
      order by (audience='world') asc`;
    for(const row of rows){
      const safe=layout.safeParse(row.published);
      if(safe.success)return c.json({layout:safe.data});
    }
    return c.json({layout:library.defaultLayout});
  });
  app.get('/admin/homepage',async c=>{
    requireAdmin(c);c.header('Cache-Control','no-store');
    const editions=await sql`select audience,revision,draft,published,updated_at as "updatedAt",published_at as "publishedAt"
      from homepage_editions order by audience`;
    return c.json({editions});
  });
  app.put('/admin/homepage/:audience',bodyLimit({maxSize:4096}),async c=>{
    const user=requireAdmin(c),scope=audience.parse(c.req.param('audience'));
    const {revision,action,layout}=edit.parse(await c.req.json().catch(()=>null));
    const stamp=now(),value=layout?sql.json(layout):null;
    const updated=await sql.begin(async tx=>{
      if(!revision)await tx`insert into homepage_editions (audience,updated_by,updated_at) values
        (${scope},${user.id},${stamp}) on conflict do nothing`;
      const [row]=await tx`update homepage_editions set revision=revision+1,updated_by=${user.id},updated_at=${stamp},
        draft=case when ${action==='withdraw'} then draft else ${value}::jsonb end,
        published=case when ${action==='draft'} then published when ${action==='publish'} then ${value}::jsonb else null end,
        published_at=case when ${action==='draft'} then published_at when ${action==='publish'} then ${stamp}::timestamptz else null end
        where audience=${scope} and revision=${revision}
        returning audience,revision,draft,published,updated_at as "updatedAt",published_at as "publishedAt"`;
      return row;
    });
    if(!updated)throw conflict('stale','Another edit was saved. Refresh before editing this audience.');
    return c.json({edition:updated});
  });
};
