import { createHmac } from 'node:crypto';
import { z } from 'zod';
import type { Route } from './app.ts';
import { accountEmail, limit, requireUser } from './auth.ts';
import { forbidden } from './lib/errors.ts';
import { accountSignInAvailable } from './player-profiles.ts';

const countries = ['AR','AU','BR','CA','FR','GH','GB','IN','JP','KE','MX','NG','SG','ZA','AE','US'] as const;
const choice = z.enum(countries);

function mailbox(email:string){
  const [local,domain]=email.toLowerCase().split('@');
  return domain==='gmail.com'||domain==='googlemail.com' ? local.split('+')[0].replaceAll('.','')+'@gmail.com' : email.toLowerCase();
}

export const worldVoteRoutes:Route=(app,deps)=>{
  const {sql,config,now}=deps;
  const open=accountSignInAvailable(config);
  const keyFor=(email:string)=>createHmac('sha256',config.keyEncryptionKey).update('world-vote:'+mailbox(email)).digest('hex');
  const totals=async()=>{
    const rows=await sql<{country:string;votes:number}[]>`select country,count(*)::int as votes from world_votes group by country`;
    const counts=new Map(rows.map(row=>[row.country,row.votes]));
    return countries.map(country=>({country,votes:counts.get(country)??0})).sort((a,b)=>b.votes-a.votes || a.country.localeCompare(b.country));
  };

  app.get('/world-votes',async c=>{
    const email=accountEmail(config,c.get('user')), key=open&&email?keyFor(email):null;
    const [vote]=key?await sql<{country:string}[]>`select country from world_votes where voter_key=${key}`:[];
    return c.json({countries:await totals(),votedFor:vote?.country??null,open,canVote:Boolean(key)});
  });

  app.put('/world-votes',async c=>{
    if(!open)throw forbidden('Voting opens with verified accounts.');
    const user=requireUser(c);
    const email=accountEmail(config,user);
    if(!email)throw forbidden('Verify an email address to vote.');
    const {country}=z.object({country:choice}).parse(await c.req.json());
    const key=keyFor(email);
    await sql.begin(async tx=>{
      const [vote]=await tx`select country from world_votes where voter_key=${key} for update`;
      if(vote?.country===country)return;
      await limit(tx,deps,'world-vote:'+key,6,86_400_000);
      await tx`insert into world_votes(voter_key,user_id,country,updated_at) values(${key},${user.id},${country},${now()})
        on conflict(voter_key) do update set user_id=excluded.user_id,country=excluded.country,updated_at=excluded.updated_at`;
    });
    return c.json({countries:await totals(),votedFor:country,open,canVote:true});
  });
};
