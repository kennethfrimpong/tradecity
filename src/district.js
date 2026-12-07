import { terraceShopAt, terraceShops } from './terrace-shops.js';
import { courtyard, inCourtyard } from './palm-court-layout.js';
export { courtyard,courtyardBounds,courtyardName,inCourtyard } from './palm-court-layout.js';
import { rideStops } from '../server/ride-stops.mjs';
import { pavementTraders } from './pavement-layout.js';
import { exchange, exchangeShop, exchangeShops, garden, inExchange } from './garden-layout.js';
import { floorShop, insideMall, mallEntrances, mallShops } from './mall-layout.js';
import { businessAt, businessCounter, businesses } from './high-street.js';
import { accraBrands, catalogProducts, waakyeWura } from './accra-brand-catalog.js';
export { businessAt };

const displays=import.meta.glob('./assets/arcade/*.jpg',{eager:true,query:'?url',import:'default'});
export const districtRoad = 'Junction Road';
export const displayPhoto=id=>accraBrands[id] ? null : displays['./assets/arcade/'+id+'.jpg'];
export { insideMall };
export const shops=mallShops.filter(store=>store.level===0);
export const stalls=[
  {id:'produce-mat',name:'Afia’s produce',category:'Pavement produce stall',point:[20.35,33.88],color:'#9a5736',products:[['Garden eggs','Small bowl',8],['Tomatoes','One heap',12],['Fresh peppers','One handful',5]]},
  {id:'cotton-mat',name:'Efe’s cotton prints',category:'Market textiles',point:[28.65,33.88],color:'#655777',products:[['Printed cotton','One yard',32],['Headwrap','One length',26],['Cotton remnant','One piece',12]]},
];
export const waakyeShop = {id:'ama',name:waakyeWura.name,category:waakyeWura.category,color:waakyeWura.color,food:true,street:true,
  point:[.5,-3.9],keywords:'restaurant food egg rice plantain lunch waakyewura',products:catalogProducts(waakyeWura)};
export const waakyeDoorway = { z:2.7, left:-.82, right:1.73 };
export const places = [
  waakyeShop,
  ...mallEntrances,
  ...terraceShops,
  ...mallShops.map(shop=>({...shop,keywords:shop.products.flat().join(' ')+' mall floor level '+shop.level})),
  {id:'momo',name:"Abena's Cash Point",category:'Street services',point:[-7.4,5.5],keywords:'agent mobile money cash'},
  {id:'fanmilk',name:'Frozy ice-cream cart',category:'Ice cream cart',point:[7.75,6.65],keywords:'ice cream cold snacks vendor'},
  ...[...stalls,...pavementTraders].map(s=>({...s,keywords:'market lane stall trader '+s.products.flat().join(' ')})),
  {id:'taxi-rank',name:'Market Lane taxi rank',category:'Transport',point:[23.52,20.24],keywords:'taxi pickup cab transport market lane'},
  {id:'stop',name:'Mall trotro stop',category:'Transport',point:[-8.15,19.95],keywords:'bus tro tro station transport'},
  ...Object.entries(rideStops).map(([id,stop])=>({
    id:'ride-'+id,name:stop.name+' taxi pickup',category:'Transport',location:districtRoad,
    point:[stop.x,stop.walkZ],look:[stop.x,stop.z],arrival:'Wait on the pavement, then board when your taxi arrives.',
    keywords:'gojunction taxi pickup ride',
  })),
  exchange,garden,...exchangeShops,
  ...businesses.map(shop=>({...shop,keywords:`${shop.location ?? 'Junction Road'} high street ${shop.tagline} ${shop.category} ${shop.products.flat().join(' ')}`})),
  ...courtyard.map(store=>({...store,look:[store.x+store.side*2.2,store.z],keywords:'Palm Court '+store.tagline+' '+store.products.flat().join(' ')})),
];
export function currentShop(x,z,height=0) {
  const terrace=terraceShopAt(x,z,height);
  if(terrace)return terrace;
  if(insideMall(x,z))return floorShop(x,z,height);
  if(inExchange(x,z))return exchangeShop(x,z)??null;
  if(inCourtyard(x,z))return courtyard.find(store=>Math.hypot(store.point[0]-x,store.point[1]-z)<1.55);
  if(businessAt(x,z))return businessCounter(x,z);
  const stall=[...stalls,...pavementTraders].find(s=>Math.hypot(s.point[0]-x,s.point[1]-z)<1.75);
  if(stall)return stall;
  return null;
}
