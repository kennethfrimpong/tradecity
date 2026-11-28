import { MathUtils } from 'three';

const { clamp, damp, smoothstep } = MathUtils;
const angle = radians => Math.atan2(Math.sin(radians),Math.cos(radians));

export function turnToward(person, x,z,dt,response=5,walking=false) {
  if(x*x+z*z<.000005)return;
  const body=person.group.rotation, motion=person.turn;
  const goal=Math.atan2(-x,-z);
  let remaining=angle(goal-body.y);
  if(!motion){body.y+=remaining*(1-Math.exp(-response*dt));return;}
  const changed=Math.abs(angle(goal-motion.goal))>.58;
  const preparing=!walking&&Math.abs(remaining)>.29&&(changed||!motion.present&&!motion.facedLastStep);
  if(Math.abs(remaining)>2.91&&Math.abs(motion.rate)>.23)remaining=Math.sign(motion.rate)*Math.abs(remaining);
  if(preparing)motion.lead=.105;
  motion.lead=walking?0:Math.max(0,motion.lead-dt);
  motion.present=true;
  motion.goal=goal;
  const limit=walking?2.75:2.28;
  const desired=motion.lead?0:clamp(remaining*response*.88,-limit,limit);
  motion.rate=damp(motion.rate,desired,walking?9:8,dt);
  const step=motion.rate*dt;
  if(step*remaining>0&&Math.abs(step)>Math.abs(remaining)){body.y+=remaining;motion.rate=0;}
  else body.y+=step;
  motion.look=angle(goal-body.y);
}

function giveRouteRoom(state,p,x,z,freedom) {
  if(!freedom)return {x,z};
  let arc=state.arc;
  if(!arc||Math.hypot(x-arc.x,z-arc.z)>.05){
    const dx=x-p.x,dz=z-p.z,length=Math.hypot(dx,dz)||1;
    state.legs=(state.legs??0)+1;
    const side=Math.sin(state.legs*2.17+(state.strideOffset??0));
    const amount=Math.min(.79,Math.max(0,length-1.10)*.16)*freedom;
    arc=state.arc={x,z,sx:p.x,sz:p.z,dx:dx/length,dz:dz/length,length,offset:amount*(side<0?-.95:1)};
  }
  const progress=((p.x-arc.sx)*arc.dx+(p.z-arc.sz)*arc.dz+.81)/arc.length;
  const offset=arc.offset*Math.sin(Math.PI*clamp(progress,0,1));
  const distance=clamp(progress,0,1)*arc.length;
  return {x:arc.sx+arc.dx*distance-arc.dz*offset,z:arc.sz+arc.dz*distance+arc.dx*offset};
}

export function walkVelocity(state,p,x,z,pace,dt,nearby,stopping=true,{person,next,freedom=1,precision=false}={}) {
  const distance=Math.hypot(x-p.x,z-p.z);
  const aim=giveRouteRoom(state,p,x,z,freedom);
  const travel=Math.hypot(aim.x-p.x,aim.z-p.z)||1;
  let fx=(aim.x-p.x)/travel,fz=(aim.z-p.z)/travel;
  const body=person?.group.rotation;
  let bend=0;
  if(next && !stopping && distance<1.35){
    const [nx,nz]=next;
    const outgoing=Math.atan2(nx-x,nz-z);
    bend=angle(outgoing-Math.atan2(fx,fz));
    const strength=(1-smoothstep(distance,.23,1.35))*.43;
    const curve=Math.atan2(fx,fz)+clamp(bend,-1.1,1.1)*strength;
    fx=Math.sin(curve);fz=Math.cos(curve);
  }
  const sideX=-fz,sideZ=fx;
  state.clock=(state.clock??0)+dt;
  let sideways=0,clearance=1,closest=Infinity,passing=null,side=state.passSide??-1;
  for(const other of nearby){
    if(other===p)continue;
    const dx=other.x-p.x,dz=other.z-p.z;
    if(Math.abs(dx)>2.35||Math.abs(dz)>2.35)continue;
    const ahead=dx*fx+dz*fz, lateral=sideX*dx+sideZ*dz;
    if(ahead<.04||ahead>2.10||Math.abs(lateral)>.83)continue;
    if(ahead<closest){
      closest=ahead;passing=other;
      side=state.passing===other?side:Math.abs(lateral)<.18?-1:-Math.sign(lateral);
      sideways=side*(1-ahead/2.1)*Math.pow(1-Math.abs(lateral)/.95,1.55)*1.26;
    }
    if(ahead<.78&&Math.abs(lateral)<.41)clearance=Math.min(clearance,.25+ahead*.62);
  }
  state.passing=passing;
  state.passSide=side;
  state.yield=damp(state.yield??0,sideways,4.2,dt);
  fx+=sideX*state.yield;
  fz+=sideZ*state.yield;
  const norm=Math.hypot(fx,fz)||1;
  fx/=norm;fz/=norm;
  if(person)turnToward(person,fx,fz,dt,4.55,true);
  const drift=body?Math.abs(angle(Math.atan2(-fx,-fz)-body.y)):0;
  const turning=1-.89*smoothstep(drift,.35,1.85);
  // Ease through a short step before pushing off again. Keep the last few
  // centimetres of precise approaches live for props and handoff marks.
  const ease=stopping?Math.max(precision?.24:0,smoothstep(distance,.04,.93)):smoothstep(distance,.01,.28);
  const curveSpeed=1-.32*smoothstep(Math.abs(bend),.44,1.36)*(1-smoothstep(distance,.22,1.41));
  const speed=pace*clearance*ease*turning*curveSpeed*(.95+.075*Math.sin(state.clock*1.18+(state.strideOffset??0)));
  const accel=speed<Math.hypot(state.vx??0,state.vz??0)?8:5;
  state.vx=damp(state.vx??0,fx*speed,accel,dt);
  state.vz=damp(state.vz??0,fz*speed,accel,dt);
  return Math.hypot(state.vx,state.vz);
}

export function gazeAt(person, target) {
  const p=person.group.position;
  if(Math.hypot(target.x-p.x,target.z-p.z)>4.7)return 0;
  const a=Math.atan2(p.x-target.x,p.z-target.z)-person.group.rotation.y;
  const angle=Math.atan2(Math.sin(a),Math.cos(a));
  return Math.abs(angle)<1.28?angle:0;
}
