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
export const courtyardName = 'Palm Court';
export const courtyardBounds = { left: 14.2, right: 36.9, front: 40.82, back: 65.8 };
export const courtyard = [
  { id:'kojo-grill',name:'Kojo’s Grill', sign:'KOJO’S GRILL', tagline:'TILAPIA • BANKU • KELEWELE', category:'Grill & takeaway', food:true, x:19.0,z:47.2,span:6.6,side:1,point:[22.6,47.2],color:'#7b3626',products:[['Grilled tilapia & banku','One plate',52],['Kelewele','One bowl',16],['Sobolo','Chilled bottle',9]] },
  { id:'naa-kitchen',name:'Naa’s Kitchen', sign:'Naa’s Kitchen', tagline:'RICE • STEW • RED RED', category:'Chop bar', food:true, x:32.1,z:49.3,span:7.0,side:-1,point:[28.5,49.3],color:'#375d48',products:[['Red red & plantain','One plate',28],['Jollof with chicken','One plate',38],['Fresh pineapple juice','Chilled cup',12]] },
  { id:'abla-tailor',name:'Abla’s Alterations', sign:'ABLA’S ALTERATIONS', tagline:'HEMS • ZIPS • FITTINGS', category:'Tailoring service', x:19.0,z:55.8,span:6.2,side:1,point:[22.6,55.8],color:'#6e4b69',products:[['Hem a trouser','One garment',20],['Replace a zip','One garment',24],['Adjust a waist','One fitting',30]] },
  { id:'cedi-barber',name:'Cedi Barber Shop', sign:'CEDI BARBER SHOP', tagline:'FADES • LINEUPS • BEARDS', category:'Barber & grooming', x:32.1,z:58.8,span:6.4,side:-1,point:[28.5,58.8],color:'#2d586a',products:[['Low fade','One appointment',30],['Lineup','One appointment',18],['Beard trim','One appointment',15]] },
  { id:'kofi-repairs',name:'Kofi’s Phone Repair', sign:'KOFI’S PHONE REPAIR', tagline:'SCREENS • CHARGERS • CHECKS', category:'Electronics repair', x:19.0,z:62.5,span:5.3,side:1,point:[22.6,62.5],color:'#775b35',products:[['Battery diagnosis','One device check',25],['Screen protector','Fitted',20],['Charging port clean','One device',28]] },
];
export const inCourtyard = (x,z) => x>courtyardBounds.left && x<courtyardBounds.right && z>=courtyardBounds.front && z<courtyardBounds.back;
export const waakyeShop = {id:'ama',name:waakyeWura.name,category:waakyeWura.category,food:true,street:true,
  point:[.5,-3.9],keywords:'restaurant food egg rice plantain lunch waakyewura',products:catalogProducts(waakyeWura)};
export const places = [
  waakyeShop,
  ...mallEntrances,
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
  if(insideMall(x,z))return floorShop(x,z,height);
  if(inExchange(x,z))return exchangeShop(x,z)??null;
  if(inCourtyard(x,z))return courtyard.find(store=>Math.hypot(store.point[0]-x,store.point[1]-z)<1.55);
  if(businessAt(x,z))return businessCounter(x,z);
  const stall=[...stalls,...pavementTraders].find(s=>Math.hypot(s.point[0]-x,s.point[1]-z)<1.75);
  if(stall)return stall;
  return null;
}
