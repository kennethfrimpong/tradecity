import RAPIER from '@dimforge/rapier3d-compat';

export const warmLudoDice = () => RAPIER.init();

const axes = [[0,1,0],[1,0,0],[0,0,1],[0,0,-1],[-1,0,0],[0,-1,0]];
const half = .27;
const bounded = (value,limit) => Number.isFinite(value)?Math.max(-limit,Math.min(limit,Math.round(value))):0;
export const diceFlick = input => [bounded(input?.[0],100),bounded(input?.[1],100)];
function rotationY([x,y,z],q){
  return y+2*(x*(q.x*q.y+q.z*q.w)+z*(q.y*q.z-q.x*q.w)-y*(q.x*q.x+q.z*q.z));
}

export function diceToss(seed,flick,record=false) {
  const [dx,dz]=diceFlick(flick);
  let state=seed>>>0||1;
  const random=()=>{
    state^=state<<13;state^=state>>>17;state^=state<<5;
    return (state>>>0)/4294967296;
  };
  const world=new RAPIER.World({x:0,y:-9.81,z:0});
  const frames=[];
  try {
    world.timestep=1/90;
    const boundary=(x,y,z,w,h,d)=>world.createCollider(RAPIER.ColliderDesc.cuboid(w,h,d).setTranslation(x,y,z).setRestitution(.38).setFriction(.72));
    boundary(0,-.09,0,2.55,.09,1.61);
    for(const edge of [-1,1]){
      boundary(edge*2.55,.30,0,.10,.57,1.61);
      boundary(0,.30,edge*1.61,2.55,.57,.10);
    }
    const u=random(),a=random()*Math.PI*2,b=random()*Math.PI*2;
    const body=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(dx===0?-.72:-Math.sign(dx)*.75,.67,dz===0?.14:-Math.sign(dz)*.37)
      .setRotation({x:Math.sqrt(1-u)*Math.sin(a),y:Math.sqrt(1-u)*Math.cos(a),z:Math.sqrt(u)*Math.sin(b),w:Math.sqrt(u)*Math.cos(b)})
      .setLinearDamping(.19).setAngularDamping(.28).setCcdEnabled(true));
    world.createCollider(RAPIER.ColliderDesc.roundCuboid(half-.036,half-.036,half-.036,.036).setRestitution(.39).setFriction(.65),body);
    body.setLinvel({x:dx*.034+(random()-.5)*1.1+(dx===0?1.35:0),y:1.9+Math.hypot(dx,dz)*.012,z:dz*.025+(random()-.5)*1.3},true);
    body.setAngvel({x:dz*.079+7+random()*10,y:(random()-.5)*15,z:-dx*.082-7-random()*11},true);
    const sample=()=>{
      if(!record)return;
      const {x,y,z}=body.translation(), {x:a,y:b,z:c,w}=body.rotation();
      frames.push([x,y,z,a,b,c,w]);
    };
    let steps=0;
    for(let step=0;step<270;step++){
      if(step%3===0)sample();
      world.step();steps++;
      const v=body.linvel(),r=body.angvel();
      if(step>48&&Math.hypot(v.x,v.y,v.z)<.033&&Math.hypot(r.x,r.y,r.z)<.11)break;
    }
    sample();
    const q=body.rotation();
    const order=axes.map((axis,i)=>({face:i+1,up:rotationY(axis,q)})).sort((a,b)=>b.up-a.up);
    return {face:order[0].face,frames,duration:Math.max(1000,Math.round(steps*1000/90))};
  }finally{world.free();}
}

// The HUD and physical tabletop replay the same launch. Share its sampled
// frames without retaining a match history or caching authoritative rolls.
const replays=new Map();
export function replayToss(seed,flick){
  const key=[seed,...diceFlick(flick)].join('/');
  if(!replays.has(key)){
    if(replays.size>=12)replays.delete(replays.keys().next().value);
    replays.set(key,diceToss(seed,flick,true));
  }
  return replays.get(key);
}
