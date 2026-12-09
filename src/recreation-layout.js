import { golfHoles } from './park-golf-rules.js';
import { poolPlayback } from './park-pool-rules.js';
import { parkPavilionGames, nearestParkTable, parkGamePlace } from './accra-park-layout.js';

const pavilionPlaces=Object.fromEntries(parkPavilionGames.map(({id,name,spots})=>{
  const [[x,z]]=spots;
  const [point]=parkGamePlace(id+'-a',0).approaches;
  return [id,{name,venue:id==='eight-ball'?'Parkside Billiards':'Promenade Tables',point,look:[x,z]}];
}));
export const events = {
  'kite-calabash':{...pavilionPlaces['kite-calabash'],summary:'Match suits or numbers, shop the open market, and empty your hand first.',
    maxPlayers:4,solo:false,keywords:'cards card game deck shedding'},
  dots:{...pavilionPlaces.dots,summary:'Draw a line and claim the most boxes. Closing a box earns another turn.',
    solo:false,keywords:'dots and boxes pencil grid lines'},
  'eight-ball':{...pavilionPlaces['eight-ball'],summary:'Play solids or stripes, clear your group and call a pocket for the 8.',
    keywords:'pool billiards cue snooker 8-ball eight ball'},
  'mini-golf':{name:'Mini Golf',venue:'Lakeside Putting Garden',point:[13.5,160.15],look:[14,162.9],
    summary:'Take on three holes with bank shots, a gate and a sloped green.',keywords:'mini golf minigolf putt putting course'},
  dame:{name:'Checkers',venue:'Games Terrace',point:[62.95,128.7],look:[64.6,128.7],
    summary:'Plan a capture, challenge an NPC, or sit across from a friend.'},
  dominoes:{name:'Dominoes',venue:'Games Terrace',point:[62.95,132.7],look:[64.6,132.7],
    summary:'Match pips, read the open ends, and empty your hand.'},
  pilolo:{name:'Pilolo',venue:'Great Lawn',point:[51.6,118.8],look:[58,123],
    summary:'Find four hidden sticks around Accra Park and return to the start.'},
};
export const eventIds=Object.keys(events);
export const eventModes=['solo','npc','multiplayer'];
export const modeLabel={solo:'Solo',npc:'vs NPC',multiplayer:'Multiplayer'};
export const isParkTableEvent=id=>id==='dame'||id==='dominoes'||Object.hasOwn(pavilionPlaces,id);
export const eventCapacity=game=>events[game]?.maxPlayers??2;
export const supportsSolo=game=>events[game]?.solo!==false;
// Pool waits for the shot to finish replaying (a little less, so the next stroke is never refused).
export const shotPace=(game,state)=>game==='eight-ball'&&state?.last?.duration!==undefined?
  Math.max(400,Math.round(poolPlayback(state.last.duration)*1000)-500):game==='eight-ball'||game==='mini-golf'?1620:0;
export const eventScoreLabel=(game,points)=>game==='mini-golf'?`${100-points} strokes`:`${points} pts`;
export const onPuttingCourse=(x,z,y)=>Math.abs(y)<.65&&golfHoles.some(({world:[left,top],width,height})=>
  x>=left-.65&&x<=left+width+.65&&z>=top-.7&&z<=top+height+1.25);
export const parkEventTable=(id,x,z,y,radius=2.4)=>isParkTableEvent(id)?nearestParkTable(x,z,y,radius,table=>table.id===id):null;

export function atEvent(id,x,z,y,radius=2.4){
  if(isParkTableEvent(id))return Boolean(parkEventTable(id,x,z,y,radius));
  const point=Object.hasOwn(events,id)?events[id].point:null;
  return Boolean(point && Math.abs(y)<.65 && Math.hypot(x-point[0],z-point[1])<=radius);
}

export const eventPlaces=eventIds.map(id=>({id:'park-'+id,category:'Park recreation',location:events[id].venue,
  ...events[id],activity:'Play '+events[id].name,keywords:'games ranked leaderboard park '+events[id].name.toLowerCase()+' '+(events[id].keywords??'')}));
export const eventArrivals=eventIds.map(id=>{
  const event=events[id];
  return {id:'park-'+id,name:event.name,description:event.summary,x:event.point[0],z:event.point[1],yaw:id==='mini-golf'?Math.PI/2:pavilionPlaces[id]?0:Math.PI/2,pitch:.15};
});

// Hide the sticks on maintained paths and plazas, away from hedges and water.
const hides=[
  [35.7,110.6,'Promenade'], [50.2,114.8,'Great Lawn gate'], [60.7,110.75,'North path'],
  [70.8,115,'Pavilion path'], [75.95,131,'East promenade'], [57.55,137.6,'Fountain walk'],
  [68.8,136.5,'Fountain walk'], [46.9,157.3,'Maze exit path'], [48.3,165.94,'West boardwalk'],
  [60.2,170.9,'Pond overlook'],[75,159.7,'East boardwalk'],[51.6,133,'Lawn path'],
];
export const piloloCountdown = 3200;
export const piloloArea = {
  left:Math.min(...hides.map(([x])=>x))-3, right:Math.max(...hides.map(([x])=>x))+3,
  top:Math.min(...hides.map(([,z])=>z))-3, bottom:Math.max(...hides.map(([,z])=>z))+3,
};
const dayMs=86_400_000;
export const parkDay=now=>Math.floor(now/dayMs);
export function dailyHides(day) {
  let seed=(day^0x387b8f21)>>>0;
  const order=[...hides];
  for(let i=order.length-1;i>0;i--){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const swap=Math.floor(seed/4294967296*(i+1));
    [order[i],order[swap]]=[order[swap],order[i]];
  }
  return order.slice(0,4);
}
