import {setFlag,representation} from './rankings.ts';
import type { Sql, Tx } from './db.ts';
import { createHmac } from 'node:crypto';
import { z } from 'zod';
import type { Route } from './app.ts';
import type { Config } from './config.ts';
import { accountEmail, clientIp, limit, requireUser } from './auth.ts';
import {handle,allowedName,protectName} from './username-rules.ts';
import { conflict, forbidden } from './lib/errors.ts';

const month = 30 * 86_400_000;
const nameplate = z.enum(['regular','gold','lagoon','plum']);
const displayName = z.string().trim().normalize('NFC').min(1).max(16)
  .regex(/^[\p{L}\p{N}][\p{L}\p{M}\p{N} '._-]*$/u,'Use 2–16 letters, numbers, spaces or simple punctuation.')
  .refine(value=>!/^guest(?:\b|[_-])/iu.test(value),'Guest names are reserved.');

const outfit=z.object({look:z.number().int().min(0).max(33),extras:z.number().int().min(0).max(15).optional()});
type Profile = { team_country?:string|null; flag_public?:boolean; flag_chosen_at?:Date|null; preview_nameplate?:string|null; handle?:string; avatar_look?:number|null; accessories?:number|null; display_name: string|null; name_changed_at: Date|null; nameplate: string; premium_nameplate: boolean };
export const accountSignInAvailable = (config:Config) =>
  (!config.preview || config.previewEmailAccounts) && config.email.driver==='smtp' && Boolean(config.email.smtpUrl);

export const playerProfileRoutes: Route = (app,deps) => {
  const {sql,config,now}=deps;
  const hash=(key:string)=>createHmac('sha256',config.keyEncryptionKey).update(key).digest('hex');
  const day=()=>now().toISOString().slice(0,10);
  const available=accountSignInAvailable(config);
  const describe=(id:number,row:Profile|undefined)=>{
    const name=row?.display_name ?? null;
    const premium=row?.premium_nameplate ?? false;
    const plate=premium ? row?.nameplate ?? 'regular' : 'regular';
    const nextNameChangeAt=!premium&&row?.name_changed_at ? new Date(row.name_changed_at.getTime()+month) : null;
    const secret=process.env.BOUTIQUE_ROOM_KEY;
    let token=null;
    if(name&&secret&&secret.length>=32){
      const payload=Buffer.from(JSON.stringify({kind:'player-profile',account:id,name,plate,expires:now().getTime()+3_600_000})).toString('base64url');
      token=payload+'.'+createHmac('sha256',secret).update(payload).digest('base64url');
    }
    return {name,plate,premium,nextNameChangeAt,token,
      teamCountry:row?.team_country??null,flagPublic:row?.flag_public??false,
      countryChangeAt:row?.flag_chosen_at?new Date(row.flag_chosen_at.getTime()+90*86400000):null,handle:row?.handle??null,look:row?.avatar_look??null,extras:row?.accessories??null};
  };

  // A preview reward must never upgrade the permanent account flag.
  async function previewPlate(id:number,db:Sql|Tx){
    if(!config.preview)return false;
    const [grant]=await db`select 1 from boutique_ownership where user_id=${id} and item='premium-nameplate'`;
    return Boolean(grant);
  }

  async function read(id:number){
    const [row]=await sql<Profile[]>`select p.*,f.handle from users u
      left join player_profiles p on p.user_id=u.id left join friend_profiles f on f.user_id=u.id where u.id=${id}`;
    return describe(id,!row?.premium_nameplate&&await previewPlate(id,sql)?{...row,premium_nameplate:true,nameplate:row?.preview_nameplate??'regular'}:row);
  }

  app.post('/player/availability',async c=>{
    await limit(sql,deps,'handle-check:'+hash(clientIp(c)),90,60_000);
    const input=z.object({handle}).parse(await c.req.json());
    const [found]=await sql`select 1 from friend_profiles where handle=${input.handle}`;
    return c.json({available:!found&&await allowedName(sql,input.handle,c.get('user')?.id)});
  });

  // Never reserve a name on an unverified availability check. Competing claims
  // are settled by the same unique key that Friends uses for lookups.
  app.put('/player/claim',async c=>{
    const user=requireUser(c);
    if(!accountEmail(config,user))throw forbidden('Verify your email address first.');
    const {id}=user;
    await limit(sql,deps,'claim:'+id,15,60_000);
    const input=outfit.extend({handle:handle.max(16),flag:representation.optional()}).parse(await c.req.json());
    try{
      await sql.begin(async tx=>{
        await tx`select id from users where id=${id} for update`;
        const [existing]=await tx`select handle from friend_profiles where user_id=${id}`;
        if(existing&&existing.handle!==input.handle)throw conflict('already_claimed','This account already has a username.');
        if(!existing){
          await protectName(tx,id,input.handle);
          await tx`insert into friend_profiles(user_id,handle) values(${id},${input.handle})`;
          await tx`insert into player_activity(day,actor,kind) values(${day()},${hash('user:'+id)},'claim') on conflict do nothing`;
        }
        await tx`insert into player_profiles(user_id,display_name,name_changed_at,avatar_look,accessories)
          values(${id},${input.handle},${now()},${input.look},${input.extras??null})
          on conflict(user_id) do update set
          display_name=coalesce(player_profiles.display_name,excluded.display_name),
          name_changed_at=coalesce(player_profiles.name_changed_at,excluded.name_changed_at),
          avatar_look=coalesce(player_profiles.avatar_look,excluded.avatar_look),
          accessories=case when player_profiles.avatar_look is null then excluded.accessories else player_profiles.accessories end`;
        if(input.flag)await setFlag(tx,id,input.flag.code,input.flag.visible,now());
      });
    }catch(error){
      if((error as {code?:string}).code==='23505')throw conflict('handle_taken','That username has just been taken. Try another.');
      throw error;
    }
    return c.json({profile:await read(id)});
  });

  app.put('/player/look',async c=>{
    const user=requireUser(c);
    if(!accountEmail(config,user))throw forbidden();
    const input=outfit.parse(await c.req.json());
    await sql`update player_profiles set avatar_look=${input.look}, accessories=${input.extras??null} where user_id=${user.id}`;
    return c.body(null,204);
  });

  app.get('/player/profile',async c=>{
    const user=c.get('user');
    if(!user||(config.preview&&!accountEmail(config,user)))return c.json({available,profile:null});
    return c.json({available,profile:await read(user.id)});
  });

  app.put('/player/profile',async c=>{
    const user=requireUser(c);
    if(config.preview&&!accountEmail(config,user))throw forbidden('Sign in with your email address to save a profile.');
    const {id}=user;
    const input=z.object({name:displayName,plate:nameplate,flag:representation.optional()}).parse(await c.req.json());
    const at=now();
    const profile=await sql.begin(async tx=>{
      await tx`select id from users where id=${id} for update`;
      const [prior]=await tx<Profile[]>`select * from player_profiles where user_id=${id}`;
      const changed=input.name!==prior?.display_name;
      if(changed){
        const [friends]=await tx`select handle from friend_profiles where user_id=${id}`;
        if(input.name.length<2&&friends?.handle!==input.name.toLowerCase())throw conflict('short_name','Use at least two characters for your display name.');
        await protectName(tx,id,input.name,true);
      }
      const reward=!prior?.premium_nameplate&&await previewPlate(id,tx);
      if(!prior?.premium_nameplate&&!reward){
        if(input.plate!=='regular')throw forbidden('This nameplate requires Premium.');
        if(changed&&prior?.name_changed_at&&at.getTime()<prior.name_changed_at.getTime()+month){
          throw conflict('name_change_wait','Free accounts can change their display name once every 30 days.');
        }
      }
      const [updated]=await tx<Profile[]>`insert into player_profiles(user_id,display_name,name_changed_at,nameplate,premium_nameplate,preview_nameplate)
        values(${id},${input.name},${changed?at:prior?.name_changed_at??null},${reward?'regular':input.plate},${prior?.premium_nameplate??false},${reward?input.plate:null})
        on conflict(user_id) do update set display_name=excluded.display_name,name_changed_at=excluded.name_changed_at,nameplate=excluded.nameplate,preview_nameplate=excluded.preview_nameplate
        returning *`;
      if(input.flag){
        await setFlag(tx,id,input.flag.code,input.flag.visible,at);
        const [flag]=await tx`select team_country,flag_public,flag_chosen_at from player_profiles where user_id=${id}`;
        Object.assign(updated,flag);
      }
      return reward?{...updated,premium_nameplate:true,nameplate:input.plate}:updated;
    });
    return c.json({profile:describe(id,profile)});
  });
};
