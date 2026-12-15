import {marketWalk} from './market-walk.js';
import {plazas,streetArea} from './city-roads.js';
import { sportsLocation,sportsPlaces } from './sports-layout.js';
import { rangeMarket, atRangeMarket } from './range-market-layout.js';
import { inParkCommons, parkCommons } from './park-commons.js';
import { onParkWalk, parkLinkPlaces } from './park-link.js';
import { hidePlace } from './hide-seek-layout.js';
import { inCourseWing, rangeBounds, wingPlaces, onLakeside } from './lakeside-golf-rules.js';
import { eventPlaces, isParkTableEvent } from './recreation-layout.js';
import { inBounds, mallForecourt } from './mall-wing-layout.js';
import { courtyard, courtyardName, inCourtyard, places, stalls } from './district.js';
import { gamesPlace, parkGameSections, insidePark, parkParkingPlace, parkPlace, wallOfFamePlace } from './accra-park-layout.js';
import { exchange, garden, inExchange, inGarden, inGardenDistrict } from './garden-layout.js';
import { eastLocation, eastPlaces } from './east-junction-layout.js';
import { floorNumber, insideMall, mallLevels, mallName } from './mall-layout.js';
import { accraBrands } from './accra-brand-catalog.js';

export const filters = [
  ['nearby','Nearby'], ['shops','Shop'], ['food','Eat'], ['services','Services'], ['activities','Things to do'], ['transit','Transport'],
];

export const symbols = {
  area:'◆', shops:'▣', food:'◒', services:'+', activities:'★', transit:'↔', stairs:'↕',
};

const areaInfo = {
  mall:{purpose:'Explore 29 shops and food counters, with a garden court across three floors.',mapPoint:[0,32.0]},
  'market-lane':{purpose:'Shop for produce or printed cotton at the pavement stalls.',mapPoint:[24.6,35.4]},
  'palm-court':{purpose:'Find hot meals, alterations, a barber and phone repair.',mapPoint:[25.8,56.3]},
  ...Object.fromEntries(eastPlaces.map(place => [place.id, place])),
  [exchange.id]:{purpose:'Browse four walk-in shops for bikes, ceramics, prints and plants.',mapPoint:[42,80.1]},
  [parkPlace.id]:{purpose:'Explore the Great Lawn, pond and hedge maze.',mapPoint:[51,111],activity:'Race the hedge maze',arrival:'Open Hedge maze by the entrance.'},
  [garden.id]:{purpose:'Follow five checkpoints around the park or meet friends by the benches.',mapPoint:[19.6,83.9],labelLeft:true,
    activity:'Walk the garden loop',arrival:'Use Start garden loop by the park sign.'},
};

const ownDetails = {
  [parkCommons.id]:{purpose:parkCommons.summary,mapPoint:parkCommons.look,labelLeft:true,activity:parkCommons.activity,arrival:'Use the open entrance beside the Park Walk sign.'},
  [gamesPlace.id]:{purpose:'Find the board-game tables and shaded seating beside the Great Lawn.',activity:'Visit the games terrace'},
  'mall-garden': {purpose:'Meet friends, sit by the fountain, or take the lift to the upper galleries.'},
  'mall-stage': {purpose:'Find the small performance stage at the back of Garden Court.'},
  ama:{purpose:'Find Waakye Wura’s rice packs at the Junction Road kitchen.',activity:'Build a waakye plate',
    arrival:'Walk up to the serving counter to see the menu.',extra:'restaurant build plate cook chicken shito cooking kitchen line'},
  momo:{purpose:'Greet the agent at the cyan mobile money kiosk.',arrival:'Use the greeting prompt at the window.',extra:'cash out cash in money transfer'},
  fanmilk:{purpose:'Visit the Frozy ice-cream cart and talk to the hawker.',arrival:'Use the greeting prompt at the cart.',extra:'icecream cold dessert'},
  'taxi-rank':{purpose:'Watch taxis pick up and drop off shoppers.',arrival:'The taxi pickup is beside Market Lane.'},
  stop:{purpose:'Watch passengers board the trotro at the mall stop.',arrival:'The stop is on the pavement outside the mall.'},
  'kofi-repairs':{extra:'fix phone mobile repair'},
  'cedi-barber':{extra:'hair haircut cut grooming fade shave'},
  'abla-tailor':{extra:'sewing tailor alterations clothes trousers dress'},
  cloth:{extra:'wax cloth textile african print fabric'},
  'cotton-mat':{extra:'wax cloth textile african print fabric'},
};

const marketLane={id:'market-lane',name:'Market Lane',category:'Pavement market',
  point:[25.14,32.10],look:[25.14,35.7],keywords:'market fruit produce vegetables cloth stalls traders'};
const palmCourt={id:'palm-court',name:courtyardName,category:'Food & services',
  point:[25.72,44.8],look:[25.83,53.0],keywords:'courtyard court shops businesses food services'};
const stallIds=new Set(stalls.map(place=>place.id));
const courtyardIds=new Set(courtyard.map(place=>place.id));

export function playerArea({x,z,y}) {
  if(z>=194)return sportsLocation(x,z);
  if(atRangeMarket(x,z))return rangeMarket.name;
  if(inCourseWing(x,z))return z<91&&x>=rangeBounds.left?wingPlaces[0].name:wingPlaces[1].name;
  if (onLakeside(x,z)) return 'Lakeside Golf';
  if (inBounds(x,z,mallForecourt)) return 'Mall Garden Entrance';
  if (insideMall(x,z)) return mallName+' · '+mallLevels[floorNumber(y)].name;
  if (insidePark(x,z)) return parkPlace.name;
  if (inParkCommons(x,z)) return parkCommons.name;
  if (onParkWalk(x,z)) return 'Park Walk';
  if (inExchange(x,z)) return exchange.name;
  if (inGarden(x,z)) return garden.name;
  if (inGardenDistrict(x,z)) return 'Garden District';
  if (inCourtyard(x,z)) return courtyardName;
  const east=streetArea(x,z)??eastLocation(x,z);
  if(east)return east;
  if (x>17 && z>21) return marketLane.name;
  return 'Junction Road';
}

const tokens = value => String(value??'').normalize('NFD').replace(/\p{Diacritic}/gu,'')
  .toLowerCase().replace(/[’']/g,'').split(/[^a-z0-9]+/).filter(Boolean);
const stopWords = new Set(['a','an','at','buy','can','do','find','for','get','how','i','in','is','me','my','near','please','some','the','to','want','where']);
const contains=(list,word)=>list.some(term=>term===word || (word.length>=3 && term.startsWith(word)));

const describe = place=>{
  const closed=accraBrands[place.slot??place.id]?.comingSoon;
  const area=areaInfo[place.id], own=closed?{purpose:'Opening soon',arrival:'This shop is being prepared.',activity:'Opening soon'}:ownDetails[place.id];
  const kind=(place.id.startsWith('park-')&&place.category==='Park recreation')||[garden.id,parkPlace.id,gamesPlace.id,'mall-garden','mall-stage'].includes(place.id)?'activities':area?'area':
    place.mall && !place.products?'stairs':place.food || place.id==='ama' || place.id==='fanmilk'?'food':
    place.category==='Transport'?'transit':place.side && !place.mall || place.id==='momo' || place.kind==='bank' || place.kind==='salon'?'services':'shops';
  const location=place.mall?mallName+' · '+mallLevels[place.level].name:place.location??
    place.centre??(stallIds.has(place.id)?marketLane.name:courtyardIds.has(place.id)?courtyardName:
      place.id===garden.id || place.id===exchange.id?'Garden District':place.street?'Junction Road':'Mango Junction');
  const products=place.products?.map(([name])=>name)??[];
  const purpose=own?.purpose??area?.purpose??place.summary??(
    products.length ? `${kind==='food'?'Order':kind==='services'?'Request':'Browse'} ${products.slice(0,2).join(' or ').toLowerCase()}.` : place.category
  );
  const arrival=own?.arrival??area?.arrival??(products.length?
    kind==='food'?'Use the order prompt at the counter.':kind==='services'?'Open the service menu at the counter.':'Use the browse prompt to see what’s for sale.':purpose);
  const activity=own?.activity??area?.activity??place.activity??(parkGameSections.some(game=>place.id==='park-'+game.id)?'Play '+place.name:undefined);
  return {
    ...place, kind, location, purpose, arrival, activity, boardGame:isParkTableEvent(place.id.slice(5))||parkGameSections.some(game=>place.id==='park-'+game.id)||place.id==='park-golf', featured:Boolean(accraBrands[place.id]), area:Boolean(area)||place.id===parkCommons.id, labelLeft:area?.labelLeft??own?.labelLeft, mapPoint:area?.mapPoint??own?.mapPoint??place.mapPoint??place.point,
    searchName:tokens(place.name),
    searchAction:tokens([place.category,activity,...products].filter(Boolean).join(' ')),
    searchExtra:tokens([place.keywords,own?.extra,location,kind].filter(Boolean).join(' ')),
  };
};
const boardGamePlaces = parkGameSections.filter(game => !eventPlaces.some(place => place.id === 'park-' + game.id))
  .map(game => ({
    id:'park-' + game.id, name:game.name, category:'Park recreation', location:gamesPlace.name,
    point:[62.95,game.z], look:[64.6,game.z], keywords:'board game tabletop practice friends',
  }));
const allPlaces = () => [...places,marketLane,palmCourt,parkPlace,gamesPlace,wallOfFamePlace,parkParkingPlace,hidePlace,...eastPlaces,...eventPlaces,...plazas,...marketWalk,...sportsPlaces,...boardGamePlaces,...wingPlaces,rangeMarket,parkCommons,...parkLinkPlaces];
export const destinations = allPlaces().map(describe);
export const landmarkPlaces = destinations.filter(place=>place.area);
// Real stores (src/stores.js) rename shops after this module loads; the lists are rebuilt in place.
export function refreshDestinations() {
  destinations.splice(0,destinations.length,...allPlaces().map(describe));
  landmarkPlaces.splice(0,landmarkPlaces.length,...destinations.filter(place=>place.area));
}
export const mapLayer = place => place.mall?String(place.level):'street';

function nearest(a,b,player,layer) {
  const score = place => Math.hypot(place.point[0]-player.x,place.point[1]-player.z) + (mapLayer(place)===layer?0:130);
  return score(a)-score(b);
}

export function findDestinations(filter,value,player,layer) {
  const query = tokens(value).filter(word=>!stopWords.has(word));
  const matching=destinations.filter(place=>filter==='nearby' || (filter==='activities'?place.activity:place.kind===filter));
  const score = place => query.reduce((n,word)=>{
    if(n<0)return n;
    if(contains(place.searchName,word))return n+7;
    if(contains(place.searchAction,word))return n+4;
    if(contains(place.searchExtra,word))return n+1;
    return -1;
  },0);
  if(query.length){
    return matching.map(place=>({place,score:score(place)})).filter(hit=>hit.score>=0)
      .sort((a,b)=>b.score-a.score||nearest(a.place,b.place,player,layer)).map(hit=>hit.place);
  }
  const sorted=matching.slice().sort((a,b)=>nearest(a,b,player,layer));
  if(filter!=='nearby')return sorted;
  return sorted.filter(place=>place.kind!=='stairs').slice(0,5);
}
