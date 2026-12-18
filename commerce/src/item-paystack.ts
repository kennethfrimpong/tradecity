import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import type {Route,Deps} from './app.ts';
import {requireAdmin,requireUser,limit} from './auth.ts';
import {conflict,notFound,HttpError} from './lib/errors.ts';
import {cityPaystack,currencyFeed} from './city-paystack.ts';
import catalog from './boutique-catalog.json' with {type:'json'};

const itemFor=(id:string)=>catalog.find(i=>i.id===id&&!i.retired&&['pet','vehicle'].includes(i.kind));
const unavailable=()=>new HttpError(503,'items_closed','Item checkout is temporarily unavailable.');
const owned=()=>conflict('already_owned','You already own this item.');
const invalid=()=>notFound('Checkout not found.');
const provider=({config:c}:Deps)=>c.production&&!c.preview&&c.paystackBaseUrl==='https://api.paystack.co'
  &&c.publicOrigin.startsWith('https://')&&c.paystackSecretKey?.startsWith('sk_live_')?c.paystackSecretKey:null;
export const itemSales=(deps:Deps)=>Boolean(process.env.ITEM_PAYSTACK==='live'&&provider(deps));

// A pending payment must still be verifiable if new sales have been paused.
export async function verifyItem(deps:Deps,id:string,owner?:number){
  const {sql,now}=deps,ref='item-'+id;
  const [q]=await sql`select q.*,r.paid_at from item_quotes q left join boutique_receipts r on r.reference=${ref}
    where q.id=${id} and q.initialized_at is not null`;
  if(!q||(owner!==undefined&&q.user_id!==owner))throw invalid();
  if(q.refunded_at)return 'refunded';
  if(q.paid_at)return 'paid';
  const secret=provider(deps);
  if(!secret)throw unavailable();
  const checked=await deps.paystack(secret).verify(ref);
  if(!checked){
    if(owner===undefined)throw unavailable();
    return 'pending';
  }
  if(checked.reference!==ref||checked.amount!==q.ghs_pesewas||checked.currency!=='GHS')
    throw conflict('mismatch','Payment did not match your quote. Please contact support.');
  if(checked.status!=='success'){
    if(['failed','abandoned','reversed'].includes(checked.status)){
      await sql`update item_quotes set closed_at=${now()},access_code=null where id=${id} and closed_at is null`;
      return 'failed';
    }
    if(owner===undefined)throw unavailable();
    return 'pending';
  }
  return sql.begin(async tx=>{
    await tx`select id from users where id=${q.user_id} for update`;
    const [current]=await tx`select refunded_at from item_quotes where id=${id} for update`;
    if(!current||current.refunded_at)return 'refunded';
    await tx`insert into boutique_receipts(reference,user_id,item,amount,currency,checkout_url,paid_at)
      values(${ref},${q.user_id},${q.item},${q.ghs_pesewas},'GHS','',${now()}) on conflict(reference) do nothing`;
    await tx`update item_quotes set closed_at=${now()},access_code=null where id=${id}`;
    return 'paid';
  });
}
export const itemRoutes:Route=(app,deps)=>{
  const {sql,now}=deps,rate=currencyFeed();
  app.get('/admin/digital-sales',async c=>{
    requireAdmin(c);
    c.header('Cache-Control','private, no-store');
    const since=new Date(now().getTime()-30*86400000);
    const rows=await sql`with attempts as (
      select 'item-'||q.id::text as reference,q.item as product,q.ghs_pesewas as amount,r.paid_at,q.refunded_at
        from item_quotes q left join boutique_receipts r on r.reference='item-'||q.id::text
        where q.initialized_at>=${since}
      union all
      select 'ps-'||q.id::text,q.product,q.ghs_pesewas,p.paid_at,q.refunded_at
        from city_quotes q left join xsolla_payments p on p.transaction_id='ps-'||q.id::text and p.paystack_test=false
        where q.initialized_at>=${since} and not q.sandbox
    ) select product,count(*)::int as started,
        count(*) filter(where paid_at is not null and refunded_at is null)::int as paid,
        count(*) filter(where refunded_at is not null)::int as refunded,
        count(*) filter(where review and refunded_at is null)::int as review,
        coalesce(sum(amount-coalesce(partial,0)) filter(where paid_at is not null and refunded_at is null),0)::float8 as gross
      from attempts left join lateral (
          select sum(pesewas)::int as partial,bool_or(refund_key='review') as review
          from digital_refunds d where d.reference=attempts.reference
        ) f on true group by product order by gross desc,product`;
    const hosting=cityPaystack(deps.config);
    return c.json({items:itemSales(deps),hosting:!!hosting&&!hosting.sandbox,
      rows:rows.map(r=>({...r,product:itemFor(r.product)?.name??(r.product==='private-city'?'Private City':r.product==='clubhouse'?'Clubhouse':r.product)}))});
  });
  app.post('/boutique/price',async c=>{
    const user=requireUser(c);
    if(!itemSales(deps))throw unavailable();
    if(!user.email)throw conflict('email_required','Sign in with an email to keep your purchase.');
    const {item}=z.strictObject({item:z.string().max(40)}).parse(await c.req.json());
    const product=itemFor(item);
    if(!product)throw notFound('Item is unavailable.');
    await limit(sql,deps,'item-price:'+user.id,30,3600000);
    const [grant]=await sql`select 1 from boutique_ownership where user_id=${user.id} and item=${item}`;
    if(grant)throw owned();
    const [prior]=await sql`select id from item_quotes where user_id=${user.id} and item=${item} and initialized_at is not null and closed_at is null`;
    if(prior)return c.json({pending:prior.id});
    const at=now(),{micros,updated}=await rate(at.getTime());
    const id=randomUUID(),usd=product.usdCents,ghs=Math.round(usd*micros/1e6),expires=new Date(at.getTime()+600000);
    await sql`delete from item_quotes where initialized_at is null and expires_at<${at}`;
    await sql`insert into item_quotes(id,user_id,item,usd_cents,ghs_pesewas,rate_micros,rate_time,expires_at)
      values(${id},${user.id},${item},${usd},${ghs},${micros},${new Date(updated)},${expires})`;
    return c.json({id,usd,ghs,expires,rate:micros/1e6});
  });
  app.post('/boutique/pay',async c=>{
    const user=requireUser(c),secret=provider(deps);
    if(!user.email||!secret||!itemSales(deps))throw unavailable();
    const {id}=z.strictObject({id:z.uuid(),adult:z.literal(true)}).parse(await c.req.json());
    await limit(sql,deps,'item-pay:'+user.id,15,3600000);
    const at=now();
    const q=await sql.begin(async tx=>{
      await tx`select id from users where id=${user.id} for update`;
      const [quote]=await tx`select * from item_quotes where id=${id} and user_id=${user.id}
        and initialized_at is null and expires_at>${at} for update`;
      if(!quote||!itemFor(quote.item))throw conflict('expired','Review a fresh price before paying.');
      const [grant]=await tx`select 1 from boutique_ownership where user_id=${user.id} and item=${quote.item}`;
      if(grant)throw owned();
      const [prior]=await tx`select id from item_quotes where user_id=${user.id} and item=${quote.item} and initialized_at is not null and closed_at is null`;
      if(prior)throw conflict('pending','Check your previous payment first.');
      await tx`update item_quotes set initialized_at=${at} where id=${id}`;
      return quote;
    });
    // Payment is only possible after the popup code has been stored and returned.
    try{
      const {accessCode}=await deps.paystack(secret).initialize({email:user.email,amount:q.ghs_pesewas,
        reference:'item-'+id,currency:'GHS',metadata:{item:q.item}});
      if(!accessCode)throw unavailable();
      const [saved]=await sql`update item_quotes set access_code=${accessCode} where id=${id} and closed_at is null returning id`;
      if(!saved)throw unavailable();
      return c.json({accessCode},201);
    }catch{
      await sql`update item_quotes set closed_at=${now()} where id=${id} and access_code is null and closed_at is null`;
      throw unavailable();
    }
  });
  app.post('/boutique/payment',async c=>{
    const user=requireUser(c);
    const {id}=z.strictObject({id:z.uuid()}).parse(await c.req.json());
    await limit(sql,deps,'item-check:'+user.id,45,60000);
    const status=await verifyItem(deps,id,user.id);
    const [q]=await sql`select access_code,ghs_pesewas,item from item_quotes where id=${id} and user_id=${user.id}`;
    c.header('Cache-Control','private, no-store');
    return c.json({status,item:q.item,ghs:q.ghs_pesewas,accessCode:status==='pending'&&itemSales(deps)?q.access_code:undefined});
  });
};
