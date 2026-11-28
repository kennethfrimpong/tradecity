import * as THREE from 'three';
import { arm, leg } from './character-poses.js';

const { smoothstep, lerp }=THREE.MathUtils;
const duration=3.15;

export function taxiBoarding(scene, passenger) {
  const {group,body,contact}=passenger;
  const leftFoot=body.getObjectByName('LeftFoot'),rightFoot=body.getObjectByName('RightFoot');
  const hips=body.getObjectByName('Hips'),spine=body.getObjectByName('Spine');
  const left=leg(passenger,'Left'),right=leg(passenger,'Right'),hold=arm(passenger,'Left');
  const outside=new THREE.Vector3(),leftStart=new THREE.Vector3(),rightStart=new THREE.Vector3();
  const foot=new THREE.Vector3(),step=new THREE.Vector3(),hand=new THREE.Vector3();
  let elapsed=0;
  function begin(taxi){
    const car=taxi.group;
    car.worldToLocal(leftFoot.getWorldPosition(leftStart));
    car.worldToLocal(rightFoot.getWorldPosition(rightStart));
    car.attach(group);
    outside.copy(group.position);
    contact.visible=false;
    elapsed=0;
  }

  function footArc(taxi,solve,start,x,y,z,progress,weight){
    step.set(x,y,z);foot.lerpVectors(start,step,progress);
    foot.y+=Math.sin(progress*Math.PI)*.115;
    solve(taxi.group.localToWorld(foot),weight);
  }

  function run(dt,taxi,exiting=false){
    elapsed=THREE.MathUtils.clamp(elapsed+(exiting?-dt:dt),0,duration);
    const reach=smoothstep(elapsed,.14,1.30),slide=smoothstep(elapsed,1.08,2.86);
    const sit=smoothstep(elapsed,.97,2.68),turn=smoothstep(elapsed,1.30,2.72);
    const duck=smoothstep(elapsed,.19,.82)*(1-smoothstep(elapsed,1.46,2.33));
    const z=taxi.boardingZ;
    group.position.set(lerp(outside.x,-.94,reach)+.64*slide,lerp(outside.y,.105,reach)+.037*slide,lerp(outside.z,z-.31,turn));
    group.rotation.y=lerp(-Math.PI/2,-Math.PI,turn);
    passenger.animate(dt,0,0,sit);
    hips.position.y-=.34*duck;
    spine.rotation.x+=.49*duck;
    const weight=smoothstep(elapsed,.02,.34)*(1-smoothstep(elapsed,1.89,2.45));
    footArc(taxi,left,leftStart,-.64,.235,z+.12,smoothstep(elapsed,.26,1.23),weight);
    footArc(taxi,right,rightStart,-.44,.23,z+.24,smoothstep(elapsed,.87,1.95),weight);
    hand.set(-.78,1.17,z+.49);
    hold(taxi.group.localToWorld(hand),smoothstep(elapsed,.03,.57)*(1-smoothstep(elapsed,1.77,2.52)));
    if(exiting&&elapsed===0){
      scene.attach(group);
      contact.visible=true;
      return true;
    }
    return elapsed===duration;
  }
  return {begin,run};
}
