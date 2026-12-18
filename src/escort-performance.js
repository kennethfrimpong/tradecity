import {Vector3,InstancedMesh,MeshBasicMaterial,OctahedronGeometry,Object3D} from 'three';
import {leg,arm} from './character-poses.js';
import {smooth} from './escort-motion.js';

const rigs=new WeakMap();
const v=new Vector3(),w=new Vector3();
function rig(person){
  if(!person?.body)return;
  if(rigs.has(person))return rigs.get(person);
  const bone=name=>person.body.getObjectByName(name);
  if(!bone('Spine1')||!bone('LeftArm')||!bone('RightFoot'))return;
  const r={hips:bone('Hips'),chest:bone('Spine1'),head:bone('Head'),
    sides:['Left','Right'].map(side=>({
      upper:bone(side+'Arm'),fore:bone(side+'ForeArm'),thigh:bone(side+'UpLeg'),shin:bone(side+'Leg'),
      fingers:bone(side+'HandFinger1'),
      plant:leg({...person,unit:person.body.userData.stature??1},side),
      reach:arm(person,side,undefined,person.body.userData.stature??1)
    }))};
  rigs.set(person,r);
  return r;
}

// Apply after the base motion mixer, which restores the unmodified joints on
// its next update. Keep the hands on the actual upper arms even during turns.
export function resist(person,t,b,seed){
  const r=rig(person);
  if(!r||!person.beginReaction?.())return;
  const {grip,pull,brace,air,drop,hit,twist,struggle,landed,lead,fold,thrown}=b;
  const scale=person.body.userData.stature??1;
  const recoil=smooth(.74,1.04,t)*(1-smooth(1.04,1.4,t));
  const back=drop*(1-smooth(.23,.65,landed));
  const recovery=drop-back;
  const glance=smooth(.28,.8,t)*(1-smooth(1.1,1.65,t));
  const kick=Math.sin(t*7.8+seed);
  const tuck=smooth(-.19,.23,thrown)*(1-smooth(-.32,-.01,landed));
  const catchBreath=smooth(.86,1.16,landed)*(1-smooth(1.16,1.48,landed));
  r.head.rotation.y+=.72*glance-.34*twist;
  r.head.rotation.x+=.19*recoil+.28*hit+.13*brace+.19*tuck-.21*fold+.12*catchBreath;
  r.chest.rotation.y+=.41*twist-.27*glance+lead*(.19*air-.16*fold);
  r.chest.rotation.z+=.14*twist+lead*(.14*back-.16*fold);
  r.chest.rotation.x+=.26*pull+.21*brace-.17*recoil+.24*fold+.18*catchBreath;
  r.hips.rotation.x+=-.19*struggle-.64*air-.39*back+.38*fold;
  // Transfer weight to one supporting hand, then over the planted knee.
  r.hips.position.x+=.042*twist+lead*(.061*fold-.037*back);
  r.hips.position.y-=(.67*drop+.036*hit+.12*brace+.065*pull)/scale;
  const origin=person.group;
  for(const [i,limb] of r.sides.entries()){
    const side=i?1:-1;
    const cycle=kick*side;
    const push=grip*(.54+cycle*.12);
    limb.upper.rotateZ(side*push);
    limb.fore.rotateX(-.56*struggle);
    const first=lead===side;
    limb.thigh.rotateX(-(.46+(first?.5:.07)*tuck+.24*cycle)*air);
    limb.shin.rotateX((.42+(first?.21:.46)*tuck-.23*cycle)*air);
    if(struggle>.001){
      // Pull against the grip with the forearms out in front of the chest.
      v.set(side*(.29+.075*cycle),1.29+.16*cycle+.08*twist-(t<1.92?.28*(1-smooth(1.52,1.92,t)):0),-.4+.095*cycle);
      limb.reach(origin.localToWorld(v.multiplyScalar(scale)),struggle);
    }
    // Arms trail the launch, flare out and reach back before impact.
    const fling=smooth(-.21,.1,thrown)*(1-smooth(-.3,-.04,landed));
    if(fling>.001){
      v.set(side*(.39+.14*tuck),1.23+(first?.39:.11)*tuck,.13-.35*cycle);
      limb.reach(origin.localToWorld(v.multiplyScalar(scale)),fling);
    }
    // Scuff a heel, then swing one knee through the lift.
    const scuff=struggle*smooth(1.8,2.32,t)*Math.max(0,cycle);
    limb.thigh.rotateX(-.33*scuff);
    limb.shin.rotateX(.21*scuff);
    if(drop>.001||brace>.001){
      v.set(side*.184,.086,back*(first?-.63:-.41)-recovery*(first?-.25:.035)-.14*brace*side);
      limb.plant(origin.localToWorld(v.multiplyScalar(scale)),Math.max(drop,brace));
      const release=smooth(first?.27:.51,first?.74:.93,landed);
      v.set(side*(.32-.1*release),.095+.47*release,.28-.65*release);
      limb.reach(origin.localToWorld(v.multiplyScalar(scale)),drop*(1-smooth(.91,1.22,landed)));
    }
  }
}

export function grasp(guard,subject,i,t,b,seated){
  const r=rig(guard),other=rig(subject);
  if(!r||!subject)return;
  const side=i?1:-1;
  const crouch=seated?smooth(.43+i*.09,.93+i*.09,t)*(1-smooth(1.39,1.92,t)):0;
  const bend=.29*crouch+.17*b.brace+.06*b.follow;
  r.hips.position.y-=bend;
  r.chest.rotation.x+=.38*crouch+.19*b.brace+.23*b.launch+.19*b.follow;
  r.chest.rotation.z-=side*(.15*b.grip+.13*crouch);
  r.head.rotation.y+=side*.23*b.grip;
  if(bend>.002){
    for(const [j,limb] of r.sides.entries()){
      v.set((j?1:-1)*.18,.085,(j===i?-.16:.14));
      limb.plant(guard.group.localToWorld(v),Math.min(1,bend*6));
    }
  }
  const strength=smooth(.51+i*.095,.92+i*.095,t)*(1-smooth(.015,.19,b.thrown));
  // Follow through past the sleeve, then relax the elbow gradually rather
  // than snapping the hands back to the walk cycle as the player lets go.
  if(b.follow>.001){
    v.set(-side*.19,1.54+.27*b.launch,-.49);
    guard.reach(guard.group.localToWorld(v),b.follow);
    v.set(side*.15,1.37+.26*b.launch,-.45);
    r.sides[i].reach(guard.group.localToWorld(v),b.follow*.88);
  }
  if(!strength)return;
  r.sides[1-i].fingers?.rotateX(.59*strength);
  if(other){
    other.sides[i].upper.getWorldPosition(v);
    other.sides[i].fore.getWorldPosition(w);
    v.lerp(w,.46+.14*b.struggle);
    // Stop the wrist short. The palm closes the last few centimetres.
    v.lerp(guard.group.position,.09);
    v.y+=.12;
  }else{
    v.set(side*.19,seated?1.03:1.3,0);
    subject.group.localToWorld(v);
  }
  v.y+=.035;
  guard.reach(v,strength);
  // A second hand braces the shoulder for the pull and the final heave.
  const support=Math.max(crouch,b.pull,b.brace,b.launch);
  if(support>.005){
    if(other)other.sides[i].upper.getWorldPosition(v);
    v.y-=.045;
    r.sides[i].reach(v,strength*support);
  }
}

export function landingBurst(scene,at,level){
  const bits=new InstancedMesh(new OctahedronGeometry(.045),new MeshBasicMaterial({
    color:0xd3b18b,transparent:true,depthWrite:false}),16);
  bits.frustumCulled=false;
  const obj=new Object3D();
  scene.add(bits);
  const dispose=()=>{bits.removeFromParent();bits.dispose();bits.geometry.dispose();bits.material.dispose();};
  return {dispose,update(time){
    if(time>.69){dispose();return false;}
    bits.material.opacity=.67*(1-smooth(.11,.65,time));
    for(let i=0;i<bits.count;i++){
      const theta=i*2.4,spd=1+(i%7)*.38+level*.09;
      const d=.15+spd*(1-Math.exp(-3*time))*.46;
      obj.position.set(at.x+Math.cos(theta)*d,at.y+.03+Math.max(0,time*(2.1+i%4*.33-5*time)),at.z+Math.sin(theta)*d);
      obj.rotation.set(theta+time*4,theta,time*8);
      obj.scale.setScalar((.52+.16*(i%4))*(1+.9*time));
      obj.updateMatrix();bits.setMatrixAt(i,obj.matrix);
    }
    bits.instanceMatrix.needsUpdate=true;
    return true;
  }};
}
