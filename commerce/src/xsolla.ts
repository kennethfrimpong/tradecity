import { createHash, randomUUID } from 'node:crypto';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import type { Deps, Route } from './app.ts';
import { limit, requireUser } from './auth.ts';
import { HttpError, badRequest } from './lib/errors.ts';
import { sameText } from './lib/secrets.ts';

const product = z.enum(['private-city','clubhouse']);
export type CityProduct = z.infer<typeof product>;
const providerId = z.union([z.string().regex(/^\d{1,20}$/), z.number().int().positive().max(Number.MAX_SAFE_INTEGER)]).transform(String);
const period = z.object({
  plan_id:z.union([z.string(),z.number()]).transform(String),
  subscription_id:providerId,
  date_next_charge:z.iso.datetime({offset:true}).optional(),
  amount:z.coerce.number().optional(),
  currency:z.string().optional(),
});
const transaction = z.object({
  id:providerId,
  external_id:z.string().optional(),
  dry_run:z.number().optional(),
  payment_date:z.iso.datetime({offset:true}).optional(),
});
const payment = z.object({
  user:z.object({id:providerId}),
  transaction,
  purchase:z.object({subscription:period.optional()}).optional(),
});
const accountSettings=z.object({project_id:z.number().optional(),merchant_id:z.number().optional()});
const envelope = z.object({
  notification_type:z.string().max(80),
  settings:accountSettings.optional(),
  custom_parameters:z.object({tradecity_checkout:z.uuid().optional()}).optional(),
});
const order = z.object({
  user:z.object({external_id:providerId}),
  items:z.array(z.object({sku:z.string(),quantity:z.number()})),
  order:z.object({id:providerId,mode:z.string(),currency:z.string(),amount:z.coerce.number(),currency_type:z.string()}),
  billing:z.object({settings:accountSettings.optional(),transaction,purchase:z.object({subscription:period.optional()}).optional()}),
});

export function xsollaSettings(config: Deps['config'], env: NodeJS.ProcessEnv = process.env) {
  const sandbox = !config.production && env.XSOLLA_SANDBOX === 'on';
  const live = config.production && !config.preview && env.XSOLLA_LIVE === 'on';
  if ((!sandbox && !live) || (env.XSOLLA_SANDBOX === 'on' && env.XSOLLA_LIVE === 'on')) return null;
  const { XSOLLA_MERCHANT_ID:merchant, XSOLLA_PROJECT_ID:project, XSOLLA_API_KEY:apiKey,
    XSOLLA_WEBHOOK_SECRET:secret, XSOLLA_PRIVATE_CITY_SKU:sku, XSOLLA_CLUBHOUSE_PLAN_ID:plan,
    XSOLLA_CLUBHOUSE_PLAN_NUMBER:planNumber, XSOLLA_SUBSCRIPTIONS_API_KEY:subscriptionKey } = env;
  if (!merchant || !/^\d{1,12}$/.test(merchant) || !project || !/^\d{1,12}$/.test(project) ||
      !apiKey || !secret || !sku || !plan) return null;
  return { sandbox,merchant,project,apiKey,secret,sku,plan,planNumber,subscriptionKey };
}
type XsollaSettings = NonNullable<ReturnType<typeof xsollaSettings>>;
const planMatches = (settings:XsollaSettings, id:string) => id===settings.plan || id===settings.planNumber;
const idMatches = (settings:XsollaSettings, info:z.infer<typeof envelope>['settings']) =>
  (!info?.project_id || String(info.project_id)===settings.project) &&
  (!info?.merchant_id || String(info.merchant_id)===settings.merchant);

export async function checkoutUrl(settings:XsollaSettings, input:{product:CityProduct;userId:number;email:string;country:string;reference:string;returnUrl:string}) {
  const { product,userId,email,country,reference,returnUrl } = input;
  const subscriptions = product==='clubhouse';
  const endpoint = subscriptions
    ? `https://api.xsolla.com/merchant/v2/merchants/${settings.merchant}/token`
    : `https://store.xsolla.com/api/v3/project/${settings.project}/admin/payment/token`;
  const user = {id:{value:String(userId)},email:{value:email},country:{value:country,allow_modify:true}};
  const checkout = {return_url:returnUrl,currency:'USD',
    redirect_policy:{redirect_conditions:'successful',delay:0,status_for_manual_redirection:'successful',redirect_button_caption:'Return to TradeCity'}};
  const custom_parameters={tradecity_checkout:reference};
  const body = subscriptions
    ? {user,settings:{...checkout,project_id:Number(settings.project),mode:settings.sandbox ? 'sandbox' : undefined},purchase:{subscription:{plan_id:settings.plan,trial_days:0}},custom_parameters}
    : {user,settings:checkout,sandbox:settings.sandbox || undefined,purchase:{items:[{sku:settings.sku,quantity:1}]},custom_parameters};
  const key = subscriptions && settings.subscriptionKey ? settings.subscriptionKey : settings.apiKey;
  const response = await fetch(endpoint, { method:'POST',redirect:'error',signal:AbortSignal.timeout(10_000),
    headers:{authorization:`Basic ${Buffer.from(`${settings.merchant}:${key}`).toString('base64')}`,'content-type':'application/json'},
    body:JSON.stringify(body) });
  if (!response.ok) throw new Error(`Xsolla checkout returned HTTP ${response.status}`);
  const {token,order_id} = z.object({token:z.string().min(1),order_id:providerId.optional()}).parse(await response.json());
  const url = new URL(settings.sandbox ? 'https://sandbox-secure.xsolla.com/paystation4/' : 'https://secure.xsolla.com/paystation4/');
  url.searchParams.set('token',token);
  return {url:url.href,orderId:order_id};
}

export const xsollaRoutes:Route = (app, deps) => {
  const {sql,now,config} = deps;
  const settings = xsollaSettings(config);
  app.post('/xsolla/checkout', async c => {
    const user = requireUser(c);
    if (!settings) throw new HttpError(503,'checkout_unavailable','Checkout is unavailable.');
    if (!user.email) throw badRequest('verified_email_required','Sign in with an email to check out.');
    const input = z.object({product,adult:z.literal(true),country:z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/)}).parse(await c.req.json());
    await limit(sql,deps,`xsolla-checkout:${user.id}`,15,60*60_000);
    if (input.product==='clubhouse') {
      const [active] = await sql`select 1 from xsolla_payments where user_id=${user.id} and product='clubhouse'
        and paid_through>${now()} and refunded_at is null`;
      if (active) throw new HttpError(409,'already_subscribed','You already have an active Clubhouse.');
    }
    const reference=randomUUID();
    const returnUrl=new URL('/',config.publicOrigin);
    returnUrl.searchParams.set('hosting','1');
    returnUrl.searchParams.set('checkout',reference);
    await sql`insert into xsolla_checkouts(id,user_id,product,created_at) values(${reference},${user.id},${input.product},${now()})`;
    try {
      const {url,orderId}=await checkoutUrl(settings,{product:input.product,userId:user.id,email:user.email,country:input.country,reference,returnUrl:returnUrl.href});
      if (orderId) await sql`update xsolla_checkouts set order_id=${orderId} where id=${reference}`;
      return c.json({url,reference},201);
    } catch (err) {
      deps.log('Xsolla checkout failed',{product:input.product,sandbox:settings.sandbox,error:err instanceof Error && /^Xsolla checkout returned HTTP \d{3}$/.test(err.message) ? err.message : 'Token request failed'});
      throw new HttpError(502,'checkout_failed','Could not open Xsolla checkout.');
    }
  });

  app.post('/webhooks/xsolla',bodyLimit({maxSize:64*1024}),async c => {
    if (!settings) return c.notFound();
    const raw=Buffer.from(await c.req.arrayBuffer());
    const signature=/^Signature ([a-f0-9]{40})$/i.exec(c.req.header('authorization') ?? '')?.[1]?.toLowerCase();
    const expected=createHash('sha1').update(raw).update(settings.secret).digest('hex');
    const error=(code:string,message:string)=>c.json({error:{code,message}},400);
    if (!signature || !sameText(signature,expected)) return error('INVALID_SIGNATURE','Signature mismatch.');
    let body;
    try { body=JSON.parse(raw.toString('utf8')); } catch { return error('INCORRECT_JSON','Invalid JSON.'); }
    const checked=envelope.safeParse(body);
    if (!checked.success || !idMatches(settings,checked.data.settings)) return error('INVALID_PARAMETER','Invalid project or notification.');
    const type=checked.data.notification_type;
    if (type==='user_validation') {
      const id=providerId.safeParse(body.user?.id);
      if (!id.success || Number(id.data)>2147483647) return error('INVALID_USER','User not found.');
      const [user]=await sql`select id from users where id=${Number(id.data)} and email is not null`;
      return user ? c.body(null,204) : error('INVALID_USER','User not found.');
    }
    if (type==='cancel_subscription' || type==='non_renewal_subscription') {
      const result=z.object({user:z.object({id:providerId}),subscription:period}).safeParse(body);
      if (!result.success || !planMatches(settings,result.data.subscription.plan_id) || Number(result.data.user.id)>2147483647) return c.body(null,204);
      const {user,subscription}=result.data;
      await sql`insert into xsolla_subscription_cancellations(subscription_id,canceled_at)
        select ${subscription.subscription_id},${now()} where exists(select 1 from xsolla_payments
          where subscription_id=${subscription.subscription_id} and user_id=${Number(user.id)})
        on conflict do nothing`;
      return c.body(null,204);
    }
    if (!['order_paid','order_canceled','payment','refund'].includes(type)) return c.body(null,204);
    const isOrder=type.startsWith('order_');
    const orderResult=isOrder ? order.safeParse(body) : null;
    const payResult=isOrder ? null : payment.safeParse(body);
    if (!orderResult?.success && !payResult?.success) return error('INVALID_PARAMETER','Payment metadata is missing.');
    const cart=orderResult?.data, bill=payResult?.data ?? cart?.billing;
    if (!idMatches(settings,cart?.billing.settings)) return error('INVALID_PARAMETER','Invalid project.');
    const paid=type==='order_paid' || type==='payment';
    if (!bill) return error('INVALID_PARAMETER','Payment metadata is missing.');
    const expectedMode = settings.sandbox ? 'sandbox' : 'default';
    const expectedDryRun = settings.sandbox ? 1 : undefined;
    if (cart ? cart.order.mode !== expectedMode : bill.transaction.dry_run !== expectedDryRun) return c.body(null,204);
    if (!settings.sandbox && bill.transaction.dry_run === 1) return c.body(null,204);
    const providerUser=cart?.user.external_id ?? payResult?.data?.user.id;
    if (!providerUser || Number(providerUser)>2147483647) return error('INVALID_USER','User not found.');
    const owner=Number(providerUser);
    const subscription=bill.purchase?.subscription;
    if (subscription && !planMatches(settings,subscription.plan_id)) return c.body(null,204);
    if (!subscription && !cart) return c.body(null,204);
    if (!subscription && paid && (cart?.items.length!==1 || cart.items[0].sku!==settings.sku || cart.items[0].quantity!==1 ||
      cart.order.currency!=='USD' || cart.order.currency_type!=='real' || Math.round(100*cart.order.amount)!==399)) {
      return error('INVALID_PARAMETER','Order does not match the Private City pass.');
    }
    if (subscription && paid && (subscription.currency!=='USD' || Math.round(100*(subscription.amount ?? 0))!==999 || !subscription.date_next_charge)) {
      return error('INVALID_PARAMETER','Payment does not match the Clubhouse plan.');
    }
    const reference=z.uuid().safeParse(checked.data.custom_parameters?.tradecity_checkout ?? bill.transaction.external_id);
    const transactionId=bill.transaction.id, orderId=cart?.order.id ?? null;
    const kind=subscription ? 'clubhouse' : 'private-city';
    const matched=await sql.begin(async tx=>{
      // Serialize deliveries with the same buyer, including refunds arriving before their payment.
      const [user]=await tx`select id from users where id=${owner} and email is not null for update`;
      if (!user) return false;
      const [existing]=await tx`select transaction_id,checkout_id,product from xsolla_payments where transaction_id=${transactionId}
        and user_id=${owner}`;
      const [intent]=reference.success ? await tx`select id from xsolla_checkouts where id=${reference.data}
        and user_id=${owner} and product=${kind}` : [];
      const [knownOrder]=orderId && !intent ? await tx`select id from xsolla_checkouts where order_id=${orderId}
        and user_id=${owner} and product=${kind}` : [];
      const [renewal]=subscription ? await tx`select checkout_id from xsolla_payments where subscription_id=${subscription.subscription_id}
        and user_id=${owner} limit 1` : [];
      if (existing && existing.product!==kind) return false;
      const checkoutId=intent?.id ?? knownOrder?.id ?? existing?.checkout_id ?? renewal?.checkout_id;
      if (!checkoutId) return false;
      const at=now();
      const paidThrough=subscription?.date_next_charge ? new Date(subscription.date_next_charge) : null;
      const [record]=await tx`insert into xsolla_payments(transaction_id,order_id,user_id,checkout_id,product,subscription_id,paid_at,paid_through,refunded_at)
        values(${transactionId},${orderId},${owner},${checkoutId},${kind},${subscription?.subscription_id ?? null},
          ${paid ? at : null},${paid ? paidThrough : null},${paid ? null : at})
        on conflict(transaction_id) do update set
          order_id=coalesce(xsolla_payments.order_id,excluded.order_id),
          paid_at=coalesce(xsolla_payments.paid_at,excluded.paid_at),
          paid_through=coalesce(xsolla_payments.paid_through,excluded.paid_through),
          refunded_at=coalesce(xsolla_payments.refunded_at,excluded.refunded_at)
        where xsolla_payments.user_id=excluded.user_id and xsolla_payments.product=excluded.product
        returning transaction_id`;
      return Boolean(record);
    });
    return matched ? c.body(null,204) : error('INVALID_PARAMETER','Payment does not match a TradeCity checkout.');
  });
};
