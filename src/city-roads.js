import {marketWalk} from './market-walk.js';
// Shared layout for the city map, vehicle lanes and the walking graph.
// The boulevard is the southern boundary of the older park and retail strip.
export const commerceRoads=[
  [83.6,7.55,137,19.05],[89.5,19.05,98.5,194],[124,19.05,133,194],
  [89.5,194,98.5,206],[124,194,133,288],[124,-7.5,133,7.55],
  [83.6,45.7,128.5,53.7],[83.6,81,128.5,87.5],[79.96,96.85,94,102.4],
  [94,139,128.5,147],[81,184,128.5,192],
  [30,299.6,43.3,306.3],[116.5,288,122,303],
  [-148,206,-141,229],[41,206,47.5,224],
  [-96,7.55,-64.3,19.05],
];
export const driveways=[[74.5,183.08,83,188.95],[94,106.7,101,113.3],[94,27,101,31.7],[-145,220,-140,226]];
export const cityCrossings=[-76,109];
export const southRoads=[[-163,201.5,137,210.5],[25.5,206,34.5,414],[30,283.5,208,292.5]];
// Outbound direction and width. The last section disappears into rising terrain.
export const extensions=[
  [-163,206,-1,0,9],[137,206,1,0,9],[30,414,0,1,9],[208,288,1,0,9],
  [-96,13.3,-1,0,11.5],[137,13.3,1,0,11.5],[128.5,-7.5,0,-1,9],
];
// Keep the straight lead-in long enough for through traffic on Junction Road.
export const reserveOffset=s=>38*(1-Math.cos(Math.max(0,s-88)*.018));
export const streetGardens=[
  [100.32,37],[100.32,62],[100.32,74],[100.32,94],[100.32,123],[100.32,155],
  [100.32,170],[121,97],[118,172],[87.2,124],[86.95,153],[86.95,168],
  [6.3,190.5],[15,190.5],[36.5,190.5],[46,190.5],[-90.3,21.7],[-70,21.7]
];
export const carParks=[
  {name:'Junction West',left:-94,top:-7,spaces:10,rows:1,depth:14.56},
  {name:'Palm Circuit',left:-141,top:215,spaces:9},
  {name:'Golf promenade',left:48,top:178,spaces:10},
  {name:'Park Exchange',left:100,top:102,spaces:8},
  {name:'East Junction',left:100,top:22,spaces:8,rows:1,depth:9.85}
];
export const parkingBays=carParks.flatMap(({left,top,spaces,rows=2},index)=>Array.from({length:spaces*rows},(_,i)=>({
  x:left+1.33+(i%spaces)*2.66,z:top+(i<spaces?2.45:13.55),yaw:i<spaces?0:Math.PI,
  used:i>0&&(i*7+index*13)%5<2
})));
export const cityBlocks=[[83.6,-7.5,137,194],[81,96.5,83.6,177],[4,177,83.6,194],[-96,-7.5,-64.3,25]];
export const onNewStreet=(x,z)=>cityBlocks.some(([l,t,r,b])=>x>=l&&x<=r&&z>=t&&z<=b);
export function streetArea(x,z){
  if(!onNewStreet(x,z))return null;
  if(x<0)return 'Junction West';
  if(x<84&&z>=177)return x<47?'Gallery Arcade':'Golf Promenade';
  if(z<=19)return 'Junction Road';
  return z<96?'East Exchange':'Park Exchange';
}
export const plazas=[
  ['east-exchange','East Exchange',112,42.4],
  ['park-exchange','Park Exchange',113,136],
  ['gallery-arcade','Gallery Arcade',25,192.9],
  ['junction-west','Junction West Parking',-80,5.6],
  ['golf-parking','Golf Promenade Parking',74,186]
].map(([id,name,x,z])=>({id,name,point:[x,z],look:[x,z-4],category:name.includes('Parking')?'Transport':'Shopping centre',location:name,summary:'Parking, pavements and local stores',keywords:'shopping parking business plaza roads'}));
export const roadsideBoards=[
  ['mall-parking','Junction West parking',-80,5,6.15,7,1],
  ['exchange-south','East Exchange',114,10.6,40.66,7.8,1],
  ['exchange-north','Exchange north',107,10.7,55.96,7,-1],
  ['lantern-plaza','Lantern Plaza',116,8.65,77.96,7.8,1],
  ['park-exchange','Park Exchange',108,10.7,129.08,7.4,1],
  ['park-market','Park Market',117,10.7,151.93,7.4,-1],
  ['golf-arcade','Gallery Arcade',10,10.7,188,8,1],
  ['golf-parking','Golf parking',76.85,5.45,180.65,6.1,1],
  ['sunset-east','Sunset East',115,5.1,199.14,7.7,1],
  ['pit-west','Pit Lane west',-104,6.28,221.56,9,-1],
  ['garage-approach','Palm garages',-134,5.25,215.2,7.4,-1],
  ['arena-parking','Sunset Arena car park',76,5.44,279.25,8,1],
  ['marina-green','Marina Green',83,5.66,318.95,7,-1],
  ['fountain-walk','Fountain Walk',108,5.52,319.45,7,1],
  ...marketWalk.filter(k=>k.z!==317||k.x!==108).map(k=>[k.id,k.location+' · '+k.name,k.x,5.45,k.z+k.face*1.8,6.2,k.face]),
].map(([key,name,x,y,z,width,face],i)=>({id:'city-'+key,name,x,y,z,width,face,posterOnly:true,
  design:i%2?'weft':'copper',creative:i%2?'Weft & Palm':'Copper Pot'}));
