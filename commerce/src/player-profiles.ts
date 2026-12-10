import { createHmac } from 'node:crypto';
import { z } from 'zod';
import type { Route } from './app.ts';
import type { Config } from './config.ts';
import { accountEmail, requireUser } from './auth.ts';
import { conflict, forbidden } from './lib/errors.ts';

const month = 30 * 86_400_000;
const nameplate = z.enum(['regular','gold','lagoon','plum']);
const displayName = z.string().trim().normalize('NFC').min(2).max(16)
  .regex(/^[\p{L}\p{N}][\p{L}\p{M}\p{N} '._-]*$/u,'Use 2–16 letters, numbers, spaces or simple punctuation.')
  .refine(value=>!/^guest(?:\b|[_-])/iu.test(value),'Guest names are reserved.');

type Profile = { display_name: string|null; name_changed_at: Date|null; nameplate: string; premium_nameplate: boolean };
export const accountSignInAvailable = (config:Config) =>
  (!config.preview || config.previewEmailAccounts) && config.email.driver==='smtp' && Boolean(config.email.smtpUrl);

export const playerProfileRoutes: Route = (app,{sql,config,now}) => {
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
    return {name,plate,premium,nextNameChangeAt,token};
  };

  app.get('/player/profile',async c=>{
    const user=c.get('user');
    if(!user||(config.preview&&!accountEmail(config,user)))return c.json({available,profile:null});
    const [profile]=await sql<Profile[]>`select * from player_profiles where user_id=${user.id}`;
    return c.json({available,profile:describe(user.id,profile)});
  });

  app.put('/player/profile',async c=>{
    const user=requireUser(c);
    if(config.preview&&!accountEmail(config,user))throw forbidden('Sign in with your email address to save a profile.');
    const {id}=user;
    const input=z.object({name:displayName,plate:nameplate}).parse(await c.req.json());
    const at=now();
    const profile=await sql.begin(async tx=>{
      await tx`select id from users where id=${id} for update`;
      const [prior]=await tx<Profile[]>`select * from player_profiles where user_id=${id}`;
      const changed=input.name!==prior?.display_name;
      if(!prior?.premium_nameplate){
        if(input.plate!=='regular')throw forbidden('This nameplate requires Premium.');
        if(changed&&prior?.name_changed_at&&at.getTime()<prior.name_changed_at.getTime()+month){
          throw conflict('name_change_wait','Free accounts can change their display name once every 30 days.');
        }
      }
      const [updated]=await tx<Profile[]>`insert into player_profiles(user_id,display_name,name_changed_at,nameplate,premium_nameplate)
        values(${id},${input.name},${changed?at:prior?.name_changed_at??null},${input.plate},${prior?.premium_nameplate??false})
        on conflict(user_id) do update set display_name=excluded.display_name,name_changed_at=excluded.name_changed_at,nameplate=excluded.nameplate
        returning *`;
      return updated;
    });
    return c.json({profile:describe(id,profile)});
  });
};
