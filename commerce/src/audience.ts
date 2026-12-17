import {serviceCounts,knownRobot} from './service-counts.ts';
import {createHmac,randomUUID} from 'node:crypto';
import {z} from 'zod';
import {sameText} from './lib/secrets.ts';
import {bodyLimit} from 'hono/body-limit';
import type {Route} from './app.ts';
import {accountEmail,clientIp,limit,requireAdmin} from './auth.ts';
import {badRequest,tooMany} from './lib/errors.ts';
import {adCountry} from './ad-placements.ts';
import regions from './regions.json' with {type:'json'};

const dayMs=86400000;
const activities=z.enum(['shopping','counter','dining','friends','riding','maze','hunt','oware','ludo','chess','dame','dominoes','dots','kite-calabash','eight-ball','golf','kart','bowling','pilolo','hockey','tennis','football','hoops','darts','beat','archery','boat']);
// Fixed shop actions only. Never accept product names, order IDs or URLs.
const shopActions=z.enum(['nkuto-open','nkuto-item','nkuto-bag','nkuto-link',
  'wura-menu','wura-bag','wura-checkout','wura-demo-bag','wura-demo-checkout']);
const suspected=(ua:string|undefined,automation:boolean)=>automation||knownRobot(ua);
const entry=z.object({automation:z.boolean().default(false),visitor:z.uuid(),visit:z.uuid().optional(),ephemeral:z.boolean().default(false)});
const query=z.object({
  from:z.iso.date().optional(),to:z.iso.date().optional(),lifetime:z.boolean().default(false),
  country:z.string().regex(/^[A-Z]{2}$/).optional(),region:z.string().max(40).optional(),
  kind:z.enum(['guest','account','unknown']).optional(),unique:z.boolean().default(false),
  before:z.string().regex(/^\d{1,18}$/).optional(),visitor:z.string().regex(/^[a-f0-9]{16}$/).optional(),
  action:shopActions.optional(),report:z.enum(['overview','insights','traffic']).optional(),activeOnly:z.boolean().default(false),details:z.boolean().default(false)
});
const date=(d:Date)=>d.toISOString().slice(0,10);

export const audienceRoutes:Route=(app,deps)=>{
  const {sql,now,config}=deps;
  const hash=(value:string)=>createHmac('sha256',config.keyEncryptionKey).update(value).digest('hex');

  const bounded=bodyLimit({maxSize:2048});
  app.post('/player/journey',bounded,async c=>{
    const input=z.object({visit:z.uuid(),step:z.enum(['home','entry','loading']),automation:z.boolean().default(false)}).parse(await c.req.json());
    await limit(sql,deps,'journey:'+hash(clientIp(c)),300,60000);
    const flagged=suspected(c.req.header('user-agent'),input.automation);
    await sql`insert into city_journeys(visit,started,country,homepage,setup,loading,rendered,suspected)
      values(${hash('entry:'+input.visit)},${now()},${adCountry(c.req.header('x-tradecity-country'))},
        ${input.step==='home'},${input.step==='entry'},${input.step==='loading'},false,${flagged})
      on conflict(visit) do update set homepage=city_journeys.homepage or excluded.homepage,
        setup=city_journeys.setup or excluded.setup,loading=city_journeys.loading or excluded.loading,suspected=city_journeys.suspected or excluded.suspected`;
    return c.body(null,204);
  });
  app.post('/player/arrival',bounded,async c=>{
    const input=entry.parse(await c.req.json());
    const at=now(),day=date(at);
    await limit(sql,deps,'arrival:'+hash(clientIp(c)),120,60000);
    const user=c.get('user');
    const verified=user&&accountEmail(config,user);
    const actor=hash(verified?'user:'+user!.id:input.ephemeral?'anonymous':'visitor:'+input.visitor);
    const kind=verified?'account':input.ephemeral?'unknown':'guest';
    const country=adCountry(c.req.header('x-tradecity-country'));
    const visit=hash('entry:'+(input.visit??randomUUID()));
    const flagged=suspected(c.req.header('user-agent'),input.automation);
    // Retries are idempotent. Both rollups and the legacy engagement graph
    // advance only when an entry actually commits.
    await sql`with flow as (
      insert into city_journeys(visit,started,country,homepage,loading,rendered,suspected)
        values(${visit},${at},${country},false,false,true,${flagged})
        on conflict(visit) do update set rendered=true,suspected=city_journeys.suspected or excluded.suspected
        returning suspected
    ), added as (
      insert into city_visits(visit,actor,kind,profile_id,country,started,last_seen)
      select ${visit},${actor},${kind},${verified?user!.id:null},${country},${at},${at} from flow where not suspected
      on conflict(visit) do nothing returning actor,kind,country
    ), daily as (
      insert into player_activity(day,actor,kind)
      select ${day}::date,actor,kind from added where kind!='unknown' on conflict do nothing
    )
    insert into city_audience(day,country,actor,kind,entries)
      select bucket,country,actor,kind,1 from added cross join (values (${day}::date),('infinity'::date)) days(bucket)
      on conflict(day,country,actor) do update set entries=city_audience.entries+1`;
    return c.body(null,204);
  });

  app.post('/player/visit-progress',bounded,async c=>{
    const input=entry.extend({visit:z.uuid(),proof:z.string().max(80).optional(),activities:z.array(activities).max(28),shops:z.array(shopActions).max(shopActions.options.length).default([])}).parse(await c.req.json());
    const at=now(),user=c.get('user');
    const profile=accountEmail(config,user)?user!.id:null;
    const visit=hash('entry:'+input.visit);
    const secret=process.env.BOUTIQUE_ROOM_KEY;
    const [issued,signature]=input.proof?.split('.')??[];
    const age=at.getTime()-Number(issued);
    const confirmed=!!(secret&&secret.length>=32&&signature&&age>=-5000&&age<=120000&&
      sameText(signature,createHmac('sha256',secret).update('activity/v1/'+input.visit+'/'+issued).digest('base64url')));
    // A client without the session response may not know this is a preview.
    // Never credit preview baskets or checkouts to the live store.
    const actions=input.shops.map(action=>config.preview&&(action==='wura-bag'||action==='wura-checkout')
      ?action.replace('wura-','wura-demo-'):action);
    const guest=hash(input.ephemeral?'anonymous':'visitor:'+input.visitor);
    await limit(sql,deps,'progress:'+hash(clientIp(c)),600,60000);
    await sql`with prior as (
      select seq,activities,started,country,kind,actor,confirmed from city_visits
      where visit=${visit} and (actor=${guest} or profile_id=${profile}) and started>=${new Date(at.getTime()-dayMs)} for update
    ), added as (
      select distinct item from prior cross join lateral
        unnest(string_to_array(${[...input.activities,...actions].join(',')},',')) item where not item=any(prior.activities)
    ), saved as (
      update city_visits v set last_seen=greatest(v.last_seen,${at}),
        confirmed=v.confirmed or ${confirmed},activities=v.activities || array(select item from added)
        from prior where v.seq=prior.seq returning v.seq
    ), counted as (
      update city_audience a set confirmed=a.confirmed+1 from prior p
        where ${confirmed} and not p.confirmed and a.actor=p.actor and a.country=p.country
          and a.day in ((p.started at time zone 'UTC')::date,'infinity'::date)
    )
    insert into city_interest(day,country,kind,activity,visits)
      select (started at time zone 'UTC')::date,country,kind,item,1 from prior cross join added order by item
      on conflict(day,country,kind,activity) do update set visits=city_interest.visits+1`;
    return c.body(null,204);
  });

  // Restrict report concurrency independently of the commerce pool. Reuse
  // results between map metric switches and clicks during the same refresh.
  const cache=new Map<string,{until:number,data:unknown}>();
  let reading=0;
  app.post('/admin/audience',bounded,async c=>{
    requireAdmin(c);
    c.header('Cache-Control','private, no-store');
    const p=query.parse(await c.req.json());
    const at=now(),today=date(at),cutoff=date(new Date(at.getTime()-89*dayMs));
    const to=p.lifetime?today:p.to??today;
    const from=p.lifetime?cutoff:p.from??date(new Date(Date.parse(to)-6*dayMs));
    if(from<cutoff||to>today||to<from)throw badRequest('dates','Select dates within the last 90 UTC days.');
    const codes=p.region&&Object.hasOwn(regions,p.region)?regions[p.region as keyof typeof regions]:null;
    if(p.region&&(!codes||p.country&&!codes.includes(p.country)))throw badRequest('region','Select a valid region.');
    const key=JSON.stringify([today,p]);
    const cached=cache.get(key);
    if(cached&&cached.until>at.getTime())return c.json(cached.data as object);
    if(reading>=2)throw tooMany('Two reports are running. Please retry shortly.');
    reading++;
    try{
      if(p.report==='traffic')await serviceCounts(deps).flush();
      const data=await sql.begin(async tx=>{
        await tx`set local statement_timeout='2500ms'`;
        await tx`set local max_parallel_workers_per_gather=0`;
        const geo=codes?tx`and country in ${tx(codes)}`:tx``;
        const where=p.country?tx`and country=${p.country}`:geo;
        const kind=p.kind?tx`and kind=${p.kind}`:tx``;
        const times=tx`started>=${new Date(from)} and started<${new Date(Date.parse(to)+dayMs)}`;
        if(p.report==='traffic'){
          const rows=await tx`select day::text as day,country,requests::int,allowed::int,essential::int
              from city_service_counts where day between ${from} and ${to}
              order by day,country`;
          return {rows};
        }
        if(p.details){
          const action=p.action?tx`and cardinality(activities)>0 and activities @> array[${p.action}]::text[]`:tx``;
          const active=p.activeOnly?tx`and confirmed`:tx``;
          const cursor=p.before?tx`and seq<${p.before}::bigint`:tx``;
          const person=p.visitor?tx`and left(actor,16)=${p.visitor}`:tx``;
          const page=p.unique?tx`
            select max(seq) seq,count(*)::int visits from city_visits where ${times} ${where} ${kind} ${person} ${active} ${action}
              and kind!='unknown' group by actor ${p.before?tx`having max(seq)<${p.before}::bigint`:tx``}
              order by max(seq) desc limit 31`:
            tx`select seq,1 visits from city_visits where ${times} ${where} ${kind} ${person} ${active} ${action} ${cursor} order by seq desc limit 31`;
          const rows=await tx`select v.seq::text as cursor,left(v.actor,16) as visitor,v.kind,v.country,
            v.started,v.confirmed,j.homepage,v.last_seen as "lastSeen",v.activities,pp.display_name as name,list.visits
            from (${page}) list join city_visits v using(seq)
            left join city_journeys j on j.visit=v.visit
            left join player_profiles pp on pp.user_id=v.profile_id order by v.seq desc`;
          return {rows:rows.slice(0,30),next:rows.length>30?rows[29].cursor:null};
        }
        // Older Studio clients expect journey counts alongside the summary.
        // The new overview skips both history queries until the tab opens.
        let journey;
        if(p.report!=='overview'){
          // Compare selected visitors with their first recorded day anywhere.
          // A same-day reload or border crossing never counts as another day.
          const [retention]=!p.report?[]:await tx`with visitors as (
            select actor,min(day) as first_local,max(day) as last_local
            from city_audience where day between ${from} and ${to} and kind!='unknown' ${where} ${kind}
            group by actor
          )
          select count(*)::int as visitors,
            count(*) filter(where (
              select day from city_audience a where a.actor=v.actor and day<>'infinity'::date
                order by day limit 1
            ) < ${from}::date)::int as "returning",
            count(*) filter(where last_local>first_local)::int as "multipleDays"
          from visitors v`;
          // Group by the start of the journey even when the city loads after
          // midnight. Direct links have their own denominator.
          const [flow]=p.kind?[]:await tx`select
            count(*) filter(where homepage and not suspected)::int home,
            count(*) filter(where homepage and not setup and not loading and not rendered and not suspected)::int as "homeOnly",
            count(*) filter(where setup and not loading and not rendered and not suspected)::int as "setupOnly",
            count(*) filter(where loading and not rendered and not suspected)::int as "loadingOnly",
            count(*) filter(where rendered and not suspected)::int rendered,
            count(*) filter(where not homepage and rendered and not suspected)::int direct,
            count(*) filter(where suspected)::int suspected,
            count(*) filter(where homepage and (setup or loading or rendered) and not suspected)::int as engaged,
            count(*) filter(where homepage and (loading or rendered) and not suspected)::int as loads,
            count(*) filter(where homepage and rendered and not suspected and v.confirmed)::int as active
            from (select * from city_journeys where ${times} ${where}) j
            left join city_visits v on v.visit=j.visit and v.confirmed`;
          const {engaged,loads,active,...rest}=flow??{};
          journey=flow?rest:undefined;
          const funnel=flow?{home:flow.home,engaged,loads,arrived:flow.rendered-flow.direct,active}:undefined;
          if(p.report==='insights')return {journey,funnel,retention,from,to,at};
        }
        const period=p.lifetime?tx`day='infinity'::date`:tx`day between ${from} and ${to}`;
        // Deduplicate across countries as well as across days. Adding the
        // country totals would double count travellers and cross-border play.
        const counts=tx`coalesce(sum(confirmed),0)::float8 as confirmed,
          count(distinct actor) filter(where confirmed>0 and kind!='unknown')::int as "activeUsers",
          coalesce(sum(entries),0)::float8 as visits,
          count(distinct actor) filter(where kind='account')::int as accounts,
          count(distinct actor) filter(where kind='guest')::int as guests,
          coalesce(sum(entries) filter(where kind='unknown'),0)::float8 as unknown`;
        const countries=await tx`select country,${counts} from city_audience where ${period} ${geo} ${kind}
          group by grouping sets ((country),())`;
        const summary=countries.find(r=>r.country===(p.country??null))??{visits:0,accounts:0,guests:0,unknown:0,confirmed:0,activeUsers:0};
        const popular=await tx`select activity,sum(visits)::float8 visits from city_interest
          where ${p.lifetime?tx`true`:period} ${where} ${kind}
          group by activity order by visits desc,activity`;
        const daily=p.lifetime?[]:await tx`select to_char(day,'YYYY-MM-DD') as day,
          sum(entries)::int visits,count(distinct actor) filter(where kind!='unknown')::int as visitors
          from city_audience where ${period} ${where} ${kind} group by day order by day`;
        const [totals]=await tx`select
          (select count(*)::int from users where not (${config.preview} and coalesce(email,'') like 'shopper-%@example.test')) registered,
          (select min(day) from player_activity where kind!='claim') since,
          (select min(started) from city_visits) as "logSince"`;
        const shops=popular.filter(r=>shopActions.safeParse(r.activity).success);
        return {summary,journey,daily,countries:countries.filter(r=>r.country&&r.country!=='--'),
          popular:popular.filter(r=>!shops.includes(r)),shops,totals,from,to,at};
      });
      if(cache.size>=80)cache.delete(cache.keys().next().value!);
      cache.set(key,{until:at.getTime()+30000,data});
      return c.json(data);
    }finally{reading--;}
  });
};
