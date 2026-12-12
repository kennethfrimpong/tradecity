import { laneAt,pit,laneSeat,laneX } from './sports-layout.js';
import { golfHeight, golfLocalPoint, lakesideEntrance, lakesideHoles } from './lakeside-golf-rules.js';
import { golfHoles } from './park-golf-rules.js';
import { poolPlayback } from './park-pool-rules.js';
import { parkPavilionGames, nearestParkTable, parkGamePlace } from './accra-park-layout.js';

const pavilionPlaces=Object.fromEntries(parkPavilionGames.map(({id,name,spots})=>{
  const [[x,z]]=spots;
  const [point]=parkGamePlace(id+'-a',0).approaches;
  return [id,{name,venue:id==='eight-ball'?'Parkside Billiards':'Promenade Tables',point,look:[x,z]}];
}));
export const isSport=id=>id==='kart'||id==='bowling';
export const events = {
  kart:{name:'Go-Kart Racing',venue:'Palm Motor Park',point:pit,look:[-77,248],maxPlayers:8,
    summary:'Choose your distance. Brake before the bend and accelerate out of it.',keywords:'go kart go-karts racing motorsport circuit gallery walk'},
  bowling:{name:'Bowling',venue:'Sunset Lanes',point:laneSeat(5),look:[laneX(5),268],maxPlayers:4,
    summary:'Bowl ten frames. Curve the ball into the pocket and chase a perfect 300.',keywords:'bowling ten pin tenpin lanes gallery walk'},
  'kite-calabash':{...pavilionPlaces['kite-calabash'],summary:'Match suits or numbers, shop the open market, and empty your hand first.',
    maxPlayers:4,solo:false,keywords:'cards card game deck shedding'},
  dots:{...pavilionPlaces.dots,summary:'Draw a line and claim the most boxes. Closing a box earns another turn.',
    solo:false,keywords:'dots and boxes pencil grid lines'},
  'eight-ball':{...pavilionPlaces['eight-ball'],summary:'Play solids or stripes, clear your group and call a pocket for the 8.',
    keywords:'pool billiards cue snooker 8-ball eight ball'},
  'mini-golf':{name:'Mini Golf',venue:'Lakeside Putting Garden',point:[13.5,160.15],look:[14,162.9],
    summary:'Take on three holes with bank shots, a gate and a sloped green.',keywords:'mini golf minigolf putt putting course'},
  golf:{name:'Lakeside Golf',venue:'Lakeside Golf Club',point:lakesideEntrance,look:[-35,105],
    summary:'Play three outdoor holes with full swings, bunkers and water. Bring up to three friends for stroke play.',
    keywords:'golf driving fairway tee stroke play lakeside club',maxPlayers:4},
  dame:{name:'Checkers',venue:'Games Terrace',point:[62.95,128.7],look:[64.6,128.7],
    summary:'Plan a capture, challenge an NPC, or sit across from a friend.'},
  dominoes:{name:'Dominoes',venue:'Games Terrace',point:[62.95,132.7],look:[64.6,132.7],
    summary:'Match pips, read the open ends, and empty your hand.'},
  pilolo:{name:'Pilolo',venue:'Great Lawn',point:[51.6,118.8],look:[58,123],
    summary:'Find glowing sticks across the chosen search area, then return to the sign.'},
};
export const eventIds=Object.keys(events);
export const eventModes=['solo','npc','multiplayer'];
export const modeLabel={solo:'Solo',npc:'vs NPC',multiplayer:'Multiplayer'};
export const isParkTableEvent=id=>id==='dame'||id==='dominoes'||Object.hasOwn(pavilionPlaces,id);
export const eventCapacity=game=>events[game]?.maxPlayers??2;
export const isGolf=game=>game==='golf'||game==='mini-golf';
export const supportsSolo=game=>events[game]?.solo!==false;
// Pool waits for the shot to finish replaying (a little less, so the next stroke is never refused).
export const shotPace=(game,state)=>game==='bowling'?state?.last?.duration??0:game==='golf'?state?.last?.duration??1000:game==='eight-ball'&&state?.last?.duration!==undefined?
  Math.max(400,Math.round(poolPlayback(state.last.duration)*1000)-500):game==='eight-ball'||game==='mini-golf'?1620:0;
export const eventScoreLabel=(game,points)=>game==='kart'?((1500-points)/5).toFixed(1)+' s':isGolf(game)?`${100-points} strokes`:`${points} pts`;
export const onPuttingCourse=(x,z,y)=>Math.abs(y)<.65&&golfHoles.some(({world:[left,top],width,height})=>
  x>=left-.65&&x<=left+width+.65&&z>=top-.7&&z<=top+height+1.25);
export const parkEventTable=(id,x,z,y,radius=2.4)=>isParkTableEvent(id)?nearestParkTable(x,z,y,radius,table=>table.id===id):null;

export function atEvent(id,x,z,y,radius=2.4){
  if(id==='golf'){
    const [cx,cz]=lakesideEntrance,hole=lakesideHoles[0];
    return Math.hypot(x-cx,z-cz)<=radius&&Math.abs(y-golfHeight(hole,...golfLocalPoint(hole,x,z)))<.65;
  }
  if(id==='bowling')return Math.abs(y)<.68&&laneAt(x,z)!==-1;
  if(id==='kart')return Math.abs(y)<.68&&x>=-116&&x<=-74&&z>225&&z<237.8;
  if(isParkTableEvent(id))return Boolean(parkEventTable(id,x,z,y,radius));
  const point=Object.hasOwn(events,id)?events[id].point:null;
  return Boolean(point && Math.abs(y)<.65 && Math.hypot(x-point[0],z-point[1])<=radius);
}

export const eventPlaces=eventIds.filter(id=>id!=='mini-golf').map(id=>({id:'park-'+id,category:'Park recreation',location:events[id].venue,
  ...events[id],activity:'Play '+events[id].name,keywords:'games ranked leaderboard park '+events[id].name.toLowerCase()+' '+(events[id].keywords??'')}));
export const eventArrivals=eventIds.map(id=>{
  const event=events[id];
  const [x,z]=event.point;
  const firstHole=lakesideHoles[0];
  const golfEntry=id==='golf'?{y:golfHeight(firstHole,...golfLocalPoint(firstHole,x,z))}:{};
  return {id:'park-'+id,name:event.name,description:event.summary,x,z,...golfEntry,yaw:isSport(id)?Math.PI:id==='golf'?-Math.PI/2:pavilionPlaces[id]?0:Math.PI/2,pitch:.15};
});

// Hide the sticks on maintained paths and plazas, away from hedges and water.
const hides=[
  [35.7,110.6,'Promenade'], [50.2,114.8,'Great Lawn gate'], [60.7,110.75,'North path'],
  [70.8,115,'Pavilion path'], [75.95,131,'East promenade'], [57.55,137.6,'Fountain walk'],
  [68.8,136.5,'Fountain walk'], [46.9,157.3,'Maze exit path'], [48.3,165.94,'West boardwalk'],
  [60.2,170.9,'Pond overlook'],[75,159.7,'East boardwalk'],[51.6,133,'Lawn path'],
];
const northHides=[
  [25.8,102.2,'Park gate'], [23.1,95.5,'Garden path'], [36.5,100.8,'East gate'],
  [47.7,110.6,'Lawn approach'], [52.2,125.8,'Great Lawn'], [70.4,113.8,'Park promenade'],
  [76.2,143.4,'East park path'], [60.4,171.2,'Pond path'],
];
const cityHides=[
  [.22,5.6,'Mall crossing'], [24.2,31.4,'Market Lane'], [25.8,53.6,'Palm Court'],
  [50.4,20.65,'East Junction'], [72.85,78.9,'Lantern Row'], [25.8,111,'Park entrance'],
  [28.42,80.05,'Garden Exchange'], [47.7,110.6,'Lawn approach'], ...hides,
];
export const piloloCountdown = 3800;
export const piloloScopes = {
  lawn:{label:'Great Lawn',count:4,minutes:5,spots:hides.filter(([,z])=>z<158)},
  park:{label:'Park & Gardens',count:6,minutes:8,spots:[...hides,...northHides]},
  city:{label:'Entire city',count:8,minutes:12,spots:cityHides},
};
export const piloloScope = key => Object.hasOwn(piloloScopes,key) ? key : 'lawn';
export const piloloMaxSticks = Math.max(...Object.values(piloloScopes).map(scope=>scope.count));
export function piloloBounds(key) {
  const {spots}=piloloScopes[piloloScope(key)];
  return {
    left:Math.min(...spots.map(([x])=>x))-5, right:Math.max(...spots.map(([x])=>x))+5,
    top:Math.min(...spots.map(([,z])=>z))-5, bottom:Math.max(...spots.map(([,z])=>z))+5,
  };
}
export function pickPiloloSticks(key, random=Math.random) {
  const {count,spots}=piloloScopes[piloloScope(key)], pool=[...spots];
  return Array.from({length:count},()=>pool.splice(Math.floor(random()*pool.length),1)[0]);
}
