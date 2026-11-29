import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { registration, roadCar, seatDriver } from './traffic-vehicle.js';
import { marketPeople } from './trade-people.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { approachSpeed, distanceToStopLine, streetCrossing, zebra } from './street-crossing.js';

const assets={
  sedan:new URL('./assets/streetlife/sedan.glb',import.meta.url).href,
  taxi:new URL('./assets/streetlife/osu-door-taxi.glb',import.meta.url).href,
  crossover:new URL('./assets/streetlife/osu-crossover.glb',import.meta.url).href,
  goat:new URL('./assets/streetlife/goat.glb',import.meta.url).href,
  sheep:new URL('./assets/streetlife/sheep.glb',import.meta.url).href,
};

// The body sections follow the outline of an upright passenger minibus, nose at +Z.
function trotro() {
  const group=new THREE.Group(), batches=new Map(), wheels=[];
  const mat=(color,metalness=0,roughness=.64)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
  const paint=mat(0xd6d4c5,.24,.5),trim=mat(0x292d2d),glass=mat(0x2e3d46,.52,.25);
  const chrome=mat(0x9e9e8d,.67,.39),stripe=mat(0x417385),band=mat(0xcba045);
  const lamp=mat(0xe8dec1,.32,.28),red=mat(0xaf2d24,.19,.34),rubber=mat(0x252624),hub=mat(0xc4bdae,.6,.42);
  lamp.emissive.set(0xffffff);red.emissive.set(0xff3119);
  function part(geometry,material,x,y,z,rx=0,ry=0,rz=0){
    geometry.rotateX(rx);geometry.rotateY(ry);geometry.rotateZ(rz);geometry.translate(x,y,z);
    if(!batches.has(material))batches.set(material,[]);
    batches.get(material).push(geometry.index?geometry.toNonIndexed():geometry);
  }
  function panel(x,y,z,w,h,d,material,rx=0){part(new THREE.BoxGeometry(w,h,d),material,x,y,z,rx);}
  const outline=new THREE.Shape();
  outline.moveTo(-2.31,.42);
  for(const axle of [-1.58,1.57]){
    outline.lineTo(axle-.415,.42);
    outline.absarc(axle,.39,.416,Math.PI-.073,.073,true);
  }
  outline.lineTo(2.36,.42);outline.quadraticCurveTo(2.51,.48,2.5,.74);outline.lineTo(2.45,1.03);
  outline.lineTo(2.19,1.24);outline.lineTo(1.76,2.01);outline.quadraticCurveTo(1.63,2.17,1.38,2.19);
  outline.lineTo(-2.14,2.19);outline.quadraticCurveTo(-2.38,2.16,-2.38,1.92);outline.lineTo(-2.4,.63);outline.closePath();
  const doorway=new THREE.Path();
  doorway.moveTo(-.62,.50);doorway.lineTo(-.62,1.99);doorway.lineTo(.68,1.99);doorway.lineTo(.68,.50);doorway.closePath();
  outline.holes.push(doorway);
  const shell=new THREE.ExtrudeGeometry(outline,{depth:1.72,bevelEnabled:true,bevelThickness:.06,bevelSize:.05,bevelSegments:3,curveSegments:8});
  shell.translate(0,0,-.86);part(shell,paint,0,0,0,0,-Math.PI/2);
  for(const side of [-1,1]){
    const x=side*.932;
    for (const seam of [-2.25,-1.05,1.74])panel(x+side*.01,1.24,seam,.012,1.37,.010,chrome);
    panel(x+side*.008,.59,-1.42,.028,.048,1.62,trim);
    panel(x+side*.008,.59,1.48,.028,.048,1.58,trim);
    panel(x,2.105,-.25,.033,.035,4.02,chrome);
    panel(x+side*.01,.82,-1.99,.014,.17,.23,chrome);
    for(const [z,width] of [[-1.49,1.69],[1.5,1.64]]){
      panel(x,1.04,z,.016,.145,width,stripe);
      panel(x,1.15,z,.017,.035,width,band);
    }
    for(const [z,w] of [[-1.6,1.21],[1.21,1.00]]){
      panel(x,1.63,z,.024,.69,w,trim);panel(x+side*.016,1.63,z,.009,.62,w-.08,glass);
      panel(x+side*.022,1.63,z-.18,.01,.62,.024,chrome);
    }
    panel(x+side*.025,1.25,-.93,.025,.035,.17,trim);
    panel(x+side*.15,1.51,1.81,.24,.13,.15,trim);
    for(const z of [-1.58,1.57]){
      const pivot=new THREE.Group();pivot.position.set(x-side*.079,.352,z);
      const disk=(radius,width,offset,material)=>{
        const disk=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,width,28),material);
        disk.rotation.z=Math.PI/2;disk.position.x=side*offset;pivot.add(disk);return disk;
      };
      disk(.352,.195,0,rubber).castShadow=true;
      disk(.324,.026,.091,rubber);
      disk(.222,.032,.104,hub);
      const holes=new THREE.InstancedMesh(new THREE.CircleGeometry(.024,8).rotateY(side*Math.PI/2),trim,8);
      const matrix=new THREE.Matrix4();
      for(let i=0;i<8;i++){
        const angle=i*Math.PI/4;
        matrix.makeTranslation(side*.122,.163*Math.cos(angle),.163*Math.sin(angle));
        holes.setMatrixAt(i,matrix);
      }
      pivot.add(holes);
      disk(.104,.045,.117,hub);
      group.add(pivot);wheels.push({pivot,radius:.352});
    }
  }
  // Floor, inside face of the far wall, and the end of the forward-facing bench.
  panel(.02,.49,.03,1.76,.07,1.31,trim);
  panel(.88,.838,.03,.096,.68,1.32,paint);
  panel(.88,1.63,.03,.096,.64,1.32,glass);
  panel(.29,.905,-.42,.92,.13,.33,trim);
  panel(.29,1.17,-.575,.92,.48,.09,trim);
  panel(.55,.68,-.43,.064,.40,.075,chrome);
  panel(-.87,1.25,.68,.034,1.37,.037,chrome);
  panel(0,1.63,2.027,1.72,.85,.058,trim,-.51);
  panel(0,1.64,2.060,1.59,.76,.033,glass,-.51);
  for(const x of [-.49,.32])part(new THREE.BoxGeometry(.69,.019,.019),trim,x,1.40,2.22,-.51,0,.09);
  panel(0,1.61,-2.445,1.62,.65,.02,glass);
  panel(0,.54,2.525,1.83,.21,.125,trim);panel(0,.5,-2.445,1.84,.15,.12,trim);
  panel(0,.94,2.50,.81,.24,.14,trim);
  for(let i=0;i<5;i++)panel(0,.855+i*.042,2.579,.74,.018,.018,chrome);
  panel(0,1.084,2.548,.16,.06,.065,chrome);
  panel(0,.63,2.572,.69,.095,.06,trim);
  for(const x of [-.67,.67]){
    panel(x,.94,2.501,.40,.24,.118,trim);panel(x,.951,2.566,.32,.154,.041,lamp);
    panel(x+.15*Math.sign(x),.954,2.569,.058,.142,.05,band);
    panel(x,.86,-2.45,.20,.40,.034,trim);panel(x,.875,-2.471,.15,.31,.025,red);
  }
  for(const [material,geos] of batches){
    const mesh=new THREE.Mesh(mergeGeometries(geos),material);mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
    geos.forEach(g=>g.dispose());
  }
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#ecead2';ctx.fillRect(0,0,512,96);ctx.textAlign='center';ctx.font='bold 60px Arial';ctx.fillStyle='#222b28';ctx.fillText('JUNCTION   •   CIRCLE',256,69);
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
  const route=new THREE.Mesh(new THREE.PlaneGeometry(1.03,.20),new THREE.MeshStandardMaterial({map:tex}));
  route.rotation.x=-.51;route.position.set(0,1.83,1.967);group.add(route);
  for(const side of [-1,1]){
    const sign=route.clone();sign.rotation.set(0,side*Math.PI/2,0);sign.scale.set(.83,.83,1);
    sign.position.set(side*.951,1.37,-1.53);group.add(sign);
  }
  const plate=new THREE.Mesh(new THREE.PlaneGeometry(.38,.103),new THREE.MeshStandardMaterial({map:registration('GR 3628 C',true),roughness:.7}));
  plate.position.set(0,.61,2.606);group.add(plate);
  const backPlate=plate.clone();backPlate.rotation.y=Math.PI;backPlate.position.set(0,.70,-2.469);group.add(backPlate);
  const door=new THREE.Group();
  const sidePanel=(parent,x,y,z,depth,height,width,material)=>{
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(depth,height,width),material);
    mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  };
  sidePanel(group,-.965,.494,.03,.12,.065,1.28,chrome);
  sidePanel(group,-1.07,.286,.03,.25,.065,1.13,trim);
  sidePanel(door,-.977,1.25,.03,.053,1.62,1.36,paint);
  sidePanel(door,-1.013,1.63,.03,.026,.67,1.20,glass);
  sidePanel(door,-1.01,1.04,.03,.019,.145,1.36,stripe);
  sidePanel(door,-1.011,1.15,.03,.019,.035,1.36,band);
  sidePanel(door,-1.024,1.23,.50,.029,.044,.14,trim);
  group.add(door);
  function lights(braking,night){
    red.emissiveIntensity=braking?1.1:night?.45:.12;
    lamp.emissiveIntensity=night?1.25:.08;
  }
  return {group,wheels,opening:0,setDoor:amount=>{door.position.z=-1.42*amount;},lights,length:5.05,w:2.06,height:2.19};
}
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
  const traffic=[
    {...roadCar(sedan.scene,{length:4.52,color:0x577086,number:'GR 4863 R'}),x:12,z:10.75,dir:-1,pace:4.5},
    {...trotro(),service:true,x:-19,z:16.7,dir:1,pace:3.35},
    {...roadCar(taxi.scene,{length:3.94,color:0x718373,number:'GR 2194 T',taxi:true}),taxi:true,x:19,z:16.7,dir:1,pace:4.5},
    {...roadCar(crossover.scene,{length:4.55,color:0x643e3a,number:'GR 5057 W'}),x:35,z:10.75,dir:-1,pace:4.9},
    {...roadCar(sedanCopy,{length:4.52,color:0xb8b2a6,number:'GE 7310 X'}),x:-40,z:10.75,dir:-1,pace:4.7},
    {...roadCar(crossoverCopy,{length:4.55,color:0x2f4d6b,number:'GW 1452 Y'}),x:-48,z:16.7,dir:1,pace:4.6},
  ];
  await Promise.all([seatDriver(traffic[0],'customer'),seatDriver(traffic[2],'neighbor'),seatDriver(traffic[3],'browser'),seatDriver(traffic[4],'reader'),seatDriver(traffic[5],'visitor')]);
  for(const t of traffic){t.group.userData.vehicle=true;t.speed=t.pace;t.group.rotation.y=t.dir*Math.PI/2;t.group.position.set(t.x,-.067,t.z);scene.add(t.group);}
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
    for(const t of traffic)t.collider=physics.movingObstacle(t.x,t.z,t.length,t.w,t.height);
    for(const a of animals)a.collider=physics.movingObstacle(a.x,a.z,.58,.42,.66);
    crossing.start(physics);
  }
  function update(dt,p,otherPositions,nearby){
    crossing.update(dt,p,traffic,nearby);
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
      for(const leader of traffic){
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
      // The loop runs from the haze past the west end of Junction Road (x -72) to x 39.
      const wrap=t.dir>0?t.x>39:t.x<-72;
      if(wrap){t.x=t.dir>0?-72:39;t.served=false;t.atStop=false;t.laps=(t.laps??0)+1;}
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
    crossing:crossing.state(),crossingActive:crossing.requested()});
  // What the sound engine needs: where each vehicle and animal is, and what it is doing.
  const sound=()=>({
    traffic:traffic.map((t,i)=>({id:i,x:t.x,z:t.z,speed:t.speed,pace:t.pace,trotro:Boolean(t.service),door:t.opening??0,blocked:Boolean(t.blocked)})),
    animals:animals.map((a,i)=>({id:i,kind:i?'sheep':'goat',x:a.group.position.x,z:a.group.position.z})),
  });
  return {start,update,state,sound,crossing,setNight:value=>{night=value;},
    talkers:traders.talkers,engage:traders.engage,release:traders.release,point:()=>{}};
}
