import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import type { Route } from './app.ts';
import type { Sql } from './db.ts';
import { limit, requireAdmin, requireUser } from './auth.ts';
import { conflict, forbidden, HttpError } from './lib/errors.ts';
import { voiceAgeAvailable } from './voice-age.ts';

const key = () => process.env.BOUTIQUE_ROOM_KEY;
const minute = 60_000;
export const voiceReasons = z.enum(['Harassment', 'Hate speech', 'Threats', 'Disruptive audio', 'Other']);
export const voiceComplaint = z.object({ reason:voiceReasons, details:z.string().trim().max(1200).default('') });
const account = z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER);
export const caseId = z.uuid();
const meaningfulText = z.string().trim().min(5).max(1200);

export async function restriction(sql:Sql, id:number, at:Date) {
  const [row]=await sql`select id, decision_reason as reason, restricted_until as "until"
    from voice_cases where target_id=${id} and restricted_until>${at}
      and appeal_decision is distinct from 'lifted'
    order by restricted_until desc limit 1`;
  return row ?? null;
}
export async function requireVoiceAccess(sql:Sql,id:number,at:Date) {
  const result=await restriction(sql,id,at);
  if(result)throw new HttpError(403,'voice_restricted','Your voice access is restricted. You can appeal in Voice safety.');
}
export async function submitVoiceCase(sql:Sql,at:Date,report:{
  source:'street'|'vendor'; reference:string; reporter:number; target:number;
  reporterName:string; targetName:string; reason:string; details:string;
}) {
  const id=randomUUID();
  await sql`insert into voice_cases(id,source,reference,reporter_id,target_id,reporter_name,target_name,category,details,created_at)
    values(${id},${report.source},${report.reference},${report.reporter},${report.target},${report.reporterName},${report.targetName},
      ${report.reason},${report.details},${at})`;
  return id;
}
export const voiceModerationRoutes:Route=(app,deps)=>{
  const {sql,now}=deps;
  app.get('/voice/account',async c=>{
    const user=requireUser(c), secret=key();
    if(!secret || secret.length<32)throw new HttpError(503,'voice_unavailable','Voice sign-in is unavailable.');
    const blocked=await restriction(sql,user.id,now());
    if(blocked)return c.json({restriction:blocked});
    const accountId=String(user.id);
    const [check]=await sql`select 1 from voice_age_checks where user_id=${user.id}`;
    const adult=Boolean(check);
    const identity=createHmac('sha256',secret).update('voice identity:'+accountId).digest('hex');
    const id=[identity.slice(0,8),identity.slice(8,12),identity.slice(12,16),identity.slice(16,20),identity.slice(20,32)].join('-');
    const body=Buffer.from(JSON.stringify({kind:'voice-account',account:accountId,id,adult,expires:now().getTime()+60*minute})).toString('base64url');
    return c.json({adult,ageCheck:voiceAgeAvailable(deps.config.preview),
      token:body+'.'+createHmac('sha256',secret).update(body).digest('base64url')});
  });
  app.get('/voice/cases',async c=>{
    const user=requireUser(c);
    const cases=await sql`select id,decision_reason as reason,restricted_until as "until",appeal,appeal_decision as "appealDecision",
      appeal_reason as "appealReason" from voice_cases where target_id=${user.id} and decision='restrict' order by decided_at desc limit 20`;
    return c.json({cases});
  });
  app.post('/voice/cases/:id/appeal',async c=>{
    const user=requireUser(c),id=caseId.parse(c.req.param('id'));
    const {text}=z.object({text:meaningfulText}).parse(await c.req.json());
    const [row]=await sql`update voice_cases set appeal=${text},appealed_at=${now()}
      where id=${id} and target_id=${user.id} and decision='restrict' and appeal is null returning id`;
    if(!row)throw conflict('appeal_unavailable','This restriction cannot be appealed again.');
    return c.json({ok:true});
  });
  app.get('/admin/voice/cases',async c=>{
    requireAdmin(c);
    const {state,source,page}=z.object({
      state:z.enum(['all','pending','closed']).default('all'),
      source:z.enum(['all','street','vendor']).default('all'),
      page:z.coerce.number().int().min(1).max(10000).default(1),
    }).parse(c.req.query());
    const size=30;
    const cases=await sql`select id,source,reference,reporter_name as "reporterName",target_name as "targetName",
      reporter_id as "reporterId",target_id as "targetId",
      category,details,created_at as "createdAt",decision,decision_reason as "decisionReason",
      decided_by as "decidedBy",decided_at as "decidedAt",restricted_until as "until",
      appeal,appealed_at as "appealedAt",appeal_decision as "appealDecision",appeal_reason as "appealReason",appeal_by as "appealBy",
      appeal_at as "appealAt",
      (select count(*)::int from voice_cases history where history.target_id=entry.target_id and history.id<>entry.id and history.decision='restrict'
        and history.appeal_decision is distinct from 'lifted') as "priorRestrictions"
      from voice_cases entry
      where (${source}='all' or source=${source})
        and (${state}='all' or (${state}='pending')=(decision is null or (appeal is not null and appeal_decision is null)))
      order by case when appeal is not null and appeal_decision is null then 0
        when decision is null and category='Threats' then 1
        when decision is null then 2 else 3 end, created_at desc, id limit ${size+1} offset ${(page-1)*size}`;
    return c.json({cases:cases.slice(0,size),page,hasNext:cases.length>size});
  });
  app.post('/admin/voice/cases/:id/decision',async c=>{
    const operator=requireAdmin(c),id=caseId.parse(c.req.param('id')),at=now();
    const body=z.discriminatedUnion('action',[
      z.object({action:z.literal('dismiss'),reason:meaningfulText}),
      z.object({action:z.literal('restrict'),reason:meaningfulText,minutes:z.number().int().min(5).max(43200)}),
      z.object({action:z.enum(['upheld','lifted']),reason:meaningfulText}),
    ]).parse(await c.req.json());
    const [row]=body.action==='upheld'||body.action==='lifted'
      ? await sql`update voice_cases set appeal_decision=${body.action},appeal_reason=${body.reason},appeal_by=${operator.id},appeal_at=${at}
          where id=${id} and appeal is not null and appeal_decision is null returning id`
      : await sql`update voice_cases set decision=${body.action},decision_reason=${body.reason},decided_at=${at},decided_by=${operator.id},
          restricted_until=${body.action==='restrict'?new Date(at.getTime()+body.minutes*minute):null}
          where id=${id} and decision is null returning id`;
    if(!row)throw conflict('already_reviewed','This case has already been reviewed or is unavailable.');
    return c.json({ok:true});
  });
  app.use('/internal/voice/*',async(c,next)=>{
    const secret=Buffer.from(key() ?? ''), provided=Buffer.from(c.req.header('x-tradecity-room-key') ?? '');
    if(secret.length<32 || provided.length!==secret.length || !timingSafeEqual(provided,secret))throw forbidden();
    await next();
  });
  app.get('/internal/voice/restrictions',async c=>{
    const list=await sql`select target_id::text as account,max(restricted_until) as "until" from voice_cases
      where restricted_until>${now()} and appeal_decision is distinct from 'lifted' group by target_id`;
    return c.json({restrictions:list});
  });
  app.post('/internal/voice/report',async c=>{
    const {reporter,target,reporterName,targetName,reference,reason,details}=voiceComplaint.extend({
      reporter:account,target:account,reporterName:z.string().max(60),targetName:z.string().max(60), reference:z.string().max(80),
    }).parse(await c.req.json());
    if(reporter===target)throw forbidden();
    await limit(sql,deps,'voice-report:'+reporter,15,3600000);
    const id=await submitVoiceCase(sql,now(),{source:'street',reporter,target,reporterName,targetName,reference,reason,details});
    return c.json({id},201);
  });
};
