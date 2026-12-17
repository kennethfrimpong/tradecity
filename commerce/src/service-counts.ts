import {bodyLimit} from 'hono/body-limit';
import {z} from 'zod';
import type {Deps,Route} from './app.ts';
import {adCountry} from './ad-placements.ts';

type Totals={day:string,country:string,requests:number,allowed:number,essential:number};
const buckets=new WeakMap<Deps,ReturnType<typeof createBuckets>>();
function createBuckets({sql,now,log}:Deps){
  // At most one batch in flight. Requests never wait for a statistics write.
  const pending=new Map<string,Totals>();
  let writing:Promise<void>|undefined,timer:NodeJS.Timeout|undefined;
  function schedule(){
    timer??=setTimeout(()=>{void flush().catch(()=>log('Service counts unavailable'));},5000).unref();
  }
  function add(row:Totals){
    const key=row.day+row.country,old=pending.get(key);
    if(!old)pending.set(key,row);
    else {old.requests+=row.requests;old.allowed+=row.allowed;old.essential+=row.essential;}
    schedule();
  }
  async function flush(){
    if(writing)await writing;
    if(writing)return writing;
    clearTimeout(timer);timer=undefined;
    if(!pending.size)return;
    const rows=[...pending.values()];
    pending.clear();
    writing=sql.begin(async tx=>{
      await tx`set local statement_timeout='2000ms'`;
      await tx`insert into city_service_counts ${tx(rows,'day','country','requests','allowed','essential')}
        on conflict(day,country) do update set requests=city_service_counts.requests+excluded.requests,
        allowed=city_service_counts.allowed+excluded.allowed,essential=city_service_counts.essential+excluded.essential`;
      const cutoff=new Date(now().getTime()-89*86400000).toISOString().slice(0,10);
      await tx`delete from city_service_counts where day<${cutoff}`;
    }).catch(error=>{for(const row of rows)add(row);throw error;}).finally(()=>{writing=undefined;});
    return writing;
  }
  return {flush,increment(key:'requests'|'allowed'|'essential',country='--'){
    const row={day:now().toISOString().slice(0,10),country,requests:0,allowed:0,essential:0};
    row[key]=1;add(row);
  }};
}
export function serviceCounts(deps:Deps){
  let counts=buckets.get(deps);
  if(!counts){counts=createBuckets(deps);buckets.set(deps,counts);}
  return counts;
}
export const knownRobot=(ua?:string)=>/(?:bot\b|crawler|spider|headlesschrome|lighthouse|facebookexternalhit|slurp\b)/i.test(ua??'');
const response=z.object({choice:z.enum(['yes','no'])}).strict();
export const serviceCountRoutes:Route=(app,deps)=>{
  const counts=serviceCounts(deps);
  app.use('/homepage',async(c,next)=>{
    await next();
    if(c.req.method==='GET'&&c.res.status===200&&!knownRobot(c.req.header('user-agent'))&&
      !/prefetch/i.test((c.req.header('sec-purpose')??'')+(c.req.header('purpose')??''))){
      counts.increment('requests',adCountry(c.req.header('x-tradecity-country')));
    }
  });
  // This route runs before session resolution. No account, country, cookie,
  // visit ID or decision history accompanies the two worldwide totals.
  app.post('/privacy-count',bodyLimit({maxSize:64}),async c=>{
    const input=response.safeParse(await c.req.json().catch(()=>null));
    if(!input.success)return c.body(null,400);
    if(!knownRobot(c.req.header('user-agent')))counts.increment(input.data.choice==='yes'?'allowed':'essential');
    return c.body(null,204);
  });
};
