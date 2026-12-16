import { fitBuild, pedestrianStyle } from './resident-fit.js';
import { crowdOutfit } from './resident-styles.js';
import { dressStreetPerson } from './street-wardrobe.js';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { kartPresenter } from './palm-circuit.js';
import { makeKart } from './racing-kart.js';
import * as T from 'three';

import { trackY,laneCount,laneX,foul,trackAt } from './sports-layout.js';
import { actor } from './visit-people.js';
import { arm,leg } from './character-poses.js';
import { delivery,pinSpots,deck,lineX,simulateRoll } from './sunset-lanes.js';

const ink=0x171c31, red=0xe53131, cyan=0x23edff;
const group=parent=>{const g=new T.Group();parent.add(g);return g;};
function mesh(parent,geo,paint,x,y,z){
  const material=paint.isMaterial?paint:new T.MeshStandardMaterial({color:paint});
  const part=new T.Mesh(geo,material);
  parent.add(part);part.position.set(x,y,z);
  return part;
}
const box=(p,c,x,y,z,w,h,d)=>mesh(p,new T.BoxGeometry(w,h,d),c,x,y,z);
function oval(p,c,x,y,z,w,h,d){
  const o=mesh(p,new T.SphereGeometry(1,16,10),c,x,y,z);o.scale.set(w,h,d);return o;
}
const lit=color=>new T.MeshBasicMaterial({color,toneMapped:false});
// A single instanced body pass and one pass for the painted neck bands,
// including the two practice racks and all independently simulated lanes.
function pinBatch(parent,lanes){
  const profile=[[.039,0],[.048,.019],[.058,.053],[.061,.105],[.052,.153],[.026,.224],[.025,.257],[.044,.313],[.041,.352],[.028,.371],[0,.381]];
  const count=laneCount*pinSpots.length;
  const bodies=new T.InstancedMesh(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),24),new T.MeshStandardMaterial({color:0xfff9ea,roughness:.26}),count);
  const bands=new T.InstancedMesh(new T.CylinderGeometry(.028,.029,.014,20),new T.MeshStandardMaterial({color:red}),count*2);
  parent.add(bodies,bands);
  const hide=new T.Matrix4().makeScale(0,0,0),band=new T.Matrix4();
  // Positions change during collisions; use a conservative local bound.
  for(const mesh of [bodies,bands])mesh.boundingSphere=new T.Sphere(new T.Vector3(81,1,273),21);
  return ()=>{
    let k=0;
    for(const {lane,pins} of lanes){
      lane.updateMatrix();
      for(const pin of pins){
        pin.updateMatrix();
        const matrix=pin.visible?pin.matrix.premultiply(lane.matrix):hide;
        bodies.setMatrixAt(k,matrix);
        bands.setMatrixAt(2*k,band.makeTranslation(0,.226,0).premultiply(matrix));
        bands.setMatrixAt(2*k+1,band.makeTranslation(0,.255,0).premultiply(matrix));k++;
      }
    }
    bodies.instanceMatrix.needsUpdate=bands.instanceMatrix.needsUpdate=true;
  };
}

const vec=(...a)=>new T.Vector3(...a);
const {smoothstep:smooth,lerp}=T.MathUtils;
const rigCache=new WeakMap();
function rig(avatar){
  if(!avatar?.body?.getObjectByName('RightHand'))return null;
  if(!rigCache.has(avatar)){
    const bone=id=>avatar.body.getObjectByName(id);
    rigCache.set(avatar,{right:arm(avatar,'Right',undefined,avatar.unit),left:arm(avatar,'Left',undefined,avatar.unit),hand:bone('RightHand'),
      foot:leg(avatar,'Right'),plant:leg(avatar,'Left'),head:bone('Head'),spine:bone('Spine1')??bone('Spine'),hips:bone('Hips')});
  }
  return rigCache.get(avatar);
}
function screen(parent,w,h,x,y,z,angle=Math.PI){
  const cv=document.createElement('canvas');cv.width=640;cv.height=256;
  const ctx=cv.getContext('2d'),map=new T.CanvasTexture(cv);
  map.colorSpace=T.SRGBColorSpace;
  mesh(parent,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,toneMapped:false}),x,y,z).rotation.y=angle;
  let last,nextPaint=0;
  return (title,lines)=>{
    const now=performance.now();
    if(now<nextPaint)return;
    nextPaint=now+250;
    const key=title+lines.join();
    if(key===last)return;last=key;
    ctx.fillStyle='#10182c';ctx.fillRect(0,0,640,256);
    ctx.fillStyle='#ffc658';ctx.font='900 46px system-ui';ctx.fillText(title,23,61,595);
    ctx.font='700 35px system-ui';ctx.fillStyle='#dffffa';
    lines.slice(0,4).forEach((l,i)=>ctx.fillText(l,24,111+i*43,590));
    map.needsUpdate=true;
  };
}
function look(camera,position,target,fov,far=150){
  if(camera.view?.enabled)camera.clearViewOffset();
  camera.position.copy(position);camera.up.set(0,1,0);camera.lookAt(target);
  camera.fov=fov;camera.far=far;camera.updateProjectionMatrix();
}
function driver(model,person,dt,progress,walk){
  const {g,helmet}=model;
  helmet.visible=!!person&&progress>.58;
  if(!person)return;
  const spot=local=>g.localToWorld(vec(...local));
  const a=person.group;
  a.visible=true;
  if(a.layers.mask!==1)a.traverse(o=>o.layers.set(0));
  a.position.copy(spot([1.14*(1-progress),.02+Math.sin(progress*Math.PI)*.36,.14]));
  a.rotation.y=g.rotation.y;
  person.animate(dt,walk,0,progress,0,false,progress>.5?1:0);
  const bones=rig(person);
  if(!bones)return;
  if(progress>0){
    const hip=bones.hips.getWorldPosition(vec()),seat=spot([0,.406,.124]);
    a.position.addScaledVector(seat.sub(hip),progress);
    bones.right(model.steering.localToWorld(vec(.17,.05,.002)),progress);
    bones.left(model.steering.localToWorld(vec(-.17,.05,.002)),progress);
    bones.foot(spot([.19,.27,-.57]),progress);
    bones.plant(spot([-.19,.27,-.57]),progress);
  }
  helmet.position.copy(g.worldToLocal(bones.head.getWorldPosition(vec())));helmet.position.y+=.093;
}
function helmetOff(model,person){
  model.helmet.visible=false;
  // Near clipping keeps the local avatar's face out of the driver's view.
  if(person?.group)person.group.visible=false;
}
function driveKarts(models,players,view,dt,board){
  const {state:s,seat,names,camera}=view;
  const staged=Math.max(0,(s.elapsed+7000)/1000+view.age);
  const taken=new Set();
  const cars=camera?(models.presenter??=kartPresenter())(s,seat,view.command,view.now,dt):s.cars;
  cars.forEach((c,i)=>{
    const model=models[c.slot],{g,wheels}=model;
    taken.add(c.slot);
    // Keep rolling after the official flag, even when the server freezes the final snapshot.
    if(c.finish!=null){
      model.rollout=model.start===s.started?Math.min(3.2,(model.rollout||0)+dt):0;
      const u=model.rollout/3.2,distance=c.v*3.2*(u-u*u*.5);
      const path=trackAt(c.s+distance,c.lane*(1-.35*u));
      const tangent=Math.atan2(path.dz,path.dx),diff=tangent-c.yaw;
      c={...c,x:path.x,z:path.z,yaw:c.yaw+Math.atan2(Math.sin(diff),Math.cos(diff))*Math.min(1,u*5),
        s:c.s+distance,v:c.v*(1-u),lock:c.lock*(1-u),side:c.side*(1-u)};
    }else model.rollout=0;
    const startX=-77-c.slot*5;
    const blend=smooth(staged,1,4.3),mounted=smooth(staged,.12,1);
    const fromPit=staged<4.3;
    const angle=fromPit?lerp(Math.PI/2,0,smooth(staged,1.32,4.25)):c.yaw;
    const forward=vec(Math.cos(angle),0,Math.sin(angle));
    const target=vec(lerp(startX,c.x,blend),0,lerp(228.1,c.z,blend));
    if(!camera&&!fromPit&&!c.finish)target.addScaledVector(forward,c.v*view.age);
    target.y=trackY(target.x,target.z)+.03;
    if(model.start!==s.started||g.position.distanceToSquared(target)>100)g.position.copy(target);
    else g.position.lerp(target,1-Math.exp(-dt*22));
    model.start=s.started;
    const turn=-angle-Math.PI/2;
    g.rotation.y+=Math.atan2(Math.sin(turn-g.rotation.y),Math.cos(turn-g.rotation.y))*(1-Math.exp(-dt*19));
    const load=c.lock*c.v/24;
    g.rotation.z+=(-load*.066+(c.side||0)*.008-g.rotation.z)*(1-Math.exp(-dt*12));
    g.rotation.x+=((c.brake?.026:c.gas?-.009:0)*(c.v/20)-g.rotation.x)*(1-Math.exp(-dt*8));
    for(const wheel of wheels){
      wheel.rotation.order='YXZ';wheel.rotation.x-=c.v*dt/.15;
      if(wheel.position.z<0)wheel.rotation.y=-c.lock*.39;
    }
    model.steering.rotation.z=-c.lock*.86;
    driver(model,players[i],dt,mounted,0);
    if(i!==seat||!camera)return;
    // Keep the camera on the damped chassis heading between packets.
    forward.set(-Math.sin(g.rotation.y),0,-Math.cos(g.rotation.y));
    const focus=g.position.clone().addScaledVector(forward,6);
    focus.y+=.82;
    if(view.angle===1){
      // Frame from just inside the visor, keeping the steering wheel in view.
      helmetOff(model,players[i]);
      const spot=g.localToWorld(vec(0,1.125,-.057));
      focus.y-=.27;
      look(camera,spot,focus,86);
    }else if(view.angle===2){
      const fixed=trackAt(c.s+12,-9.7);
      look(camera,vec(fixed.x,5.7,fixed.z),g.position,43);
    }else{
      const eye=g.position.clone().addScaledVector(forward,-4.45);
      eye.y+=2.31+(c.surface==='kerb'?Math.sin(c.s*8)*.045:0);
      if(fromPit){eye.x-=3*(1-blend);eye.z+=2*(1-blend);}
      const behind=g.localToWorld(vec(0,2.34,4.53));
      if(!fromPit)eye.lerp(behind,.7);
      const ready=smooth(staged,4,5)*(1-smooth(staged,6.9,7.88));
      focus.y+=ready*1.1;
      look(camera,eye,focus,camera.aspect<.8?77:61+c.v*.22+ready*6);
    }
  });
  for(const [i,m] of models.entries())if(!taken.has(i)){
    m.steering.rotation.z=0;m.g.position.set(-77-i*5,.08,228.1);m.g.rotation.set(0,Math.PI,0);m.helmet.visible=false;
  }
  board('PALM   /   '+s.laps+' LAPS',s.cars.map((c,i)=>({s:c.s,t:(names[i]??'Driver')+'    '+(c.finish?(c.finish/1000).toFixed(2)+' s':Math.round(c.v*3.6)+' km/h')})).sort((a,b)=>b.s-a.s).map((r,i)=>(i+1)+'    '+r.t));
}
function rackModel(parent,index){
  const lane=group(parent);
  lane.position.set(laneX(index),.166,foul);lane.rotation.y=Math.PI;
  const pins=pinSpots.map(()=>new T.Object3D());
  const ball=group(lane);
  oval(ball,new T.MeshStandardMaterial({color:0x3821bb,roughness:.18}),0,0,0,.108,.108,.108);
  for(const [x,y] of [[-.026,.038],[.026,.038],[0,-.026]])oval(ball,ink,x,y,.094,.094*.14,.014,.014);
  mesh(ball,new T.TorusGeometry(.107,.003,6,32),cyan,0,0,0).rotation.y=1.03;
  const sweep=group(lane);
  box(sweep,0xffb326,0,0,0,1.25,.09,.082);
  for(const dx of [-.6,.6])box(sweep,ink,dx,.52,0,.032,1.04,.051);
  const display=screen(lane,2.46,1.12,0,3.64,-2.91,0);
  const dots=[];
  const model={lane,pins,ball,sweep,dots,display,index};
  resetLane(model);
  return model;
}
function resetLane(model){
  model.pins.forEach((o,i)=>{
    o.visible=true;o.position.set(pinSpots[i][0],0,pinSpots[i][1]);o.quaternion.identity();
  });
  model.ball.visible=false;model.dots.forEach(o=>o.visible=false);
  model.sweep.position.set(0,.72,-deck+.31);
  model.display('LANE '+(model.index+1),['OPEN','Sunset Arena']);
  model.active=false;
}
function deliveryPose(person,lane,ball,t,dt,rolling){
  // Four travelling steps, plant the left foot and clear the right leg
  // behind it. Use the hand transform for the held ball before release.
  const relax=smooth(t,delivery+.62,delivery+1.69);
  const step=smooth(t,0,delivery),follow=smooth(t,delivery,delivery+.58);
  const bend=smooth(t,1.68,2.48)*(1-.72*follow)*(1-relax);
  const distance=3.93*(1-step)+.39+1.1*relax;
  const swing=t<1.62?lerp(.47,-.58,smooth(t,.52,1.62)):lerp(-.58,.72,smooth(t,1.62,2.97));
  const height=1.14-.09*smooth(t,0,.4)-.37*smooth(t,.5,1.4)+.39*smooth(t,1.2,1.8)-.73*smooth(t,1.8,2.5)+1.13*follow;
  const desired=vec(0,height,distance-swing);
  ball.position.copy(desired);
  if(!person)return;
  const g=person.group;g.visible=true;
  g.position.copy(lane.localToWorld(vec(-.31,.001,distance)));
  g.rotation.y=Math.PI-.12+step*.12;person.animate(dt,t>0&&t<2.2?1.73:relax>0&&relax<1?1:0);
  if(relax===1)return;
  const r=rig(person);if(!r)return;
  r.hips.position.y-=.25*bend/(person.unit??1);
  r.spine.rotateX(.09+.34*bend);
  const target=v=>lane.localToWorld(v);
  const plant=smooth(t,1.96,2.43)*(1-relax);
  r.plant(target(vec(-.45,.082,.24)),plant);
  r.foot(target(vec(-.71,.22+.22*bend,1.07)),plant);
  r.left(target(desired.clone().add(vec(-.105,-.012,0)).lerp(vec(-1.03,1.02,distance+.02),smooth(t,.2,.98))),.97*(1-relax));
  r.right(target(desired.clone().add(vec(0,.045,.073))),1-relax);
  if(!rolling){
    const hand=lane.worldToLocal(r.hand.getWorldPosition(vec()));
    ball.position.copy(hand).add(vec(0,-.06,-.086)).lerp(vec(0,.108,0),smooth(t,2.36,delivery));
  }
}
const q2=new T.Quaternion();
function playLane(model,players,view,dt){
  const {state:s,names,seat,camera,elapsed,aim}=view;
  const {lane,pins,ball,display,sweep,dots}=model;
  const shot=s.last,busy=shot&&elapsed<shot.duration/1000;
  const who=busy?shot.seat:s.turn;
  const t=busy?elapsed:0,flight=t-delivery;
  model.active=true;
  if(shot&&model.shotId!==s.started+'-'+s.revision){
    model.shotId=s.started+'-'+s.revision;
    model.roll=simulateRoll(shot,true);
  }
  const roll=model.roll;
  const rolling=busy&&flight>=0;
  const u=rolling?flight/roll.approach*(1-.45/deck):0;
  const gutter=rolling&&roll.gutter&&u>=roll.gutter;
  const frame=rolling?(flight-roll.approach)*30:-1;
  const frameId=Math.min(Math.floor(frame),roll?.frames.length-1);
  const apply=(obj,i)=>{
    if(!(frameId>=0)||!roll.frames[frameId]?.[i])return;
    const [a,q]=roll.frames[frameId][i],[b,r]=(roll.frames[frameId+1]??roll.frames[frameId])[i];
    obj.position.copy(a).lerp(b,frame-frameId);obj.quaternion.copy(q).slerp(q2.copy(r),frame-frameId);
    if(obj.position.y<-.2||obj.position.z< -19.95)obj.visible=false;
  };
  ball.visible=true;ball.quaternion.identity();
  players.forEach((p,i)=>{
    if(!p||i===who)return;
    p.group.visible=true;p.group.rotation.y=Math.PI+(i%2?.36:-.36);
    p.group.position.copy(lane.localToWorld(vec(i%2?.98:-.98,-.068,6.33+Math.floor(i/2)*.9)));
    p.animate(dt,0,Math.sin(performance.now()*.001+i)*.27,0,0,false,0);
  });
  deliveryPose(players[who],lane,ball,t,dt,rolling);
  if(rolling){
    ball.visible=flight<roll.approach+.61;
    ball.position.set(gutter?Math.sign(shot.aim)*.65:lineX(shot,u),gutter?-.018:.108,-deck*u);
    ball.rotation.set(-u*deck/.108,0,0);apply(ball,0);
  }
  const sweepT=busy?Math.max(0,flight-roll.approach-1.08):0;
  sweep.position.set(0,.71-.59*Math.sin(Math.min(1,sweepT/.85)*Math.PI),-deck+.31-1.71*smooth(sweepT,.21,.61));
  pins.forEach((o,i)=>{
    o.visible=Boolean((busy?shot.mask:s.mask)&(1<<i));
    o.position.set(pinSpots[i][0],0,pinSpots[i][1]);o.quaternion.identity();apply(o,i+1);
    if(sweepT&&roll.standing&(1<<i))o.position.y+=.4*Math.sin(Math.min(1,sweepT/.86)*Math.PI);
  });
  // A screen-space ribbon stays wide enough to read all the way to the pins.
  if(camera&&!dots.length){
    const stroke=new Line2(new LineGeometry(),new LineMaterial({linewidth:7,color:0x79ffea,transparent:true,opacity:.89,depthTest:false,depthWrite:false}));
    stroke.renderOrder=8;stroke.frustumCulled=false;
    const end=new T.Mesh(new T.RingGeometry(.16,.255,36),new T.MeshBasicMaterial({color:0xffcd3f,side:T.DoubleSide,depthTest:false,depthWrite:false,transparent:true}));
    end.renderOrder=9;end.rotation.x=-Math.PI/2;
    const casing=new Line2(stroke.geometry,new LineMaterial({linewidth:11,color:0x052b34,transparent:true,opacity:.78,depthTest:false,depthWrite:false}));
    casing.renderOrder=7;casing.frustumCulled=false;
    lane.add(casing,stroke,end);dots.push(stroke,end,casing);
  }
  const guide=Boolean(camera&&!busy&&who===seat);
  for(const obj of dots)obj.visible=guide;
  if(guide){
    const [stroke,end,casing]=dots;
    const key=aim.aim+','+aim.hook;
    if(model.guideKey!==key){
      model.guideKey=key;
      const path=[];
      for(let i=0;i<=56;i++){
        const u=i/56,x=lineX(aim,u);
        path.push(x,.035,-deck*u);
        if(Math.abs(x)>.56)break;
      }
      stroke.geometry.dispose();
      casing.geometry=stroke.geometry=new LineGeometry().setPositions(path);
      end.position.set(path.at(-3),.042,path.at(-1));
      end.material.color.setHex(path.length<171?0xff7768:0xffcf53);
    }
  }
  if(!busy||frame>15)display('LANE '+(model.index+1)+'   /   '+(s.frame+1)+' of 10',names.map((n,i)=>(i===s.turn?'▶  ':'    ')+n+'   '+s.score[i]));
  if(!camera)return;
  const dolly=smooth(t,1.96,delivery+.23);
  const along=rolling?Math.min(16.3,u*deck*.94):0;
  const eye=vec(lerp(camera.aspect<.8?.26:.78,.06,dolly),lerp(1.77,.77,dolly),lerp(distanceForCamera(stepAt(t))+(camera.aspect<.8?.62:0),1.23,dolly)-along);
  const target=vec(camera.aspect<.8?-.13*(1-dolly):0,.22,-along-2.94);
  // Begin in front of the player, then lift over the shoulder to frame the delivery.
  const wide=busy?smooth(t,0,.52):0;
  const overhead=guide||busy?1-wide:0;
  eye.lerp(vec(0,2.42,1.25),overhead);
  eye.y+=1.72*Math.sin(overhead*Math.PI);
  eye.x+=.86*Math.sin(overhead*Math.PI);
  target.lerp(vec(0,.035,-5.64),overhead);
  look(camera,lane.localToWorld(eye),lane.localToWorld(target),lerp(lerp(camera.aspect<.8?65:55,47,along/16.3),camera.aspect<.8?57:46,overhead),210);
}
const stepAt=t=>smooth(t,0,delivery);
const distanceForCamera=f=>7.1-3.48*f;

function clubLife(scene){
  const people=Object.create(null);
  const roles=['visitor','neighbor','customer','reader','browser'];
  const get=(key,id=0)=>{
    if(!people[key]){
      const slot=people[key]={};
      actor(scene,roles[id%roles.length],'Idle',{rides:true,gait:'stroll',gestures:true}).then(a=>{
        const index=id+(key.startsWith('walk')?0:key.startsWith('crowd')?17:28);
        const outfit=pedestrianStyle(crowdOutfit(index),index);
        dressStreetPerson(a,outfit);
        if(key.startsWith('walk'))fitBuild(a,outfit.build);
        slot.person=a;a.group.visible=false;
      }).catch(error=>{console.warn('Venue character unavailable',key,error);});
    }
    return people[key].person;
  };
  const walkers=[
    [50,244,50,275,5.4],[112,249,112,252,5.4],[74,227,92,227],[56,233,58,246],[106,233,111,247],[85,244,96,244],
    [-112,232,-87,232],[-90,218,-46,218],[64,221.3,87,221.3],[64,322,98,322],
    [49,221,61,221],[97,221,117,221],[94,321.5,108,321.5],[58,321.7,72,321.7],
    [62,397,78,397],[102,397.5,89,397.5],[124,316,124,368],
  ];
  return {get,tick(dt,p,time){
    for(const slot of Object.values(people))if(slot.person)slot.person.group.visible=false;
    walkers.forEach(([x,z,tx,tz,y=.08],i)=>{
      if(Math.hypot(x-p.x,z-p.z)>49)return;
      const a=get('walk'+i,i);if(!a)return;
      const pace=1.09+.15*Math.sin(i*2.32);
      const d=Math.hypot(tx-x,tz-z),cycle=d/pace+4+i%4,t=(time+i*3.74)%(cycle*2);
      const back=t>=cycle,k=Math.min(1,(t%cycle)*pace/d);
      const mix=back?1-k:k;
      a.group.visible=true;a.group.position.set(lerp(x,tx,mix),y,lerp(z,tz,mix));
      a.group.rotation.y=Math.atan2(x-tx,z-tz)+(back?Math.PI:0);
      if(k>=1&&i>=8){
        a.group.rotation.y=lerp(a.group.rotation.y,z>390?Math.PI:0,Math.min(1,(t%cycle-d/pace)*2));
      }
      a.animate(dt,k<1?pace:0,Math.sin(time*.86+i)*.5);
    });
    if(Math.hypot(p.x+42,p.z-231)<80)for(let i=0;i<11;i++){
      const a=get('crowd'+i,i);if(!a)continue;
      const row=i%4;
      a.group.visible=true;
      a.group.position.set((i%2?-47:-26)+((i*7)%17-8)*.75,.46+row*.39,234-row*1.02);
      a.group.rotation.y=Math.PI+Math.sin(time*.63+i)*.39;
      a.animate(dt,0,0,1,0,false,1);
    }
  }};
}
// All objects live under the city's scene. Only the camera and controls are
// handed to the participant. Passers-by use the exact same presentation.
export function createSportsGround(scene,player,avatar,remote,bus){
  const life=clubLife(scene);
  let models,board,parallel=[],local=null,lanes,updatePins;
  let spectatorAt=0;
  const raceActors=[];
  const finalRolls=new Map();
  const circuit=group(scene),hall=group(scene);
  const nearSounds=new Map();
  function hear(key,x,z,clip,alternative,reach,gain,rate,interval){
    if(local||Math.hypot(player.x-x,player.z-z)>reach)return;
    const now=performance.now();
    if(now<(nearSounds.get(key)??0))return;
    const audio=bus?.();if(!audio)return;
    const preferred='sport-'+clip;
    const name=audio.clip(preferred)?preferred:alternative;
    if(audio.playAt(name,x,z,{reach,gain,rate}))nearSounds.set(key,now+interval);
  }
  const gridLights=Array.from({length:5},(_,i)=>{
    const light=mesh(circuit,new T.CylinderGeometry(.214,.214,.06,24),lit(0x4a2121),-58.25,5.18,246+i);
    light.rotation.z=Math.PI/2;return light;
  });
  const exhibitions=[{seat:0,aim:6,hook:8,power:80,mask:1023,duration:6200},{seat:0,aim:-11,hook:4,power:72,mask:1023,duration:6200}];
  return {
    observe(packet){
      spectatorAt=performance.now();
      for(const game of packet.games){
        const s=game.state;
        if(s.game==='bowling'&&s.winner!==null&&s.last)finalRolls.set(s.lane,{...game,seat:-1,at:spectatorAt});
      }
      parallel=packet.games.map(({state,ids,names})=>({state,ids,names,seat:-1,
        from:(packet.time-(state.last?.at??0))/1000}));
    },
    play(view){local=view;},
    raceActors,
    clear(){local=null;raceActors.length=0;},
    tick(dt,camera){
      const now=performance.now(),time=now/1000;
      const kart=local?.state.game==='kart',bowling=local?.state.game==='bowling';
      circuit.visible=kart||Math.hypot(player.x+70,player.z-280)<178;
      hall.visible=bowling||Math.hypot(player.x-81,player.z-251)<55;
      if(!kart)life.tick(dt,player,time);
      if(!hall.visible&&!circuit.visible)return;
      const age=(now-spectatorAt)/1000;
      const all=age<2?parallel.map(v=>({...v,elapsed:v.from+age,age:Math.min(age+.08,.23)})):[];
      for(const [lane,final] of finalRolls){
        const elapsed=(now-final.at)/1000;
        if(elapsed*1000>=final.state.last.duration)finalRolls.delete(lane);
        else all.push({...final,elapsed});
      }
      if(local)all.unshift({...local,camera});
      const people=v=>v.names.map((_,i)=>i===v.seat?avatar():v.state.mode==='npc'&&i===1?
        life.get('npc'+v.state.game+v.state.lane,2):remote(v.ids?.[i]));
      if(circuit.visible){
        if(!models){
          models=Array.from({length:8},(_,i)=>makeKart(circuit,i));
          board=screen(circuit,10.92,2.46,-66,5.83,228.72,0);
        }
        const race=all.find(v=>v.state.game==='kart');
        const elapsed=race?.state.elapsed;
        gridLights.forEach((light,i)=>light.material.color.setHex(elapsed>=0&&elapsed<3200?0x42ff83:
          elapsed<0&&elapsed>=-3000+i*520?0xff2612:0x462a21));
        if(race){
          const drivers=people(race);
          driveKarts(models,drivers,race,dt,board);
          if(kart){
            raceActors.length=0;
            raceActors.push(circuit);
            for(const person of drivers)if(person)raceActors.push(person.group);
          }
          const nearest=race.state.cars.filter(c=>c.v>4).sort((a,b)=>Math.hypot(player.x-a.x,player.z-a.z)-Math.hypot(player.x-b.x,player.z-b.z))[0];
          if(nearest)hear('pass',nearest.x,nearest.z,'kart-engine','car-engine',35,.81,1.35+nearest.v*.02,3650);
        }
        else{
          board('PALM MOTOR PARK',['PIT LANE OPEN','3    /    5    /    10   LAPS']);
          models.forEach((m,i)=>{m.steering.rotation.z=0;m.g.position.set(-77-i*5,.08,228.1);m.g.rotation.set(0,Math.PI,0);m.helmet.visible=false;});
        }
      }
      if(models)for(const m of models){
        const p=m.g.position;
        m.g.visible=kart?local.state.cars.some(c=>models[c.slot]===m)||p.distanceToSquared(camera.position)<18**2:
          Math.hypot(p.x-player.x,p.z-player.z)<92;
      }
      if(hall.visible){
        lanes??=Array.from({length:laneCount},(_,i)=>rackModel(hall,i));
        updatePins??=pinBatch(hall,lanes);
        for(const model of lanes){
          const i=model.index;
          const live=all.find(v=>v.state.game==='bowling'&&v.state.lane===i);
          if(live){
            playLane(model,people(live),live,dt);
            const shot=live.state.last;
            if(shot&&shot.label!=='Gutter'&&shot.label!=='No pins'){
              const offset=live.elapsed-delivery-(deck-.18)/(5+shot.power*.055);
              if(offset>=0&&offset<.5)hear(i,laneX(i),foul+deck,'lane-strike','game-pool-break',39,.52,.83,2600);
            }
          }
          else if(i===1||i===9){
            const elapsed=(time+i*1.78)%12,shot=exhibitions[Number(i===9)];
            playLane(model,[life.get('practice'+i,i)],{state:{mask:1023,started:-1,revision:0,turn:0,last:shot,frame:0,score:[0]},names:['Practice'],elapsed,seat:-1},dt);
          }else if(model.active)resetLane(model);
        }
        updatePins();
      }
    }
  };
}
