import {z} from 'zod';
import type {Route} from './app.ts';
import type {Sql,Tx} from './db.ts';
import {sameText} from './lib/secrets.ts';
import {conflict,forbidden} from './lib/errors.ts';
import {requireUser} from './auth.ts';
import regions from './regions.json' with {type:'json'};

const countries=new Set(Object.values(regions).flat());
const country=z.string().refine(code=>countries.has(code),'Select a listed country.');
export const representation=z.object({code:country.nullable(),visible:z.boolean()}).strict();
const day=86400000;
const account=z.number().int().positive().max(2147483647);
const period=z.enum(['week','month','all']);
const game=z.enum(['ludo','oware','chess','dame','dominoes','dots','eight-ball','pilolo','golf','mini-golf','bowling','kart','hide-seek','maze','hockey','tennis','football','beat','archery','hoops','darts','boat']);
const mode=z.enum(['multiplayer','solo','team','npc','npc-easy','npc-advanced','hider','seeker']);
const boardKey=z.object({game,mode,rules:z.literal('standard').default('standard')});
const scope=z.enum(['world','country','friends']);
const score=z.object({account,points:z.number().int().min(0).max(1500),ms:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),look:z.number().int().min(0).max(1024).nullable()}).strict();
const request=boardKey.extend({
  viewers:z.array(account.nullable()).max(1000),
  room:z.array(account).max(1000),
  match:z.object({id:z.string().uuid(),finishedAt:z.number().int().nonnegative().optional(),scores:z.array(score).min(1).max(1000)}).strict().optional()
}).strict();
type Key=z.infer<typeof boardKey>;
type Score=z.infer<typeof score>;
type Scope=z.infer<typeof scope>;
function division(k:Key,at:Date,p:z.infer<typeof period>){
  const monday=new Date(at.getTime()-((at.getUTCDay()+6)%7)*day);
  const season=p==='all'?p:p==='month'?at.toISOString().slice(0,7):monday.toISOString().slice(0,10);
  return [k.game,k.mode,k.rules,season].join('/');
}
function personalBest(k:Key){
  return ['golf','mini-golf','kart','bowling','maze','pilolo','boat','archery','hoops','darts','beat'].includes(k.game)||k.mode==='solo';
}
export async function setFlag(tx:Tx,id:number,code:string|null,visible:boolean,now:Date){
  const [prior]=await tx`select team_country,flag_chosen_at from player_profiles where user_id=${id} for update`;
  if(!prior)throw conflict('no_profile','Save a player profile first.');
  const change=code!==prior.team_country;
  if(change&&prior.flag_chosen_at&&new Date(prior.flag_chosen_at).getTime()+90*day>now.getTime()){
    throw conflict('flag_wait','You can change country every 90 days. You can hide your flag anytime.');
  }
  const show=!!code&&visible;
  await tx`update player_profiles set team_country=${code},flag_public=${show},
    flag_chosen_at=case when ${change} then ${now} else flag_chosen_at end where user_id=${id}`;
  await tx`update game_standings set country=${show?code:null} where account=${id}`;
}

async function save(tx:Tx,k:Key,scores:Score[],at:Date){
  // Lock profiles in a stable order so hiding a flag can't race a match write.
  const people=await tx`select user_id,case when flag_public then team_country end as country
    from player_profiles where user_id=any(${scores.map(s=>s.account)}::int[]) and display_name is not null
    order by user_id for share`;
  const flags=new Map(people.map(p=>[p.user_id,p.country]));
  const best=personalBest(k);
  const rows=period.options.flatMap(p=>scores.filter(s=>flags.has(s.account)).map(s=>({
    division:division(k,at,p),account:s.account,country:flags.get(s.account),points:s.points,
    elapsed_ms:s.ms,achieved_at:at,avatar:s.look
  })));
  if(!rows.length)return;
  const beats=tx`(excluded.points>s.points or (excluded.points=s.points and excluded.elapsed_ms<s.elapsed_ms))`;
  await tx`insert into game_standings as s ${tx(rows)}
    on conflict (division,account) do update set
    points=${best?tx`greatest(s.points,excluded.points)`:tx`s.points+excluded.points`},
    elapsed_ms=${best?tx`case when ${beats} then excluded.elapsed_ms else s.elapsed_ms end`:tx`least(s.elapsed_ms,excluded.elapsed_ms)`},
    achieved_at=case when ${best?beats:tx`excluded.points>0 or excluded.elapsed_ms<s.elapsed_ms`} then ${best?tx`excluded.achieved_at`:tx`greatest(s.achieved_at,excluded.achieved_at)`} else s.achieved_at end,
    attempts=s.attempts+1, avatar=case when excluded.achieved_at>=s.achieved_at then excluded.avatar else s.avatar end, country=excluded.country`;
}
function scopeFilter(sql:Sql|Tx,group:Scope|number[],code:string|null,id:number|null){
  if(Array.isArray(group))return sql`and s.account=any(${group}::int[])`;
  if(group==='country')return sql`and s.country=${code}`;
  if(group==='friends')return sql`and (s.account=${id} or s.account in (
    select case when first_id=${id} then second_id else first_id end from friendships
    where accepted_at is not null and (first_id=${id} or second_id=${id})))`;
  return sql``;
}
async function top(sql:Sql|Tx,d:string,group:Scope|number[]='world',code:string|null=null,id:number|null=null){
  const rows=await sql`select p.display_name,s.avatar,s.country,s.points,s.elapsed_ms,s.attempts
    from game_standings s join player_profiles p on p.user_id=s.account
    where s.division=${d} ${scopeFilter(sql,group,code,id)}
    order by (-s.points),s.elapsed_ms,s.achieved_at,s.account limit 10`;
  return rows.map((r,i)=>({rank:i+1,names:[r.display_name],looks:[r.avatar],country:r.country,
    points:Number(r.points),ms:Number(r.elapsed_ms),attempts:r.attempts}));
}

async function positions(sql:Sql|Tx,d:string,ids:number[],group:Scope='world',code:string|null=null){
  if(!ids.length)return new Map();
  const rows=await sql`select p.user_id,case when p.flag_public then p.team_country end as country,
    case when me.account is not null and ${group!=='country'||!!code} and (${group}<>'country' or me.country=${code}) then
    1+(select count(*) from game_standings s where s.division=${d} ${scopeFilter(sql,group,code,ids[0])}
    and (-s.points,s.elapsed_ms,s.achieved_at,s.account)<(-me.points,me.elapsed_ms,me.achieved_at,me.account)) end as rank,
    case when me.country is not null then 1+(select count(*) from game_standings s where s.division=${d} and s.country=me.country
    and (-s.points,s.elapsed_ms,s.achieved_at,s.account)<(-me.points,me.elapsed_ms,me.achieved_at,me.account)) end as national
    from player_profiles p left join game_standings me on me.division=${d} and me.account=p.user_id
    where p.user_id=any(${ids}::int[])`;
  return new Map(rows.map(r=>[r.user_id,{rank:r.rank?Number(r.rank):null,country:r.country,countryRank:r.national?Number(r.national):null}]));
}

export const rankingRoutes:Route=(app,{sql,now})=>{
  app.post('/internal/rankings',async c=>{
    const secret=process.env.BOUTIQUE_ROOM_KEY??'';
    if(secret.length<32||!sameText(secret,c.req.header('x-tradecity-room-key')??''))throw forbidden();
    const payload=await c.req.json();
    if(payload?.wall===true){
      // Bound work to ten rows per current division, even with years of history.
      const at=now();
      const divisions=game.options.flatMap(g=>mode.options.map(m=>
        division({game:g,mode:m,rules:'standard'},at,'week')));
      const rows=await sql`select k.division,l.*,p.display_name
        from unnest(${divisions}::text[]) k(division)
        cross join lateral (
          select s.account,s.country,s.avatar,s.elapsed_ms,s.points,
            row_number() over(order by (-s.points),s.elapsed_ms,s.achieved_at,s.account) as place
          from game_standings s where s.division=k.division
          order by (-s.points),s.elapsed_ms,s.achieved_at,s.account limit 10
        ) l join player_profiles p on p.user_id=l.account order by k.division,l.place`;
      const groups:Record<string,unknown[]>={};
      for(const r of rows){
        (groups[r.division.split('/').slice(0,2).join('/')]??=[]).push({rank:Number(r.place),names:[r.display_name],
          country:r.country,looks:[r.avatar],ms:Number(r.elapsed_ms),points:Number(r.points)});
      }
      return c.json(groups);
    }
    const input=request.parse(payload);
    const {match,viewers,room}=input,received=now();
    const finished=match?.finishedAt??received.getTime();
    if(finished<received.getTime()-day||finished>received.getTime()+60000)
      throw conflict('invalid_finish','Result outside the replay window.');
    const at=new Date(Math.min(finished,received.getTime())),d=division(input,at,'week');
    const ids=viewers.filter((n):n is number=>!!n);
    const result=await sql.begin(async tx=>{
      let saved:boolean|undefined,previous:Awaited<ReturnType<typeof positions>>|undefined;
      if(match){
        if(new Set(match.scores.map(s=>s.account)).size!==match.scores.length||
          match.scores.some(s=>!ids.includes(s.account)))throw conflict('duplicate_player','Invalid lineup.');
        const inserted=await tx`insert into ranked_rounds(id,recorded_at) values(${match.id},${received}) on conflict do nothing returning id`;
        saved=true;
        if(inserted.length){
          previous=await positions(tx,d,ids);
          await save(tx,input,match.scores,at);
        }
      }
      const places=await positions(tx,d,ids);
      const flags=[...new Set([...places.values()].map(r=>r.country).filter(Boolean))];
      const national:Record<string,unknown[]>={};
      if(flags.length){
        const leaders=await tx`select chosen.country,l.*,p.display_name from unnest(${flags}::text[]) chosen(country)
          cross join lateral (
            select s.account,s.points,s.elapsed_ms,s.avatar,s.attempts,s.achieved_at from game_standings s
            where s.division=${d} and s.country=chosen.country
            order by (-s.points),s.elapsed_ms,s.achieved_at,s.account limit 10
          ) l join player_profiles p on p.user_id=l.account
          order by chosen.country,(-l.points),l.elapsed_ms,l.achieved_at,l.account`;
        for(const r of leaders){
          const group=national[r.country]??=[];
          group.push({rank:group.length+1,names:[r.display_name],looks:[r.avatar],country:r.country,
            points:Number(r.points),ms:Number(r.elapsed_ms),attempts:r.attempts});
        }
      }
      const roomPositions=room.length?await tx`select account,row_number() over(order by (-points),elapsed_ms,achieved_at,account) as place
        from game_standings where division=${d} and account=any(${room}::int[])`:[];
      const roomRank=new Map(roomPositions.map(r=>[r.account,Number(r.place)]));
      return {city:await top(tx,d),room:room.length?await top(tx,d,room):[],national,
        placements:viewers.map(id=>id?{...places.get(id),roomRank:roomRank.get(id),before:previous?.get(id)?.rank,priorCountryRank:previous?.get(id)?.countryRank}:null),saved};
    });
    return c.json(result);
  });
  app.get('/rankings',async c=>{
    const input=boardKey.extend({period:period.default('week'),scope:scope.default('world'),country:country.optional()}).parse(c.req.query());
    const id=c.get('user')?.id??null;
    if(input.scope==='friends'&&!id)throw forbidden('Sign in to see friends.');
    const d=division(input,now(),input.period),code=input.country??null;
    const me=id?(await positions(sql,d,[id],input.scope,code)).get(id):null;
    return c.json({rows:await top(sql,d,input.scope,code,id),me});
  });
};
