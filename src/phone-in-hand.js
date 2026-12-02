import * as THREE from 'three';
import { arm } from './character-poses.js';

export function phoneInHand(scene){
  const device=new THREE.Group();
  const casing=new THREE.Mesh(new THREE.BoxGeometry(.074,.151,.010),new THREE.MeshStandardMaterial({color:0x617960,metalness:.66,roughness:.28}));
  const glass=new THREE.Mesh(new THREE.PlaneGeometry(.065,.139),new THREE.MeshStandardMaterial({color:0x193832,emissive:0x70cfaf,emissiveIntensity:.52,roughness:.27}));
  const lens=new THREE.Mesh(new THREE.BoxGeometry(.018,.021,.004),new THREE.MeshStandardMaterial({color:0x152227,metalness:.7,roughness:.26}));
  glass.position.z=.0055;
  lens.position.set(.018,.049,-.0065);
  device.add(casing,glass,lens);
  device.visible=false;
  scene.add(device);
  const goal=new THREE.Vector3(),orientation=new THREE.Quaternion(),tilt=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-.27);
  let actor,hand,reach,amount=0;
  return (dt,person,raised)=>{
    if(actor!==person){
      actor=person;
      hand=actor.body.getObjectByName('RightHand');
      reach=hand?arm(actor,'Right',new THREE.Vector3(.55,-1,.16)):null;
    }
    amount=THREE.MathUtils.damp(amount,raised?1:0,12,dt);
    device.visible=Boolean(hand)&&amount>.16;
    if(!device.visible)return;
    actor.group.localToWorld(goal.set(.19,1.21,-.31));
    reach(goal,amount);
    hand.getWorldPosition(device.position);
    actor.group.getWorldQuaternion(orientation);
    device.position.add(goal.set(-.017,.033,-.027).applyQuaternion(orientation));
    device.quaternion.copy(orientation).multiply(tilt);
    const head=actor.body.getObjectByName('Head');
    if(head)head.rotation.x+=.20*amount;
  };
}
