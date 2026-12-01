import { drawDistrictMap } from './district-map.js';

// Each city owns its world entry point, local settings and legal arrival points.
export const cities=[{
  id:'tradecity',aliases:['accra'],name:'TradeCity Accra',label:'Accra',country:'Ghana',district:'Mango Junction',coordinates:[-.187,5.56],
  timeZone:'Africa/Accra',locale:'en-GH',currency:'GHS',symbol:'₵',
  load:()=>import('./visit.js'),
  drawMap:drawDistrictMap,
  arrivals:[
    {id:'market',name:'Market Lane',description:'Produce & textiles',x:24.2,z:31.4,yaw:Math.PI,pitch:.19},
    {id:'arcade',name:'Mall crossing',description:'Shops & street services',x:.22,z:19.47,yaw:.02,pitch:.17},
    {id:'palm-court',name:'Palm Court',description:'Food counters, barber & repairs',x:25.8,z:53.6,yaw:.06,pitch:.17},
    {id:'garden',name:'Garden Exchange',description:'Covered shopping centre & park',x:28.42,z:80.05,yaw:Math.PI/2,pitch:.14},
  ],
}];
export const futureCities = [
  ['lagos', 'Lagos', 'Nigeria', 3.38, 6.52],
  ['nairobi', 'Nairobi', 'Kenya', 36.82, -1.29],
  ['johannesburg', 'Johannesburg', 'South Africa', 28.05, -26.20],
  ['london', 'London', 'United Kingdom', -.13, 51.51],
  ['paris', 'Paris', 'France', 2.35, 48.86],
  ['dubai', 'Dubai', 'United Arab Emirates', 55.27, 25.20],
  ['mumbai', 'Mumbai', 'India', 72.88, 19.08],
  ['singapore', 'Singapore', 'Singapore', 103.82, 1.35],
  ['hong-kong', 'Hong Kong', 'Hong Kong', 114.17, 22.32],
  ['tokyo', 'Tokyo', 'Japan', 139.69, 35.68],
  ['sydney', 'Sydney', 'Australia', 151.21, -33.87],
  ['new-york', 'New York', 'United States', -74.01, 40.71],
  ['los-angeles', 'Los Angeles', 'United States', -118.24, 34.05],
  ['toronto', 'Toronto', 'Canada', -79.38, 43.65],
  ['mexico-city', 'Mexico City', 'Mexico', -99.13, 19.43],
  ['sao-paulo', 'São Paulo', 'Brazil', -46.63, -23.55],
  ['buenos-aires', 'Buenos Aires', 'Argentina', -58.38, -34.60],
].map(([id, label, country, longitude, latitude]) => ({
  id, label, name: `TradeCity ${label}`, country, coordinates: [longitude, latitude], upcoming: true,
}));
const query=new URLSearchParams(location.search);
export const findCity=id=>cities.find(city=>city.id===id||city.aliases?.includes(id));
export const selectedCity=findCity(query.get('city'))??cities[0];
export const arrival=selectedCity.arrivals.find(a=>a.id===query.get('arrival'))??selectedCity.arrivals[1]??selectedCity.arrivals[0];
export function homeUrl(){
  const u=new URL(location.href);
  for (const key of ['city','arrival','order','room','home','atlas','enter','voice','online','hour']) u.searchParams.delete(key);
  return u.href;
}

export function atlasUrl(){
  const u=new URL(homeUrl());
  u.searchParams.set('atlas','1');
  return u.href;
}
