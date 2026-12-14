import * as T from 'three';
import {actor} from './visit-people.js';
import {arm} from './character-poses.js';
import {dressStreetPerson} from './street-wardrobe.js';
import {constrain,waypoint} from './nkuto-floor.js';

export function havenGuide({scene,cart,wheels},scaleX=1,scaleZ=1){
  let person,hands,finished=false,request='park';
  const grip=new T.Vector3(),where=new T.Vector3(-2.74,0,.12);
  cart.visible=false;
  const group=new T.Group();scene.add(group);
  // Load the same character rig used by the mall. Never release model-cache
  // geometry with the shop furnishings on close.
  const ready=actor(group,'customer','Idle',{relaxedStanding:true}).then(p=>{
    if(finished){p.dispose();return;}
    person=p;
    dressStreetPerson(person,{top:'#643527',bottom:'#30241e',hair:'wrap',hairColor:0x4b2919});
    hands=[arm(person,'Left'),arm(person,'Right')];
    person.group.position.set(where.x*scaleX,0,where.z*scaleZ);
    person.group.rotation.y=Math.PI;
    cart.visible=true;
  }).catch(()=>{cart.visible=false;});
  let side=-1;
  function tick(dt,visitor,yaw){
    if(!person)return;
    let goal={x:-3.68,z:-3.65};
    if(request==='follow'){
      const offset=(s)=>constrain({x:visitor.x+Math.cos(yaw)*s*1.87+Math.sin(yaw)*.38,
        z:visitor.z-Math.sin(yaw)*s*1.87+Math.cos(yaw)*.38},.88);
      // Meet arrivals just inside the doorway, leaving the threshold clear.
      goal=visitor.z>5.65&&Math.abs(visitor.x)<1.4
        ? {x:side*1.7,z:4.12} : offset(side);
      if(Math.hypot(goal.x-visitor.x,goal.z-visitor.z)<1.57){side=-side;goal=offset(side);}
    }
    const target=waypoint(where,goal,.88);
    const dx=target.x-where.x,dz=target.z-where.z,d=Math.hypot(dx,dz);
    const pos=person.group.position;
    const facing=d>.26?Math.atan2(-dx*scaleX,-dz*scaleZ):Math.atan2((where.x-visitor.x)*scaleX,(where.z-visitor.z)*scaleZ);
    const da=facing-person.group.rotation.y;
    person.group.rotation.y+=T.MathUtils.clamp(Math.atan2(Math.sin(da),Math.cos(da)),-dt*3.25,dt*3.25);
    const speed=d<.26?0:Math.min(2.18,Math.max(0,d-.1)*2.3)*Math.max(0,Math.cos(da));
    if(d>.1){
      where.x+=dt*speed*dx/d;where.z+=dt*speed*dz/d;
    }
    const separation=Math.hypot(where.x-visitor.x,where.z-visitor.z);
    if(separation<1.45&&separation>.001){
      where.x+=(where.x-visitor.x)*(1.45-separation)/separation;
      where.z+=(where.z-visitor.z)*(1.45-separation)/separation;
    }
    constrain(where,.88);
    where.z=Math.max(-4.15,where.z);
    pos.set(where.x*scaleX,0,where.z*scaleZ);
    person.animate(dt,speed*Math.hypot(dx*scaleX,dz*scaleZ)/Math.max(.01,d));
    cart.position.copy(pos);cart.rotation.y=person.group.rotation.y;
    for(const wheel of wheels)wheel.rotateY(speed*dt/.079);
    hands.forEach((reach,i)=>reach(cart.localToWorld(grip.set(i?.206:-.206,1.035,-.378))));
  }
  return {ready,tick,set(mode){request=mode;},dispose(){finished=true;person?.dispose();group.removeFromParent();}};
}
