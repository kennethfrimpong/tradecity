import * as THREE from 'three';
import { buildRide } from './city-pet-rides.js';
import { arm, leg } from './character-poses.js';

// Bicycles and motorbikes on the street, for people and for the grown-up pets.
// A rider is any street avatar: a person (seated clip, then hands and feet reach the grips and
// pedals) or a pet (its own ride pose). The same rider code shows other players on their bikes.

const {clamp,damp,lerp,smoothstep}=THREE.MathUtils;
// Sent as the avatar pose to other players. 0-4 are walking, sitting, kneeling, jumping, crouching.
export const BIKE_POSE={bicycle:5,motorbike:6,scooter:8,hoverboard:9};
const rideTypes=Object.fromEntries(Object.entries(BIKE_POSE).map(([kind,pose])=>[pose,kind]));
export const bikeType=pose=>rideTypes[pose]??null;
export const standingTransport = type=>type==='scooter'||type==='hoverboard';
// Speeds in metres a second. Running is about 4.8, so both rides are clearly quicker:
// the bicycle settles near 6.5 and the motorbike near 10.4. Other players see the ride
// from its positions, so these aren't limited by the speed byte the room protocol carries.
// drag and aero always act; coast is the extra slowing (freewheel, engine braking) off the throttle.
const HANDLING={
  bicycle:{top:7,reverse:.85,push:2.6,brake:6.0,drag:.45,aero:.006,coast:.55,steer:.62},
  scooter:{top:8.5,reverse:.85,push:3.35,brake:7,drag:.35,aero:.006,coast:.66,steer:.60},
  hoverboard:{top:9.1,reverse:.90,push:3.15,brake:7,drag:.30,aero:.006,coast:.75,steer:.55},
  motorbike:{top:11,reverse:1.0,push:4.2,brake:8.0,drag:.32,aero:.005,coast:1.1,steer:.55},
};
// A stall this long (seconds) against something solid is a crash. The controller can return
// almost no movement for a single step on a road seam, and that mustn't stop the ride.
const CRASH_TIME=.1;
const MOUNT_TIME=.5,LEAVE_TIME=.45;
const angleDelta=(to,from)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
const v=new THREE.Vector3(),w=new THREE.Vector3();
const limbTarget=new THREE.Vector3();
const contactTurn=new THREE.Quaternion(),parentTurn=new THREE.Quaternion(),groundTurn=new THREE.Quaternion();
const curlAxis=new THREE.Vector3(1,0,0);
const riderSides=['Left','Right'];

function poseContact({bone,solve,offset},point,rotation,weight){
  // The contact belongs to the palm or sole. The IK chain ends at the wrist or ankle.
  limbTarget.copy(offset).applyQuaternion(rotation).negate().add(point);
  solve(limbTarget,weight);
  bone.parent.getWorldQuaternion(parentTurn).invert();
  bone.quaternion.slerp(parentTurn.multiply(rotation),weight);
}

function riderHand(avatar,side){
  const bone=avatar.body.getObjectByName(side+'Hand');
  const fingers=avatar.body.getObjectByName(side+'HandFinger1');
  const thumb=avatar.body.getObjectByName(side[0]+'Thumb');
  const offset=fingers.parent.position.clone().addScaledVector(fingers.position,.35);
  const curl=[[fingers.parent,.62],[fingers,1.12],[thumb,.55]].map(([joint,angle])=>({
    joint,rotation:new THREE.Quaternion().setFromAxisAngle(curlAxis,angle),
  }));
  const solve=arm(avatar,side,new THREE.Vector3(side==='Left'?-.4:.4,-1,.22));
  return {bone,solve,offset,curl};
}

function riderFoot(avatar,side){
  const bone=avatar.body.getObjectByName(side+'Foot');
  const toe=avatar.body.getObjectByName(side+'ToeBase');
  const offset=toe.position.clone().multiplyScalar(.5);
  offset.y=toe.position.y-.022;
  return {bone,solve:leg(avatar,side),offset};
}

function disposeGroup(group){
  group.removeFromParent();
  group.traverse(node=>{
    if(!node.isMesh)return;
    node.geometry.dispose();
    for(const material of [node.material].flat())material.dispose();
  });
}

// A person's proportions, measured off their skeleton once: head height, arm reach,
// shoulder height above the hips and shoulder half-width, all in metres.
const fits=new WeakMap();
function personFit(avatar){
  if(fits.has(avatar))return fits.get(avatar);
  const {group,body}=avatar;
  group.updateMatrixWorld(true);
  const at=name=>group.worldToLocal(body.getObjectByName(name).getWorldPosition(new THREE.Vector3()));
  const head=at('Head'),hips=at('Hips'),shoulder=at('RightArm'),elbow=at('RightForeArm'),hand=at('RightHand');
  const fit={stature:head.y,arm:shoulder.distanceTo(elbow)+elbow.distanceTo(hand),
    shoulderHeight:shoulder.y-hips.y,shoulderWidth:Math.abs(shoulder.x)};
  fits.set(avatar,fit);
  return fit;
}

// One rider on one ride. place() before the avatar animates, pose() after.
export function mountRider(scene,avatar,type){
  const pet=Boolean(avatar.riderFit);
  const unit=pet?avatar.unit:1;
  let ride;
  if(pet){
    ride=buildRide(type,avatar.riderFit);
    ride.group.scale.setScalar(unit);
    ride.visual.position.y=-.01;
  }else{
    const fit=personFit(avatar);
    // Grown-ups get a full-size frame and a raised saddle so their legs reach the pedals.
    ride=buildRide(type,fit,{scale:fit.stature/1.23,saddle:type==='bicycle'?.16:.07});
  }
  scene.add(ride.group);
  const hips=pet?null:avatar.body.getObjectByName('Hips');
  const spine=pet?null:avatar.body.getObjectByName('Spine')??avatar.body.getObjectByName('Spine1');
  const hands=pet?[]:riderSides.map(side=>riderHand(avatar,side));
  const feet=pet?[]:riderSides.map(side=>riderFoot(avatar,side));
  const seatLocal=new THREE.Vector3(0,ride.seatPosition/ride.scale,ride.seatDepth/ride.scale);
  let state={speed:0,lean:0,mount:0,distance:0},stroll=0;
  const rideState={lean:0,speed:0,motor:ride.motor,mount:0,riderLean:ride.riderLean,
    seatHeight:ride.seatPosition+ride.visual.position.y,seatDepth:ride.seatDepth,contacts:ride.contacts,ground:0};
  return {
    avatar,type,ride,
    // x, y, z, facing: where the ride is. speed (signed, m/s), steer (+ right), lean (+ right),
    // distance travelled this step (signed), pedalling, mount (0 off, 1 riding).
    place({x,y,z,facing,speed,steer,lean,distance,pedalling,mount}){
      state={speed,lean,mount,distance};
      ride.group.position.set(x,y,z);
      ride.group.rotation.y=Math.PI-facing;
      // The frame faces +z, so a right turn swings the fork towards -x.
      ride.roll(distance,-steer,lean,pedalling);
      ride.group.updateMatrixWorld(true);
      if(pet){
        Object.assign(rideState,{lean,speed:speed/unit,mount,ground:y+.02});
        avatar.riding=mount>.001?rideState:null;
      }
      if(speed<0)stroll+=-distance*2.6;
    },
    pose(){
      if(pet)return;
      const {mount,lean,speed}=state;
      if(mount<.001)return;
      const {group}=avatar;
      const stopped=1-smoothstep(Math.abs(speed),.05,.35);
      const backing=smoothstep(-speed,.02,.15);
      const grounded=Math.max(stopped,backing);
      // The rider leans with the frame. Their own forward is -z, so the roll turns the other way.
      group.rotation.z=-lean*mount;
      group.updateMatrixWorld(true);
      if(ride.standing){
        if(spine)spine.rotation.x+=ride.riderLean*mount;
        for(let i=0;i<feet.length;i++){
          const foot=ride.contacts.feet[1-i], grip=ride.contacts.hands[1-i];
          poseContact(feet[i],foot.getWorldPosition(v),foot.getWorldQuaternion(contactTurn),mount);
          poseContact(hands[i],grip.getWorldPosition(v),grip.getWorldQuaternion(contactTurn),mount*(type==='hoverboard'?.65:1));
        }
        return;
      }
      // Slide forward off the high part of the saddle to reach the road at a stop.
      v.copy(seatLocal);
      v.z+=(ride.motor?.04:.15)*grounded;
      ride.visual.localToWorld(v);
      v.y+=(.06-(ride.motor?.075:.14)*grounded)*mount;
      hips.getWorldPosition(w);
      group.position.addScaledVector(v.sub(w),mount);
      if(spine)spine.rotation.x+=ride.riderLean*mount;
      group.updateMatrixWorld(true);
      // The frame faces +z, so its +x grip and peg are on the rider's left.
      for(let i=0;i<hands.length;i++){
        const hand=hands[i],grip=ride.contacts.hands[1-i];
        grip.localToWorld(v.set(i===0?-.022:.022,.006,.012));
        poseContact(hand,v,grip.getWorldQuaternion(contactTurn),mount);
        for(const {joint,rotation} of hand.curl)joint.quaternion.slerp(rotation,mount);
      }
      // Stopped, the left foot goes down beside the frame; backing up, both feet walk it back.
      for(let i=0;i<feet.length;i++){
        const support=ride.contacts.feet[1-i];
        // The markers sit .034 above the peg centres. Place the sole on the rubber.
        support.localToWorld(v.set(0,-.022,0));
        support.getWorldQuaternion(contactTurn);
        const down=i===0?grounded:backing;
        if(down>0){
          const side=i===0?1:-1,step=backing*Math.sin(stroll+i*Math.PI)*.16;
          ride.group.localToWorld(w.set(side*.27,.01,-.05+step));
          w.y+=backing*Math.max(0,Math.cos(stroll+i*Math.PI))*.06;
          v.lerp(w,down);
          contactTurn.slerp(ride.group.getWorldQuaternion(groundTurn),down);
        }
        poseContact(feet[i],v,contactTurn,mount);
      }
    },
    // Off the rider. keep leaves the ride in the scene (parked where it stopped).
    dispose({keep=false}={}){
      if(pet)avatar.riding=null;
      else avatar.group.rotation.z=0;
      if(!keep)disposeGroup(ride.group);
    },
  };
}

// Where the bikes wait: along the kerb, clear of the shopfront walkway the townspeople use.
// Each stands angled toward Junction Road (facing between north, -z, and west, -x), so a bike
// you get on points at the road and not into the next bike in the rack.
const TO_ROAD=-Math.PI/4;
const STANDS=[
  // Mall crossing, a few steps left of the arrival point.
  {type:'bicycle',x:-3.45,z:19.55,facing:TO_ROAD},
  {type:'scooter',x:-5.15,z:19.55,facing:TO_ROAD},
  {type:'hoverboard',x:-7,z:19.55,facing:TO_ROAD},
  {type:'motorbike',x:-8.35,z:19.55,facing:TO_ROAD},
  // Market Lane corner.
  {type:'bicycle',x:46.1,z:19.55,facing:TO_ROAD},
  {type:'scooter',x:47.9,z:19.55,facing:TO_ROAD},
  {type:'hoverboard',x:31.3,z:80.8,facing:TO_ROAD},
  {type:'bicycle',x:62.7,z:109.4,facing:0},
  {type:'scooter',x:64.1,z:109.4,facing:0},
  {type:'hoverboard',x:65.6,z:109.4,facing:0},
  {type:'motorbike',x:65.1,z:86.2,facing:Math.PI/2},
];
const PARKED_FIT={stature:1.55,arm:.55,shoulderHeight:.47,shoulderWidth:.19};

// indoors(x,z,y): true where rides may not go (shops, the mall, rooms); the ride stops at the door.
export function createStreetBikes(scene,{player,capsule,physics=null,bump=()=>{},indoors=()=>false,onPark=()=>{}}){
  const parked=[];
  let mountedItem=null;
  // A parked bike is solid to the player (not to the scripted townspeople). The boxes are reused:
  // one leaves with a bike that is ridden away and comes back wherever a bike is left.
  const spare=[];
  const solid=(x,z)=>{
    if(!physics)return null;
    const block=spare.pop()??physics.movingObstacle(x,z,.8,.8,1.0,{visitorOnly:true});
    block(x,z,true);
    return block;
  };
  const release=bike=>{if(bike.block){bike.block(1e4+spare.length*3,1e4,true);spare.push(bike.block);}};
  function park(type,x,y,z,facing,item=null){
    const ride=buildRide(type,PARKED_FIT,{scale:PARKED_FIT.stature/1.23,saddle:type==='bicycle'?.16:.07});
    const model=ride.group;
    // On its stand: tipped a little onto the kickstand, front wheel turned.
    ride.roll(0,.32,ride.standing?0:-.11,false);
    scene.add(model);
    model.position.set(x,y,z);model.rotation.y=Math.PI-facing;
    parked.push({type,item,x,y,z,facing,group:model,block:solid(x,z)});
  }
  for(const {type,x,z,facing} of STANDS)park(type,x,0,z,facing);

  let rider=null,mode=null,clock=0,speed=0,steer=0,lean=0,yawRate=0,stalled=0;
  function nearest(maxDistance=1.35){
    let found=null,best=maxDistance;
    for(const bike of parked){
      const d=Math.hypot(bike.x-player.x,bike.z-player.z);
      if(d<best&&Math.abs(bike.y-(player.y??0))<.5){best=d;found=bike;}
    }
    return found;
  }
  function mount(avatar,bike){
    if(rider||!bike.item)return;
    mountedItem=bike.item;
    parked.splice(parked.indexOf(bike),1);
    release(bike);
    disposeGroup(bike.group);
    rider=mountRider(scene,avatar,bike.type);
    mode='mounting';clock=0;speed=steer=lean=yawRate=stalled=0;
    player.x=bike.x;player.z=bike.z;player.facing=bike.facing;
    player.vx=player.vz=0;
    capsule.place(bike.x,bike.y,bike.z);
  }
  function dismount(){
    if(!rider||mode==='leaving')return;
    mode='leaving';clock=0;
  }
  function finish(){
    const {type,ride}=rider;
    // Leave the bike where it stopped, upright on its stand, and step off to the left.
    ride.roll(0,.32,-.11,false);
    rider.dispose({keep:true});
    const side=player.facing-Math.PI/2;
    const stepX=player.x+Math.sin(side)*.78,stepZ=player.z-Math.cos(side)*.78;
    const spot={type,item:mountedItem,x:player.x,y:player.y??0,z:player.z,facing:player.facing,group:ride.group,block:solid(player.x,player.z)};
    parked.push(spot);
    onPark(spot);
    mountedItem=null;
    capsule.place(stepX,player.y??0,stepZ);
    player.x=stepX;player.z=stepZ;
    rider=null;mode=null;speed=0;
    player.pose=0;
  }
  return {
    active:()=>Boolean(rider),
    type:()=>rider?.type??null,
    near:()=>rider?null:nearest(),
    mount,dismount,
    mountedItem:()=>mountedItem,
    owned:()=>parked.filter(spot=>spot.item),
    summon(item){
      const ride=parked.find(spot=>spot.item&&spot.item===item);
      if(!ride||rider)return 'Park your ride first.';
      const {x,y,z,facing}=player;
      if(!physics||Math.abs(y)>.28||indoors(x,z,y))return 'Step outside onto level ground first.';
      if(Math.hypot(ride.x-x,ride.z-z)<1.35)return 'Your ride is already here.';
      for(const angle of [0,.67,-.67,1.38,-1.38,2.3,-2.3,Math.PI]){
        const point=physics.followerSpawn({x:x+1.25*Math.sin(facing+angle),y,z:z-1.25*Math.cos(facing+angle)},.88,1.85);
        if(!point||Math.abs(point.y-y)>.14||indoors(point.x,point.z,point.y)||
          !physics.clearFollowerPath(player,point,.41,1.5)||
          parked.some(p=>p!==ride&&Math.hypot(point.x-p.x,point.z-p.z)<1.6))continue;
        Object.assign(ride,point,{facing});
        ride.group.position.set(point.x,point.y,point.z);
        ride.group.rotation.y=Math.PI-facing;
        ride.block?.(point.x,point.z,true);
        onPark(ride);bump();
        return null;
      }
      return 'Move into a clear space and try again.';
    },
    addOwned(type,item,spot){
      if(item===mountedItem||parked.some(bike=>bike.item===item))return;
      if(spot?.x!=null){park(type,spot.x,spot.y,spot.z,spot.facing,item);return;}
      const station=STANDS.filter(stand=>stand.type===type)
        .sort((a,b)=>Math.hypot(a.x-player.x,a.z-player.z)-Math.hypot(b.x-player.x,b.z-player.z))[0];
      park(type,station.x+.94,0,station.z+.58,station.facing,item);
      onPark(parked.at(-1));
    },
    // Ends a ride at once (a taxi, a lift or hide-and-seek takes over).
    forceOff(){if(rider)finish();},
    // throttle: +1 forward, -1 brake, then reverse. turn: +1 right.
    step(dt,{throttle=0,turn=0}){
      const handling=HANDLING[rider.type];
      clock+=dt;
      let mountAmount=1;
      if(mode==='mounting'){
        mountAmount=smoothstep(clock,0,MOUNT_TIME);
        if(clock>=MOUNT_TIME)mode='riding';
        throttle=0;
      }else if(mode==='leaving'){
        throttle=Math.abs(speed)>.05?-Math.sign(speed):0;
        if(Math.abs(speed)<.05)mountAmount=1-smoothstep(clock,0,LEAVE_TIME);
        else clock=0;
      }
      let accel;
      // Full push until close to top speed, then it tapers off.
      if(throttle>.15)accel=speed<-.05?handling.brake:handling.push*throttle*(1-(Math.max(0,speed)/handling.top)**4);
      else if(throttle<-.15)accel=speed>.05?-handling.brake:-handling.push*.6*(1+speed/handling.reverse);
      else accel=-Math.sign(speed)*handling.coast;
      accel-=Math.sign(speed)*(handling.drag+handling.aero*speed*speed);
      const before=speed;
      speed=clamp(speed+accel*dt,-handling.reverse,handling.top);
      if(Math.abs(throttle)<=.15&&Math.sign(speed)!==Math.sign(before))speed=0;
      const fraction=Math.abs(speed)/handling.top;
      steer=damp(steer,clamp(turn,-1,1)*lerp(handling.steer,.16,fraction),7,dt);
      const wheelbase=rider.ride.wheelbase*rider.ride.scale*(rider.avatar.unit??1);
      yawRate=speed*Math.tan(steer)/wheelbase;
      player.facing+=yawRate*dt;
      const forwardX=Math.sin(player.facing),forwardZ=-Math.cos(player.facing);
      const oldX=player.x,oldY=player.y??0,oldZ=player.z;
      const motion=capsule.move(forwardX*speed,forwardZ*speed);
      player.x=motion.x;player.y=motion.y;player.z=motion.z;
      if(indoors(player.x,player.z,player.y)){
        capsule.place(oldX,oldY,oldZ);
        Object.assign(player,{x:oldX,y:oldY,z:oldZ});
        if(Math.abs(speed)>.6)bump();
        speed=0;
      }
      player.grounded=motion.grounded;player.jumpVelocity=motion.verticalSpeed;
      const distance=(player.x-oldX)*forwardX+(player.z-oldZ)*forwardZ;
      // Ran into something: the ride stops short once the stall lasts.
      const stuck=Math.abs(speed)>.6&&Math.abs(distance)<Math.abs(speed)*dt*.45;
      stalled=stuck?stalled+dt:0;
      if(stalled>=CRASH_TIME){speed*=.25;stalled=0;bump();}
      // Stopped, it tips a little onto the left foot.
      lean=damp(lean,clamp(Math.atan2(speed*yawRate,9.81),-.5,.5)-(Math.abs(speed)<.3?.07*mountAmount:0),5,dt);
      player.vx=player.vz=0;
      player.pose=mode==='leaving'&&mountAmount<.5?0:BIKE_POSE[rider.type];
      // The view follows the ride.
      player.yaw+=angleDelta(player.facing,player.yaw)*(1-Math.exp(-dt*2.4));
      this.state={x:player.x,y:player.y,z:player.z,facing:player.facing,speed,steer,lean,distance,
        pedalling:throttle>.15&&speed>0,mount:mountAmount};
      if(mode==='leaving'&&clock>=LEAVE_TIME&&Math.abs(speed)<.05)finish();
      return Math.abs(distance);
    },
    state:null,
    // Before the avatar animates: put the ride under it. A changed avatar gets refitted.
    place(avatar){
      if(!rider||!this.state)return;
      if(rider.avatar!==avatar){
        const {type}=rider;rider.dispose();rider=mountRider(scene,avatar,type);
      }
      rider.place(this.state);
    },
    pose(){rider?.pose();},
    speed:()=>speed,
    info:()=>({riding:rider?.type??null,mode,speed:+speed.toFixed(2),steer:+steer.toFixed(3),lean:+lean.toFixed(3),
      parked:parked.map(bike=>[bike.type,+bike.x.toFixed(2),+bike.z.toFixed(2)])}),
  };
}
