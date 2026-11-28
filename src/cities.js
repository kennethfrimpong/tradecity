import { drawDistrictMap } from './district-map.js';

// Each city owns its world entry point, local settings and legal arrival points.
export const cities=[{
  id:'tradecity',aliases:['accra'],name:'TradeCity',country:'Our own city',district:'Mango Junction',coordinates:[-.187,5.56],
  timeZone:'Africa/Accra',locale:'en-GH',currency:'GHS',symbol:'₵',
  load:()=>import('./visit.js'),
  drawMap:drawDistrictMap,
  arrivals:[
    {id:'market',name:'Market Lane',description:'Produce & textiles',x:24.2,z:31.4,yaw:Math.PI,pitch:.19},
    {id:'arcade',name:'Arcade crossing',description:'Shops & street services',x:.22,z:19.47,yaw:.02,pitch:.17},
    {id:'palm-court',name:'Palm Court',description:'Food counters, barber & repairs',x:25.8,z:53.6,yaw:.06,pitch:.17},
    {id:'garden',name:'Garden Exchange',description:'Covered shopping centre & park',x:28.42,z:80.05,yaw:Math.PI/2,pitch:.14},
  ],
}];
const query=new URLSearchParams(location.search);
export const findCity=id=>cities.find(city=>city.id===id||city.aliases?.includes(id));
export const selectedCity=findCity(query.get('city'))??cities[0];
export const arrival=selectedCity.arrivals.find(a=>a.id===query.get('arrival'))??selectedCity.arrivals[1]??selectedCity.arrivals[0];
export function atlasUrl(){
  const u=new URL(location.href);u.searchParams.delete('city');u.searchParams.delete('arrival');u.searchParams.set('atlas','1');return u.href;
}
