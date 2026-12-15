import {nkutoHaven} from './accra-brand-catalog.js';

// Each bay has a permanent product id. Reordering the catalogue cannot move a
// price or a sold-out flag onto another bottle.
const stock=new Map(nkutoHaven.catalog.map(p=>[p.id,p]));
export const bays=[
  ['nkuto-balance-350g','Balance','jar',1],
  ['nkuto-glo-350g','Glo','jar',2],
  ['big-jar-500g','Whipped shea','jar',0],
  ['nkuto-haven-sweet-almond-vitamin-e','Sweet almond','jar',3],
  ['nkuto-tea-tree-and-honey-350g','Tea tree','jar',4],
  ['nkuto-haven-oil-blends','Oil blends','dropper',0],
  ['nkuto-haven-luxe-shimmer','Shimmer','dropper',1],
  ['nkuto-haven-lip-therapy-set','Lip therapy','lip',0],
  ['nkuto-haven-mini-box','Mini box','gift',1],
  ['nkuto-haven-box','Gift box','gift',0],
].map(([id,title,form,index],i)=>{
  const side=i<5?-1:1;
  return {id,title,form,index,side,product:stock.get(id),x:side*5.76,z:5.6-(i%5)*2.8};
}).filter(b=>b.product);
export function createBag(initial=bays){
  const entries=new Map(initial.map(b=>[b.id,b]));
  const cart=new Map();
  return {
    replace(list){
      const next=new Set(list.map(b=>b.id));
      for(const [id,b] of entries)if(!next.has(id))entries.set(id,{...b,product:{...b.product,unavailable:true,status:'Unavailable'}});
      for(const b of list)entries.set(b.id,b);
    },
    lines:()=>[...cart].map(([id,qty])=>({...entries.get(id),qty})),
    change(id,delta){
      const product=entries.get(id)?.product;
      if(!product||(delta>0&&(product.unavailable||(!cart.has(id)&&cart.size>=10)))||!Number.isFinite(product.price)||!Number.isSafeInteger(delta))return;
      const qty=Math.min(20,(cart.get(id)||0)+delta);
      if(qty>0)cart.set(id,qty);else cart.delete(id);
    },
    count:(id)=>id?cart.get(id)||0:[...cart.values()].reduce((a,b)=>a+b,0),
    total:()=>[...cart].reduce((sum,[id,n])=>sum+entries.get(id).product.price*n,0),
  };
}

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// Keep the aisle around the planted island, back counter and corner planters clear.
export function constrain(pos,margin=0){
  pos.x=clamp(pos.x,-5.08+margin,5.08-margin);
  pos.z=clamp(pos.z,-6.34+margin,7.72-margin);
  const rx=1.77+margin,rz=2.83+margin;
  const d=Math.hypot(pos.x/rx,pos.z/rz);
  if(d<1){
    if(!d)pos.x=rx;
    else{pos.x/=d;pos.z/=d;}
  }
  return pos;
}

// Visible waypoints around the oval island. The same path is used
// by the guide and by visitors who tap an opposite shelf.
export function waypoint(from,to,margin=0){
  const rx=1.76+margin,rz=2.82+margin;
  const dx=(to.x-from.x)/rx,dz=(to.z-from.z)/rz;
  const u=clamp(-(from.x/rx*dx+from.z/rz*dz)/(dx*dx+dz*dz||1),0,1);
  if(Math.hypot(from.x/rx+u*dx,from.z/rz+u*dz)>=1)return to;
  const start=Math.atan2(from.z/rz,from.x/rx),end=Math.atan2(to.z/rz,to.x/rx);
  const dir=Math.atan2(Math.sin(end-start),Math.cos(end-start))<0?-1:1;
  const angle=start+dir*.36;
  return {x:1.12*rx*Math.cos(angle),z:1.12*rz*Math.sin(angle)};
}
