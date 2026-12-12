import { trackAt,lapLength,nearestTrack } from './sports-layout.js';
export {trackAt,lapLength};
export const laps=3,lapOptions=[3,5,10],raceLimit=300000;
export const raceLaps=n=>lapOptions.includes(n)?n:laps;
export const raceTime=points=>((1500-points)*.2).toFixed(1)+' s';
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export function race(seats,time,rounds=laps){
  const goal=raceLaps(rounds);
  return {cars:Array.from({length:seats},(_,i)=>{
    const s=-2-3.3*i,lane=seats===1?0:i%2?1.6:-1.6;
    const v=trackAt(s,lane);
    return {s,lane,x:v.x,z:v.z,yaw:Math.atan2(v.dz,v.dx),v:0,side:0,steer:0,lock:0,spin:0,
      gas:false,brake:false,inputAt:0,finish:null,slot:i,lapAt:0,best:0};
  }),laps:goal,green:time+7000,elapsed:-7000,deadline:goal*100000};
}
export function drive(state,seat,input,time){
  const c=state.cars[seat];
  if(!c||c.finish!==null||!Number.isFinite(input.steer)||Math.abs(input.steer)>1||typeof input.gas!=='boolean'||typeof input.brake!=='boolean')return;
  c.steer=input.steer;c.gas=input.gas;c.brake=input.brake;c.inputAt=time;
  if(input.recover===true&&c.v<2&&time>=state.green&&time>=(c.recovery??0)){
    const p=trackAt(c.s,c.lane*.45);
    c.x=p.x;c.z=p.z;c.yaw=Math.atan2(p.dz,p.dx);c.v=c.side=c.lock=c.spin=c.pedal=c.yawRate=0;
    c.recovery=time+2000;
  }
}
const dt=1/60;
function cpu(c,level){
  const top={easy:13,medium:17,advanced:21}[level]??17;
  const target=trackAt(c.s+4+c.v*.45);
  const error=wrap(Math.atan2(target.z-c.z,target.x-c.x)-c.yaw);
  c.steer=clamp(error*2.1,-1,1);
  const bend=Math.max(Math.abs(target.bend),Math.abs(trackAt(c.s+18).bend));
  const speed=Math.min(top,Math.sqrt(12/(bend+.001)));
  c.gas=c.v<speed;c.brake=c.v>speed+1.3;
}
function step(state,ms){
  const {cars}=state;
  cars.forEach((c,i)=>{
    if(c.finish!==null)return;
    const now=ms+state.green;
    if(state.mode==='npc'&&i===1)cpu(c,state.difficulty);
    else if(now-c.inputAt>900){c.gas=false;c.steer=0;c.brake=false;}
    const offset=Math.abs(c.lane);
    const grip=offset<4.6?1:offset<5.26?.84:offset<7.2?.42:.61;
    c.surface=offset<4.6?'road':offset<5.26?'kerb':'gravel';
    // Load the front tyres progressively. A release unwinds faster than a new turn.
    const steerRate=Math.abs(c.steer)<Math.abs(c.lock)?15:11.2-1.6*c.v/28;
    c.lock+=(c.steer-c.lock)*(1-Math.exp(-dt*steerRate));
    c.pedal=(c.pedal??0)+((c.gas?1:0)-(c.pedal??0))*(1-Math.exp(-dt*(c.brake?24:8)));
    const throttle=c.brake?-15*grip:c.pedal*(8.8*grip+2.1)-2.1;
    c.v=clamp(c.v+dt*(throttle-.013*c.v*c.v-(offset>5.26?c.v*.78:0)),0,28);
    // Heading is free. Rotation changes the body's forward and sideways
    // velocity components; tyre friction progressively arrests the slide.
    const demand=c.lock*Math.min(c.v*.31,2.27,23*grip/(c.v+.01));
    c.yawRate=(c.yawRate??0)+(demand-(c.yawRate??0))*(1-Math.exp(-dt*(8+5*grip)));
    const turn=c.yawRate;
    if(Math.abs(c.side)>3.8&&c.brake)c.spin+=Math.sign(-c.side)*dt*6;
    c.spin*=Math.exp(-dt*2.6);
    const angle=(turn+c.spin)*dt;
    c.yaw=wrap(c.yaw+angle);
    const side=c.side*Math.cos(angle)-c.v*Math.sin(angle);
    c.v=Math.max(0,c.v*Math.cos(angle)+c.side*Math.sin(angle));
    c.side=side*Math.exp(-dt*grip*(c.brake?3.8:7.6));
    const fx=Math.cos(c.yaw),fz=Math.sin(c.yaw);
    c.x+=dt*(fx*c.v-fz*c.side);c.z+=dt*(fz*c.v+fx*c.side);
    const p=nearestTrack(c.x,c.z,c.s);
    const previous=c.s;
    c.s=p.s+Math.round((previous-p.s)/lapLength)*lapLength;
    c.lane=p.lane;
    if(Math.abs(c.lane)>7.1){
      const sign=Math.sign(c.lane),over=c.lane-sign*7.05;
      c.x+=p.dz*over;c.z-=p.dx*over;c.lane=sign*7.05;
      const tangent=Math.atan2(p.dz,p.dx);
      const hit=Math.sin(c.yaw-tangent)*sign;
      if(hit>0){
        c.v*=.88-.61*hit;
        c.yaw=wrap(tangent+(Math.cos(c.yaw-tangent)>0?-sign*.16:Math.PI+sign*.16));
        c.side=0;c.spin=0;c.impact=ms;
      }
    }
    const lap=Math.floor(c.s/lapLength);
    if(lap>0&&lap>Math.floor(previous/lapLength)&&lap>(c.completed??0)){
      c.completed=lap;c.best=Math.min(c.best||Infinity,Math.round(ms-c.lapAt));c.lapAt=ms;
    }
    if(c.s>=lapLength*state.laps){
      c.finish=Math.round(ms);
      // Only the standard three-lap distance competes on the weekly board.
      state.score[i]=Math.max(0,1500-Math.round(ms/200));
      state.deadline=Math.min(state.deadline,ms+30000);
    }
  });
  for(let i=0;i<cars.length;i++)for(let j=0;j<i;j++){
    const a=cars[i],b=cars[j];
    if(a.finish!==null||b.finish!==null)continue;
    const x=a.x-b.x,z=a.z-b.z,d=Math.hypot(x,z);
    if(d>2.05)continue;
    const nx=d?x/d:1,nz=d?z/d:0;
    const dot=c=>nx*Math.cos(c.yaw)+nz*Math.sin(c.yaw);
    const across=c=>nz*Math.cos(c.yaw)-nx*Math.sin(c.yaw);
    const depth=1.33+.34*(Math.abs(dot(a))+Math.abs(dot(b)))-d;
    if(depth<=0)continue;
    const speed=c=>dot(c)*c.v+across(c)*c.side;
    const impulse=.59*Math.max(0,speed(b)-speed(a));
    for(const [c,k] of [[a,1],[b,-1]]){
      c.x+=nx*depth*.51*k;c.z+=nz*depth*.51*k;
      c.v=Math.max(0,c.v+dot(c)*k*impulse);c.side+=across(c)*k*impulse;
      if(impulse>2){c.spin+=k*across(c)*Math.min(5,impulse*.45);c.impact=ms;}
    }
  }
}
export function advanceRace(state,time){
  if(state.winner!==null)return false;
  const target=Math.min(state.deadline,time-state.green);
  if(target<=state.elapsed)return false;
  if(state.elapsed<0)state.elapsed=Math.min(0,target);
  while(state.elapsed+dt*1000<=Math.min(target,state.deadline)){
    state.elapsed+=dt*1000;step(state,state.elapsed);
  }
  state.revision++;
  if(target>=state.deadline||state.cars.every(c=>c.finish!==null)){
    const best=Math.min(...state.cars.map(c=>c.finish??Infinity));
    const winners=state.cars.flatMap((c,i)=>c.finish===best?[i]:[]);
    state.winner=winners.length===1?winners[0]:-1;
  }
  return true;
}

// Presentation only. Bridge short gaps between room snapshots with the
// same tyre grip, steering, braking and barriers used by the race official.
// Never write predicted collisions, lap times or scores into the match.
export function raceMotion(state,seat,command,age){
  if(state.elapsed<0||state.winner!==null||age<dt)return state.cars;
  const view={...state,cars:state.cars.map(c=>({...c})),score:[...state.score]};
  if(command)drive(view,seat,command,state.green+state.elapsed);
  advanceRace(view,state.green+state.elapsed+Math.min(age,.14)*1000);
  return view.cars;
}

// Render local driving between server ticks without letting packet arrival jitter
// reset the display clock. Only official state is allowed to award a lap.
export function kartPresenter(){
  let epoch,shown,source,offset;
  const last=new Map();
  return (s,seat,input,now,frame)=>{
    if(epoch!==s.started||s.elapsed<0||s.winner!==null||shown==null||Math.abs(s.elapsed-shown)>700){
      last.clear();epoch=s.started;shown=s.elapsed;offset=now-s.elapsed;source=s.elapsed;
      if(s.elapsed<0||s.winner!==null)return s.cars;
    }
    if(s.elapsed!==source){
      // Follow the least delayed packets. Recover slowly as the connection changes.
      offset=Math.min(offset+1.25,now-s.elapsed);
      source=s.elapsed;
    }
    const ms=1000*frame;
    const goal=now-offset+25;
    shown=Math.min(s.elapsed+255,Math.max(s.elapsed,shown+ms+clamp((goal-shown-ms)*.12,-ms*.08,ms*.08)));
    const v={...s,cars:s.cars.map(c=>({...c})),score:[...s.score]};
    if(input)drive(v,seat,input,s.green+s.elapsed);
    advanceRace(v,s.green+shown);
    const rem=clamp((shown-v.elapsed)*.001,0,dt);
    for(const c of v.cars){
      if(c.finish!=null)continue;
      const a=Math.cos(c.yaw),b=Math.sin(c.yaw);
      c.x+=rem*(a*c.v-b*c.side);c.z+=rem*(b*c.v+a*c.side);c.yaw+=rem*(c.yawRate||0);
      const old=last.get(c.slot);
      if(old){
        const dx=c.x-old.x,dz=c.z-old.z;
        const length=Math.hypot(dx,dz),max=frame*(Math.max(old.v,c.v)*1.19+2.5);
        if(length<5&&length>max){
          c.x=old.x+dx*max/length;c.z=old.z+dz*max/length;
        }
      }
      last.set(c.slot,c);
    }
    return v.cars;
  };
}
