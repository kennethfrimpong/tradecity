import { aimInput,simulateBalls } from './park-ball-physics.js';

const common={width:7.4,height:3.2,radius:.092,drag:.4,friction:.79,rail:.69};
const green=(name,world,tee,cup,barriers=[],slope=null,guide=[])=>({
  name,world,tee,guide, ...common, holes:[{x:cup[0],y:cup[1],r:.215,max:2.2}],barriers,slope,
});
export const golfHoles=[
  green('The Straight',[9.6,161.8],[.64,1.60],[6.54,1.02]),
  green('The Gate',[19.85,161.8],[.64,.77],[6.62,2.40],
    [{x:3.49,y:.0,w:.30,h:1.84}],null,[[2.8,2.52],[4.7,2.44]]),
  green('The Ridge',[30.1,161.8],[.65,2.53],[6.72,.67],
    [{x:3.40,y:1.12,w:.34,h:2.08}],{x:4.4,y:.24,w:1.60,h:2.1,ax:-.13,ay:.34},[[2.74,.65],[4.7,.68]]),
];
export const maxPutts=7;
export const golfSpeed=power=>.21+power*.067;
export const golfRound=seats=>({hole:0,putts:Array(seats).fill(0),cards:Array.from({length:seats},()=>[]),
  positions:Array.from({length:seats},()=>golfHoles[0].tee.slice()),done:Array(seats).fill(false)});

export function moveGolf(state,seat,move){
  if(state.turn!==seat||move.kind!=='putt')return false;
  const aim=aimInput(move,1,100);
  if(!aim)return false;
  const surface=golfHoles[state.hole];
  const start=state.positions[seat];
  const result=simulateBalls({surface,balls:[start],...aim,speed:golfSpeed(aim.power)});
  state.putts[seat]++;
  const holed=Boolean(result.potted.length),finished=holed||state.putts[seat]>=maxPutts;
  state.positions[seat]=result.balls[0];
  state.last={seat,...aim,start,hole:state.hole,holed,capped:finished&&!holed};
  if(finished){
    state.done[seat]=true;
    state.cards[seat].push(state.putts[seat]);
    state.score[seat]+=state.putts[seat];
  }
  if(state.done.every(Boolean)){
    if(state.hole===golfHoles.length-1){
      state.winner=state.score.length===1||state.score[0]<state.score[1]?0:state.score[0]===state.score[1]?-1:1;
      return true;
    }
    state.hole++;
    const tee=golfHoles[state.hole].tee;
    state.putts.fill(0);state.done.fill(false);
    state.positions=state.positions.map(()=>tee.slice());
    state.turn=state.hole%state.positions.length;
  }else if(state.positions.length>1&&!state.done[1-seat])state.turn=1-seat;
  return true;
}

export function golfBot(state,seat,random,level){
  const hole=golfHoles[state.hole],pos=state.positions[seat];
  const target=hole.guide.find(([x])=>x>=pos[0]+.49)??[hole.holes[0].x,hole.holes[0].y];
  const dx=target[0]-pos[0],dy=target[1]-pos[1];
  const distance=Math.hypot(dx,dy);
  const spread=level==='easy'?16:level==='advanced'?.9:4.2;
  const angle=Math.atan2(dy,dx)*180/Math.PI+(random()-.5)*spread;
  const power=Math.max(5,Math.min(100,Math.round((Math.sqrt(distance*2.3)+distance*.43-.21)/.067)));
  return {kind:'putt',angle,power};
}
