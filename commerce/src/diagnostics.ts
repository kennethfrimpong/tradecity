import { createHmac } from 'node:crypto';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import type { Route } from './app.ts';
import { clientIp, limit, requireAdmin } from './auth.ts';

const base = {
  scene: z.enum(['entry','mall','street','kart','sea','hunt']),
  device: z.enum(['mobile','desktop']),
};
const integer = z.number().int().nonnegative();
const sample = z.discriminatedUnion('kind', [
  z.strictObject({...base,kind:z.enum(['js-error','asset-error','rejection','context-lost','load-failed'])}),
  z.strictObject({...base,kind:z.literal('load'),ms:integer.max(600000)}),
  z.strictObject({...base,kind:z.literal('frames'),ms:integer.min(1000).max(120000),frames:integer.min(1).max(50000),slow:integer.max(50000)}),
]).refine(v=>v.kind!=='frames'||(v.slow<=v.frames && v.frames<=v.ms/2));

export const diagnosticRoutes: Route = (app, deps) => {
  const {sql,now}=deps;
  app.post('/player/client-health',bodyLimit({maxSize:512}),async c=>{
    const data=sample.parse(await c.req.json().catch(()=>null));
    const day=now().toISOString().slice(0,10);
    const key=createHmac('sha256',deps.config.keyEncryptionKey).update(day).update(clientIp(c)).digest('hex');
    await limit(sql,deps,'metrics:'+key,120,60000);
    const {scene,device,kind}=data;
    await sql`insert into client_health(day,device,scene,kind,samples,elapsed_ms,frames,slow)
      values (${day},${device},${scene},${kind},1,${'ms' in data?data.ms:0},
        ${data.kind==='frames'?data.frames:0},${data.kind==='frames'?data.slow:0})
      on conflict(day,device,scene,kind) do update set samples=client_health.samples+1,
        elapsed_ms=client_health.elapsed_ms+excluded.elapsed_ms,
        frames=client_health.frames+excluded.frames,slow=client_health.slow+excluded.slow`;
    return c.body(null,204);
  });
  app.get('/admin/client-health',async c=>{
    requireAdmin(c);
    const days=Number(z.enum(['7','30','90']).default('7').parse(c.req.query('days')));
    const since=new Date(now().getTime()-(days-1)*86400000).toISOString().slice(0,10);
    const rows=await sql`select scene,device,kind,sum(samples)::float8 as samples,
      sum(elapsed_ms)::float8 as ms,sum(frames)::float8 as frames,sum(slow)::float8 as slow
      from client_health where day>=${since} group by scene,device,kind order by device,scene,kind`;
    return c.json({rows});
  });
};
