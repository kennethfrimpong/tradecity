import {waakyeWura} from './accra-brand-catalog.js';

// Shared by the scene, room worker and invite links. The window seat at table 3
// belongs to Esi, the restaurant regular.
export const tables=[[-3.35,.58],[-3.38,-2.25],[3.57,.64],[3.7,-2.1]].map(([x,z],i)=>({
  number:i+1,x,z,side:Math.sign(x),name:i%2?'Alcove':'Window',
}));
export const places=tables.flatMap(table=>[-1,1].map(s=>({
  table,s,x:table.x,y:0,z:table.z+s*.76,facing:s>0?0:Math.PI,label:'dining chair',
  place:(table.number-1)*2+Number(s>0),resident:table.number===3&&s>0,
})));
export const menu=waakyeWura.catalog;
export const water=menu.findIndex(p=>p.name==='Water');
export const bites=4;
export const biteDuration=1980;
export function checkFor(item,drink=false){
  if(!Number.isInteger(item)||typeof drink!=='boolean'||(item===water&&drink))return null;
  const lines=(drink?[item,water]:[item]).map(i=>menu[i]);
  if(lines.some(p=>!p||p.unavailable||!Number.isFinite(p.price)||p.sourceOnly))return null;
  return {item,drink,lines,total:lines.reduce((sum,p)=>sum+p.price,0)};
}
export function serviceTimes(place,ordered,previousEnd=0){
  const duration=1750+Math.abs(place.table.z+4.1)*760;
  const pick=Math.max(ordered+2700,previousEnd);
  const served=pick+duration+1980;
  return {pick,served,end:served+duration+1050};
}
export const done=order=>order.item===water?order.sips>=2:order.bites>=bites&&(!order.drink||order.sips>=2);
export function canClear(order,now){
  return done(order)&&now>=order.served&&now>=order.actionAt+biteDuration;
}
export function mealStage(order,now){
  if(!order)return 'menu';
  if(now<order.pick+900)return 'kitchen';
  if(now<order.served)return 'service';
  if(canClear(order,now))return 'finished';
  return 'served';
}
export function tableEntry(seat){
  const p=Number.isInteger(seat)&&places[seat];
  if(!p||p.resident)return;
  return {x:p.x-p.table.side*.99,z:p.z,y:0,yaw:p.table.side*Math.PI/2,pitch:.29};
}
