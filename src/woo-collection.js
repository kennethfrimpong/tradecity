import {unitScale} from './woo-money.js';
import {api} from './business/kit.js';
import {bays,createBag} from './nkuto-floor.js';

const fixed=new Map(bays.map(b=>[b.id,b]));
const stores=new Map();
const haven='skin-gourmet';
export function collectionFor(slot){
  if(!stores.has(slot)){
    const original=slot===haven?bays:[];
    const bag=createBag(original);
    const store={currency:'GHS',slot,bag,items:original,original:slot===haven,name:slot===haven?'Nkuto Haven':'Shop',
      path:slot===haven?'/nkuto':'/shops/woo/'+slot,
      key:slot===haven?'haven.payment.':'woo.'+slot+'.payment.',
      pickup:slot===haven?'No. 22, 2nd Lafa Street, Awoshie, Accra · Daily, 6–8 pm':'',
      last:0,loaded:false,checkoutReady:false,stamp:'',pending:null};
    stores.set(slot,store);
  }
  return stores.get(slot);
}
export function mergeCollection(store,data){
  const currency=data.currency||'GHS';
  const scale=unitScale(currency);
  const list=data.products.map(row=>{
    const old=store.original&&fixed.get(row.sku);
    const title=old?.title||row.name;
    const product={id:row.sku,name:row.name+(row.specs&&!old?' · '+row.specs:''),price:row.price/scale,
      unit:old?.product.unit||row.specs,description:row.description,unavailable:data.stale||row.state==='out',
      status:data.stale?'Checking stock':row.state==='out'?'Sold out':row.state==='low'?'Low stock':
        row.state==='backorder'?'Backorder · '+row.eta:'',
      images:old?.product.images?.length?old.product.images:row.images};
    if(old)Object.assign(old.product,product);
    return {id:row.sku,title,form:old?.form||row.form,bespoke:!!old,product,shelf:row.shelf};
  });
  if(store.original)for(const b of bays)if(!list.some(item=>item.id===b.id)){
    b.product.unavailable=true;b.product.status='Unavailable';
  }
  list.sort((a,b)=>(a.shelf||11)-(b.shelf||11));
  store.bag.replace(list);
  Object.assign(store,{currency,checkoutReady:data.checkoutReady!==false,rows:data.products,generation:data.generation,total:data.total??list.length,items:list,name:data.name,pickup:data.pickup,loaded:true,stamp:data.synced+'|'+data.stale});
}
async function extend(store,data,target){
  while(data.products.length<Math.min(target,data.total)){
    const offset=data.products.length;
    const page=await api('/shops/woo/'+store.slot+'/catalog?offset='+offset+'&generation='+encodeURIComponent(data.generation),
      {signal:AbortSignal.timeout(8000)});
    if(page.generation!==data.generation||!page.products.length||page.currency!==data.currency)throw new Error('Collection changed. Try again.');
    data.products.push(...page.products);
  }
  return data;
}
export async function loadMore(store){
  if(store.pending)await store.pending;
  if(store.items.length>=store.total)return;
  const data={currency:store.currency,checkoutReady:store.checkoutReady,name:store.name,pickup:store.pickup,generation:store.generation,total:store.total,
    products:[...store.rows],synced:store.stamp.split('|')[0],stale:store.stamp.endsWith('|true')};
  store.pending=extend(store,data,data.products.length+1).then(d=>mergeCollection(store,d)).finally(()=>{store.pending=null;});
  return store.pending;
}
export async function refreshCollection(store,art){
  if(store.pending)return store.pending;
  if(store.loaded&&Date.now()-store.last<10000)return;
  store.last=Date.now();
  store.pending=api('/shops/woo/'+store.slot+'/catalog',{signal:AbortSignal.timeout(5000)}).then(async data=>{
    if(store.stamp!==data.synced+'|'+data.stale||store.checkoutReady!==(data.checkoutReady!==false)||store.generation!==data.generation)mergeCollection(store,await extend(store,data,store.items.length));
    if(store.original)art?.refreshPrices?.();
  }).catch(()=>{
    // Never discard a bag when a connection drops. Woo checks again at quote and submit.
    if(!store.original&&!store.loaded)throw new Error('Store temporarily unavailable');
    if(!store.loaded||!(Date.now()-Date.parse(store.stamp.split('|')[0])<=900000)){
      store.checkoutReady=false;
      store.stamp=store.stamp.split('|')[0]+'|true';
      for(const b of store.items){b.product.unavailable=true;b.product.status='Checking stock';}
      store.items=store.items.slice();
      if(store.original)art?.refreshPrices?.();
    }
  }).finally(()=>{store.pending=null;});
  return store.pending;
}
