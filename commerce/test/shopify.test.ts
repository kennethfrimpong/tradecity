import {test} from 'node:test';
import assert from 'node:assert/strict';
import {testApp} from './helpers.ts';
import {loadConfig} from '../src/config.ts';

const settings={SHOPIFY_PREVIEW_DOMAIN:'pearl.myshopify.com',SHOPIFY_PREVIEW_VENDOR:'1',
  SHOPIFY_PREVIEW_STOREFRONT_TOKEN:'test-public',SHOPIFY_PREVIEW_COLLECTION:'market'};
const preview={TRADECITY_PREVIEW:'on', PAYSTACK_BASE_URL:'http://standin:8788',
  PAYSTACK_SECRET_KEY:'sk_test_tradecity_preview',...settings};
const base='/api/shops/1/shopify',collection=base+'/collection',checkout=base+'/checkout';
const id='gid://shopify/ProductVariant/42',price={amount:'23.00',currencyCode:'USD'};
const line={id,quantity:1,price};
async function fixture(){
  const t=await testApp(preview);
  await t.sql`insert into vendors(slug,business_name,display_name,status,slot_id)
    values('pearl','Pearl','Pearl','live','produce-mat')`;
  await t.sql`insert into store_settings(vendor_id,accepting_orders) values(1,true)`;
  await t.sql`insert into products(vendor_id,name,price_pesewas) values(1,'test',222)`;
  const item={id,price,availableForSale:true,selectedOptions:[{name:'Size',value:'M'}],
    image:{url:'https://cdn.shopify.com/image.jpg'}};
  const product={title:'Shirt',description:'Cotton',requiresSellingPlan:false,
    variants:{pageInfo:{hasNextPage:false},nodes:[item]}};
  const cart={checkoutUrl:'https://pearl.myshopify.com/checkouts/test',cost:{subtotalAmount:price},
    lines:{nodes:[{merchandise:{id},quantity:1}]}};
  const requests:{url:string,headers:Headers,query:string,variables:unknown}[]=[];
  t.deps.shopifyFetch=async(url,opts)=>{
    const {query,variables}=JSON.parse(String(opts?.body));
    requests.push({url:String(url),headers:new Headers(opts?.headers),query,variables});
    return Response.json({data:query.startsWith('mutation')?{cartCreate:{userErrors:[],warnings:[],cart}}:
      {collection:{title:'Market',products:{pageInfo:{hasNextPage:false},nodes:[product,{...product,requiresSellingPlan:true}]}}}});
  };
  return {t,p:t.person(),requests,item,product,cart};
}
test('Shopify routes are opt-in and restricted to a development preview',async()=>{
  const env={KEY_ENCRYPTION_KEY:Buffer.alloc(32,7).toString('base64'),...preview};
  assert.throws(()=>loadConfig({...env,TRADECITY_PREVIEW:'off'}),/Shopify/);
  assert.throws(()=>loadConfig({...env,SHOPIFY_PREVIEW_DOMAIN:'wrong.example.com'}),/Shopify/);
  const t=await testApp();
  try{assert.equal((await t.person().get(collection)).status,404);}finally{await t.close();}
});
test('Shopify shows only a selected collection and validates the cart before handoff',async()=>{
  const {t,p,requests,cart}=await fixture();
  try{
    assert.equal((await p.get('/api/stores')).body.stores[0].shopify,true);
    const result=await p.get(collection);
    assert.equal(result.status,200,JSON.stringify(t.logs));
    assert.equal(result.body.products.length,1);
    assert.equal(result.body.products[0].variants[0].image,'https://cdn.shopify.com/image.jpg');
    assert.ok(!JSON.stringify(result.body).includes('test-public'));
    await p.get(collection);
    assert.equal(requests.length,1);
    assert.deepEqual(requests[0].variables,{handle:'market'});
    assert.equal(requests[0].url,'https://pearl.myshopify.com/api/2026-10/graphql.json');
    assert.equal(requests[0].headers.get('X-Shopify-Storefront-Access-Token'),'test-public');
    const order=await p.post(checkout,{lines:[line]});
    assert.equal(order.status,200,JSON.stringify(order.body));
    assert.deepEqual(order.body,{checkoutUrl:cart.checkoutUrl,subtotal:price});
    assert.deepEqual(requests[2].variables,{lines:[{merchandiseId:id,quantity:1}]});
    assert.equal((await t.sql`select id from orders`).length,0);
    cart.checkoutUrl='https://wrong.example.com/test';
    assert.equal((await p.post(checkout,{lines:[line]})).status,502);
    cart.lines.nodes[0].quantity=2;
    assert.equal((await p.post(checkout,{lines:[line]})).status,409);
  }finally{await t.close();}
});
test('Shopify rechecks prices, eligibility, availability and order switches on each attempt',async()=>{
  const {t,p,item,requests,product}=await fixture();
  try{
    item.image.url='https://other.example.org/track';
    assert.equal((await p.get(collection)).body.products[0].variants[0].image,null);
    const submit=async(lines=[line])=>(await p.post(checkout,{lines})).status;
    assert.equal(await submit([line,line]),409);
    assert.equal(await submit([{...line,quantity:0}]),400);
    assert.equal(await submit([{...line,id:id+'5'}]),409);
    item.price={...price,amount:'32.00'};
    assert.equal(await submit(),409);
    item.price=price;
    item.availableForSale=false;
    assert.equal(await submit(),409);
    product.variants.pageInfo.hasNextPage=true;
    assert.equal(await submit(),422);
    assert.ok(requests.every(r=>!r.query.startsWith('mutation')));
    await t.sql`update app_features set enabled=false where key='ordering'`;
    assert.equal(await submit(),409);
    await t.sql`update app_features set enabled=true where key='ordering'`;
    await t.sql`update store_settings set accepting_orders=false`;
    assert.equal(await submit(),409);
    await t.sql`update vendors set status='paused'`;
    assert.equal((await p.get(collection)).status,404);
    assert.equal(await submit(),404);
  }finally{await t.close();}
});
test('regional store selection also applies to cached collections and checkout',async()=>{
  const {t,p,requests}=await fixture();
  try{
    const page=await p.get(collection);
    assert.match(page.headers.get('cache-control')??'',/no-store/);
    await t.sql`update vendors set slot_id=null,market_country='GH',market_slot='produce-mat'`;
    const gh={'x-tradecity-country':'GH'};
    assert.equal((await p.call('GET',collection,undefined,gh)).status,200);
    assert.equal((await p.get(collection)).status,404);
    assert.equal((await p.post(checkout,{lines:[line]},{'x-tradecity-country':'NG'})).status,404);
    assert.equal(requests.length,1);
  }finally{await t.close();}
});
