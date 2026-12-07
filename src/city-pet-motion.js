import * as THREE from 'three';

const {clamp,lerp,smoothstep}=THREE.MathUtils;
export const PET_TURN=Math.PI*2;
export const PET_FLOOR=-.01;
const up=new THREE.Vector3(0,1,0), forward=new THREE.Vector3(0,0,1);

export function petPace(cat,run) {
  return {
    speed:lerp(cat?.61:.50,cat?1.27:1.11,run),
    cadence:lerp(cat?1.23:1.28,cat?1.88:2.03,run),
    contact:lerp(.62,.43,run),
  };
}

export function createPetFoot(side, chain) {
  const thigh=chain[1].clone().sub(chain[0]);
  const shin=chain[2].clone().sub(chain[1]);
  const thighLength=thigh.length(),shinLength=shin.length();
  thigh.normalize(); shin.normalize();
  const planted=new THREE.Vector3(), launch=new THREE.Vector3(), landing=new THREE.Vector3();
  const sole=new THREE.Vector3(), target=new THREE.Vector3(), knee=new THREE.Vector3(), pole=new THREE.Vector3();
  const kneeDirection=new THREE.Vector3(), ankleDirection=new THREE.Vector3();
  const inverse=new THREE.Quaternion(), bootRotation=new THREE.Quaternion(), turn=new THREE.Quaternion();
  const takeoffRoll=new THREE.Quaternion();
  let previous=null, plantedYaw=0, launchYaw=0, landingYaw=0;

  // Work from the model's world transform so a pet grown to street size, or one nested in a
  // player group that faces the other way, still plants its feet where the world says they are.
  const origin=new THREE.Vector3(), orientation=new THREE.Quaternion(), size=new THREE.Vector3(), facing=new THREE.Vector3();
  let unit=1, yaw=0;
  function place(out,hipX,depth,heading,advance=0) {
    const sin=Math.sin(heading),cos=Math.cos(heading);
    out.set((hipX*cos+depth*sin+advance*Math.sin(yaw))*unit+origin.x,0,
      (-hipX*sin+depth*cos+advance*Math.cos(yaw))*unit+origin.z);
  }

  // drift: how far the ground under the feet moved this frame, in world units (a treadmill).
  return function solve({model,root,upper,lower,paw,phase,pace,gait,run,speed,turnRate,floor,cat,drift=null}) {
    if(drift){planted.sub(drift);launch.sub(drift);landing.sub(drift);}
    model.updateWorldMatrix(true,false);
    model.matrixWorld.decompose(origin,orientation,size);
    unit=size.x;
    facing.copy(forward).applyQuaternion(orientation);
    yaw=Math.atan2(facing.x,facing.z);
    const step=((phase+(side>0?.5:0))%1+1)%1;
    const still=gait<.025;
    const contact=still||step<pace.contact;
    const swing=clamp((step-pace.contact)/(1-pace.contact),0,1);
    // Standing, the feet sit under the hips; walking, they land close to one line, as a person's do,
    // instead of an animal's wide track (which rocks the body side to side).
    const hipX=side*(Math.abs(chain[0].x)+(cat?.008:.012))*lerp(1,.42,clamp(gait,0,1));
    const ankleDepth=.014, strideLength=speed*pace.contact/Math.max(pace.cadence*gait,.1);
    let groundYaw=yaw, lift=0, toePitch=0;

    if(still){
      previous=null;
      place(sole,hipX,ankleDepth,yaw);
    }else if(contact){
      if(previous===null){
        place(planted,hipX,ankleDepth+strideLength*(.5-step/pace.contact),yaw);
        plantedYaw=yaw;
      }else if(!previous){
        planted.copy(landing);plantedYaw=landingYaw;
      }
      sole.copy(planted);groundYaw=plantedYaw;
    }else{
      if(previous!==false){
        if(previous===null)place(planted,hipX,ankleDepth-strideLength*.5,yaw);
        launch.copy(planted);launchYaw=previous===null?yaw:plantedYaw;
      }
      const remaining=(1-step)/Math.max(pace.cadence*gait,.16);
      const incoming=yaw+clamp(turnRate*remaining,-.60,.60)*.35;
      place(landing,hipX,ankleDepth+strideLength*.50,incoming,speed*remaining);
      const travel=smoothstep(swing,0,1);
      sole.copy(launch).lerp(landing,travel);
      groundYaw=launchYaw+Math.atan2(Math.sin(yaw-launchYaw),Math.cos(yaw-launchYaw))*travel;
      lift=Math.pow(Math.sin(Math.PI*swing),1.35)*lerp(cat?.088:.076,cat?.163:.14,run);
      toePitch=Math.sin(PET_TURN*swing)*lerp(.21,.52,run);
      landingYaw=incoming;
    }
    if(!still)previous=contact;

    // Keep contact in world space as the pelvis passes the foot. Ease into the first step.
    sole.sub(origin).applyAxisAngle(up,-yaw).divideScalar(unit);
    sole.x=lerp(hipX,sole.x,gait);
    sole.z=lerp(ankleDepth,sole.z,gait);
    sole.y=chain[2].y-floor+lift*gait;
    target.copy(sole).sub(root.position).applyQuaternion(inverse.copy(root.quaternion).invert()).sub(upper.position);
    const distance=clamp(target.length(),Math.abs(thighLength-shinLength)+.002,thighLength+shinLength-.002);
    target.normalize();
    pole.copy(forward).addScaledVector(target,-target.z).normalize();
    const projection=(thighLength**2+distance**2-shinLength**2)/(2*distance);
    knee.copy(target).multiplyScalar(projection).addScaledVector(pole,Math.sqrt(Math.max(0,thighLength**2-projection**2)));
    kneeDirection.copy(knee).normalize();
    ankleDirection.copy(target).multiplyScalar(distance).sub(knee).normalize();
    upper.quaternion.setFromUnitVectors(thigh,kneeDirection);
    lower.quaternion.setFromUnitVectors(shin,ankleDirection.applyQuaternion(inverse.copy(upper.quaternion).invert()));
    bootRotation.setFromAxisAngle(up,groundYaw-yaw+side*(cat?.075:.105));
    takeoffRoll.setFromAxisAngle(pitchAxis,toePitch*gait);
    bootRotation.multiply(takeoffRoll);
    turn.copy(root.quaternion).multiply(upper.quaternion).multiply(lower.quaternion).invert();
    paw.quaternion.copy(turn).multiply(bootRotation);
  };
}
const pitchAxis=new THREE.Vector3(1,0,0);

export function createPetReach(chain, hint=[.61,-.86,-.38]) {
  const restUpper=chain[1].clone().sub(chain[0]),restLower=chain[2].clone().sub(chain[1]);
  const upperLength=restUpper.length(),lowerLength=restLower.length();
  restUpper.normalize();restLower.normalize();
  const handDirection=new THREE.Vector3(),elbowOffset=new THREE.Vector3(),elbowDirection=new THREE.Vector3();
  const bendHint=new THREE.Vector3(...hint), target=new THREE.Vector3();
  const upperAim=new THREE.Quaternion(), lowerAim=new THREE.Quaternion(), inverse=new THREE.Quaternion();
  // bend: optional elbow direction in the upper bone's parent space, in place of the fixed hint.
  // contactYaw 'relaxed' lets the wrist hang in line with the forearm, as a person's hand does.
  return function reach(upper,lower,wrist,worldTarget,blend,contactYaw=null,contactPitch=0,bend=null) {
    target.copy(worldTarget);
    upper.parent.worldToLocal(target);
    target.sub(upper.position);
    const distance=clamp(target.length(),Math.abs(upperLength-lowerLength)+.002,upperLength+lowerLength-.003);
    target.normalize();
    const hint=bend??bendHint;
    elbowDirection.copy(hint).addScaledVector(target,-hint.dot(target)).normalize();
    const along=(upperLength**2+distance**2-lowerLength**2)/(2*distance);
    elbowOffset.copy(target).multiplyScalar(along).addScaledVector(elbowDirection,Math.sqrt(Math.max(0,upperLength**2-along**2)));
    upperAim.setFromUnitVectors(restUpper,elbowDirection.copy(elbowOffset).normalize());
    handDirection.copy(target).multiplyScalar(distance).sub(elbowOffset).normalize().applyQuaternion(inverse.copy(upperAim).invert());
    lowerAim.setFromUnitVectors(restLower,handDirection);
    upper.quaternion.slerp(upperAim,blend);
    lower.quaternion.slerp(lowerAim,blend);
    if(contactYaw==='relaxed'){
      wrist.rotation.x=lerp(wrist.rotation.x,contactPitch,blend);
      wrist.rotation.y=lerp(wrist.rotation.y,0,blend);
      wrist.rotation.z=lerp(wrist.rotation.z,0,blend);
    }else if(contactYaw!==null){
      const parentRotation=lower.getWorldQuaternion(inverse);
      upperAim.setFromAxisAngle(up,contactYaw);
      upperAim.multiply(lowerAim.setFromAxisAngle(pitchAxis,contactPitch));
      wrist.quaternion.slerp(parentRotation.invert().multiply(upperAim),blend);
    }else{
      wrist.rotation.x=lerp(wrist.rotation.x,-.31,blend);
      wrist.rotation.y=lerp(wrist.rotation.y,.17,blend);
    }
  };
}
