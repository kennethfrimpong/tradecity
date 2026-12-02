import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { roadCar, seatDriver } from './traffic-vehicle.js';
import { marketPeople } from './trade-people.js';
import { trotro } from './street-minibus.js';
import { approachSpeed, distanceToStopLine, streetCrossing, zebra } from './street-crossing.js';
import { ambientEastbound, ambientWestbound } from '../server/ride-stops.mjs';

const assets={
  sedan:new URL('./assets/streetlife/sedan.glb',import.meta.url).href,
  taxi:new URL('./assets/streetlife/osu-door-taxi.glb',import.meta.url).href,
  crossover:new URL('./assets/streetlife/osu-crossover.glb',import.meta.url).href,
  goat:new URL('./assets/streetlife/goat.glb',import.meta.url).href,
  sheep:new URL('./assets/streetlife/sheep.glb',import.meta.url).href,
};

// A second car from the same model needs its own materials, or repainting it repaints both.
const ownCopy=source=>{const copy=source.clone(true);copy.traverse(o=>{if(o.isMesh)o.material=o.material.clone();});return copy;};
export async function loadStreetLife(scene,speech){
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const get=id=>loader.loadAsync(assets[id]);
  const [sedan,taxi,crossover,goat,sheep,traders,crossing]=await Promise.all([
    ...['sedan','taxi','crossover','goat','sheep'].map(get),marketPeople(scene,speech),streetCrossing(scene),
  ]);
  let night=false;
  // Copy before roadCar repaints and merges the originals.
  const sedanCopy=ownCopy(sedan.scene),crossoverCopy=ownCopy(crossover.scene);
  const sideModel=ownCopy(crossover.scene), parkModel=ownCopy(sedan.scene), taxiModel=ownCopy(taxi.scene);
  const parkParkingModels = [ownCopy(sedan.scene), ownCopy(crossover.scene)];
  const traffic=[
    {...roadCar(sedan.scene,{length:4.52,color:0x577086,number:'GR 4863 R'}),x:12,z:ambientWestbound,dir:-1,pace:4.5},
    {...trotro(),service:true,x:-19,z:ambientEastbound,dir:1,pace:3.35},
    {...roadCar(taxi.scene,{length:3.94,color:0x718373,number:'GR 2194 T',taxi:true}),taxi:true,x:19,z:ambientEastbound,dir:1,pace:4.5},
    {...roadCar(crossover.scene,{length:4.55,color:0x643e3a,number:'GR 5057 W'}),x:35,z:ambientWestbound,dir:-1,pace:4.9},
    {...roadCar(sedanCopy,{length:4.52,color:0xb8b2a6,number:'GE 7310 X'}),x:-40,z:ambientWestbound,dir:-1,pace:4.7},
    {...roadCar(crossoverCopy,{length:4.55,color:0x2f4d6b,number:'GW 1452 Y'}),x:-48,z:ambientEastbound,dir:1,pace:4.6},
  ];
  await Promise.all([seatDriver(traffic[0],'customer'),seatDriver(traffic[2],'neighbor'),seatDriver(traffic[3],'browser'),seatDriver(traffic[4],'reader'),seatDriver(traffic[5],'visitor')]);
  for(const t of traffic){t.group.userData.vehicle=true;t.speed=t.pace;t.group.rotation.y=t.dir*Math.PI/2;t.group.position.set(t.x,-.067,t.z);scene.add(t.group);}
  const sideLane = new THREE.CatmullRomCurve3([
    [57.15, 31], [57.15, 40], [57.65, 46.1], [59.35, 48.15],
    [61.35, 45.95], [61.55, 39], [61.55, 30], [59.35, 25.95], [57.2, 27.8],
  ].map(([x,z]) => new THREE.Vector3(x, -.066, z)), true, 'centripetal');
  const sideLength = sideLane.getLength(), direction = new THREE.Vector3(), next = new THREE.Vector3();
  const sideCar = roadCar(sideModel, {length:4.55, color:0x77665a, number:'GE 3961 A'});
  const parked = roadCar(parkModel, {length:4.52, color:0x8c8e82, number:'GR 6214 K'});
  const parkCars=parkParkingModels.map((model,index)=>{
    const car=roadCar(model,{length:index?4.55:4.52,color:index?0x69413b:0x416e76,number:index?'GE 2186 Q':'GR 5317 T'});
    car.group.position.set(index?76.7:66.3,.027,105.28);
    car.group.userData.vehicle=true;
    scene.add(car.group);
    return car;
  });
  const parkedTaxi = roadCar(taxiModel, {length:3.94, color:0x6d7965, number:'GR 6524 N', taxi:true});
  sideCar.group.position.copy(sideLane.getPointAt(.12));
  parked.group.position.set(64.95,-.067,85.8);
  parkedTaxi.group.position.set(76.3,-.067,85.92);
  parked.group.rotation.y=parkedTaxi.group.rotation.y=Math.PI/2;
  sideCar.group.userData.vehicle=true;
  scene.add(sideCar.group,parked.group,parkedTaxi.group);
  await seatDriver(sideCar,'visitor');
  let sideProgress=.12, sideSpeed=2.4, sideCollider;
  function updateSideLane(dt, player, pedestrians) {
    sideLane.getTangentAt(sideProgress,direction);
    const at=sideCar.group.position;
    const blocked = point => {
      if ((point.y ?? 0) > 1.2) return false;
      const dx=point.x-at.x,dz=point.z-at.z;
      const along=dx*direction.x+dz*direction.z;
      return along>-.7 && along<3.7 && Math.abs(dx*direction.z-dz*direction.x)<1.42;
    };
    const stops = blocked(player) || pedestrians.some(blocked);
    sideSpeed=THREE.MathUtils.damp(sideSpeed, stops?0:2.35, stops?5:1.8,dt);
    sideProgress=(sideProgress+sideSpeed*dt/sideLength)%1;
    sideLane.getPointAt(sideProgress,next);
    sideLane.getTangentAt(sideProgress,direction);
    sideCar.group.rotation.y=Math.atan2(direction.x,direction.z);
    at.copy(next);
    sideCollider(at.x,at.z);
    sideCar.lights(stops, night);
    for (const {pivot,radius} of sideCar.wheels) pivot.rotation.x=(pivot.rotation.x+sideSpeed*dt/radius)%(Math.PI*2);
  }
  const animals=[[goat,-12.4,6.8,.83],[sheep,11.3,6.7,.76]].map(([asset,x,z,h],i)=>{
    const root=asset.scene,group=new THREE.Group();group.add(root);scene.add(group);
    const bounds=new THREE.Box3().setFromObject(root);const scale=h/(bounds.max.y-bounds.min.y);
    root.scale.multiplyScalar(scale);root.position.y-=bounds.min.y*scale;
    root.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;o.frustumCulled=false;}});
    const mixer=new THREE.AnimationMixer(root),idle=mixer.clipAction(THREE.AnimationClip.findByName(asset.animations,'Idle')),walk=mixer.clipAction(THREE.AnimationClip.findByName(asset.animations,'Walk'));
    idle.play();idle.time=i*.37;walk.play().setEffectiveWeight(0);group.position.set(x,.012,z);
    return {group,mixer,idle,walk,x,z,phase:i*1.3,pace:0,sign:i?-1:1,wait:1+i};
  });
  function start(physics){
    sideCollider=physics.movingObstacle(sideCar.group.position.x,sideCar.group.position.z,2.22,4.58,sideCar.height);
    for (const {group,length,w,height} of [parked,parkedTaxi,...parkCars]) {
      const across=group.rotation.y===0;
      physics.movingObstacle(group.position.x,group.position.z,across?w:length,across?length:w,height);
    }
    for(const t of traffic)t.collider=physics.movingObstacle(t.x,t.z,t.length,t.w,t.height);
    for(const a of animals)a.collider=physics.movingObstacle(a.x,a.z,.58,.42,.66);
    crossing.start(physics);
  }
  function update(dt,p,otherPositions,nearby,dispatch){
    crossing.update(dt,p,traffic,nearby);
    updateSideLane(dt,p,nearby);
    // Drivers also stop at the line for the player waiting at, or walking over, the zebra.
    const playerCrossing=Math.abs(p.x-zebra.x)<zebra.halfWidth+.45 && p.z>zebra.firstStripe-1.3 && p.z<zebra.lastStripe+1.3;
    const crossingActive=crossing.requested()||playerCrossing;
    for(const t of traffic){
      const ahead=visitor=>{const gap=(visitor.x-t.x)*t.dir;return Math.abs(visitor.z-t.z)<t.w*.5+.53 && gap>-.4 && gap<t.length*.5+2+t.speed*.72;};
      t.blocked=ahead(p);
      const braking=t.blocked||otherPositions.some(ahead);
      const gapToStop=(t.taxi?23.9:-10.63)-t.x;
      const serving=(t.service || t.taxi && traders.needsTaxi(t) && gapToStop>-.25) && !t.served;
      t.atStop=serving && gapToStop<.08;
      let wanted=braking||t.atStop?0:t.pace;
      if(serving)wanted=Math.min(wanted,Math.sqrt(3.4*Math.max(0,gapToStop)));
      const crossingLimit=approachSpeed(t,crossingActive);
      t.yielding=Number.isFinite(crossingLimit);
      wanted=Math.min(wanted,crossingLimit);
      for(const leader of dispatch?[...traffic,dispatch]:traffic){
        if(leader===t || leader.dir!==t.dir)continue;
        const gap=(leader.x-t.x)*t.dir-(leader.length+t.length)*.5;
        if(gap<-.1)continue;
        wanted=Math.min(wanted,Math.max(0,(gap-1.25)*.85));
      }
      if(t.setDoor){
        const open=t.atStop&&t.speed<.22&&(!t.taxi||traders.wantsTaxiDoor(t));
        t.opening=THREE.MathUtils.damp(t.opening,open?1:0,4.2,dt);
        t.setDoor(t.opening);
        if(!open && t.opening>.03)wanted=0;
      }
      t.lights(t.speed-wanted>.28||t.atStop||(t.yielding&&crossingLimit<.16),night);
      t.speed=t.speed+THREE.MathUtils.clamp(wanted-t.speed,-5.7*dt,1.55*dt);
      if(t.yielding)t.speed=Math.min(t.speed,Math.max(0,distanceToStopLine(t))/dt);
      t.x+=t.dir*t.speed*dt;
      // Recycle traffic past the outer blocks on either side of Junction Road.
      const wrap=t.dir>0?t.x>110:t.x<-72;
      if(wrap){t.x=t.dir>0?-72:110;t.served=false;t.atStop=false;t.laps=(t.laps??0)+1;}
      t.group.position.x=t.x;t.collider(t.x,t.z,wrap);
      for(const {pivot,radius} of t.wheels)pivot.rotation.x=(pivot.rotation.x+t.speed*dt/radius)%(Math.PI*2);
    }
    traders.update(dt,p,traffic[1],traffic[2]);
    for(const a of animals){
      a.phase+=dt;a.wait=Math.max(0,a.wait-dt);
      const pos=a.group.position,target=a.x+a.sign*1.35;
      const dx=target-pos.x,dz=a.z+.20*Math.sin(a.phase*.54)-pos.z;
      if(Math.abs(dx)<.10 && !a.wait){a.sign*=-1;a.wait=3+Math.abs(Math.sin(a.phase))*3;}
      const passing=Math.hypot(p.x-pos.x,p.z-pos.z)<1;
      const move=!a.wait && !passing;
      const angle=Math.atan2(-dx,-dz),turn=angle-a.group.rotation.y;
      if(move)a.group.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*4));
      a.pace=THREE.MathUtils.damp(a.pace,move ? .42 : 0,5,dt);
      pos.x-=Math.sin(a.group.rotation.y)*a.pace*dt;pos.z-=Math.cos(a.group.rotation.y)*a.pace*dt;
      a.collider(pos.x,pos.z);
      const blend=Math.min(1,a.pace/.42);a.idle.weight=1-blend;a.walk.weight=blend;a.walk.timeScale=.73;a.mixer.update(dt);
    }
  }
  const state=()=>({market:traders.state(),traffic:traffic.map(t=>[+t.x.toFixed(2),t.z,+t.speed.toFixed(2)]),animals:animals.map(a=>[a.group.position.x,a.group.position.z]),
    sideTraffic:[+sideCar.group.position.x.toFixed(2),+sideCar.group.position.z.toFixed(2),+sideSpeed.toFixed(2)],
    crossing:crossing.state(),crossingActive:crossing.requested()});
  // What the sound engine needs: where each vehicle and animal is, and what it is doing.
  const sound=()=>({
    traffic:[...traffic.map((t,i)=>({id:i,x:t.x,z:t.z,speed:t.speed,pace:t.pace,trotro:Boolean(t.service),door:t.opening??0,blocked:Boolean(t.blocked)})),
      {id:traffic.length,x:sideCar.group.position.x,z:sideCar.group.position.z,speed:sideSpeed,pace:2.35}],
    animals:animals.map((a,i)=>({id:i,kind:i?'sheep':'goat',x:a.group.position.x,z:a.group.position.z})),
  });
  return {start,update,state,sound,crossing,setHour:traders.setHour,setNight:value=>{night=value;},
    talkers:traders.talkers,engage:traders.engage,release:traders.release,point:()=>{}};
}
