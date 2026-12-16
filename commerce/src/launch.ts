import {z} from 'zod';
import type {Deps,Route} from './app.ts';
import {limit,requireAdmin,requireUser,accountEmail} from './auth.ts';
import {badRequest,forbidden,notFound} from './lib/errors.ts';
import {encrypt,decrypt} from './lib/secrets.ts';

const showrooms=new Map([
  ['galleria-palm-pantry','Sélune'],['galleria-origin-press','Reed & Loom'],['galleria-baobab-florist','Velor'],
  ['galleria-circuit-corner','Oréva'],['galleria-aburi-home','Casa Sola'],
]);
const request=z.object({kind:z.enum(['ad','store']),slot:z.string().regex(/^[a-z0-9_-]{1,80}$/i),
  label:z.string().trim().min(1).max(120)}).strict();
const nalo=z.object({sender:z.string().trim().regex(/^[A-Za-z0-9]{1,11}$/),
  key:z.string().trim().min(12).max(512).optional(),enabled:z.boolean()}).strict();

export const launchRoutes:Route=(app,deps)=>{
  const {config,sql,now}=deps;
  for(const path of ['/enquiries','/shops/showroom-request'])app.post(path,async c=>{
    const user=requireUser(c);
    if(!accountEmail(config,user))throw forbidden('Verify an email to register interest.');
    const {kind,slot,label:provided,brand}=request.extend({brand:z.string().trim().min(1).max(80).optional()}).parse(await c.req.json());
    const label=showrooms.get(slot)??provided;
    if(path==='/shops/showroom-request'){
      if(kind!=='store'||!showrooms.has(slot)||!brand)throw forbidden();
      const taken=await sql`select 1 from vendors where status='live' and (slot_id=${slot} or market_slot=${slot}) union all select 1 from woo_connections where slot=${slot} and published limit 1`;
      if(taken.length)throw badRequest('reserved','This location is reserved.');
    }
    if(slot.toLowerCase().startsWith('woo-'))throw forbidden();
    if(kind==='store'&&['ama','skin-gourmet','sips-munchies'].includes(slot.toLowerCase()))
      throw badRequest('reserved','This location is reserved.');
    await limit(sql,deps,'enquiries:'+user.id,12,3600000);
    await sql`insert into city_enquiries (user_id,kind,slot,label,created_at,brand)
      values(${user.id},${kind},${slot},${label},${now()},${brand||null})
      on conflict(user_id,kind,slot) do update set closed_at=null,created_at=excluded.created_at,brand=excluded.brand
      where city_enquiries.closed_at is not null`;
    return c.json({ok:true});
  });
  app.get('/admin/enquiries',async c=>{
    requireAdmin(c);
    const items=await sql`select e.id,e.kind,e.slot,e.label,e.brand,e.created_at as "created",u.email
      from city_enquiries e join users u on u.id=e.user_id where closed_at is null order by e.created_at limit 100`;
    return c.json({items});
  });
  app.post('/admin/enquiries/:id/close',async c=>{
    requireAdmin(c);
    const id=z.coerce.number().int().positive().parse(c.req.param('id'));
    const [entry]=await sql`update city_enquiries set closed_at=${now()} where id=${id} returning id`;
    if(!entry)throw notFound();
    return c.json({ok:true});
  });
  app.get('/admin/order-sms',async c=>{
    requireAdmin(c);
    const [row]=await sql`select sender,enabled from city_sms where id=1`;
    return c.json({configured:!!row,sender:row?.sender??'TCAPP',enabled:!!row?.enabled,
      available:config.production&&!config.preview});
  });
  app.put('/admin/order-sms',async c=>{
    const admin=requireAdmin(c);
    await limit(sql,deps,'sms-settings:'+admin.id,15,3600000);
    const data=nalo.parse(await c.req.json());
    if(data.enabled&&(!config.production||config.preview))throw forbidden('SMS delivery is disabled on test orders.');
    if(data.key){
      const cipher=encrypt(config.keyEncryptionKey,data.key);
      await sql`insert into city_sms(id,sender,key_cipher,enabled) values(1,${data.sender},${cipher},${data.enabled})
        on conflict(id) do update set sender=excluded.sender,key_cipher=excluded.key_cipher,enabled=excluded.enabled`;
    }else{
      const [updated]=await sql`update city_sms set sender=${data.sender},enabled=${data.enabled} where id=1 returning id`;
      if(!updated)throw badRequest('missing_key','Enter your Nalo key.');
    }
    return c.json({ok:true});
  });
};

export async function naloSend(key:string,sender:string,to:string,text:string){
  if(!/^\+?233\d{9}$/.test(to))throw Error('Ghana numbers only');
  const res=await fetch('https://sms.nalosolutions.com/smsbackend/Resl_Nalo/send-message/',{
    method:'POST',headers:{'content-type':'application/json'},redirect:'error',signal:AbortSignal.timeout(8000),
    body:JSON.stringify({key,sender_id:sender,msisdn:to.replace(/^\+/,''),message:text})});
  if(!res.ok||String((await res.json()).status)!=='1701')throw Error('Nalo did not accept the message');
}

export async function orderSms(deps:Deps,to:string,text:string){
  if(deps.config.production&&!deps.config.preview&&/^\+?233\d{9}$/.test(to)){
    const [row]=await deps.sql`select sender,key_cipher from city_sms where enabled and id=1`;
    if(row)return naloSend(decrypt(deps.config.keyEncryptionKey,row.key_cipher),row.sender,to,text);
  }
  return deps.sms.send(to,text);
}
