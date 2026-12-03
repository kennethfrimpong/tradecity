import { aimInput,simulateBalls } from './park-ball-physics.js';

const width=2.54,height=1.27,radius=.028575;
export const poolSurface={width,height,radius,drag:.36,friction:.36,rail:.8,
  holes:[0,height].flatMap(y=>[0,width/2,width].map(x=>({x,y,r:x===width/2?.068:.083,max:Infinity})))};
export const groupName=[null,'Solids','Stripes'];
export const ballGroup=id=>id>0&&id<8?1:id>8?2:0;
export const poolSpeed=power=>.35+power*.047;

export function poolRack(random) {
  const balls=Array(16).fill(null), others=[1,2,3,4,5,6,7,9,10,11,12,13,14,15];
  const slot=(list)=>list.splice(Math.floor(random()*list.length),1)[0];
  const solid=slot(others.filter(id=>id<8)),stripe=slot(others.filter(id=>id>8));
  const fill=others.filter(id=>id!==solid&&id!==stripe);
  balls[0]=[.61,height/2];
  for(let col=0;col<=4;col++)for(let row=0;row<=col;row++){
    const id=col===2&&row===1?8:col===4&&row===0?solid:col===4&&row===4?stripe:slot(fill);
    balls[id]=[1.78+col*radius*1.753,height/2+(row-col/2)*radius*2.024];
  }
  return {balls,groups:[0,0],breaking:true,ballInHand:false,used:0};
}

const hasGroup=(balls,group)=>balls.some((ball,id)=>ball&&ballGroup(id)===group);
const finishGroup=(state,seat)=>state.groups[seat]&&!hasGroup(state.balls,state.groups[seat])||
  !state.groups[seat]&&(!hasGroup(state.balls,1)||!hasGroup(state.balls,2));
export function cuePlace(balls,x,y){
  if(!Number.isFinite(x)||!Number.isFinite(y))return null;
  if(x<radius+.012||x>width-radius-.012||y<radius+.012||y>height-radius-.012)return null;
  if(poolSurface.holes.some(hole=>Math.hypot(x-hole.x,y-hole.y)<hole.r+.015))return null;
  return balls.some((ball,index)=>index&&ball&&Math.hypot(ball[0]-x,ball[1]-y)<2*radius+.001)?null:[x,y];
}

function spot(balls,id){
  for(let n=0;n<24;n++){
    const x=(id===8?1.78:.62)+n*.061;
    const trial=cuePlace(balls,x,height/2);
    if(trial){balls[id]=trial;return;}
  }
  for(let row=1;row<=10;row++)for(let col=1;col<=20;col++){
    const trial=cuePlace(balls,col*.11,row*.11);
    if(trial){balls[id]=trial;return;}
  }
}

export function movePool(state,seat,move) {
  if(state.turn!==seat||move.kind!=='shot')return false;
  const aim=aimInput(move,5,100);
  if(!aim)return false;
  const nominated=move.pocket;
  const pocketValid=Number.isInteger(nominated)&&Boolean(poolSurface.holes[nominated]);
  const onEight=Boolean(finishGroup(state,seat));
  if(onEight&&!state.breaking&&!pocketValid)return false;
  const start=state.balls.slice();
  if(state.ballInHand){
    const ball=cuePlace(state.balls,move.cue?.[0],move.cue?.[1]);
    if(!ball)return false;
    start[0]=ball;
  }
  const result=simulateBalls({surface:poolSurface,balls:start,...aim,speed:poolSpeed(aim.power)});
  const {balls,potted,first,railAfter,rails}=result;
  const eight=potted.find(([id])=>id===8);
  const objectPotted=potted.some(([id])=>id>0);
  const scratch=!balls[0];
  const firstLegal=first>0&&(state.breaking||(onEight?first===8:
    state.groups[seat]?ballGroup(first)===state.groups[seat]:first!==8));
  const foul=scratch||!firstLegal||(state.breaking?!objectPotted&&rails.filter(id=>id!==0).length<4:!objectPotted&&!railAfter);
  const pot=potted.find(([id])=>ballGroup(id)>0);
  if(!foul&&!state.breaking&&!state.groups[seat]&&pot){
    state.groups[seat]=ballGroup(pot[0]);state.groups[1-seat]=3-state.groups[seat];
  }
  state.last={seat,...aim,start,potted,foul,first,break:state.breaking};
  if(eight){
    if(state.breaking)spot(balls,8);
    else {
      const wins=!foul&&onEight&&nominated===eight[1];
      state.winner=wins?seat:state.mode==='solo'?1:1-seat;
    }
  }
  const stays=!foul&&potted.some(([id])=>id>0&&id!==8&&(!state.groups[seat]||ballGroup(id)===state.groups[seat]));
  state.balls=balls;state.breaking=false;state.ballInHand=foul;state.used++;
  state.score=state.groups.map(group=>group?7-balls.filter((ball,id)=>ball&&ballGroup(id)===group).length:0);
  if(state.used>=100&&state.winner===null)state.winner=-1;
  if(foul)spot(balls,0);
  if(state.mode!=='solo'&&!stays&&state.winner===null)state.turn=1-seat;
  return true;
}

const aimAt=(from,to)=>Math.atan2(to[1]-from[1],to[0]-from[0])*180/Math.PI;
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

export function poolBot(state,seat,random,level){
  const cue=state.balls[0];
  if(state.breaking)return {kind:'shot',angle:aimAt(cue,state.balls.find((ball,id)=>id&&ball)),power:88};
  const group=state.groups[seat], onEight=finishGroup(state,seat);
  const targets=state.balls.flatMap((ball,id)=>ball&&(onEight?id===8:id>0&&id!==8&&(!group||ballGroup(id)===group))?[{ball,id}]:[]);
  const candidates=targets.flatMap(({ball})=>poolSurface.holes.map((hole,pocket)=>{
    const desired=[hole.x,hole.y], length=distance(ball,desired);
    const ghost=ball.map((v,i)=>v+(v-desired[i])*2*radius/length);
    const from=state.ballInHand&&cuePlace(state.balls,ghost[0]+(ghost[0]-ball[0])*4,ghost[1]+(ghost[1]-ball[1])*4)||cue;
    const angle=aimAt(from,ghost);
    const straight=Math.cos((angle-aimAt(ball,desired))*Math.PI/180);
    return {angle,from,pocket,rank:straight*2-distance(from,ghost)*.45-length*.8+random()*.25,
      power:Math.min(83,35+Math.round((distance(from,ghost)+length)*18))};
  })).sort((a,b)=>b.rank-a.rank);
  const best=candidates[0];
  const spread=level==='easy'?12:level==='advanced'?.45:3.1;
  return best?{kind:'shot',angle:best.angle+(random()-.5)*spread,power:best.power,pocket:best.pocket,cue:best.from}:
    {kind:'shot',angle:0,power:55,pocket:0,cue};
}
