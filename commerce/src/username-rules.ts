import { z } from 'zod';
import type { Route } from './app.ts';
import type { Sql,Tx } from './db.ts';
import { limit,requireAdmin } from './auth.ts';
import { badRequest, conflict, notFound } from './lib/errors.ts';

export const handle=z.string().trim().toLowerCase().regex(/^[a-z0-9_]{1,24}$/, 'Use letters, numbers or underscores.');
const unavailable=()=>conflict('handle_taken','That username is unavailable. Try another.');
const key=(name:string)=>name.replaceAll('_','');
const letters:Record<string,string>={'0':'o','1':'i','3':'e','4':'a','5':'s','7':'t','8':'b'};
const decode=(value:string)=>value.replace(/[0134578]/g,n=>letters[n]!);

// Match whole words, common impersonation prefixes, padded digits and leetspeak.
// Never use arbitrary substring matches (e.g. "class", "assistant", "Admina").
function candidates(name:string){
  const plain=name.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase();
  const words=plain.split(/[^a-z0-9]+/).filter(Boolean);
  const values=new Set<string>();
  for(const word of [words.join(''),...words]){
    const stem=word.replace(/^\d+|\d+$/g,'');
    for(const form of [word,stem,word.replace(/\d/g,''),decode(stem),decode(word),decode(word.replace(/\d+$/,''))]){
      for(const v of [form,form.replace(/([a-z])\1{2,}/g,'$1')]){
        if(!v)continue;
        values.add(v);
        const stripped=v.replace(/^(?:real|the|official|iam|its)/,'').replace(/(?:official|gh|team|support|admin|moderator|helpdesk|staff|payments|security)$/,'');
        if(stripped.length>=3)values.add(stripped);
      }
    }
  }
  return [...values];
}
type Rule={handle:string;kind:string;owner_id:number|null};
export async function allowedName(db:Sql|Tx,name:string,id?:number,display=false){
  const keys=candidates(name);
  const rows=keys.length?await db<Rule[]>`select handle,kind,owner_id from username_rules
    where replace(handle,'_','') in ${db(keys)}`:[];
  const assigned=rows.some(r=>r.kind==='reserved'&&r.owner_id===id&&r.handle===name.toLowerCase());
  const exact=name.toLowerCase().replace(/[ ._'-]/g,'');
  const matches=rows.filter(r=>key(r.handle).length>=3||key(r.handle)===exact);
  if(matches.some(r=>r.kind==='blocked'))return false;
  if(assigned)return true;
  if(!display&&(name.length<4||!/[a-z0-9]/.test(name)))return false;
  // A one-letter reservation must not prevent names such as "alex_1".
  return matches.length===0;
}

export async function protectName(tx:Tx,id:number,name:string,display=false){
  await tx`select id from username_policy where id=1 for share`;
  if(!await allowedName(tx,name,id,display))throw unavailable();
}
const edit=z.object({
  handle:handle.refine(s=>/[a-z0-9]/.test(s),'Include a letter or number.'),
  kind:z.enum(['reserved','blocked','release']),
  owner:z.union([z.literal('me'),z.number().int().positive().max(2147483647)]).optional(),
  revision:z.number().int().positive().optional()
}).strict();

export const usernameRoutes:Route=(app,deps)=>{
  const {sql}=deps;
  app.get('/admin/usernames',async c=>{
    const admin=requireAdmin(c);
    const rules=await sql`select handle,kind,owner_id as owner,revision from username_rules order by handle`;
    return c.json({rules,me:admin.id});
  });
  app.put('/admin/usernames',async c=>{
    const admin=requireAdmin(c);
    await limit(sql,deps,'username-rules:'+admin.id,120,3600000);
    const {handle:name,kind,owner,revision}=edit.parse(await c.req.json());
    const target=owner==='me'?admin.id:owner??null;
    if(target&&kind!=='reserved')throw badRequest('owner','Only reservations can have an owner.');
    await sql.begin(async tx=>{
      await tx`select id from username_policy where id=1 for update`;
      const [prior]=await tx`select handle,revision from username_rules where replace(handle,'_','')=${key(name)}`;
      if(prior?.revision!==revision||prior&&prior.handle!==name)
        throw conflict('changed','This name or a spelling variant already has a rule. Refresh and edit the existing entry.');
      if(kind==='release'){
        if(!prior)throw notFound();
        await tx`delete from username_rules where handle=${name}`;
        return;
      }
      if(target){
        const [user]=await tx`select id from users where id=${target}`;
        if(!user)throw notFound('No account with this ID.');
      }
      const claimed=await tx`select user_id,handle from friend_profiles where replace(handle,'_','')=${key(name)}`;
      if(claimed.some(r=>r.user_id!==target||r.handle!==name))
        throw conflict('claimed','An account already uses this username. Existing accounts cannot be reassigned here.');
      await tx`insert into username_rules(handle,kind,owner_id,changed_by) values(${name},${kind},${target},${admin.id})
        on conflict(handle) do update set kind=excluded.kind,owner_id=excluded.owner_id,changed_by=excluded.changed_by,
        revision=default,updated_at=now()`;
    });
    return c.json({ok:true});
  });
};
