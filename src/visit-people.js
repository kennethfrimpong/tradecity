import * as THREE from 'three';
import {chairHipShift} from './seat-fit.js';
import { arm, fitBasin, leg, pivotSteps, standingPose, walkingContacts } from './character-poses.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { dressStreetPerson } from './street-wardrobe.js';
import { turnToward, walkVelocity } from './pedestrian-motion.js';
import { npcWalk } from './npc-gait.js';
import { coverBaseWardrobe } from './modest-clothing.js';
import { createAvatarEmotes } from './avatar-emotes.js';

const models = {
  agent: new URL('./assets/people/agent.glb',import.meta.url).href,
  hawker: new URL('./assets/people/hawker.glb',import.meta.url).href,
  reader: new URL('./assets/people/reader.glb', import.meta.url).href,
  browser: new URL('./assets/people/browser.glb', import.meta.url).href,
  diner: new URL('./assets/people/diner.glb', import.meta.url).href,
  visitor: new URL('./assets/people/visitor.glb', import.meta.url).href,
  ama: new URL('./assets/people/ama.glb', import.meta.url).href,
  customer: new URL('./assets/people/customer.glb', import.meta.url).href,
  neighbor: new URL('./assets/people/neighbor.glb', import.meta.url).href,
};
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

const loaded = new Map();
const strides = new WeakMap();
const shade=document.createElement('canvas');shade.width=shade.height=64;
const shadeContext=shade.getContext('2d'),gradient=shadeContext.createRadialGradient(32,32,1,32,32,32);
gradient.addColorStop(0,'rgba(27,22,15,.38)');gradient.addColorStop(.52,'rgba(29,24,17,.17)');gradient.addColorStop(1,'rgba(30,26,20,0)');
shadeContext.fillStyle=gradient;shadeContext.fillRect(0,0,64,64);
const contactMat=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(shade),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
const contactGeo=new THREE.PlaneGeometry(.82,.54).rotateX(-Math.PI/2);

// These two clothing atlases have an emblem baked into the front panel.
// Sample the unprinted back panel once on the shared geometry, before cloning.
function plainTee(source, id) {
  const rotated = ['reader','agent','diner'].includes(id);
  if (!rotated && id !== 'browser' && id !== 'hawker') return source;
  const uv = source.scene.getObjectByName('Clothing').geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    if (rotated && u > .51 && v < .406) uv.setXY(i, .224 + (u-.74)*.65, .23 + (v-.23)*.69);
    if (!rotated && u > .41 && u < .71 && v < .41) uv.setXY(i, .178 + (u-.56)*.71, .223 + (v-.21)*.6);
  }
  return source;
}

function loadModel(id) {
  if(!loaded.has(id))loaded.set(id,loader.loadAsync(models[id]).then(source=>plainTee(source,id)).catch(error=>{loaded.delete(id);throw error;}));
  return loaded.get(id);
}

function playerStrides(source) {
  if (strides.has(source)) return strides.get(source);
  const rig = clone(source.scene);
  const mixer = new THREE.AnimationMixer(rig);
  const footPosition = new THREE.Vector3();
  const feet = ['LeftFoot', 'RightFoot'].map(name => rig.getObjectByName(name));
  function measure(name, start, end) {
    const clip = source.animations.find(candidate => candidate.name === name);
    const action = mixer.clipAction(clip).play();
    const depth = (foot, phase) => {
      action.time = (phase % 1) * clip.duration;
      mixer.update(0);
      return foot.getWorldPosition(footPosition).z;
    };
    // Sample the backward travel while each foot is planted, then express it per cycle.
    const travel = feet.reduce((sum, foot, side) => sum + depth(foot, start + side / 2) - depth(foot, end + side / 2), 0);
    action.stop();
    return travel / (2 * (end - start));
  }
  const result = { walk: measure('Walk', .375, .625), jog: measure('Jog', .5625, .6875) };
  mixer.uncacheRoot(rig);
  rig.traverse(node => { if (node.isSkinnedMesh) node.skeleton.dispose(); });
  strides.set(source, result);
  return result;
}

export async function actor(scene, id, idle = 'Idle', { rides = false, relaxedStanding = false, gait, gestures = false, playerPace = false } = {}) {
  const [source, seatSource] = await Promise.all([loadModel(id), rides ? loadModel('diner') : null]);
  const animations=source.animations,body=clone(source.scene);
  const group = new THREE.Group();
  body.rotation.y = Math.PI;
  body.traverse(mesh => {
    if (!mesh.isMesh) return;
    mesh.castShadow = mesh.receiveShadow = true;
    if(mesh.isSkinnedMesh){
      // All nine human rigs are authored in metres about the feet. Include
      // the carry reach and seated pose as well as the full running stride.
      mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.96,0),1.52);
      mesh.frustumCulled=true;
    }
    if (mesh.material.map) mesh.material.map.anisotropy = 4;
  });
  const contact=new THREE.Mesh(contactGeo,contactMat);contact.position.y=.012;
  group.add(contact,body);
  coverBaseWardrobe(body,id);
  const mixer = new THREE.AnimationMixer(body);
  const walkingStyle = gait ? npcWalk(source,gait) : null;
  const playerStride = playerPace ? playerStrides(source) : null;
  const actions = Object.fromEntries(animations.map(clip=>[
    clip.name, mixer.clipAction(clip.name === 'Walk' && walkingStyle ? walkingStyle.clip : clip),
  ]));
  const stance = actions[idle];
  stance.play();
  stance.time=Math.random()*stance.getClip().duration;
  // The shop rigs have a service pose. Keep it resting until a customer arrives.
  if(idle==='Serve'){stance.paused=true;stance.time=0;}
  const walk=actions.Walk?.play().setEffectiveWeight(0),jog=actions.Jog?.play().setEffectiveWeight(0);
  const head=body.getObjectByName('Head'),spine=body.getObjectByName('Spine1')??body.getObjectByName('Spine');
  const hips=body.getObjectByName('Hips');
  const rightArm=body.getObjectByName('RightArm'),rightElbow=body.getObjectByName('RightForeArm');
  const upperArms=[body.getObjectByName('LeftArm'),rightArm];
  const layeredBones=[head,spine,body.getObjectByName('Spine'),hips];
  for(const side of ['Left','Right']){
    for(const joint of ['Arm','ForeArm','UpLeg','Leg'])layeredBones.push(body.getObjectByName(side+joint));
    if(rides||relaxedStanding||walkingStyle)layeredBones.push(body.getObjectByName(side+'Foot'));
    if(rides){
      for(const joint of ['Hand','FingerBase','HandFinger1'])layeredBones.push(body.getObjectByName(side+joint));
      layeredBones.push(body.getObjectByName(side[0]+'Thumb'));
    }
  }
  let applyStanding,pivot;
  const turn=walkingStyle?{goal:0,look:0,rate:0,lead:0,present:false,facedLastStep:false}:null;
  if(relaxedStanding||walkingStyle){
    const start=stance.time;
    stance.time=0;
    mixer.update(0);
    if(relaxedStanding)applyStanding=standingPose({group,body});
    if(walkingStyle||playerPace)pivot=pivotSteps({group,body});
    stance.time=start;
  }
  const basePose=[...new Set(layeredBones.filter(Boolean))].map(bone=>({bone,position:bone.position.clone(),rotation:bone.quaternion.clone()}));
  let seat;
  if (seatSource) {
    const seatedClip=seatSource.animations.find(clip=>clip.name==='Seated').clone();
    const offset=hips.position.clone().sub(seatSource.scene.getObjectByName('Hips').position);
    const translation=seatedClip.tracks.find(track=>track.name==='Hips.position');
    for(let i=0;i<translation.values.length;i+=3){
      translation.values[i]+=offset.x;translation.values[i+1]+=offset.y;translation.values[i+2]+=offset.z;
    }
    seat=mixer.clipAction(seatedClip).play().setEffectiveWeight(0);
  }
  const feetOnGround = playerPace ? ['Left', 'Right'].map(side => leg({ group, body }, side)) : [];
  const plantWalk=playerPace ? walkingContacts({group,body}) : null;
  const playerTurn=playerPace ? {look:0,present:false} : null;
  const emotes = playerPace || gestures ? createAvatarEmotes(group, body) : null;
  const footPoint = new THREE.Vector3();
  let jumpBlend=0, airTime=0, landing=0, airLast=false;
  const legsForJump=['Left','Right'].map(side=>['UpLeg','Leg','Arm','ForeArm'].map(j=>body.getObjectByName(side+j)));
  let phase=Math.random(),clock=Math.random()*15,pace=0,lean=0,bank=0,oldYaw=group.rotation.y,gaze=0,lookDown=0,hold=0;
  function dispose(){
    mixer.stopAllAction();mixer.uncacheRoot(body);group.removeFromParent();
    body.traverse(o=>{
      if(o.isSkinnedMesh)o.skeleton.dispose();
      if(o.userData.modestLayers)o.material.dispose();
    });
  }
  let tossed=false;
  let crouchBlend=0, sitBlend=0, cueBlend=0, chairPose=false;
  const soleHeight={visitor:.088,neighbor:.080,browser:.097,customer:.084,reader:.079,ama:.065}[id]??.09;
  const chairScale=new THREE.Vector3();
  const ankles = seatSource ? ['Left','Right'].map((side,i)=>({
    bone:body.getObjectByName(side+'Foot'),
    original:new THREE.Quaternion(),
    plant:feetOnGround[i]??leg({group,body},side),
  })) : [];
  // Publish only complete rigs. A rejected setup must not leave an orphan
  // group in the scene for every subsequent attempt.
  scene.add(group);
  return {model:id,group,body,contact,dispose,turn,playEmote:emotes?.play,
    // Render frames can outnumber mixer steps. Apply each reaction once.
    beginReaction(){if(tossed)return false;tossed=true;return true;},
    alignPreview(){ phase=0; clock=0; stance.time=0; },
    gaitState: walkingStyle ? () => ({ style:gait, metres:+walkingStyle.distance.toFixed(2), phase:+phase.toFixed(3), speed:+pace.toFixed(2), hold:+hold.toFixed(2),
      facing:+group.rotation.y.toFixed(3),turnSteps:pivot.count() }) : undefined,
    animate(dt,speed=0,attention=0,seatWeight=0,pitch=0,carrying=false,pose=0,verticalSpeed,windup=0){
    tossed=false;
    sitBlend = THREE.MathUtils.damp(sitBlend, seatWeight, seatWeight ? 7 : 10, dt);
    seatWeight = sitBlend < .008 ? 0 : sitBlend > .992 ? 1 : sitBlend;
    const seatingLean = pose!==2 ? Math.sin(seatWeight*Math.PI)**2*.24 : 0;
    const previous=pace;
    let footstep=null;
    pace=THREE.MathUtils.damp(pace,speed,playerPace?(speed<.095?23:18):13,dt);
    const airborne=pose===3;
    if(airLast&&!airborne)landing=.19;
    airLast=airborne;
    airTime=airborne?airTime+dt:0;
    landing=Math.max(0,landing-dt);
    jumpBlend=THREE.MathUtils.damp(jumpBlend,airborne?1:0,airborne?16:12,dt);
    const moving=THREE.MathUtils.smoothstep(pace,.025,.67) * (1-seatWeight) * (1-jumpBlend*.86);
    const running=playerPace ? THREE.MathUtils.smoothstep(pace,2.6,3.9) : THREE.MathUtils.smoothstep(pace,1.9,2.95);
    clock+=dt;
    if(walk&&jog){
      const walkDistance=playerStride?.walk ?? (walkingStyle ? walkingStyle.distance*group.scale.x : 1.25*walk.getClip().duration);
      const stride=THREE.MathUtils.lerp(walkDistance,playerStride?.jog ?? 2.60*jog.getClip().duration,running)*(body.userData.stature??1);
      // Advance the player's gait by distance covered, including when a wall cuts a step short.
      const next=(phase+dt*(playerPace&&pose===0&&!seatWeight?speed:pace)/stride);
      // The gait cycles place a heel at phases .34 and .84 after jog phase alignment.
      const priorStep=Math.floor((phase+.16)*2), nextStep=Math.floor((next+.16)*2);
      if(playerPace && speed>.44 && !airborne && !seatWeight && nextStep!==priorStep)footstep=nextStep%2?'left':'right';
      phase=next%1;
      walk.paused=jog.paused=true;
      walk.time=phase*walk.getClip().duration;
      // The jog clip lands later than the walk clip. Align their contact phases before blending.
      jog.time=((phase+(playerStride ? .125 : 0))%1)*jog.getClip().duration;
      walk.setEffectiveWeight(moving*(1-running));jog.setEffectiveWeight(moving*running);
      stance.setEffectiveWeight((1-moving)*(1-seatWeight));
    }else if(seat)stance.setEffectiveWeight(1-seatWeight);
    seat?.setEffectiveWeight(seatWeight);
    // Track mixers can skip unchanged channels. Strip last frame's additive
    // pose first so static joints and IK never accumulate an offset.
    for(const {bone,position,rotation} of basePose){bone.position.copy(position);bone.quaternion.copy(rotation);}
    mixer.update(dt);
    for(const {bone,position,rotation} of basePose){position.copy(bone.position);rotation.copy(bone.quaternion);}
    // Anchor seated hips at the same table/vehicle height across statures.
    if(body.userData.stature&&seatWeight)hips.position.y*=1+seatWeight*(1/body.userData.stature-1);
    // Only adjust furniture. Vehicle IK has its own saddle and pedal offsets.
    if(seatWeight===0||pose!==0)chairPose=pose===1;
    if(chairPose&&seatWeight&&seatSource){
      const height=body.userData.stature??1;
      hips.position.y+=chairHipShift(id,height)*seatWeight/height;
      // Keep the original foot spacing while letting longer legs bend.
      const weight=THREE.MathUtils.smoothstep(seatWeight,.45,1);
      // Solve in the same unscaled metres as the leg lengths. Non-uniform
      // outfit scales otherwise tilt the feet as the knee rotates.
      if(weight){
        chairScale.copy(body.scale);
        body.scale.setScalar(1);
        for(const {bone,original,plant} of ankles){
          bone.getWorldPosition(footPoint);
          bone.getWorldQuaternion(original);
          footPoint.y=group.position.y+soleHeight;
          plant(footPoint,weight);
          bone.parent.getWorldQuaternion(bone.quaternion).invert().multiply(original);
        }
        body.scale.copy(chairScale);
      }
    }
    const yaw=group.rotation.y,delta=Math.atan2(Math.sin(yaw-oldYaw),Math.cos(yaw-oldYaw));oldYaw=yaw;
    lean=THREE.MathUtils.damp(lean,THREE.MathUtils.clamp((pace-previous)/dt*.029,-.10,.09)+running*.052,7,dt);
    bank=THREE.MathUtils.damp(bank,THREE.MathUtils.clamp(delta/dt*pace*.024,-.085,.085),6,dt);
    const rest=1-moving;
    const ahead=turn?.present?THREE.MathUtils.clamp(turn.look*.74,-.63,.63):0;
    gaze=THREE.MathUtils.damp(gaze,THREE.MathUtils.clamp(attention+ahead,-.72,.72)+rest*.095*Math.sin(clock*.62),ahead?9:4,dt);
    lookDown=THREE.MathUtils.damp(lookDown,pitch,5,dt);
    if(spine){spine.rotation.x+=lean+seatingLean+.012*Math.sin(clock*1.54);spine.rotation.z+=bank+rest*.022*Math.sin(clock*.71);spine.rotation.y+=gaze*.24;}
    if(head){head.rotation.y+=gaze*.76;head.rotation.x+=lookDown+rest*.027*Math.sin(clock*.94);}
    if(walkingStyle){
      hold=THREE.MathUtils.damp(hold,carrying ? moving : 0,9,dt);
      const strength=.83*hold*(1-seatWeight);
      rightArm.quaternion.slerp(walkingStyle.holdingArm,strength);
      rightElbow.quaternion.slerp(walkingStyle.holdingElbow,strength);
      pivot.apply(dt,pace,delta/dt,turn);
      if(!turn.present)turn.rate=THREE.MathUtils.damp(turn.rate,0,12,dt);
      turn.facedLastStep=turn.present;
      turn.present=false;
    }
    crouchBlend=THREE.MathUtils.damp(crouchBlend,pose===4?1:0,13,dt);
    if(pose!==7)cueBlend=0;
    if(crouchBlend>.02){
      hips.position.y-=.48*crouchBlend;
      if(spine)spine.rotation.x+=.30*crouchBlend;
      for(const [i,solve] of feetOnGround.entries()){
        const sway=Math.sin((phase+(i?0:.5))*2*Math.PI)*Math.min(.19,pace*.12);
        solve(group.localToWorld(footPoint.set(i?.164:-.164,.065+.03*Math.max(0,sway),.06+sway)),crouchBlend);
      }
    } else if (pose === 7) {
      // Over the cue (pose 7; 5 and 6 are bikes): bent at the hips, bridge hand forward, cue arm drawn back at the side.
      cueBlend=THREE.MathUtils.damp(cueBlend,1,9,dt);
      hips.position.y-=.13*cueBlend;
      if(spine)spine.rotation.x+=.62*cueBlend;
      if(head)head.rotation.x-=.42*cueBlend;
      const [leftLegs,rightLegs]=legsForJump;
      leftLegs[0].rotateX(-.32*cueBlend);leftLegs[1].rotateX(.36*cueBlend);
      rightLegs[0].rotateX(.12*cueBlend);
      leftLegs[2].rotateX(-1.15*cueBlend);leftLegs[2].rotateZ(.25*cueBlend);leftLegs[3].rotateX(-.25*cueBlend);
      rightLegs[2].rotateX(-.35*cueBlend);rightLegs[2].rotateZ(-.32*cueBlend);rightLegs[3].rotateX(-1.25*cueBlend);
    } else if (pose === 2) {
      hips.position.y -= .37;
      for (let index = 0; index < feetOnGround.length; index++) feetOnGround[index](group.localToWorld(footPoint.set(index ? .18 : -.18, .065, -.35)));
    } else if (!seatWeight && (jumpBlend>.01 || landing || windup)) {
      const velocity=verticalSpeed ?? 3.15-9.81*airTime;
      const tuck=jumpBlend*(.35+.65*(1-THREE.MathUtils.smoothstep(Math.abs(velocity),.15,3.2)));
      const compression=landing ? Math.sin(Math.PI*landing/.19) : windup ? Math.sin(Math.PI*windup/.105) : 0;
      hips.position.y-=.095*compression+.024*tuck;
      for(const [i,[thigh,knee,arm,elbow]] of legsForJump.entries()){
        const lead=i===0?1:.76;
        thigh.rotateX(-(.58*tuck*lead+.46*compression));
        knee.rotateX(.82*tuck*lead+.75*compression);
        arm.rotateX((.42*jumpBlend+.21*compression)*(i===0?1:.85));
        elbow.rotateX(-.29*tuck);
      }
      spine.rotation.x+=.11*compression;
    } else if (!seatWeight) applyStanding?.(dt,rest,delta/dt,attention);
    const groundWalk=pose===0&&!seatWeight&&!windup&&!landing&&jumpBlend<.08&&crouchBlend<.02;
    if(groundWalk && body.userData.armSpace && !carrying){
      for(let i=0;i<upperArms.length;i++){
        const {axis,spread}=body.userData.armSpace[i];
        upperArms[i].rotateOnWorldAxis(axis,spread*(1-.45*moving));
      }
    }
    if(playerTurn&&groundWalk){
      playerTurn.look=delta/dt;
      playerTurn.present=Math.abs(delta/dt)>.42;
      if(speed<.48)pivot.apply(dt,speed,delta/dt,playerTurn);
    }
    plantWalk?.(dt,phase,moving,groundWalk&&speed>.085);
    emotes?.tick(dt, speed, pose === 0 && !seatWeight && !carrying);
    return footstep;
  }};

}

export function playerAvatar(scene, id = 'visitor') {
  return actor(scene,id,'Idle',{relaxedStanding:true,playerPace:true,rides:true});
}

export async function loadPeople(scene) {
  const [player,server,customer,neighbor,diner,agent,hawker,fruitSeller] = await Promise.all([
    playerAvatar(scene),actor(scene,'ama','Serve'),actor(scene,'customer','Idle',{gait:'quick'}),
    actor(scene,'neighbor','Idle',{gait:'stroll'}),actor(scene,'diner','Seated'),actor(scene,'agent','Serve'),
    actor(scene,'hawker','Serve'),actor(scene,'customer','Idle',{gait:'balanced'}),
  ]);
  agent.group.position.set(-7.46,.015,3.97);agent.group.rotation.y=Math.PI;
  hawker.group.position.set(7.72,.01,4.08);hawker.group.rotation.y=Math.PI-.17;
  dressStreetPerson(fruitSeller,{top:'#5d564b',bottom:'#62644e',apron:'#944638',hair:'wrap',hairColor:0x6e4937,accessories:['earrings']});
  dressStreetPerson(hawker,{top:'#417697',bottom:'#2d4247',apron:'#426278',hair:'cap',hairColor:0xc4c0a7});
  dressStreetPerson(customer,{top:'#705066',bottom:'#584b4d',print:1,hair:'braids'});
  dressStreetPerson(neighbor,{top:'#897b57',bottom:'#565344',hair:'crop',accessories:['glasses','backpack']});
  function attention(person,visitor){
    const pos=person.group.position,dx=visitor.x-pos.x,dz=visitor.z-pos.z;
    if(dx*dx+dz*dz>16)return 0;
    const angle=Math.atan2(dx,dz)-person.group.rotation.y+Math.PI;
    const facing=Math.atan2(Math.sin(angle),Math.cos(angle));
    return Math.abs(facing)<1.5?facing:0;
  }
  const pan=new THREE.Group();
  const metal=new THREE.MeshStandardMaterial({color:0xbbc0b6,metalness:.66,roughness:.36});
  const vessel=new THREE.Mesh(new THREE.CylinderGeometry(.292,.206,.104,28),metal);
  vessel.position.y=.016;pan.add(vessel);
  const lip=new THREE.Mesh(new THREE.TorusGeometry(.289,.009,6,28),metal);lip.rotation.x=Math.PI/2;lip.position.y=.067;pan.add(lip);
  const oranges=new THREE.InstancedMesh(new THREE.SphereGeometry(.056,10,7),new THREE.MeshStandardMaterial({roughness:.9}),24);
  const matrix=new THREE.Matrix4();
  for(let i=0;i<24;i++){
    const ring=i<13 ? .224 : i<21 ? .125 : .047;
    const theta=i*(i<13?2*Math.PI/13:i<21?Math.PI/4:2*Math.PI/3)+.10*Math.sin(i*4);
    matrix.makeScale(.91+.12*Math.sin(i*2),.96+.10*Math.cos(i),1);
    matrix.setPosition(Math.sin(theta)*ring,(i<13 ? .086 : i<21 ? .139 : .186)+.011*Math.cos(i*3),Math.cos(theta)*ring);
    oranges.setMatrixAt(i,matrix);oranges.setColorAt(i,new THREE.Color([0xc58f27,0xa99331,0xaf7e24,0x9e9c45][i%4]));
  }
  oranges.castShadow=true;pan.add(oranges);pan.position.y=1.74;
  const balance=fitBasin(fruitSeller,pan);
  diner.group.position.set(3.57,0,1.48);
  server.group.position.set(.42,0,-6.12);
  server.group.rotation.y = Math.PI;
  // Each stop includes time to linger. Both routes leave the door and central aisle clear.
  const routes = [
    { name:"Adwoa", actor: customer, pace:1.06, strideOffset:.4, stops:[[3.8,5.1,2],[.48,5.1,0],[.48,1.0,0],[-1.3,-2,0],[-1.3,-3.95,6],[-1.3,-1.1,0],[.46,.4,0],[.46,5.2,0],[6.8,5.2,4]] },
    { name:"Kwame", actor: neighbor, pace:.91, strideOffset:2.8, stops:[[-4.5,6.24,1],[-8.5,6.18,3],[-8.5,6.65,.5],[9.25,6.65,4],[9.25,6.39,.5]] },
  ];
  const fruitRoute={name:'Akosua',actor:fruitSeller,pace:.78,strideOffset:4.6,stops:[[-4.7,20.28,3,-Math.PI/2],[-1.5,20.73,0],[3.58,20.85,5,Math.PI],[1.5,20.3,0]]};
  routes.push(fruitRoute);
  const vendors={
    momo:{person:agent,hand:arm(agent,'Right'),point:new THREE.Vector3(-7.72,1.12,4.48),range:2.5},
    fanmilk:{person:hawker,hand:arm(hawker,'Left'),point:new THREE.Vector3(8.00,1.23,4.77),range:3.1},
    kitchen:{person:server,hand:arm(server,'Right'),point:new THREE.Vector3(.21,1.12,-5.53),range:3.6},
  };
  for(const vendor of Object.values(vendors)){vendor.facing=vendor.person.group.rotation.y;vendor.gesture=0;}
  function face(heading,target,dt){
    const delta=Math.atan2(Math.sin(target-heading),Math.cos(target-heading));
    return heading+delta*(1-Math.exp(-dt*5.5));
  }
  function watchVendors(dt,visitor,vendorGuest){
    for(const [id,vendor] of Object.entries(vendors)){
      const {person,point,hand,range,facing,gesture}=vendor;
      const group=person.group;
      const guest=vendorGuest(id);
      const target=guest?.person.group.position??visitor;
      const dx=target.x-group.position.x,dz=target.z-group.position.z;
      const toward=Math.atan2(-dx,-dz);
      const angle=Math.atan2(Math.sin(toward-facing),Math.cos(toward-facing));
      const serving=Math.abs(angle)<.92&&Math.hypot(dx,dz)<range;
      group.rotation.y=face(group.rotation.y,facing+(serving?angle*.34:0),dt);
      person.animate(dt,0,serving?angle*.66:0,0,serving?.025:.09);
      const elapsed=1.95-gesture;
      const {smoothstep}=THREE.MathUtils;
      if(gesture>0)hand(point,smoothstep(elapsed,0,.57)*(1-smoothstep(elapsed,1.38,1.95)));
      else if(guest)hand(point,.63*smoothstep(guest.elapsed,.49,1.23)*(1-smoothstep(guest.elapsed,1.91,2.76)));
      vendor.gesture=Math.max(0,gesture-dt);
    }
  }
  function greetVendor(id,visitor){
    if(id==='fruit'){
      const p=fruitSeller.group.position;
      fruitRoute.wait=4.4;
      fruitRoute.standFacing=Math.atan2(p.x-visitor.x,p.z-visitor.z);
    }else if(vendors[id])vendors[id].gesture=1.95;
  }
  const pedestrianPositions=routes.map(npc=>npc.actor.group.position);
  function start(physics) {
    for (const npc of routes) {
      const [x,z,pause,facing] = npc.stops[0];
      Object.assign(npc,{body:physics.character(x,z,.035,.23,true), next:1, wait:pause, standFacing:facing, travelled:0});
      npc.actor.group.rotation.y=facing??Math.PI/2;
      npc.actor.group.position.set(x,0,z);
    }
  }
  function tick(dt, visitor, streetPositions, vendorGuest) {
    const neighbors=[visitor,...pedestrianPositions,...streetPositions];
    for (const npc of routes) {
      const position = npc.actor.group.position;
      const current=npc.stops[npc.next];
      if (Math.hypot(current[0]-position.x,current[1]-position.z) < (current[2]?.25:.31) && !npc.wait) {
        npc.wait=current[2];
        npc.standFacing=current[3];
        npc.next=(npc.next+1)%npc.stops.length;
      }
      const [x,z,pause]=npc.stops[npc.next];
      npc.wait=Math.max(0,npc.wait-dt);
      const active = !npc.wait;
      if(active){
        const freedom=position.z<4.85?.12:npc===fruitRoute?.42:.28;
        walkVelocity(npc,position,x,z,npc.pace,dt,neighbors,Boolean(pause),
          {person:npc.actor,next:npc.stops[(npc.next+1)%npc.stops.length],freedom});
      }else{
        if(npc.standFacing!=null)turnToward(npc.actor,-Math.sin(npc.standFacing),-Math.cos(npc.standFacing),dt,3.85);
        npc.vx=npc.vz=0;
      }
      const next = npc.body.move(npc.vx,npc.vz);
      const travelled = Math.hypot(next.x-position.x,next.z-position.z);
      position.set(next.x,next.y,next.z);
      npc.travelled=travelled/dt;
      npc.actor.animate(dt,npc.travelled,attention(npc.actor,visitor));
    }
    diner.animate(dt,0);
    balance(dt,fruitRoute.travelled);
    watchVendors(dt,visitor,vendorGuest);
  }
  const locals = [...routes.filter(n=>n.actor!==fruitSeller),{name:'Esi',actor:diner}];
  function nearby(x,z) {
    let nearest, distance = 1.65;
    for (const local of locals) {
      const pos=local.actor.group.position;
      const d=Math.hypot(pos.x-x,pos.z-z);
      if (d < distance && (pos.z<2.7)===(z<2.7)) { nearest=local; distance=d; }
    }
    return nearest;
  }
  function greet(local,x,z) {
    if (!local.body) return;
    local.wait=4.5;
    const pos=local.actor.group.position;
    local.standFacing=Math.atan2(pos.x-x,pos.z-z);
  }
  return { player, server, start, tick, nearby, greet, greetVendor, pedestrianPositions, fruitPosition:()=>fruitSeller.group.position,
    positions:()=>routes.map(npc=>npc.actor.group.position.toArray().map(v=>Number(v.toFixed(2)))),
    pedestrianGaits:()=>routes.map(npc=>({name:npc.name,...npc.actor.gaitState()})),
  };
}
