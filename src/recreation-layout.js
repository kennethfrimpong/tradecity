import { nearestParkTable } from './accra-park-layout.js';

export const events = {
  dame:{name:'Dame',venue:'Games Terrace',point:[62.95,128.7],look:[64.6,128.7],
    summary:'Plan a capture, challenge an NPC, or sit across from a friend.'},
  dominoes:{name:'Dominoes',venue:'Games Terrace',point:[62.95,132.7],look:[64.6,132.7],
    summary:'Match pips, read the open ends, and empty your hand.'},
  pilolo:{name:'Pilolo',venue:'Great Lawn',point:[51.6,118.8],look:[58,123],
    summary:'Find four hidden sticks around Accra Park and return to the start.'},
  ampe:{name:'Ampe',venue:'Great Lawn',point:[57.5,127.8],look:[59.8,128],
    summary:'Clap on the beat or read your opponent’s footwork.'},
  chaskele:{name:'Chaskele',venue:'Park Courts',point:[53.1,143.4],look:[55,148],
    summary:'Time the swing and send the ball through a target lane.'},
  penalties:{name:'Penalty Shootout',venue:'Park Courts',point:[73.8,141.5],look:[75.3,146],
    summary:'Pick a corner, take the kick, or read the shot as keeper.'},
};
export const eventIds=Object.keys(events);
export const eventModes=['solo','npc','multiplayer'];
export const modeLabel={solo:'Solo',npc:'vs NPC',multiplayer:'Multiplayer'};
export const isParkTableEvent=id=>id==='dame'||id==='dominoes';
export const parkEventTable=(id,x,z,y,radius=2.4)=>isParkTableEvent(id)?nearestParkTable(x,z,y,radius,table=>table.id===id):null;

export function atEvent(id,x,z,y,radius=2.4){
  if(isParkTableEvent(id))return Boolean(parkEventTable(id,x,z,y,radius));
  const point=Object.hasOwn(events,id)?events[id].point:null;
  return Boolean(point && Math.abs(y)<.65 && Math.hypot(x-point[0],z-point[1])<=radius);
}

export const eventPlaces=eventIds.map(id=>({id:'park-'+id,category:'Park recreation',location:events[id].venue,
  keywords:'games ranked leaderboard park '+events[id].name.toLowerCase(),...events[id]}));
export const eventArrivals=eventIds.map(id=>{
  const event=events[id];
  return {id:'park-'+id,name:event.name,description:event.summary,x:event.point[0],z:event.point[1],yaw:Math.PI/2,pitch:.15};
});

// Hide the sticks on maintained paths and plazas, away from hedges and water.
const hides=[
  [35.7,110.6,'Promenade'], [50.2,114.8,'Great Lawn gate'], [60.7,110.75,'North path'],
  [70.8,115,'Pavilion path'], [75.95,131,'East promenade'], [57.55,137.6,'Fountain walk'],
  [68.8,136.5,'Fountain walk'], [46.9,157.3,'Maze exit path'], [48.3,165.94,'West boardwalk'],
  [60.2,170.9,'Pond overlook'],[75,159.7,'East boardwalk'],[51.6,133,'Lawn path'],
];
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
