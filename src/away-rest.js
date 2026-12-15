import * as THREE from 'three';
import { arm, leg } from './character-poses.js';

const { smoothstep, lerp, clamp } = THREE.MathUtils;
const rollStart = .68, lieStart = 1.36, asleepAt = 2.2;
const matWidth=1.02, matLength=2.20;
const matGeometry = new THREE.PlaneGeometry(matWidth,matLength).rotateX(-Math.PI/2);
const rollGeometry = new THREE.CylinderGeometry(.069,.069,matWidth,20).rotateZ(Math.PI/2);
const rollMaterial = new THREE.MeshStandardMaterial({color:0x3c9687,roughness:.9});
const pillowGeometry = new THREE.SphereGeometry(1,20,10).scale(.27,.066,.19);
const pillowMaterial = new THREE.MeshStandardMaterial({color:0xc5a36c,roughness:1});
let matMaterial, zTexture;

function texture(width,height,draw) {
  const canvas = document.createElement('canvas');
  canvas.width=width; canvas.height=height;
  draw(canvas.getContext('2d'));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  return map;
}

function restProps(group) {
  matMaterial ??= new THREE.MeshStandardMaterial({roughness:.96,map:texture(96,224,ctx=>{
    ctx.fillStyle='#327b70'; ctx.fillRect(0,0,96,224);
    for(let y=4;y<224;y+=4){ctx.fillStyle=y%8?'#418779':'#306e65';ctx.fillRect(0,y,96,2);}
    ctx.strokeStyle='#ddb570';ctx.lineWidth=3;ctx.strokeRect(6,8,84,208);
    for(const y of [17,25,198,206]){ctx.fillStyle='#c48255';ctx.fillRect(8,y,80,3);}
    ctx.strokeStyle='#ecd1a0';ctx.lineWidth=2;
    for(let y=48;y<190;y+=20){ctx.beginPath();ctx.moveTo(34,y);ctx.lineTo(48,y-6);ctx.lineTo(62,y);ctx.lineTo(48,y+6);ctx.closePath();ctx.stroke();}
  })});
  zTexture ??= texture(64,64,ctx=>{
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='800 48px system-ui';
    ctx.lineWidth=6;ctx.strokeStyle='#28223b';ctx.strokeText('Z',32,31);
    ctx.fillStyle='#fff2b9';ctx.fillText('Z',32,31);
  });
  const mat=new THREE.Mesh(matGeometry,matMaterial), roll=new THREE.Mesh(rollGeometry,rollMaterial);
  const pillow=new THREE.Mesh(pillowGeometry,pillowMaterial);
  pillow.position.set(.015,.065,.73);
  mat.receiveShadow=true;
  const zs=Array.from({length:3},()=>new THREE.Sprite(new THREE.SpriteMaterial({map:zTexture,transparent:true,depthWrite:false})));
  group.add(mat,roll,pillow,...zs);
  return {mat,roll,pillow,zs,dispose(){group.remove(mat,roll,pillow,...zs);for(const z of zs)z.material.dispose();}};
}

export function createAwayRest(avatar, {clearance, sound, unrollSound}) {
  const {group,body,pet}=avatar;
  const hips=body.getObjectByName('Hips'), spine=body.getObjectByName('Spine1')??body.getObjectByName('Spine'), head=body.getObjectByName('Head');
  const sides=['Left','Right'];
  const joints=[body,hips,spine,head,...sides.flatMap(side=>['Arm','ForeArm','UpLeg','Leg'].map(name=>body.getObjectByName(side+name)))];
  const saved=joints.filter(Boolean).map(bone=>({bone,position:new THREE.Vector3(),rotation:new THREE.Quaternion(),scale:new THREE.Vector3()}));
  const arms=pet?[]:sides.map(side=>arm(avatar,side)), legs=pet?[]:sides.map(side=>leg(avatar,side));
  const sideArms=sides.map((side,index)=>arm(avatar,side,new THREE.Vector3(-.88,index?.32:.06,.20)));
  const sideLegs=sides.map((side,index)=>leg(avatar,side,new THREE.Vector3(-1,index?.24:.06,.22)));
  const target=new THREE.Vector3(), hipPivot=new THREE.Vector3(), headPoint=new THREE.Vector3(), tilt=new THREE.Quaternion();
  const axis=new THREE.Vector3(1,0,0), up=new THREE.Vector3(0,1,0), roll=new THREE.Quaternion();
  const sideTilt=new THREE.Quaternion().setFromAxisAngle(axis,Math.PI/2)
    .multiply(roll.setFromAxisAngle(up,Math.PI/2-.09));
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let time=0, checked, props, savedPose=false, nextBreath=0, stopBreath;

  function restore(){
    if(!savedPose)return;
    for(const {bone,position,rotation,scale} of saved){bone.position.copy(position);bone.quaternion.copy(rotation);bone.scale.copy(scale);}
    savedPose=false;
  }
  function stopSound(){stopBreath?.();stopBreath=undefined;}
  function hide(){
    if(!props)return;
    props.mat.visible=props.roll.visible=props.pillow.visible=false;
    for(const z of props.zs)z.visible=false;
  }
  function cancel(){restore();time=0;checked=undefined;hide();stopSound();}

  return {
    avatar,restore,cancel,
    dispose(){cancel();props?.dispose();},
    get sleeping(){return time>=asleepAt;},
    get tagHeight(){return time>0?lerp(2.05,1.03,smoothstep(time,0,asleepAt)):null;},
    update(dt,away,eligible,manual=0){
      if(!eligible){cancel();return;}
      if(away && checked===undefined)checked=clearance(group);
      if(!away){checked=undefined;stopSound();}
      const before=time;
      const targetTime=manual===13?.62:asleepAt;
      time=away&&checked?(reduced?targetTime:Math.min(targetTime,time+dt)):(reduced?0:Math.max(0,time-dt*3.5));
      if(!time){if(before)hide();return;}
      props??=restProps(group);
      if(before<rollStart&&time>=rollStart)unrollSound?.(group.getWorldPosition(target));
      for(const {bone,position,rotation,scale} of saved){position.copy(bone.position);rotation.copy(bone.quaternion);scale.copy(bone.scale);}
      savedPose=true;

      const sit=smoothstep(time,0,.60), unroll=smoothstep(time,rollStart,lieStart), lie=smoothstep(time,lieStart,asleepAt);
      const seated=sit*(1-lie), reach=(1-lie)*Math.sin(Math.PI*unroll);
      if(pet){body.scale.y*=1-.27*seated;body.position.y-=.12*seated;}
      else {
        hips.position.y-=.63*seated;
        spine.rotation.x+=(.12*seated+.29*reach);
        for(const [i,solve] of legs.entries())solve(group.localToWorld(target.set(i?.27:-.27,.085,-.33)),seated);
        for(const [i,solve] of arms.entries()){
          solve(group.localToWorld(target.set(i?.34:-.34,lerp(.33,.14,reach),lerp(-.24,-.60,reach))),seated);
        }
      }
      if(lie>0){
        group.worldToLocal(hips.getWorldPosition(hipPivot));
        tilt.identity().slerp(sideTilt,lie);
        body.quaternion.premultiply(tilt);
        body.position.sub(hipPivot).applyQuaternion(tilt).add(hipPivot);
        const now=performance.now();
        const breath=reduced?0:Math.sin(now/650)+.18*Math.sin(now/2200);
        const shift=reduced?0:Math.pow(Math.max(0,Math.sin(now/3800)),12);
        body.position.y+=lie*((pet?.165:.215)-hipPivot.y);
        head.rotation.x-=lie*(.06+.014*shift);
        spine.rotation.z+=lie*(.016*breath+.033*shift);
        if(pet){
          const cat=['Luna','Daisy','Milo'].includes(pet);
          const curl=cat?1:.72;
          spine.rotation.x+=lie*curl*.57;
          head.rotation.x+=lie*(.34+.04*breath);
          head.rotation.y+=lie*(cat?.22:.12);
          group.worldToLocal(head.getWorldPosition(headPoint));
          body.position.x-=lie*clamp(headPoint.x+.13,-.22,.22);
          body.position.y+=lie*clamp(.185-headPoint.y,-.09,.13);
          group.worldToLocal(head.getWorldPosition(headPoint));
          for(const i of [0,1]){
            const paw=cat?.09:.20;
            sideLegs[i](group.localToWorld(target.set(-.18-i*.08,.115+i*.106,-paw-i*.11)),lie);
            sideArms[i](group.localToWorld(target.set(headPoint.x-.09-i*.078,.082+i*.078,headPoint.z+.03-i*.11)),lie);
          }
        }else{
          group.worldToLocal(head.getWorldPosition(headPoint));
          body.position.z+=lie*clamp(.72-headPoint.z,-.18,.18);
          sideLegs[0](group.localToWorld(target.set(-.13,.10,-.66)),lie);
          sideLegs[1](group.localToWorld(target.set(-.22,.17+shift*.018,-.58)),lie);
          sideArms[0](group.localToWorld(target.set(-.19,.095,.65)),lie);
          sideArms[1](group.localToWorld(target.set(-.28,.15+breath*.006,.43)),lie);
        }
      }

      props.mat.visible=unroll>.015;
      props.pillow.visible=!pet&&lie>.45;
      props.mat.scale.z=Math.max(.01,unroll);
      props.mat.position.set(0,.023,.02-matLength*.5*(1-unroll));
      props.roll.visible=time>=rollStart&&unroll<.99;
      props.roll.position.set(0,lerp(.28,.095,unroll),.02+matLength*(unroll-.5));
      props.roll.rotation.x=unroll*12;

      if(manual){hide();stopSound();return;}
      const asleep=time>=asleepAt;
      if(asleep && before<asleepAt)nextBreath=performance.now()+550;
      if(asleep){
        group.worldToLocal(head.getWorldPosition(headPoint));
        const now=performance.now();
        if(sound&&now>=nextBreath){stopSound();stopBreath=sound(head.getWorldPosition(target));nextBreath=now+4400+Math.random()*2200;}
        props.zs.forEach((z,i)=>{
          const t=reduced?i*.22:(now/2100+i/3)%1;
          z.position.copy(headPoint).add(target.set(.1+t*.24,.33+t*.48,0));
          z.scale.setScalar(.13+.12*t);
          z.material.opacity=reduced?.9:smoothstep(t,0,.12)*(1-smoothstep(t,.64,1));
        });
      }
      for(const z of props.zs)z.visible=asleep;
    },
  };
}
