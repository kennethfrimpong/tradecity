import {createHash,createHmac} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {z} from 'zod';
import type {Deps,Route} from './app.ts';
import {requireAdmin} from './auth.ts';
import {forbidden,notFound} from './lib/errors.ts';
import {sameText} from './lib/secrets.ts';

export const latest='1.2.0';
const release=z.string().regex(/^(?:legacy|[0-9]{1,4}\.[0-9]{1,4}\.[0-9]{1,4})$/);
const amount=z.number().int().nonnegative().max(1e12);
const report=z.array(z.object({
  attempt:z.string().regex(/^[a-f0-9]{64}$/),order:z.number().int().positive(),currency:z.string().length(3),
  method:z.enum(['paystack','cod','bacs']),gross:amount,goods:amount,refunded:amount,net:amount,
  state:z.enum(['paid','pending','refunded','void'])
}).strict().refine(s=>s.goods<=s.gross&&s.refunded<=s.gross&&s.net<=Math.min(s.goods,s.gross-s.refunded)
  &&(s.state==='paid'||!s.net))).max(24);

export async function releaseCheck({sql,now}:Deps,slot:string){
  const blocked=await sql`select version from woo_retired order by version`;
  // Bound the work per refresh. Prioritise new attempts, rotate through prior receipts for refunds.
  const due=await sql`select attempt from woo_sales where slot=${slot} and
    (state<>'submitted' or placed>${new Date(now().getTime()-86400000)})
    order by checked nulls first,placed limit 24`;
  return {policy:{latest,retired:blocked.map(b=>String(b.version))},check:due.map(a=>String(a.attempt))};
}

export async function syncReceipts(deps:Deps,slot:string,secret:string,nonce:string,raw:unknown,check:string[]){
  const {sql,now}=deps;
  const data=z.object({version:release.optional(),attestation:z.string().optional(),sales:z.unknown().optional()}).parse(raw);
  if(!data.version)return 'legacy';
  const expected=createHmac('sha256',secret).update('release.'+nonce+'.'+data.version+'.'+JSON.stringify(data.sales)).digest('hex');
  if(!sameText(expected,data.attestation??''))throw new Error('Unsigned report');
  const sales=report.parse(data.sales);
  if(sales.some(s=>!check.includes(s.attempt))||new Set(sales.map(s=>s.attempt)).size!==sales.length)throw new Error('Unexpected receipt');
  if(check.length)await sql.begin(async tx=>{
    for(const item of sales){
      const r=await tx`update woo_sales set merchant_order=${item.order},state=${item.state},goods=${item.goods},
        refunded=${item.refunded},net_goods=${item.net},fee=(${item.net}::bigint*bps+5000)/10000
        where slot=${slot} and attempt=${item.attempt} and gross=${item.gross} and method=${item.method} and currency=${item.currency}
        and (merchant_order is null or merchant_order=${item.order})`;
      if(!r.count)throw new Error('Receipt mismatch');
    }
    await tx`update woo_sales set checked=${now()} where slot=${slot} and attempt in ${tx(check)}`;
  });
  return data.version;
}

const archive=()=>readFile(new URL('./tradecity-commerce.zip',import.meta.url));
const digest=(b:Buffer)=>createHash('sha256').update(b).digest('hex');
export const wooOperations:Route=(app,deps)=>{
  const {sql,now}=deps;
  const path='/admin/connector';
  app.use('/admin/connector/*',async(c,next)=>{
    const user=requireAdmin(c);
    if(!(await sql`select 1 from woo_operator where user_id=${user.id}`).length)throw forbidden();
    c.header('Cache-Control','private, no-store');
    await next();
  });
  app.get(path+'/download',async c=>{
    const actor=requireAdmin(c).id;
    if((await sql`select 1 from woo_retired where version=${latest}`).length)throw forbidden();
    const bytes=await archive();
    await sql`insert into woo_audit(actor,action,detail,at) values (${actor},'download',${latest+' '+digest(bytes)},${now()})`;
    return new Response(bytes,{headers:{'content-type':'application/zip','cache-control':'private, no-store',
      'x-content-type-options':'nosniff','content-disposition':'attachment; filename="tradecity-commerce-'+latest+'.zip"'}});
  });
  app.post(path+'/release',async c=>{
    const actor=requireAdmin(c).id;
    const {version,retire}=z.object({version:release,retire:z.boolean()}).strict().parse(await c.req.json());
    await sql.begin(async tx=>{
      if(retire){
        if(!['legacy',latest].includes(version)&&!(await tx`select 1 from woo_connections where release_version=${version}`).length)throw notFound();
        await tx`insert into woo_retired values(${version},${now()}) on conflict do nothing`;
      }else await tx`delete from woo_retired where version=${version}`;
      await tx`update woo_connections set due=${now()}`;
      await tx`insert into woo_audit(actor,action,detail,at) values(${actor},${retire?'retire':'restore'},${version},${now()})`;
    });
    return c.json({ok:true});
  });
  app.post(path+'/isolation',async c=>{
    const actor=requireAdmin(c).id;
    const {slot,isolate}=z.object({slot:z.string().max(64),isolate:z.boolean()}).strict().parse(await c.req.json());
    await sql.begin(async tx=>{
      const result=await tx`update woo_connections set isolated=${isolate},code_hash=null,expires=null,
        lease=null,lease_until=null,revision=revision+1,due=${now()} where slot=${slot}`;
      if(!result.count)throw notFound();
      await tx`insert into woo_audit(actor,action,detail,at) values(${actor},${isolate?'isolated':'reopened'},${slot},${now()})`;
    });
    return c.json({ok:true});
  });
  app.post(path+'/rate',async c=>{
    const actor=requireAdmin(c).id;
    const {slot,bps}=z.object({slot:z.string().max(64),bps:z.number().int().min(0).max(10000)}).strict().parse(await c.req.json());
    await sql.begin(async tx=>{
      if(!(await tx`update woo_connections set commission_bps=${bps} where slot=${slot}`).count)throw notFound();
      await tx`insert into woo_audit(actor,action,detail,at) values(${actor},'commission',${slot+' '+(bps/100)+'%'},${now()})`;
    });
    return c.json({ok:true});
  });
  app.get(path+'/overview',async c=>{
    const days=z.coerce.number().int().min(0).max(365).parse(c.req.query('days')??30);
    const since=days?new Date(now().getTime()-days*86400000):new Date(0);
    const [shops,retired,summary,recent,audit,bytes]=await Promise.all([
      sql`select name,slot,isolated,commission_bps as bps,release_version as version,synced from woo_connections order by name`,
      sql`select version from woo_retired`,
      sql`select slot,currency,count(*)::int as orders,count(*) filter(where state='paid')::int as paid,
        coalesce(sum(gross-refunded) filter(where state='paid'),0)::text as net,
        sum(refunded)::text as refunds,sum(fee)::text as commission
        from woo_sales where placed>=${since} and merchant_order is not null group by slot,currency order by slot,currency`,
      sql`select placed,slot,currency,merchant_order as id,state,method,gross,net_goods,refunded,bps,fee from woo_sales
        where placed>=${since} and merchant_order is not null order by placed desc limit 50`,
      sql`select action,detail,at from woo_audit order by id desc limit 10`,
      archive().catch(()=>null)]);
    return c.json({shops,latest,retired:retired.map(b=>b.version),summary,recent,audit,sha:bytes?digest(bytes):null});
  });
};
