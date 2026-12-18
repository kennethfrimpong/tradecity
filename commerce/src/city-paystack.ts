import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import type {Deps,Route} from './app.ts';
import {limit,requireUser} from './auth.ts';
import {badRequest,conflict,HttpError} from './lib/errors.ts';
import {xsollaSettings} from './xsolla.ts';

const products=z.enum(['private-city','clubhouse']);
const prices={'private-city':399,clubhouse:999};
const unavailable=()=>new HttpError(503,'hosting_unavailable','Hosting checkout is unavailable.');
export function cityPaystack(config:Deps['config']){
  const key=config.paystackSecretKey;
  if(!key||config.preview||xsollaSettings(config)||config.paystackBaseUrl!=='https://api.paystack.co'||
    (process.env.BOUTIQUE_ROOM_KEY?.length??0)<32)return null;
  const mode=process.env.CITY_PAYSTACK;
  if(mode==='live'&&config.production&&key.startsWith('sk_live_'))return {sandbox:false,key};
  if(mode==='test'&&!config.production&&key.startsWith('sk_test_'))return {sandbox:true,key};
  return null;
}

const feed=z.object({result:z.literal('success'),base_code:z.literal('USD'),time_last_update_unix:z.number().int(),
  rates:z.object({GHS:z.number().min(.1).max(1000)})});
export function currencyFeed(){
  let cached:{micros:number;updated:number}|undefined,pending:Promise<void>|undefined;
  return async (now:number)=>{
    if(!cached||now-cached.updated>=86400000){
      pending??=fetch('https://open.er-api.com/v6/latest/USD',{signal:AbortSignal.timeout(4500),redirect:'error'})
        .then(async response=>{
          if(!response.ok)throw unavailable();
          const data=feed.parse(await response.json());
          cached={updated:data.time_last_update_unix*1000,micros:Math.round(data.rates.GHS*1e6)};
        }).finally(()=>{pending=undefined;});
      await pending.catch(()=>{});
    }
    if(!cached||cached.updated>now+300000||now-cached.updated>36*3600000)
      throw new HttpError(503,'rate_unavailable','A recent exchange rate is unavailable. Try again later.');
    return cached;
  };
}

export async function verifyCityPayment(deps:Deps,reference:string,owner?:number){
  const provider=cityPaystack(deps.config);
  if(!provider||!/^ps-[0-9a-f-]{36}$/.test(reference))return;
  const id=z.uuid().safeParse(reference.slice(3));
  if(!id.success)return;
  const {sql,now}=deps;
  const [q]=await sql`select q.*,p.paid_at from city_quotes q left join xsolla_payments p on p.transaction_id=${reference}
    where q.id=${id.data} and q.sandbox=${provider.sandbox} and q.initialized_at is not null`;
  if(!q||(owner!==undefined&&q.user_id!==owner))return 'unknown';
  if(q.refunded_at)return 'refunded';
  if(q.paid_at)return 'paid';
  const paid=await deps.paystack(provider.key).verify(reference);
  if(paid?.status!=='success'){
    if(paid?.status==='failed'||paid?.status==='abandoned'||paid?.status==='reversed')return paid.status;
    return 'pending';
  }
  if(paid.reference!==reference||paid.currency!=='GHS'||paid.amount!==q.ghs_pesewas)
    throw conflict('invalid_payment','Payment did not match the quote.');
  await sql.begin(async tx=>{
    await tx`select id from users where id=${q.user_id} for update`;
    const [intent]=await tx`select id from city_quotes where id=${id.data} and refunded_at is null for update`;
    if(!intent)return;
    const at=now();
    const club=q.product==='clubhouse';
    await tx`insert into xsolla_payments(transaction_id,user_id,product,subscription_id,paid_at,paid_through,paystack_test)
      values(${reference},${q.user_id},${q.product},${club?reference:null},${at},
        case when ${club} then greatest(${at}::timestamptz,(select max(paid_through) from xsolla_payments
          where user_id=${q.user_id} and paystack_test=${provider.sandbox} and product='clubhouse' and refunded_at is null))+interval '30 days' end,${provider.sandbox})
      on conflict(transaction_id) do nothing`;
  });
}

export const cityPaystackRoutes:Route=(app,deps)=>{
  const {sql,config,now}=deps,rate=currencyFeed();
  app.post('/cities/quote',async c=>{
    const user=requireUser(c),provider=cityPaystack(config);
    if(!provider)throw unavailable();
    if(!user.email)throw badRequest('email_required','Sign in with your email to host.');
    const {product}=z.object({product:products}).strict().parse(await c.req.json());
    await limit(sql,deps,'city-quote:'+user.id,30,3600000);
    const at=now(),{micros,updated}=await rate(at.getTime());
    const id=randomUUID(),usd=prices[product],ghs=Math.round(usd*micros/1e6),expires=new Date(at.getTime()+600000);
    await sql`insert into city_quotes(id,user_id,product,usd_cents,ghs_pesewas,rate_micros,rate_time,expires_at,sandbox)
      values(${id},${user.id},${product},${usd},${ghs},${micros},${new Date(updated)},${expires},${provider.sandbox})`;
    return c.json({id,usd,ghs,expires,rate:micros/1e6});
  });
  app.post('/cities/paystack',async c=>{
    const user=requireUser(c),provider=cityPaystack(config);
    if(!provider||!user.email)throw unavailable();
    const {id}=z.object({id:z.uuid(),adult:z.literal(true)}).strict().parse(await c.req.json());
    await limit(sql,deps,'city-pay:'+user.id,15,3600000);
    const at=now(),reference='ps-'+id;
    const [q]=await sql`update city_quotes set initialized_at=${at} where id=${id} and user_id=${user.id}
      and sandbox=${provider.sandbox} and initialized_at is null and expires_at>${at}
      returning ghs_pesewas,product`;
    if(!q)throw conflict('quote_expired','Request a fresh price to continue.');
    const callback=new URL('/',config.publicOrigin);
    callback.searchParams.set('hosting','1');callback.searchParams.set('checkout',id);
    const result=await deps.paystack(provider.key).initialize({email:user.email,amount:q.ghs_pesewas,
      currency:'GHS',reference,callbackUrl:callback.href,metadata:{product:q.product}});
    const url=new URL(result.authorizationUrl);
    if(url.protocol!=='https:'||!(url.host==='checkout.paystack.com'||provider.sandbox&&url.host==='checkout.paystack.test'))throw unavailable();
    return c.json({url:url.href},201);
  });
};
