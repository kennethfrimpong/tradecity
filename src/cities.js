import {arcadeGames,outdoorGames} from './game-directory.js';
import { sportsPlaces,laneSeat,laneCount } from './sports-layout.js';
import { rangeMarket } from './range-market-layout.js';
import { commonsGate, parkCommons } from './park-commons.js';
import { parkLinkStops, parkWalkX } from './park-link.js';
import { hideGate } from './hide-seek-layout.js';
import { eventArrivals } from './recreation-layout.js';
import { mazeArrival, parkArrival, parkTableArrivals, terraceArrival, wallOfFameArrival } from './accra-park-layout.js';
import { drawDistrictMap } from './district-map.js';
import { shopArrivals } from './shop-arrivals.js';

// Each city owns its world entry point, local settings and legal arrival points.
export const cities=[{
  id:'tradecity',aliases:['accra'],name:'TradeCity Accra',label:'Accra',country:'Ghana',district:'Mango Junction',coordinates:[-.187,5.56],
  get timeZone(){return Intl.DateTimeFormat().resolvedOptions().timeZone},locale:'en-GH',currency:'GHS',symbol:'₵',
  load:()=>import('./visit.js'),
  drawMap:drawDistrictMap,
  arrivals:[
    {id:'market',name:'Market Lane',description:'Produce & textiles',x:24.2,z:31.4,yaw:Math.PI,pitch:.19},
    // The main spawn: the far kerb outside Waakye Wura, facing the zebra crossing into Mango Junction Mall.
    {id:'arcade',name:'Mall crossing',description:'Shops & street services',x:.22,z:5.6,yaw:Math.PI+.02,pitch:.12},
    {id:'palm-court',name:'Palm Court',description:'Food counters, barber & repairs',x:25.8,z:53.6,yaw:.06,pitch:.17},
    {id:'garden',name:'Garden Exchange',description:'Covered shopping centre & park',x:28.42,z:80.05,yaw:Math.PI/2,pitch:.14},
    parkArrival, terraceArrival, hideGate, ...eventArrivals,
    ...sportsPlaces.map(({id,name,summary,point:[x,z]})=>({id,name,description:summary,x,z,yaw:Math.PI,pitch:.13})),
    {id:rangeMarket.id,name:rangeMarket.name,description:'Lakeside shops & daily golf target',x:-25.7,z:84.7,yaw:Math.PI/2,pitch:.14},
    {id:'east-junction',name:'East Junction',description:'Junction Road, Agoo Lane and the square',x:50.4,z:20.65,yaw:Math.PI/2,pitch:.13},
    {id:'mall-garden',name:'Mall Garden Court',description:'Garden seating, stage and upper galleries',x:-37.2,z:46.03,yaw:Math.PI,pitch:-.12},
    {id:'lantern-row',name:'Lantern Row',description:'Evening shops and the walk to Palm Gardens',x:72.85,z:78.9,yaw:Math.PI,pitch:.13},
  ],
}];
export const futureCities = [
  ['lagos', 'Lagos', 'Nigeria', 3.38, 6.52, 'Africa/Lagos', 'NGN'],
  ['nairobi', 'Nairobi', 'Kenya', 36.82, -1.29, 'Africa/Nairobi', 'KES'],
  ['johannesburg', 'Johannesburg', 'South Africa', 28.05, -26.20, 'Africa/Johannesburg', 'ZAR'],
  ['london', 'London', 'United Kingdom', -.13, 51.51, 'Europe/London', 'GBP'],
  ['paris', 'Paris', 'France', 2.35, 48.86, 'Europe/Paris', 'EUR'],
  ['dubai', 'Dubai', 'United Arab Emirates', 55.27, 25.20, 'Asia/Dubai', 'AED'],
  ['mumbai', 'Mumbai', 'India', 72.88, 19.08, 'Asia/Kolkata', 'INR'],
  ['singapore', 'Singapore', 'Singapore', 103.82, 1.35, 'Asia/Singapore', 'SGD'],
  ['hong-kong', 'Hong Kong', 'Hong Kong', 114.17, 22.32, 'Asia/Hong_Kong', 'HKD'],
  ['tokyo', 'Tokyo', 'Japan', 139.69, 35.68, 'Asia/Tokyo', 'JPY'],
  ['sydney', 'Sydney', 'Australia', 151.21, -33.87, 'Australia/Sydney', 'AUD'],
  ['new-york', 'New York', 'United States', -74.01, 40.71, 'America/New_York', 'USD'],
  ['los-angeles', 'Los Angeles', 'United States', -118.24, 34.05, 'America/Los_Angeles', 'USD'],
  ['toronto', 'Toronto', 'Canada', -79.38, 43.65, 'America/Toronto', 'CAD'],
  ['mexico-city', 'Mexico City', 'Mexico', -99.13, 19.43, 'America/Mexico_City', 'MXN'],
  ['sao-paulo', 'São Paulo', 'Brazil', -46.63, -23.55, 'America/Sao_Paulo', 'BRL'],
  ['buenos-aires', 'Buenos Aires', 'Argentina', -58.38, -34.60, 'America/Argentina/Buenos_Aires', 'ARS'],
].map(([id, label, country, longitude, latitude, timeZone, currency]) => ({
  id, label, name: `TradeCity ${label}`, country, timeZone, currency, coordinates: [longitude, latitude], upcoming: true,
}));
const query=new URLSearchParams(location.search);
export const findCity=id=>cities.find(city=>city.id===id||city.aliases?.includes(id));
export const selectedCity=findCity(query.get('city'))??cities[0];
const parkLinkArrivals=parkLinkStops.map(({id,name,point:[x,z],yaw})=>({id,name,x,z,yaw,pitch:.13}));
const commonsArrival={id:parkCommons.id,name:parkCommons.name,x:parkWalkX,z:(commonsGate.front+commonsGate.back)/2,yaw:-Math.PI/2,pitch:.14};
const laneArrivals=Array.from({length:laneCount},(_,i)=>{
  const [x,z]=laneSeat(i);
  return {id:'park-bowling-'+(i+1),x,z,yaw:Math.PI,pitch:.15,name:'Sunset Lanes · Lane '+(i+1)};
});
const arcadeArrivals=[...arcadeGames,...outdoorGames].map(({arrival:id,name,x,z,y=5.4})=>({id,name,x,z:z-2.44,y,yaw:Math.PI,pitch:.15}));
const directArrivals=selectedCity.id==='tradecity'?[...arcadeArrivals,...laneArrivals,...parkTableArrivals,...parkLinkArrivals,commonsArrival,mazeArrival,wallOfFameArrival,...shopArrivals]:[];
const requestedArrival=query.get('arrival');
const arrivalId=requestedArrival==='trotro-dispatch'?terraceArrival.id:requestedArrival==='park-mini-golf'?'park-golf':requestedArrival;
export const arrival=selectedCity.arrivals.find(a=>a.id===arrivalId)??directArrivals.find(a=>a.id===arrivalId)??selectedCity.arrivals[1]??selectedCity.arrivals[0];
export function homeUrl(){
  const u=new URL(location.href);
  for (const key of ['city','arrival','order','room','home','atlas','enter','voice','online','hour','entry-preview','effect','choose-account','woo-sandbox','play','dine','diningRoom']) u.searchParams.delete(key);
  return u.href;
}
