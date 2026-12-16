// No address, phone or merchant payment credentials are stored in TradeCity.
import {connectedShop,wooRequest,merchantCurrency} from './woo.ts';
import {request} from 'node:https';
import {createHmac} from 'node:crypto';
import {bodyLimit} from 'hono/body-limit';
import {z} from 'zod';
import type {Route} from './app.ts';
import {accountEmail,clientIp,limit,requireUser} from './auth.ts';
import {badRequest,conflict,forbidden,HttpError} from './lib/errors.ts';

// Both services run on onerun. Pin the connection to its private reverse proxy,
// retaining SNI, host and certificate verification for nkutohaven.com.
function localMerchant(body:string,headers:Record<string,string>):Promise<Response>{
  return new Promise((resolve,reject)=>{
    const req=request({hostname:'10.0.16.1',servername:'nkutohaven.com',path:'/wp-json/tc-haven/v1/checkout',
      headers:{...headers,host:'nkutohaven.com'},method:'POST',agent:false,rejectUnauthorized:true,
      signal:AbortSignal.timeout(35000)},res=>{
        let text='';
        res.setEncoding('utf8');
        res.on('data',chunk=>{text+=chunk;if(text.length>32768)res.destroy(new Error('Invalid merchant response'));});
        res.on('error',reject);
        res.on('end',()=>resolve(new Response(text,{status:res.statusCode||503})));
      });
    req.on('error',reject);
    req.end(body);
  });
}

const legacySku=z.enum(['big-jar-500g','nkuto-balance-350g','nkuto-glo-350g','nkuto-tea-tree-and-honey-350g',
  'nkuto-haven-sweet-almond-vitamin-e','nkuto-haven-oil-blends','nkuto-haven-luxe-shimmer',
  'nkuto-haven-lip-therapy-set','nkuto-haven-mini-box','nkuto-haven-box']);
const sku=z.union([legacySku,z.string().regex(/^wc-[1-9]\d{0,9}$/)]);
const region=z.enum(['AA','AH','AF','BA','BO','BE','CP','EP','NE','NP','OT','SV','UE','UW','TV','WP','WN']);
const field=(max:number)=>z.string().trim().min(1).max(max).regex(/^[^<>\p{Cc}]+$/u);
const money=z.number().int().nonnegative().max(1000000000000);
const line=z.object({sku,qty:z.number().int().min(1).max(20)}).strict();
const cart=z.object({lines:z.array(line).min(1).max(10).refine(a=>new Set(a.map(l=>l.sku)).size===a.length),
  destination:z.discriminatedUnion('type',[
    z.object({type:z.literal('pickup')}).strict(),
    z.object({type:z.literal('delivery'),country:z.string().regex(/^[A-Z]{2}$/).optional(),
      region:field(80).or(z.literal('')).optional(),postcode:field(24).optional(),city:field(80),address:field(180)}).strict()
  ])}).strict();
const method=z.enum(['paystack','cod','bacs','cheque']);
const rate=z.string().max(180).regex(/^[a-zA-Z0-9_-][a-zA-Z0-9_:.%-]*$/);
const checkout=cart.extend({account:z.number().int().positive(),first:field(50),last:field(50),currency:merchantCurrency.optional(),phone:z.string().regex(/^(?:0[235]\d{8}|\+[1-9]\d{6,14})$/),
  attempt:z.string().uuid(),rate,method,total:money,quote:z.string().regex(/^[0-9a-f]{64}$/)}).strict();
const receipt=z.object({order:z.number().int().positive(),currency:merchantCurrency,total:money,method,
  state:z.enum(['pending','on-hold','processing','completed']),accessCode:z.string().regex(/^[a-zA-Z0-9._=-]{6,160}$/).optional()});
const quote=z.object({currency:merchantCurrency,quote:z.string().regex(/^[0-9a-f]{64}$/),
  items:z.array(line.extend({price:money,eta:z.string().max(200).optional()})),shipping:money,serviceFee:money,total:money,rate,service:field(200).optional(),methods:z.array(method).min(1)});
const down=()=>new HttpError(503,'checkout_unavailable','We couldn’t reach the store. Your bag is saved for this visit.');
const failure:Record<string,string>={
  unavailable:'One or more items are unavailable. Check your bag.',
  shipping:'This address has no eligible shipping or payment method. Try another location.',
  changed:'Your total or availability changed. Review the bag again.',
  closed:'This payment is closed. Check your email or contact the store if you were charged.',
  missing:'The store has no record of this attempt yet.',
  payment_unavailable:'Paystack could not start. Review your bag and try again.',
  pending:'Your order is being checked. Retry this same order to check its status.',
};
export const nkutoRoutes:Route=(app,deps)=>{
  const {nkuto}=deps.config;
  app.get('/nkuto/availability',async c=>{
    const blocked=await deps.sql`select 1 from woo_connections w where w.bridge and (w.isolated or exists(select 1 from woo_retired where version=w.release_version))`;
    return c.json({available:!!nkuto&&!blocked.length,sandbox:nkuto?.sandbox??false});
  });
  app.use('/nkuto/*',bodyLimit({maxSize:6000}));
  app.get('/shops/woo/:slot/availability',async c=>c.json({available:!!await connectedShop(deps,c.req.param('slot')),sandbox:false}));
  for(const prefix of ['/nkuto/','/shops/woo/:slot/'])
  for(const action of ['quote','order','status'] as const)app.post(prefix+action,async c=>{
    const legacy=prefix==='/nkuto/';
    const slot=legacy?'skin-gourmet':c.req.param('slot')!;
    const live=await connectedShop(deps,slot);
    const nkuto=live??(legacy?deps.config.nkuto:null);
    if(!nkuto)throw down();
    const user=requireUser(c),email=accountEmail(deps.config,user);
    if(!email)throw forbidden('Verify your email to order from this store.');
    const raw=await c.req.json().catch(()=>null);
    const status=action==='status'?z.object({attempt:z.string().uuid()}).strict().parse(raw):null;
    const order=action==='order'?checkout.parse(raw):null;
    if(order&&order.account!==user.id)throw conflict('account_changed','Your account changed. Review the order again.');
    if(order&&(order.method==='cheque')!==nkuto.sandbox)throw badRequest('invalid','Choose an available payment method.');
    const {account:_,...input}=order??{account:user.id,...(status??cart.parse(raw))};
    const currency=live?.row.currency??'GHS';
    if(order&&(order.currency??'GHS')!==currency)throw conflict('changed',failure.changed);
    if('lines' in input){
      const d=input.destination;
      if(d.type==='delivery'&&(d.country??'GH')==='GH')region.parse(d.region);
      if(!live?.row.international){
        if(!live)for(const l of input.lines)legacySku.parse(l.sku);
        if(d.type==='delivery'&&(d.country||d.postcode))throw conflict('shipping',failure.shipping);
      }
      if(order?.phone.startsWith('0')&&d.type==='delivery'&&(d.country??'GH')!=='GH')throw badRequest('invalid','Include your calling code.');
    }
    await limit(deps.sql,deps,'nkuto-ip:'+clientIp(c),180,3600000);
    await limit(deps.sql,deps,'nkuto-'+action+':'+user.id,order?10:status?90:40,3600000);
    const sign=(value:string)=>createHmac('sha256',nkuto.secret).update(value).digest('hex');
    const attempt=order?.attempt??status?.attempt;
    const ref=attempt?sign('order/'+user.id+'/'+attempt):null;
    if(ref&&live&&order){
      // Snapshot the agreed rate before dispatch. Never retain the address or customer identity.
      await deps.sql`insert into woo_sales(slot,attempt,placed,currency,method,gross,bps)
        select slot,${ref},${deps.now()},${currency},${order.method},${order.total},commission_bps from woo_connections
        where slot=${slot} on conflict(slot,attempt) do nothing`;
    }
    const body=JSON.stringify({action,...input,...(order?{email}:{}),...(ref?{attempt:ref}:{})});
    const timestamp=String(Math.floor(Date.now()/1000));
    let response,data;
    try{
      const headers={'content-type':'application/json','x-tc-time':timestamp,'x-tc-signature':sign(timestamp+'.'+body)};
      response='row' in nkuto?await wooRequest(deps,nkuto.row,body,headers):nkuto.privateOrigin?await localMerchant(body,headers):
        await (deps.nkutoFetch??fetch)(nkuto.url,{method:'POST',redirect:'error',headers,body,signal:AbortSignal.timeout(35000)});
      data=await response.json() as Record<string,unknown>;
    }catch{throw down();}
    if(!data||typeof data!=='object')throw down();
    if(!response.ok){
      const key=String(data.code);
      if(Object.hasOwn(failure,key))throw conflict(key,failure[key]);
      throw down();
    }
    c.header('Cache-Control','private, no-store');
    if(order||status){
      const result=receipt.safeParse(data);
      if(!result.success)throw down();
      const r=result.data;
      if(r.currency!==currency)throw down();
      if(order&&(r.total!==order.total||r.method!==order.method))throw down();
      if((r.method==='cheque')!==nkuto.sandbox || (r.method==='paystack'&&r.state==='on-hold') ||
        (r.state==='pending'&&(r.method!=='paystack'||!r.accessCode)) || (r.state!=='pending'&&r.accessCode))throw down();
      if(ref&&live){
        await deps.sql`update woo_sales set merchant_order=${r.order},state='pending',checked=null
          where slot=${slot} and attempt=${ref} and state='submitted' and currency=${r.currency} and gross=${r.total} and method=${r.method}`;
        await deps.sql`update woo_connections set due=${deps.now()} where slot=${slot} and due>${deps.now()}`;
      }
      return c.json(r);
    }
    const result=quote.safeParse(data);
    if(!result.success||!("lines" in input))throw down();
    const q=result.data;
    if(q.currency!==currency||q.items.length!==input.lines.length||q.items.some((v,i)=>v.sku!==input.lines[i].sku||v.qty!==input.lines[i].qty)
      ||q.total!==q.shipping+q.serviceFee+q.items.reduce((sum,v)=>sum+v.price*v.qty,0)
      ||q.rate.startsWith('local_pickup:')!==(input.destination.type==='pickup')
      ||q.methods.some(m=>(m==='cheque')!==nkuto.sandbox))throw down();
    return c.json(q);
  });
};
