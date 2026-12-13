import * as THREE from 'three';
import {compactHunter,hunterWalls} from './hide-seek-layout.js';
import {beastRig} from './hunt-beasts.js';
import {octopusRig} from './hunt-octopus.js';

// Street and practice avatars share the same hunter rig and coordinate frame.
const rigs=new WeakMap();
export function monsterRig(kind){
  return kind==='octopus'?octopusRig():beastRig(kind);
}
export function skinHunter(avatar,hunter,speed){
  let rig=rigs.get(avatar);
  if(!rig&&!hunter)return;
  if(rig&&rig.kind!==hunter?.creature){
    rig.carrier.removeFromParent();rig.dispose();rigs.delete(avatar);avatar.body.visible=true;rig=null;
  }
  if(!hunter)return;
  if(!rig){
    rig=monsterRig(hunter.creature);rig.kind=hunter.creature;
    rig.carrier=new THREE.Group();rig.carrier.add(rig.group);
    rig.up=new THREE.Vector3();rig.forward=new THREE.Vector3();rig.right=new THREE.Vector3();
    rig.basis=new THREE.Matrix4();rig.target=new THREE.Quaternion();rig.local=new THREE.Quaternion();
    avatar.group.add(rig.carrier);avatar.body.visible=false;rigs.set(avatar,rig);
  }
  const now=performance.now()*.001,dt=Math.min(.1,now-(rig.time??now));
  const {x,y,z}=avatar.group.position;
  let frame=hunter.wall;
  // Remote avatars derive a wall normal solely from their visible snapshots.
  if(!frame&&y>.38){
    const plane=hunterWalls.find(([axis,line,,lo,hi,h])=>{
      const along=axis===2?x:z;
      return y<=h+.15&&Math.abs((axis===2?z:x)-line)<.24&&along>=lo-.2&&along<=hi+.2;
    });
    if(plane){
      const [axis,,sign]=plane,dir=Math.sign(axis===2?-Math.sin(avatar.group.rotation.y):-Math.cos(avatar.group.rotation.y))||1;
      frame={axis,sign,dir,pitch:Math.atan2(y-(rig.y??y),dt*2+.001),lean:1};
    }
  }
  rig.target.identity();
  if(frame){
    const {axis,sign,dir,pitch,lean}=frame;
    rig.up.set(axis===0?sign:0,0,axis===2?sign:0);
    const lateral=-dir*Math.cos(pitch);
    rig.forward.set(axis===2?lateral:0,-Math.sin(pitch),axis===0?lateral:0);
    rig.right.crossVectors(rig.up,rig.forward);
    rig.local.setFromRotationMatrix(rig.basis.makeBasis(rig.right,rig.up,rig.forward))
      .premultiply(rig.target.copy(avatar.group.quaternion).invert());
    rig.target.identity().slerp(rig.local,lean);
  }
  const alpha=rig.time==null?1:1-Math.exp(-dt*17);
  rig.carrier.quaternion.slerp(rig.target,alpha);
  const scale=frame?.lean>0?.43:compactHunter(x,z)?.42:1;
  rig.carrier.scale.setScalar(THREE.MathUtils.lerp(rig.carrier.scale.x,scale,alpha));
  rig.carrier.position.y=frame?-.06:0;
  rig.y=y;rig.time=now;
  rig.animate(now,frame?6:speed,hunter.powered);
}
