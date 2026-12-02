import { createHmac, randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Route } from './app.ts';
import type { Sql,Tx } from './db.ts';
import { limit, requireAdmin, requireMember, requireUser } from './auth.ts';
import { badRequest, conflict, forbidden, HttpError, notFound } from './lib/errors.ts';
import { requireVoiceAccess, submitVoiceCase, voiceComplaint } from './voice-moderation.ts';

const vendorId=z.coerce.number().int().min(1).max(Number.MAX_SAFE_INTEGER);
const ms=(time:Date,offset:number)=>new Date(time.getTime()+offset);
const uid=z.uuid();
const topic=z.string().trim().min(2).max(140);
const message=z.string().trim().min(2).max(1200);
const sdp=z.discriminatedUnion('type',[
  z.object({type:z.enum(['offer','answer']),sdp:z.string().min(1).max(8192)}),
  z.object({type:z.literal('ice'),candidate:z.string().max(512).regex(/(?:^| )typ relay(?: |$)/)}),
]);
const relay=()=>({url:process.env.ROOMS_VOICE_TURN_URL,secret:process.env.ROOMS_VOICE_TURN_SECRET});
const basketItem=z.object({productId:vendorId, qty:z.number().int().min(1).max(20)});
const basketInput=z.array(basketItem).max(30).refine(items=>new Set(items.map(item=>item.productId)).size===items.length);
const nameInput=z.string().trim().min(1).max(32);
const roomInput=z.string().trim().max(48).optional();
const openStates=['waiting','offered','active'];
interface Call {
  id:string; vendor_id:string; shopper_id:string; host_id:string|null;
  shopper_session:string; host_session:string|null;
  shopper_name:string; topic:string; state:string; expires_at:Date; room_name:string|null;
  basket:z.infer<typeof basketInput>; basket_version:number; basket_ready:boolean;
}
async function voicePolicy(sql:Sql|Tx) {
  const [flag]=await sql`select enabled,message from app_features where key='vendorVoice'`;
  return {available:flag?.enabled===true && Boolean(relay().url && relay().secret),message:flag?.message || ''};
}
async function lockStore(tx:Tx,id:number) {
  const [store]=await tx`select id,display_name,status from vendors where id=${id} for update`;
  if(!store)throw notFound('Store not found.');
  const [desk]=await tx`select * from vendor_voice_desks where vendor_id=${id}`;
  return {store,desk};
}
async function staffOnline(sql:Sql|Tx,id:number,at:Date) {
  const [row]=await sql<{count:number}[]>`select count(*)::int as count from vendor_voice_staff s
    join vendor_members m on m.vendor_id=s.vendor_id and m.user_id=s.user_id where s.vendor_id=${id} and s.available_until>${at}`;
  return row.count;
}
async function rememberVisit(sql:Sql|Tx,vendor:number,user:number,name:string,at:Date) {
  await sql`insert into vendor_customer_visits (vendor_id,shopper_id,name,last_seen) values (${vendor},${user},${name},${at})
    on conflict (vendor_id,shopper_id) do update set name=excluded.name,last_seen=excluded.last_seen`;
}
async function expire(tx:Tx,id:number,at:Date,available:boolean) {
  await tx`with expired as (
    update vendor_voice_calls set state=case when state='active' then 'ended' else 'missed' end,expires_at=${at}
      where vendor_id=${id} and state in ${tx(openStates)}
        and (not ${available} or expires_at<=${at} or shopper_seen_at<${ms(at,-30000)}
          or (state='active' and host_seen_at<${ms(at,-20000)}))
    returning id
  ) delete from vendor_voice_signals where call_id in (select id from expired)`;
  if(available)await tx`update vendor_voice_calls
    set state='waiting',host_id=null,host_session=null,host_seen_at=null,expires_at=${ms(at,5*60000)}
    where vendor_id=${id} and state='offered' and host_seen_at<${ms(at,-20000)}`;
}
async function blockShopper(tx:Tx,vendor:number,shopper:number,actor:number,at:Date) {
  await tx`insert into vendor_voice_blocks values(${vendor},${shopper},${actor},${at}) on conflict do nothing`;
  await tx`with blocked as (
    update vendor_voice_calls set state='ended',expires_at=${at},basket_ready=false
      where vendor_id=${vendor} and shopper_id=${shopper} and state in ${tx(openStates)} returning id
  ) delete from vendor_voice_signals where call_id in (select id from blocked)`;
}
function iceFor(id:number,call:Call,at:Date) {
  const {url,secret}=relay();
  if(!url||!secret)throw new HttpError(503,'relay_unavailable','The voice relay is unavailable.');
  const username=`${Math.floor(ms(at,12*60000).getTime()/1000)}:shop-${call.id}-${id}`;
  return {urls:[url+'?transport=udp',url+'?transport=tcp'],username,
    credential:createHmac('sha1',secret).update(username).digest('base64')};
}

export const vendorVoiceRoutes:Route=(app,deps)=>{
  const {sql,now}=deps;
  app.put('/admin/vendor-voice/:vendor',async c=>{
    requireAdmin(c);
    const id=vendorId.parse(c.req.param('vendor'));
    const {enabled}=z.object({enabled:z.boolean()}).parse(await c.req.json());
    await sql.begin(async tx=>{
      await lockStore(tx,id);
      await tx`insert into vendor_voice_desks(vendor_id,enabled) values(${id},${enabled})
        on conflict(vendor_id) do update set enabled=excluded.enabled,
        host_id=case when excluded.enabled then vendor_voice_desks.host_id else null end,
        host_session=case when excluded.enabled then vendor_voice_desks.host_session else null end,
        available_until=case when excluded.enabled then vendor_voice_desks.available_until else null end`;
      if(!enabled){await tx`delete from vendor_voice_staff where vendor_id=${id}`;await expire(tx,id,now(),false);}
    });
    return c.json({ok:true});
  });
  app.get('/admin/vendor-voice',async c=>{
    requireAdmin(c);
    const vendors=await sql`select v.id,v.display_name as name,coalesce(d.enabled,false) as enabled,
      exists(select 1 from vendor_voice_staff s where s.vendor_id=v.id and s.available_until>${now()}) as online
      from vendors v left join vendor_voice_desks d on v.id=d.vendor_id where v.status='live' order by v.display_name`;
    return c.json({vendors,...await voicePolicy(sql)});
  });
  app.get('/shops/:vendor/voice',async c=>{
    const id=vendorId.parse(c.req.param('vendor')),user=c.get('user');
    const [desk]=await sql`select (v.status='live' and d.enabled) as enabled
      from vendor_voice_desks d join vendors v on v.id=d.vendor_id where d.vendor_id=${id}`;
    const live=await voicePolicy(sql);
    return c.json({enabled:desk?.enabled===true,online:desk?.enabled===true && live.available && await staffOnline(sql,id,now())>0,
      message:live.message,signedIn:Boolean(user),preview:deps.config.preview});
  });
  app.post('/shops/:vendor/visit',async c=>{
    const user=c.get('user'),id=vendorId.parse(c.req.param('vendor'));
    if(!user)return c.body(null,204);
    const {name}=z.object({name:nameInput}).parse(await c.req.json());
    const [store]=await sql`select id from vendors where id=${id} and status='live'
      and not exists (select 1 from vendor_members where user_id=${user.id} and vendor_id=${id})`;
    if(store)await rememberVisit(sql,id,user.id,user.name??name,now());
    return c.body(null,204);
  });
  app.get('/vendor/:vendor/customers',async c=>{
    const id=vendorId.parse(c.req.param('vendor'));
    const role=await requireMember(c,id);
    const visits=await sql`select v.shopper_id as id,v.name,v.last_seen as "lastSeen",
      (b.shopper_id is not null) as blocked from vendor_customer_visits v
      left join vendor_voice_blocks b on b.vendor_id=v.vendor_id and b.shopper_id=v.shopper_id
      where v.vendor_id=${id} order by (b.shopper_id is not null) desc,v.last_seen desc limit 60`;
    return c.json({visits,canManage:role!=='staff'});
  });
  app.put('/vendor/:vendor/customers/:id/block',async c=>{
    const vendor=vendorId.parse(c.req.param('vendor')),shopper=vendorId.parse(c.req.param('id')),user=requireUser(c);
    await requireMember(c,vendor,true);
    const {blocked}=z.object({blocked:z.boolean()}).parse(await c.req.json());
    await sql.begin(async tx=>{
      await lockStore(tx,vendor);
      const [visit]=await tx`select 1 from vendor_customer_visits where vendor_id=${vendor} and shopper_id=${shopper}`;
      if(!visit)throw notFound('Customer visit not found.');
      const [employee]=await tx`select 1 from vendor_members where vendor_id=${vendor} and user_id=${shopper}`;
      if(employee)throw forbidden('This customer now works at the shop.');
      if(blocked)await blockShopper(tx,vendor,shopper,user.id,now());
      else await tx`delete from vendor_voice_blocks where vendor_id=${vendor} and shopper_id=${shopper}`;
    });
    return c.json({ok:true});
  });
  app.post('/shops/:vendor/voice/queue',async c=>{
    const user=requireUser(c),session=c.get('sessionHash'),id=vendorId.parse(c.req.param('vendor')),at=now();
    const body=z.object({topic,name:nameInput,room:roomInput}).parse(await c.req.json());
    await limit(sql,deps,'vendor-queue:'+user.id,20,3600000);
    await requireVoiceAccess(sql,user.id,at);
    const call=await sql.begin(async tx=>{
      const {store,desk}=await lockStore(tx,id);
      const live=await voicePolicy(tx);
      const staff=await staffOnline(tx,id,at);
      if(store.status!=='live'||!desk?.enabled||!staff||!live.available)
        throw conflict('vendor_offline',live.message || 'The vendor is offline. Leave a message instead.');
      const [employee]=await tx`select user_id from vendor_members where vendor_id=${id} and user_id=${user.id}`;
      if(employee)throw forbidden('Store employees can use the staff desk.');
      const [ban]=await tx`select shopper_id from vendor_voice_blocks where vendor_id=${id} and shopper_id=${user.id}`;
      if(ban)throw forbidden('You cannot join this shop’s voice queue.');
      await tx`select id from users where id=${user.id} for update`;
      await expire(tx,id,at,true);
      await tx`with expired as (
        update vendor_voice_calls set state='missed',expires_at=${at} where shopper_id=${user.id} and state in ${tx(openStates)}
          and (expires_at<=${at} or shopper_seen_at<${ms(at,-30000)}) returning id
      ) delete from vendor_voice_signals where call_id in (select id from expired)`;
      const [current]=await tx<Call[]>`select * from vendor_voice_calls where shopper_id=${user.id} and state in ${tx(openStates)}`;
      if(current){
        if(current.shopper_session!==session)throw conflict('already_queued','You have a voice request open on another device.');
        if(String(current.vendor_id)!==String(id))throw conflict('already_queued','Leave your other shop’s queue before joining this one.');
        return current.id;
      }
      const [{count}]=await tx`select count(*)::int from vendor_voice_calls where vendor_id=${id} and state='waiting'`;
      if(count>=Math.min(30, Math.max(10, staff*6)))throw conflict('queue_full','The queue is full. Leave a message instead.');
      await rememberVisit(tx,id,user.id,user.name??body.name,at);
      const callId=randomUUID();
      await tx`insert into vendor_voice_calls(id,vendor_id,shopper_id,shopper_session,shopper_name,topic,state,created_at,expires_at,shopper_seen_at,room_name)
        values(${callId},${id},${user.id},${session},${user.name??body.name},${body.topic},'waiting',${at},${ms(at,15*60000)},${at},${body.room??null})`;
      return callId;
    });
    return c.json({id:call},201);
  });
  app.get('/shops/:vendor/voice/messages',async c=>{
    const user=requireUser(c),id=vendorId.parse(c.req.param('vendor'));
    const messages=await sql`select id,body,reply,created_at as "createdAt" from vendor_voice_messages
      where vendor_id=${id} and shopper_id=${user.id} order by id desc limit 20`;
    return c.json({messages});
  });
  app.post('/shops/:vendor/voice/messages',async c=>{
    const user=requireUser(c),id=vendorId.parse(c.req.param('vendor'));
    const body=z.object({text:message,name:z.string().trim().min(1).max(32)}).parse(await c.req.json());
    await limit(sql,deps,'vendor-message:'+user.id,12,3600000);
    await sql.begin(async tx=>{
      const {desk,store}=await lockStore(tx,id);
      if(!desk?.enabled||store.status!=='live')throw notFound('This store’s help desk is unavailable.');
      const [block]=await tx`select 1 from vendor_voice_blocks where vendor_id=${id} and shopper_id=${user.id}`;
      if(block)throw forbidden('You cannot contact this help desk.');
      await tx`insert into vendor_voice_messages(vendor_id,shopper_id,shopper_name,body,created_at)
        values(${id},${user.id},${user.name??body.name},${body.text},${now()})`;
    });
    return c.json({ok:true},201);
  });
  app.post('/vendor/:vendor/voice/availability',async c=>{
    const id=vendorId.parse(c.req.param('vendor')),user=requireUser(c),session=c.get('sessionHash'),at=now();
    await requireMember(c,id);
    const {online}=z.object({online:z.boolean()}).parse(await c.req.json());
    if(online)await requireVoiceAccess(sql,user.id,at);
    await sql.begin(async tx=>{
      const {desk,store}=await lockStore(tx,id);
      if(!desk?.enabled||store.status!=='live')throw forbidden('This shop is not in the voice pilot.');
      const live=await voicePolicy(tx);
      if(online && !live.available)throw conflict('voice_paused',live.message || 'Voice is paused. The message inbox is still available.');
      if(online){
        const [row]=await tx`insert into vendor_voice_staff (vendor_id,user_id,session_hash,available_until)
          values (${id},${user.id},${session},${ms(at,25000)}) on conflict (vendor_id,user_id) do update
          set session_hash=excluded.session_hash,available_until=excluded.available_until
          where vendor_voice_staff.session_hash=excluded.session_hash or vendor_voice_staff.available_until<=${at} returning user_id`;
        if(!row)throw conflict('other_host','You are on duty on another device.');
      }else{
        await tx`delete from vendor_voice_staff where vendor_id=${id} and user_id=${user.id} and session_hash=${session}`;
        await tx`update vendor_voice_calls set host_seen_at=${ms(at,-21000)} where vendor_id=${id} and host_session=${session} and state in ('offered','active')`;
      }
      await expire(tx,id,at,live.available && await staffOnline(tx,id,at)>0);
    });
    return c.json({ok:true});
  });
  app.get('/vendor/:vendor/voice',async c=>{
    const id=vendorId.parse(c.req.param('vendor')),at=now();
    await requireMember(c,id);
    const [desk]=await sql`select * from vendor_voice_desks where vendor_id=${id}`;
    if(!desk?.enabled)return c.json({enabled:false});
    const session=c.get('sessionHash');
    const live=await voicePolicy(sql),staff=await staffOnline(sql,id,at),online=staff>0 && live.available;
    const [hosting]=await sql`select user_id from vendor_voice_staff where vendor_id=${id} and session_hash=${session} and available_until>${at}`;
    const queue=online ? await sql`select id,shopper_name as name,topic,state,room_name as room, (host_session=${session}) as mine,created_at as "createdAt" from vendor_voice_calls
      where vendor_id=${id} and expires_at>${at} and shopper_seen_at>${ms(at,-30000)}
        and state in ${sql(openStates)} and (state='waiting' or host_seen_at>=${ms(at,-20000)}) order by queue_order` : [];
    const inbox=await sql`select id,shopper_name as name,body,reply,created_at as "createdAt"
      from vendor_voice_messages where vendor_id=${id} order by id desc limit 50`;
    return c.json({enabled:true,online,hosting:online&&Boolean(hosting),staff,...live,queue,inbox});
  });
  app.post('/vendor/:vendor/voice/messages/:id',async c=>{
    const id=vendorId.parse(c.req.param('vendor')),user=requireUser(c);
    await requireMember(c,id);
    const msg=vendorId.parse(c.req.param('id')), {text}=z.object({text:message}).parse(await c.req.json());
    const [row]=await sql`update vendor_voice_messages set reply=${text},replied_by=${user.id},replied_at=${now()}
      where id=${msg} and vendor_id=${id} and reply is null returning id`;
    if(!row)throw conflict('not_open','That message has already been answered or is unavailable.');
    return c.json({ok:true});
  });
  app.post('/vendor/:vendor/voice/next',async c=>{
    const id=vendorId.parse(c.req.param('vendor')),user=requireUser(c),session=c.get('sessionHash'),at=now();
    await requireMember(c,id);
    await requireVoiceAccess(sql,user.id,at);
    const call=await sql.begin(async tx=>{
      const {desk,store}=await lockStore(tx,id);
      const [host]=await tx`select user_id from vendor_voice_staff where vendor_id=${id} and user_id=${user.id} and session_hash=${session} and available_until>${at}`;
      if(!desk?.enabled || !host || store.status!=='live' || !(await voicePolicy(tx)).available)
        throw forbidden('Go online to accept a customer.');
      await expire(tx,id,at,true);
      const [active]=await tx<Call[]>`select * from vendor_voice_calls where vendor_id=${id} and host_id=${user.id} and state in ('offered','active')`;
      if(active)return active;
      const [next]=await tx<Call[]>`update vendor_voice_calls set host_id=${user.id},host_session=${session},host_seen_at=${at},state='offered',expires_at=${ms(at,45000)}
        where id=(select id from vendor_voice_calls where vendor_id=${id} and state='waiting' order by queue_order limit 1) returning *`;
      if(!next)throw conflict('queue_empty','Nobody is waiting.');
      return next;
    });
    return c.json({id:call.id,name:call.shopper_name,room:call.room_name,ice:iceFor(user.id,call,at)});
  });
  app.post('/voice/calls/:id',async c=>{
    const id=uid.parse(c.req.param('id')),user=requireUser(c),session=c.get('sessionHash'),at=now();
    const body=z.discriminatedUnion('action',[
      z.object({action:z.enum(['poll','join']),after:z.number().int().nonnegative().default(0)}),
      z.object({action:z.enum(['leave','block'])}),
      z.object({action:z.literal('signal'),signal:sdp}),
      z.object({action:z.literal('basket'),items:basketInput,version:z.number().int().nonnegative(),ready:z.boolean()}),
      voiceComplaint.extend({action:z.literal('report')}),
    ]).parse(await c.req.json());
    const [lookup]=await sql<Call[]>`select * from vendor_voice_calls where id=${id} and
      ((shopper_id=${user.id} and shopper_session=${session}) or (host_id=${user.id} and host_session=${session}))`;
    if(!lookup)throw notFound('Voice request not found.');
    const shop=Number(lookup.vendor_id),isHost=String(lookup.host_id)===String(user.id);
    if(isHost)await requireMember(c,shop);
    if(body.action==='report'){
      if(!lookup.host_id || lookup.expires_at<ms(at,-300000))throw forbidden('The report window closed.');
      await limit(sql,deps,'voice-report:'+user.id,15,3600000);
      const [row]=await sql`select display_name from vendors where id=${shop}`;
      const reportId=await submitVoiceCase(sql,at,{source:'vendor',reference:id,reporter:user.id,
        target:Number(isHost?lookup.shopper_id:lookup.host_id),reporterName:isHost?row.display_name:lookup.shopper_name,
        targetName:isHost?lookup.shopper_name:row.display_name,reason:body.reason,details:body.details});
      return c.json({id:reportId});
    }
    const state=await sql.begin(async tx=>{
      const {desk,store}=await lockStore(tx,shop);
      await expire(tx,shop,at,store.status==='live'&&desk?.enabled&&await staffOnline(tx,shop,at)>0&&(await voicePolicy(tx)).available);
      const [call]=await tx<Call[]>`select * from vendor_voice_calls where id=${id}`;
      if(!call || (isHost && call.host_session!==session))throw notFound();
      if(body.action==='block' && (!isHost || !call.host_id))throw forbidden();
      if(body.action==='block'){
        await blockShopper(tx,shop,Number(call.shopper_id),user.id,at);
        return {state:'ended'};
      }
      if(body.action==='leave'){
        if(!openStates.includes(call.state))return {state:call.state};
        const ended=call.state==='waiting'?'cancelled':'ended';
        await tx`update vendor_voice_calls set state=${ended},expires_at=${at} where id=${id} and state in ${tx(openStates)}`;
        await tx`delete from vendor_voice_signals where call_id=${id}`;
        return {state:ended};
      }
      const draft={basket:call.basket, basketVersion:call.basket_version, basketReady:call.basket_ready};
      if(!openStates.includes(call.state))return {state:call.state,...draft};
      const [restricted]=await tx`select 1 from voice_cases where target_id in (${call.host_id},${call.shopper_id})
        and restricted_until>${at} and appeal_decision is distinct from 'lifted' limit 1`;
      if(restricted){
        await tx`update vendor_voice_calls set state='ended',expires_at=${at} where id=${id}`;
        await tx`delete from vendor_voice_signals where call_id=${id}`;
        return {state:'ended'};
      }
      if(body.action==='basket'){
        if(!isHost || call.state!=='active')throw forbidden('Only the assigned assistant can edit an active basket.');
        if(call.basket_version!==body.version)throw conflict('basket_changed','Refresh the basket before editing again.');
        if(body.ready && !body.items.length)throw badRequest('empty_basket','Add an item before sending the basket.');
        if(body.items.length){
          const products=await tx`select id,stock from products where vendor_id=${shop} and active and id in ${tx(body.items.map(item=>item.productId))}`;
          if(body.items.some(item=>!products.some(product=>Number(product.id)===item.productId && (product.stock===null || product.stock>=item.qty))))
            throw badRequest('unavailable_item','Check the store inventory before adding this item.');
        }
        await tx`update vendor_voice_calls set basket=${tx.json(body.items)},basket_version=basket_version+1,basket_ready=${body.ready} where id=${id}`;
        return {basket:body.items,basketVersion:body.version+1,basketReady:body.ready};
      }
      if(body.action==='signal'){
        if(call.state!=='active'||(body.signal.type==='offer'&&!isHost)||(body.signal.type==='answer'&&isHost))throw forbidden();
        const [counts]=await tx`select count(*)::int from vendor_voice_signals where call_id=${id} and sender_id=${user.id}`;
        if(counts.count>=96)throw conflict('signal_limit','This call needs to be restarted.');
        await tx`insert into vendor_voice_signals(call_id,sender_id,payload) values(${id},${user.id},${tx.json(body.signal)})`;
        return {ok:true};
      }
      if(isHost)await tx`update vendor_voice_calls set host_seen_at=${at} where id=${id}`;
      else await tx`update vendor_voice_calls set shopper_seen_at=${at} where id=${id}`;
      if(body.action==='join' && !isHost && call.state==='offered'){
        await tx`update vendor_voice_calls set state='active',expires_at=${ms(at,10*60000)} where id=${id}`;
        call.state='active';
      }
      const [row]=call.state==='waiting'
        ? await tx`select count(*)::int+1 as position from vendor_voice_calls where vendor_id=${shop} and state='waiting'
          and queue_order<(select queue_order from vendor_voice_calls where id=${id})`:[];
      const signals=call.state==='active' ? await tx`select id,payload from vendor_voice_signals where call_id=${id}
        and sender_id<>${user.id} and id>${'after' in body?body.after:0} order by id`:[];
      return {state:call.state,position:row?.position,signals,...draft,...(body.action==='join'&&call.state==='active'?{ice:iceFor(user.id,call,at)}:{})};
    });
    return c.json(state);
  });
};
