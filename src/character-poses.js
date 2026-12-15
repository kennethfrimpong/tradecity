import * as THREE from 'three';

const pos=new THREE.Vector3(), delta=new THREE.Vector3(), bend=new THREE.Vector3();
const elbow=new THREE.Vector3(), root=new THREE.Vector3(), tip=new THREE.Vector3();
const q=new THREE.Quaternion(), parentQ=new THREE.Quaternion(), nextQ=new THREE.Quaternion();
function aim(bone,child,target,weight){
  bone.getWorldPosition(pos);child.getWorldPosition(tip);
  delta.subVectors(target,pos).normalize();tip.sub(pos).normalize();
  q.setFromUnitVectors(tip,delta);
  bone.getWorldQuaternion(nextQ).premultiply(q);
  bone.parent.getWorldQuaternion(parentQ).invert();
  bone.quaternion.slerp(nextQ.premultiply(parentQ),weight);
}
// Solve against the character's own bone lengths in world space.
function limb(person,upperName,lowerName,endName,pole,scale=1){
  const upper=person.body.getObjectByName(upperName);
  const lower=person.body.getObjectByName(lowerName);
  const end=person.body.getObjectByName(endName);
  const a=lower.position.length()*scale,b=end.position.length()*scale;
  const toward=new THREE.Vector3(),target=new THREE.Vector3();
  return (worldPoint,weight=1)=>{
    if(weight<.001)return;
    upper.getWorldPosition(root);
    toward.subVectors(worldPoint,root);
    const length=THREE.MathUtils.clamp(toward.length(),Math.abs(a-b)+.002,a+b-.004);
    toward.normalize();target.copy(root).addScaledVector(toward,length);
    person.group.getWorldQuaternion(parentQ);
    bend.copy(pole).applyQuaternion(parentQ);
    bend.addScaledVector(toward,-bend.dot(toward)).normalize();
    const along=(length*length+a*a-b*b)/(2*length);
    elbow.copy(root).addScaledVector(toward,along).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)));
    aim(upper,lower,elbow,weight);aim(lower,end,target,weight);
  };
}

// `pole` (character space) is where the elbow points; the default bends it out to the side.
export function arm(person,side,pole,scale) {
  return limb(person,side+'Arm',side+'ForeArm',side+'Hand',pole??new THREE.Vector3(side==='Right'?1:-1,-.42,.12),scale);
}

export function leg(person,side,pole) {
  return limb(person,side+'UpLeg',side+'Leg',side+'Foot',pole??new THREE.Vector3(side==='Right'?.14:-.14,0,-1),person.unit??1);
}

export function walkingContacts(person) {
  const {damp,smoothstep}=THREE.MathUtils;
  const feet=['Left','Right'].map(side=>({
    foot:person.body.getObjectByName(side+'Foot'), plant:leg(person,side),
    anchor:new THREE.Vector3(), planted:false, weight:0,
  }));
  const current=new THREE.Vector3(), target=new THREE.Vector3();
  let lastHeight;
  return (dt,phase,moving,active)=>{
    const height=person.group.position.y;
    for(const [index,limb] of feet.entries()){
      const stance=(phase+index*.5)%1;
      const planted=active&&moving>.15&&stance>=.34&&stance<.70;
      limb.foot.getWorldPosition(current);
      const changedFloor=lastHeight!==undefined&&Math.abs(height-lastHeight)>.18;
      const outOfReach=Math.hypot(current.x-limb.anchor.x,current.z-limb.anchor.z)>.37;
      if(changedFloor||!active){limb.planted=false;limb.weight=0;continue;}
      if(planted&&(!limb.planted||outOfReach)){
        limb.anchor.copy(current);
        limb.weight=outOfReach?0:limb.weight;
      }
      limb.planted=planted;
      const unlocked=1-smoothstep(stance,.62,.70);
      limb.weight=damp(limb.weight,planted?unlocked*Math.min(1,moving*1.45):0,planted?63:27,dt);
      if(limb.weight<.015||outOfReach&&!planted)continue;
      target.copy(limb.anchor);
      target.y=Math.max(target.y,height+.042);
      const reach=Math.hypot(current.x-target.x,current.z-target.z);
      limb.plant(target,limb.weight*(1-smoothstep(reach,.235,.37)));
    }
    lastHeight=height;
  };
}

export function pivotSteps(person) {
  const {group,body}=person;
  const {damp,clamp,smoothstep}=THREE.MathUtils;
  const hips=body.getObjectByName('Hips');
  const frame=group.getWorldQuaternion(new THREE.Quaternion()).invert();
  const up=new THREE.Vector3(0,1,0), parent=new THREE.Quaternion(), turn=new THREE.Quaternion();
  const goal=new THREE.Vector3(), from=new THREE.Vector3(), to=new THREE.Vector3();
  const fromRotation=new THREE.Quaternion(), toRotation=new THREE.Quaternion();
  const feet=['Left','Right'].map((side,index)=>{
    const foot=body.getObjectByName(side+'Foot');
    const local=group.worldToLocal(foot.getWorldPosition(new THREE.Vector3()));
    local.z+=(index?1:-1)*.028;
    const neutral=foot.getWorldQuaternion(new THREE.Quaternion()).premultiply(frame);
    return {foot,local,neutral,anchor:new THREE.Vector3(),orientation:new THREE.Quaternion(),solve:leg(person,side)};
  });
  let weight=0,phase=1,stepping=0,steps=0;
  const origin=group.parent;

  function apply(dt,speed,rootTurn,intent){
    // Bus and taxi entry own their own foot targets.
    if(group.parent!==origin){weight=0;phase=1;return;}
    const demand=intent.present&&(Math.abs(intent.look)>.22||Math.abs(rootTurn)>.39);
    const support=1-smoothstep(speed,.12,.46);
    const available=demand?1:phase<1?.83:0;
    const previous=weight;
    weight=damp(weight,available*support,demand?10:13,dt);
    if(weight<.02){phase=1;return;}
    if(previous<.02){
      for(const limb of feet){limb.foot.getWorldPosition(limb.anchor);limb.foot.getWorldQuaternion(limb.orientation);}
      stepping=intent.look>0?1:0;
    }
    if(phase>=1&&demand&&Math.abs(rootTurn)>.33&&support>.29){
      const limb=feet[stepping];
      phase=0;
      from.copy(limb.anchor);fromRotation.copy(limb.orientation);
      const yaw=group.rotation.y+clamp(rootTurn*.16,-.33,.33);
      turn.setFromAxisAngle(up,yaw);
      to.copy(limb.local).multiply(group.scale).applyQuaternion(turn).add(group.position);
      toRotation.copy(turn).multiply(limb.neutral);
    }
    if(phase<1){
      const limb=feet[stepping];
      phase=Math.min(1,phase+dt/(.24+.07*support));
      const plant=smoothstep(phase,0,1);
      limb.anchor.copy(from).lerp(to,plant);
      limb.anchor.y+=Math.sin(phase*Math.PI)*(.058+.018*support);
      limb.orientation.copy(fromRotation).slerp(toRotation,plant);
      if(phase===1){stepping=1-stepping;steps++;}
    }
    hips.position.y-=.029*weight;
    hips.position.x+=(stepping?.017:-.017)*weight*Math.sin(phase*Math.PI);
    for(const limb of feet){
      // Fade a contact if a walking character has already left its footprint.
      const natural=group.localToWorld(goal.copy(limb.local));
      const reach=Math.hypot(natural.x-limb.anchor.x,natural.z-limb.anchor.z);
      const blend=weight*(1-smoothstep(reach,.23,.44));
      limb.solve(limb.anchor,blend);
      limb.foot.parent.getWorldQuaternion(parent).invert();
      limb.foot.quaternion.slerp(turn.copy(limb.orientation).premultiply(parent),blend);
    }
  }
  return {apply,count:()=>steps};
}

export function standingPose(person) {
  const { group, body } = person;
  const hips = body.getObjectByName('Hips');
  const chest = body.getObjectByName('Spine1');
  const head = body.getObjectByName('Head');
  const leftArm = body.getObjectByName('LeftArm');
  const rightArm = body.getObjectByName('RightArm');
  const frame = group.getWorldQuaternion(new THREE.Quaternion()).invert();
  const up = new THREE.Vector3(0, 1, 0);
  const feet = ['Left', 'Right'].map((side, index) => {
    const foot = body.getObjectByName(side + 'Foot');
    const anchor = group.worldToLocal(foot.getWorldPosition(new THREE.Vector3()));
    const sign = index ? 1 : -1;
    anchor.x *= 1.09;
    anchor.z += sign * .045;
    const orientation = foot.getWorldQuaternion(new THREE.Quaternion()).premultiply(frame);
    orientation.premultiply(new THREE.Quaternion().setFromAxisAngle(up, -sign * .067));
    return { foot, anchor, orientation, plant: leg(person, side) };
  });
  const target = new THREE.Vector3();
  const worldTurn = new THREE.Quaternion(), parentTurn = new THREE.Quaternion();
  const { damp, smoothstep } = THREE.MathUtils;
  let elapsed = 0, breathing = 0, weight = 0, load = .36, support = 1, intendedLoad = .64;
  let shiftAt = 2.6, lastShift = -5, shifts = 0;

  return (dt, rest, turnSpeed, attention) => {
    const settled = rest * rest * (1 - smoothstep(Math.abs(turnSpeed), .40, 2.2));
    weight = damp(weight, settled, settled < weight ? 20 : 8, dt);
    breathing += dt;
    if (settled > .86) {
      elapsed += dt;
      if (elapsed >= shiftAt) {
        support *= -1;
        shifts++;
        intendedLoad = support * (.62 + .27 * (.5 + .5 * Math.sin(shifts * 1.92)));
        lastShift = elapsed;
        shiftAt += 5.6 + .97 * Math.sin(shifts * 2.41);
      }
    } else if (settled < .42) {
      elapsed = 0;
      lastShift = -5;
      shiftAt = 2.6;
    }
    if (weight < .003) return;

    load = damp(load, intendedLoad, 1.85, dt);
    const air = Math.sin(breathing * 1.55 + .28 * Math.sin(breathing * .43));
    const sway = load * weight;
    hips.position.x += .073 * sway;
    hips.position.y -= (.027 + .012 * Math.abs(load) - .006 * air) * weight;
    hips.position.z += .016 * sway;
    hips.rotation.z += .10 * sway;
    hips.rotation.y += .078 * sway;
    chest.rotation.z -= .155 * sway;
    chest.rotation.y -= .13 * sway;
    chest.rotation.x += (.028 * air - .026) * weight;
    leftArm.rotation.z -= (.040 + .032 * load) * weight;
    rightArm.rotation.z += (.040 - .032 * load) * weight;
    leftArm.rotation.x += .049 * sway;
    rightArm.rotation.x -= .049 * sway;

    const afterShift = elapsed - lastShift;
    const glance = smoothstep(afterShift, .26, 1.10) * (1 - smoothstep(afterShift, 1.45, 2.55));
    head.rotation.y += .31 * support * glance * weight * (1 - smoothstep(Math.abs(attention), .12, .40));
    head.rotation.z += .042 * sway;

    const planted = smoothstep(weight, .24, .96);
    for (const { foot, anchor, orientation, plant } of feet) {
      plant(group.localToWorld(target.copy(anchor)), planted);
      group.getWorldQuaternion(worldTurn).multiply(orientation);
      foot.parent.getWorldQuaternion(parentTurn).invert();
      foot.quaternion.slerp(worldTurn.premultiply(parentTurn), planted);
    }
  };
}

export function fitBasin(person,pan){
  const head=person.body.getObjectByName('Head');
  const crown=head.worldToLocal(person.group.localToWorld(new THREE.Vector3(0,1.715,-.025)));
  const pad=new THREE.Mesh(new THREE.TorusGeometry(.092,.031,9,25),new THREE.MeshStandardMaterial({color:0x9a634b,roughness:1}));
  pad.rotation.x=Math.PI/2;pad.position.y=-.067;pan.add(pad);
  person.group.add(pan);
  const reach=arm(person,'Right'),target=new THREE.Vector3();
  const {damp,smoothstep,clamp}=THREE.MathUtils;
  let weight=.4,braking=0,turning=0,previousSpeed=0,previousYaw=person.group.rotation.y;
  return (dt,speed)=>{
    const yaw=person.group.rotation.y,delta=yaw-previousYaw;
    turning=damp(turning,Math.atan2(Math.sin(delta),Math.cos(delta))/dt*speed,9,dt);
    braking=damp(braking,(speed-previousSpeed)/dt,11,dt);
    previousYaw=yaw;previousSpeed=speed;
    target.copy(crown);head.localToWorld(target);
    person.group.worldToLocal(target);pan.position.copy(target);pan.position.y+=.095;
    // The basin follows the padded contact point with a small lag into each turn.
    pan.rotation.z=clamp(turning*.065,-.085,.085);
    pan.rotation.x=clamp(braking*.035,-.065,.065);
    const instability=Math.max(smoothstep(Math.abs(turning),.23,.85),smoothstep(Math.abs(braking),.38,1.35));
    weight=damp(weight,.04+.96*instability,instability>weight?7:3.2,dt);
    target.set(.246,.026,-.105);pan.localToWorld(target);reach(target,weight);
  };
}

