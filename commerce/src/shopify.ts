// Optional, one development store. No client-supplied hosts, GraphQL or payment data.
import {createHmac} from 'node:crypto';
import {z} from 'zod';
import {bodyLimit} from 'hono/body-limit';
import type {Route} from './app.ts';
import {clientIp,limit} from './auth.ts';
import {adCountry} from './ad-placements.ts';
import {storeViews} from './catalogue.ts';
import {conflict,HttpError,notFound} from './lib/errors.ts';

const money=z.object({amount:z.string().regex(/^\d{1,10}(\.\d{1,6})?$/),currencyCode:z.string().regex(/^[A-Z]{3}$/)});
const variantId=z.string().regex(/^gid:\/\/shopify\/ProductVariant\/\d+$/);
const variant=z.object({
  id:variantId,availableForSale:z.boolean(),price:money,
  selectedOptions:z.array(z.object({name:z.string(),value:z.string()})),
  image:z.object({url:z.string()}).nullable()
});
const products=z.object({collection:z.object({title:z.string(),products:z.object({
  pageInfo:z.object({hasNextPage:z.boolean()}),
  nodes:z.array(z.object({title:z.string(),description:z.string(),requiresSellingPlan:z.boolean(),
    variants:z.object({nodes:z.array(variant),pageInfo:z.object({hasNextPage:z.boolean()})})}))
})})});
const input=z.object({lines:z.array(z.object({id:variantId,quantity:z.number().int().min(1).max(20),price:money})).min(1).max(20)});
const created=z.object({cartCreate:z.object({
  userErrors:z.array(z.unknown()),warnings:z.array(z.unknown()),
  cart:z.object({checkoutUrl:z.string().url(),cost:z.object({subtotalAmount:money}),
    lines:z.object({nodes:z.array(z.object({quantity:z.number(),merchandise:z.object({id:variantId})}))})
  }).nullable()
})});
const query=`query TradeCityProducts($handle:String!){
 collection(handle:$handle){ title products(first:20){pageInfo{hasNextPage} nodes{
   title description requiresSellingPlan variants(first:30){ pageInfo{hasNextPage} nodes{
     id availableForSale price{amount currencyCode} selectedOptions{name value}
     image{url(transform:{maxWidth:640})}
   }}
 }}}
}`;
const mutation=`mutation TradeCityCheckout($lines:[CartLineInput!]!){
 cartCreate(input:{lines:$lines}){ userErrors{message} warnings{message}
   cart{checkoutUrl cost{subtotalAmount{amount currencyCode}}
     lines(first:21){nodes{quantity merchandise{... on ProductVariant{id}}}}
   }
 }
}`;
const unavailable=()=>new HttpError(502,'shopify_unavailable','The merchant collection is unavailable. Please try again.');
const stale=()=>conflict('cart_changed','Availability or pricing changed. Refresh this collection before continuing.');

export const shopifyRoutes:Route=(app,deps)=>{
  const configured=deps.config.shopify;
  if(!deps.config.preview||!configured)return;
  const shop=configured;
  const base='/shops/'+shop.vendor+'/shopify';
  const request=async(document:string,variables:object)=>{
    try{
      const res=await (deps.shopifyFetch??fetch)('https://'+shop.domain+'/api/2026-10/graphql.json',{
        method:'POST',redirect:'error',signal:AbortSignal.timeout(9000),
        headers:{'Content-Type':'application/json','X-Shopify-Storefront-Access-Token':shop.token},
        body:JSON.stringify({query:document,variables})
      });
      if(!res.ok)throw unavailable();
      const json=await res.json() as {data?:unknown;errors?:unknown[]};
      if(json.errors?.length||!json.data)throw unavailable();
      return json.data;
    }catch{throw unavailable();}
  };
  async function read(){
    const result=products.safeParse(await request(query,{handle:shop.collection}));
    if(!result.success)throw unavailable();
    const {collection}=result.data;
    if(collection.products.pageInfo.hasNextPage||collection.products.nodes.some(p=>p.variants.pageInfo.hasNextPage))
      throw new HttpError(422,'oversize','The merchant must select a smaller pilot collection.');
    return {title:collection.title,products:collection.products.nodes.filter(p=>!p.requiresSellingPlan).map(p=>({
      title:p.title,description:p.description.slice(0,600),
      variants:p.variants.nodes.map(v=>{
        let image=null;
        if(v.image&&URL.canParse(v.image.url)){
          const url=new URL(v.image.url);
          if(url.origin==='https://cdn.shopify.com'&&!url.username&&!url.password)image=url.href;
        }
        return {...v,image};
      })
    })).filter(p=>p.variants.length)};
  }
  let cache:ReturnType<typeof read>|undefined,expires=0;
  app.use(base+'/*',async(c,next)=>{
    c.header('Cache-Control','private, no-store');
    const [store]=await storeViews(deps.sql,deps.now(),{country:adCountry(c.req.header('x-tradecity-country')),vendorId:shop.vendor,live:true});
    if(!store||!store.slot||['ama','skin-gourmet'].includes(store.slot))throw notFound();
    if(c.req.method==='POST'){
      const [flag]=await deps.sql`select enabled from app_features where key='ordering'`;
      if(!flag?.enabled||!store.open||!store.acceptingOrders)throw conflict('closed','The shop is not taking orders.');
    }
    await next();
  });
  app.get(base+'/collection',async c=>{
    if(!cache||+deps.now()>=expires){
      expires=+deps.now()+30000;
      const load=read().catch(err=>{if(cache===load)cache=undefined;throw err;});
      cache=load;
    }
    return c.json(await cache);
  });
  app.post(base+'/checkout',bodyLimit({maxSize:8192}),async c=>{
    const visitor=createHmac('sha256',deps.config.keyEncryptionKey).update(clientIp(c)).digest('hex');
    await limit(deps.sql,deps,'shopify:'+visitor,12,60000);
    const {lines}=input.parse(await c.req.json().catch(()=>null));
    const wanted=new Map(lines.map(row=>[row.id,row.quantity]));
    if(wanted.size!==lines.length)throw stale();
    cache=undefined;
    const inventory=(await read()).products.flatMap(p=>p.variants);
    const items=lines.map(line=>{
      const v=inventory.find(v=>v.id===line.id);
      if(!v?.availableForSale||v.price.currencyCode!==line.price.currencyCode||v.price.amount!==line.price.amount)throw stale();
      return {merchandiseId:v.id,quantity:line.quantity};
    });
    const result=created.safeParse(await request(mutation,{lines:items}));
    if(!result.success)throw unavailable();
    const {cart,userErrors,warnings}=result.data.cartCreate;
    if(!cart||userErrors.length||warnings.length)throw stale();
    for(const line of cart.lines.nodes){
      if(wanted.get(line.merchandise.id)!==line.quantity)throw stale();
      wanted.delete(line.merchandise.id);
    }
    if(wanted.size)throw stale();
    const url=new URL(cart.checkoutUrl);
    if(url.protocol!=='https:'||url.username||url.password||url.port||
      ![shop.domain,shop.checkoutHost].includes(url.hostname))throw unavailable();
    return c.json({checkoutUrl:url.href,subtotal:cart.cost.subtotalAmount});
  });
};
