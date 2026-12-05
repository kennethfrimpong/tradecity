import { poolTableGeometry,simulatePool } from './park-ball-physics.js';

const width=2.54,height=1.27,radius=.028575;
// A nine-foot table: 2.54 × 1.27 m between the cushion noses, 57.15 mm balls.
export const poolTable=poolTableGeometry(width,height);
export const poolSurface={width,height,radius,
  holes:poolTable.pockets.map(pocket=>({x:pocket.aim[0],y:pocket.aim[1],r:pocket.mouth/2,corner:pocket.corner}))};
export const headString=width/4, footSpot=[width*.75,height/2], headSpot=[headString,height/2];
export const groupName=[null,'Solids','Stripes'];
export const ballGroup=id=>id>0&&id<8?1:id>8?2:0;
// Power is a 1–100 stroke. The curve keeps touch shots fine-grained and tops out at a hard break.
export const poolSpeed=power=>.22+10.78*(Math.max(0,Math.min(100,power))/100)**1.75;
export const poolPower=speed=>Math.max(1,Math.min(100,100*Math.max(0,(speed-.22)/10.78)**(1/1.75)));

export function poolRack(random) {
  const balls=Array(16).fill(null), others=[1,2,3,4,5,6,7,9,10,11,12,13,14,15];
  const slot=(list)=>list.splice(Math.floor(random()*list.length),1)[0];
  const solid=slot(others.filter(id=>id<8)),stripe=slot(others.filter(id=>id>8));
  const fill=others.filter(id=>id!==solid&&id!==stripe);
  balls[0]=headSpot.slice();
  // A hand-racked triangle is never perfectly tight: a few hundredths of a millimetre
  // here and there are what make every break a little different.
  const gap=()=>Math.round(random()*12)/1e5;
  for(let col=0;col<=4;col++)for(let row=0;row<=col;row++){
    const id=col===2&&row===1?8:col===4&&row===0?solid:col===4&&row===4?stripe:slot(fill);
    const x=footSpot[0]+col*(radius*Math.sqrt(3)+.00004)+gap();
    const y=height/2+(row-col/2)*(2*radius+.00004)+gap()-.00006;
    balls[id]=[Math.round(x*1e5)/1e5,Math.round(y*1e5)/1e5];
  }
  return {balls,groups:[0,0],breaking:true,ballInHand:false,used:0};
}

const hasGroup=(balls,group)=>balls.some((ball,id)=>ball&&ballGroup(id)===group);
export const finishGroup=(state,seat)=>state.groups[seat]&&!hasGroup(state.balls,state.groups[seat])||
  !state.groups[seat]&&(!hasGroup(state.balls,1)||!hasGroup(state.balls,2));

/** A legal spot for the cue ball; on the break it must sit behind the head string. */
export function cuePlace(balls,x,y,kitchen=false){
  if(!Number.isFinite(x)||!Number.isFinite(y))return null;
  x=Math.round(x*1e5)/1e5;y=Math.round(y*1e5)/1e5;
  if(x<radius+.002||x>width-radius-.002||y<radius+.002||y>height-radius-.002)return null;
  if(kitchen&&x>headString)return null;
  if(poolTable.pockets.some(pocket=>Math.hypot(x-pocket.x,y-pocket.y)<pocket.r+radius*.6))return null;
  return balls.some((ball,index)=>index&&ball&&Math.hypot(ball[0]-x,ball[1]-y)<2*radius+.0005)?null:[x,y];
}

function spot(balls,id){
  // The 8 goes back on the foot spot, the cue ball on the head spot, or the nearest free point along the string.
  const [fx,fy]=id===8?footSpot:headSpot;
  for(let n=0;n<40;n++){
    const trial=cuePlace(balls,fx+(n%2?1:-1)*Math.ceil(n/2)*.0581,fy);
    if(trial){balls[id]=trial;return;}
  }
  for(let row=1;row<=10;row++)for(let col=1;col<=20;col++){
    const trial=cuePlace(balls,col*.12,row*.115);
    if(trial){balls[id]=trial;return;}
  }
}

/** Validates the stroke a player sends: aim in degrees, power 1–100, tip offset [side, height] inside the unit circle. */
export function shotInput(move){
  const {angle,power,spin=[0,0]}=move;
  if(!Number.isFinite(angle)||angle< -720||angle>720||!Number.isFinite(power)||power<1||power>100)return null;
  if(!Array.isArray(spin)||spin.length!==2||!spin.every(Number.isFinite)||Math.hypot(...spin)>1.0001)return null;
  return {angle:Math.round(angle*100)/100,power:Math.round(power*10)/10,spin:spin.map(v=>Math.round(v*100)/100)};
}

export function movePool(state,seat,move) {
  if(state.turn!==seat||move.kind!=='shot')return false;
  const aim=shotInput(move);
  if(!aim)return false;
  const nominated=move.pocket;
  const pocketValid=Number.isInteger(nominated)&&Boolean(poolTable.pockets[nominated]);
  const onEight=Boolean(finishGroup(state,seat));
  if(onEight&&!state.breaking&&!pocketValid)return false;
  const start=state.balls.slice();
  if(state.ballInHand||state.breaking&&move.cue){
    const ball=cuePlace(state.balls,move.cue?.[0],move.cue?.[1],state.breaking);
    if(!ball)return false;
    start[0]=ball;
  }
  // The speed travels with the result so every replay uses the server's exact number.
  const speed=poolSpeed(aim.power);
  const result=simulatePool({table:poolTable,balls:start,angle:aim.angle,speed,spin:aim.spin});
  const {balls,potted,first,railAfter,rails}=result;
  const eight=potted.find(([id])=>id===8);
  const objectPotted=potted.some(([id])=>id>0);
  const scratch=!balls[0];
  const firstLegal=first>0&&(state.breaking||(onEight?first===8:
    state.groups[seat]?ballGroup(first)===state.groups[seat]:first!==8));
  const foul=scratch||!firstLegal||(state.breaking?!objectPotted&&rails.filter(id=>id!==0).length<4:!objectPotted&&!railAfter);
  const reason=scratch?'scratch':!firstLegal?(first<0?'no contact':'wrong ball first'):foul?(state.breaking?'illegal break':'no cushion'):null;
  const pot=potted.find(([id])=>ballGroup(id)>0);
  if(!foul&&!state.breaking&&!state.groups[seat]&&pot){
    state.groups[seat]=ballGroup(pot[0]);state.groups[1-seat]=3-state.groups[seat];
  }
  state.last={seat,...aim,speed,duration:result.duration,start,potted,foul,reason,first,break:state.breaking,pocket:pocketValid?nominated:null};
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
  if(foul&&!balls[0])spot(balls,0);
  if(state.mode!=='solo'&&!stays&&state.winner===null)state.turn=1-seat;
  return true;
}

// ── The NPC ──────────────────────────────────────────────────────────────────
const degrees=(dx,dy)=>Math.atan2(dy,dx)*180/Math.PI;
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function clearPath(balls,from,to,skip){
  const dx=to[0]-from[0],dy=to[1]-from[1],length=Math.hypot(dx,dy)||1;
  return balls.every((ball,id)=>{
    if(!ball||skip.includes(id))return true;
    const t=Math.max(0,Math.min(length,((ball[0]-from[0])*dx+(ball[1]-from[1])*dy)/length));
    return Math.hypot(from[0]+dx/length*t-ball[0],from[1]+dy/length*t-ball[1])>=2*radius+.003;
  });
}
const level={
  easy:{aim:1.5,power:.14,sims:0,offsets:[0]},
  medium:{aim:.5,power:.06,sims:4,offsets:[0]},
  advanced:{aim:.16,power:.025,sims:6,offsets:[0,-.35,.35]},
};
const gauss=random=>(random()+random()+random()-1.5)*1.15;

function plan(state,seat,targets,cueFrom){
  const out=[];
  for(const {ball,id} of targets)for(const [pocket,{aim}] of poolTable.pockets.entries()){
    const toPocket=distance(ball,aim);
    const ux=(aim[0]-ball[0])/toPocket,uy=(aim[1]-ball[1])/toPocket;
    // Corner pockets take balls from a wide angle; side pockets need a squarer approach.
    const approach=poolTable.pockets[pocket].corner?.2:Math.abs(uy)-.55;
    if(approach<0)continue;
    if(!clearPath(state.balls,ball,aim,[id,0]))continue;
    const ghost=[ball[0]-ux*2*radius,ball[1]-uy*2*radius];
    for(const cue of cueFrom(ghost,ux,uy)){
      if(!cue)continue;
      const toGhost=distance(cue,ghost);
      if(toGhost<.03)continue;
      const cx=(ghost[0]-cue[0])/toGhost,cy=(ghost[1]-cue[1])/toGhost;
      const cut=cx*ux+cy*uy;
      if(cut<.26)continue;
      if(!clearPath(state.balls,cue,ghost,[0,id]))continue;
      // Speed for the object ball to arrive at the pocket still rolling, then back to the cue.
      const objectSpeed=Math.sqrt(.6*.6+2*.2*toPocket)*1.08;
      const contact=objectSpeed/(cut*.97);
      const speed=Math.max(1.05,Math.min(7.2,Math.sqrt(contact*contact+2*.26*toGhost)));
      out.push({id,pocket,cue,angle:degrees(cx,cy),speed,
        rank:cut*2.3-toGhost*.35-toPocket*.55-(poolTable.pockets[pocket].corner?0:.25)});
    }
  }
  return out.sort((a,b)=>b.rank-a.rank);
}

function judge(state,seat,shot){
  const trial=structuredClone({...state,mode:state.mode==='solo'?'npc':state.mode});
  trial.turn=seat;
  if(!movePool(trial,seat,{kind:'shot',...shot}))return -99;
  if(trial.winner===seat)return 50;
  if(trial.winner!==null)return -60;
  const last=trial.last;
  if(last.foul)return last.reason==='scratch'?-12:-8;
  const own=last.potted.some(([id])=>id!==8&&ballGroup(id)===trial.groups[seat]);
  if(!own)return -2;
  // A potted ball is worth more when the cue ball leaves another shot.
  const next=trial.balls.flatMap((ball,id)=>ball&&id>0&&(finishGroup(trial,seat)?id===8:ballGroup(id)===trial.groups[seat])?[{ball,id}]:[]);
  const follow=plan(trial,seat,next,()=>[trial.balls[0]])[0];
  return 10+(follow?Math.max(0,follow.rank+1.5):0);
}

export function poolBot(state,seat,random,difficulty='medium'){
  const skill=level[difficulty]??level.medium;
  const cue=state.balls[0];
  const finish=shot=>({kind:'shot',...shot,
    angle:Math.round((shot.angle+gauss(random)*skill.aim)*100)/100,
    power:Math.round(Math.max(1,Math.min(100,shot.power*(1+gauss(random)*skill.power)))*10)/10});
  if(state.breaking){
    const place=[headString-.02,height/2+(random()-.5)*.2];
    const apex=state.balls.find((ball,id)=>id&&ball);
    return finish({angle:degrees(apex[0]-place[0],apex[1]-place[1]),power:difficulty==='easy'?84:96,spin:[0,-.15],cue:place});
  }
  const group=state.groups[seat], onEight=finishGroup(state,seat);
  const targets=state.balls.flatMap((ball,id)=>ball&&(onEight?id===8:id>0&&id!==8&&(!group||ballGroup(id)===group))?[{ball,id}]:[]);
  const cueFrom=state.ballInHand?(ghost,ux,uy)=>[.3,.5].map(back=>cuePlace(state.balls,ghost[0]-ux*back,ghost[1]-uy*back)):()=>[cue];
  const options=plan(state,seat,targets,cueFrom);
  const stroke=option=>({angle:option.angle,power:poolPower(option.speed),spin:[0,option.speed>3?-.1:.15],pocket:option.pocket,
    ...(state.ballInHand?{cue:option.cue}:{})});
  let pick=options[0];
  if(skill.sims&&options.length>1){
    let best=-Infinity;
    for(const option of options.slice(0,skill.sims))for(const offset of skill.offsets){
      const score=judge(state,seat,{...stroke(option),angle:option.angle+offset})+option.rank*.2;
      if(score>best){best=score;pick={...option,angle:option.angle+offset};}
    }
  }else if(options.length&&difficulty==='easy')pick=options[Math.floor(random()*Math.min(3,options.length))];
  if(pick)return finish(stroke(pick));
  // No pot on: roll a legal ball firmly enough to reach a cushion.
  const from=state.ballInHand?cuePlace(state.balls,headSpot[0],headSpot[1])??cue:cue;
  const near=targets.map(target=>({...target,d:distance(from,target.ball)})).sort((a,b)=>a.d-b.d)[0];
  const aim=near?degrees(near.ball[0]-from[0],near.ball[1]-from[1]):0;
  return finish({angle:aim,power:poolPower(Math.min(5,1.6+(near?.d??1)*.9)),spin:[0,0],pocket:0,...(state.ballInHand?{cue:from}:{})});
}

// Shots replay in real time; a long slow roll-out runs faster after six seconds.
export const poolPlayback=duration=>duration<=6?duration:6+(duration-6)/2.5;
export const poolSimTime=elapsed=>elapsed<=6?elapsed:6+(elapsed-6)*2.5;
