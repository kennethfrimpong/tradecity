import * as THREE from 'three';
import { mesh, tube } from './city-pet-tailoring.js';
import { PET_FLOOR } from './city-pet-motion.js';
import { mergeLeafMeshes } from './merge-static.js';

const {clamp,damp,lerp,smoothstep}=THREE.MathUtils;
const v=(x,y,z)=>new THREE.Vector3(x,y,z);

function solid(group,geometry,material,x,y,z){
  const part=mesh(geometry,material);
  part.position.set(x,y,z);group.add(part);return part;
}

function bar(group,a,b,radius,material){
  const center=a.clone().lerp(b,.5);
  const part=solid(group,new THREE.CylinderGeometry(radius,radius,a.distanceTo(b),12),material,...center);
  part.quaternion.setFromUnitVectors(v(0,1,0),b.clone().sub(a).normalize());
  return part;
}

function wheel(radius,motor,rubber,alloy,dark){
  const group=new THREE.Group(), width=motor?.052:.026;
  const tire=solid(group,new THREE.TorusGeometry(radius-width*.5,width*.5,12,64),rubber,0,0,0);
  tire.rotation.y=Math.PI/2;
  for(const side of [-1,1]){
    const rim=solid(group,new THREE.TorusGeometry(radius-width*.9,.007,8,56),alloy,side*width*.31,0,0);
    rim.rotation.y=Math.PI/2;
  }
  bar(group,v(-width,0,0),v(width,0,0),motor?.041:.028,dark);
  const count=motor?10:24;
  for(let i=0;i<count;i++){
    const a=i*Math.PI*2/count, length=radius-width*.83,end=v(0,Math.cos(a)*length,Math.sin(a)*length);
    const origin=v((i%2?1:-1)*width*.40,Math.sin(a)*.024,-Math.cos(a)*.024);
    bar(group,origin,end,motor?.007:.0024,motor?dark:alloy);
  }
  return group;
}

function roundedDeck(width,length,thickness,radius,bevel=.008) {
  const x=width/2,z=length/2,shape=new THREE.Shape();
  shape.moveTo(-x+radius,-z);
  shape.lineTo(x-radius,-z);
  shape.quadraticCurveTo(x,-z,x,-z+radius);
  shape.lineTo(x,z-radius);
  shape.quadraticCurveTo(x,z,x-radius,z);
  shape.lineTo(-x+radius,z);
  shape.quadraticCurveTo(-x,z,-x,z-radius);
  shape.lineTo(-x,-z+radius);
  shape.quadraticCurveTo(-x,-z,-x+radius,-z);
  return new THREE.ExtrudeGeometry(shape,{depth:thickness,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,curveSegments:8})
    .rotateX(-Math.PI/2).translate(0,-thickness/2,0);
}

function standingRide(type,fit,scale) {
  const scooter=type==='scooter';
  const group=new THREE.Group(), visual=new THREE.Group(), fork=new THREE.Group();
  group.add(visual);visual.add(fork);visual.scale.setScalar(scale);
  const paint=new THREE.MeshStandardMaterial({color:scooter?'#d57a42':'#6e539f',roughness:.42,metalness:.30});
  const rubber=new THREE.MeshStandardMaterial({color:'#272a2e',roughness:.86});
  const gripRubber=new THREE.MeshStandardMaterial({color:'#3e4346',roughness:.96});
  const chassis=new THREE.MeshStandardMaterial({color:'#35383b',roughness:.56,metalness:.30});
  const alloy=new THREE.MeshStandardMaterial({color:'#d8dcde',roughness:.36,metalness:.55});
  const light=new THREE.MeshStandardMaterial({color:'#a8efff',emissive:'#5478af',emissiveIntensity:1.4});
  const rearLight=new THREE.MeshStandardMaterial({color:'#e14743',emissive:'#851914',emissiveIntensity:.7});
  const radius=.105, wheelbase=.83, deckHeight=scooter?.13:.21;
  const width=scooter?.25:.39,length=scooter?.70:.85;
  solid(visual,roundedDeck(width*.93,length*.97,.060,.09),chassis,0,deckHeight-.025,0);
  solid(visual,roundedDeck(width,length,.039,.10),paint,0,deckHeight+.017,0);
  const gripLength=scooter?.55:.24;
  for(const z of scooter?[0]:[-.21,.21]){
    solid(visual,roundedDeck(width*.86,gripLength,.012,.055,.003),rubber,0,deckHeight+.046,z);
    for(let stripe=-1;stripe<=1;stripe++)
      solid(visual,new THREE.BoxGeometry(width*.52,.004,.008),gripRubber,0,deckHeight+.054,z+stripe*.047);
  }
  solid(visual,roundedDeck(.126,.043,.016,.015,.003),rearLight,0,deckHeight+.004,-length*.50);
  const wheels=[];
  if(scooter){
    const front=wheel(radius,true,rubber,alloy,chassis), rear=wheel(radius,true,rubber,alloy,chassis);
    wheels.push(front,rear);
    fork.position.set(0,radius,.45);
    rear.position.set(0,radius,-.38);fork.add(front);visual.add(rear);
    for(const side of [-1,1]){
      bar(fork,v(side*.033,0,0),v(side*.036,.16,-.04),.014,chassis);
      bar(visual,v(side*.032,radius,-.38),v(side*.049,.17,-.265),.014,chassis);
      bar(fork,v(side*.102,.875,-.16),v(side*.18,.875,-.16),.023,rubber);
    }
    const fender=new THREE.CylinderGeometry(.125,.125,.072,26,1,true,-Math.PI*.43,Math.PI*.90).rotateZ(Math.PI/2);
    solid(fork,fender,paint,0,0,0);
    const rearFender=fender.clone().rotateX(.43);
    solid(visual,rearFender,chassis,0,radius,-.38);
    bar(fork,v(0,.11,-.018),v(0,.56,-.113),.032,paint);
    bar(fork,v(0,.53,-.108),v(0,.875,-.16),.020,alloy);
    bar(fork,v(-.145,.875,-.16),v(.145,.875,-.16),.014,chassis);
    const console=solid(fork,roundedDeck(.086,.105,.025,.022),chassis,0,.880,-.16);
    console.rotation.x=-.16;
    solid(fork,roundedDeck(.054,.031,.009,.008,.002),light,0,.893,-.17);
    solid(fork,new THREE.SphereGeometry(.034,16,10).scale(1,.67,.43),light,0,.774,-.10);
    bar(visual,v(-.093,.102,-.15),v(-.166,.015,-.24),.009,chassis);
  }else{
    for(const side of [-1,1]){
      solid(visual,roundedDeck(.078,.59,.055,.033),alloy,side*.156,deckHeight-.043,0);
      solid(visual,roundedDeck(.058,.48,.026,.023),chassis,side*.16,deckHeight-.076,0);
      for(const z of [-.25,.25]){
        solid(visual,roundedDeck(.043,.153,.019,.018),light,side*.168,deckHeight-.089,z);
        solid(visual,roundedDeck(.085,.149,.031,.035),paint,side*.143,deckHeight+.008,z*1.32);
      }
    }
    solid(visual,roundedDeck(.126,.034,.019,.013,.003),light,0,deckHeight+.006,length*.50);
  }
  const handleParents=scooter?fork:visual;
  const hands=[-1,1].map(side=>{
    const grip=new THREE.Object3D();
    grip.position.set(side*(scooter?.158:.29),scooter?.875:fit.stature*.47,scooter?-.16:.07);
    handleParents.add(grip);return grip;
  });
  const feet=[-1,1].map(side=>{
    const foot=new THREE.Object3D();
    foot.position.set(side*.085,deckHeight+.085,side*.118);visual.add(foot);return foot;
  });
  let spin=0;
  function roll(distance,steer,lean){
    visual.rotation.z=lean;fork.rotation.y=steer;
    spin+=distance/(radius*scale);
    for(const wheel of wheels)wheel.rotation.x=spin;
  }
  mergeLeafMeshes(group);
  return {group,visual,scale,standing:true,wheelbase,radius,contacts:{hands,feet},seatPosition:deckHeight+.72,seatDepth:0,
    riderLean:.10,roll,maximum:scooter?2.2:2.3};
}

// A bicycle or motorbike sized to its rider. Lengths are in the rider's units (metres for a person,
// model units for a pet before it is grown to street size). `saddle` raises the seat for long legs.
export function buildRide(type,fit,{scale:fixedScale,saddle:raise=0}={}){
  const {stature,arm,shoulderHeight,shoulderWidth}=fit;
  if(type==='scooter'||type==='hoverboard')return standingRide(type,fit,fixedScale??1);
  const motor=type==='motorbike';
  const scale=fixedScale??clamp(stature/1.23,.69,1.12);
  const radius=motor?.239:.254;
  const wheelbase=motor?.891:.818,rearZ=-wheelbase*.43,frontZ=rearZ+wheelbase;
  const seatHeight=(motor?.480:.538)+raise;
  const riderLean=motor?.32:.43;
  const seatPosition=(seatHeight+.050)*scale,seatDepth=-.110*scale;
  const steeringAxis=frontZ-.100;
  const gripHeight=(seatPosition+shoulderHeight*Math.cos(riderLean)-arm*.42)/scale;
  const gripZ=(seatDepth+.022+shoulderHeight*Math.sin(riderLean)*.94+arm*.53)/scale;
  const gripWidth=clamp((shoulderWidth+.020)/scale,.095,.199);
  const sideLever=motor?.121:.117;
  const paint=new THREE.MeshPhysicalMaterial({color:motor?'#7b3d34':'#31786e',metalness:.34,roughness:.31,clearcoat:.57});
  const rubber=new THREE.MeshStandardMaterial({color:'#262628',roughness:.92});
  const alloy=new THREE.MeshStandardMaterial({color:'#c4cbd0',metalness:.69,roughness:.28});
  const dark=new THREE.MeshStandardMaterial({color:'#414248',metalness:.48,roughness:.47});
  const leather=new THREE.MeshStandardMaterial({color:motor?'#383031':'#2f2621',roughness:.81});
  const glass=new THREE.MeshPhysicalMaterial({color:'#fff2cd',roughness:.15,clearcoat:1,emissive:'#dccaa1',emissiveIntensity:.34});
  const reflector=new THREE.MeshStandardMaterial({color:'#a73535',emissive:'#9e202c',emissiveIntensity:.41,roughness:.29});
  const group=new THREE.Group(), visual=new THREE.Group(), frame=new THREE.Group();
  visual.scale.setScalar(scale);group.add(visual);visual.add(frame);
  const rear=wheel(radius,motor,rubber,alloy,dark);
  rear.position.set(0,radius,rearZ);visual.add(rear);
  const fork=new THREE.Group(),front=wheel(radius,motor,rubber,alloy,dark);
  fork.position.set(0,radius,steeringAxis);front.position.z=frontZ-steeringAxis;fork.add(front);visual.add(fork);
  const head=v(0,motor?.527:.554,frontZ-.100);
  const saddle=v(0,seatHeight-.044,-.135), bottom=v(0,motor?.208:.235,-.033);
  const dropout=v(0,radius,rearZ);
  for(const [a,b,width] of [[head,bottom,.026],[head,saddle,.019],[saddle,bottom,.020],[dropout,saddle,.014],[dropout,bottom,.018]]){
    bar(frame,a,b,motor?width*1.33:width,paint);
  }
  const stem=v(0,gripHeight-.014,gripZ+.025);
  bar(fork,v(0,head.y-radius,0),v(0,stem.y-radius,stem.z-steeringAxis),.018,alloy);
  for(const side of [-1,1]){
    bar(fork,v(side*.052,0,frontZ-steeringAxis),v(side*.040,head.y-radius+.003,0),motor?.021:.012,alloy);
    const grip=bar(fork,v(side*(gripWidth-.066),gripHeight-radius,gripZ-steeringAxis-.004),
      v(side*(gripWidth+.018),gripHeight-radius,gripZ-steeringAxis+.007),.015,rubber);
    const curving=[v(0,stem.y-radius,stem.z-steeringAxis),v(side*.077,gripHeight-radius+.015,gripZ-steeringAxis+.018),
      v(side*(gripWidth-.050),gripHeight-radius,gripZ-steeringAxis)];
    fork.add(tube(curving,.013,alloy,false,16));
    bar(fork,v(side*(gripWidth-.067),gripHeight-radius-.020,gripZ-steeringAxis+.013),
      v(side*(gripWidth-.015),gripHeight-radius-.022,gripZ-steeringAxis+.027),.004,dark);
    grip.receiveShadow=true;
  }
  const handlebars=[-1,1].map(sign=>{
    const hand=new THREE.Object3D();
    hand.position.set(sign*gripWidth,gripHeight-radius+.006,gripZ-steeringAxis-.016);fork.add(hand);
    return hand;
  });

  const seat=solid(frame,new THREE.SphereGeometry(1,30,14),leather,0,seatHeight,-.118);
  seat.scale.set(motor?.116:.088,.027,motor?.191:.112);
  const seatPost=v(0,seatHeight-.016,-.126);
  bar(frame,saddle,seatPost,.021,alloy);
  const tailLight=solid(frame,new THREE.BoxGeometry(.079,.025,.013),reflector,0,seatHeight-.031,motor?-.293:-.216);
  tailLight.rotation.x=-.24;

  const pedalAxle=new THREE.Group(), footrests=[];
  pedalAxle.position.copy(bottom);frame.add(pedalAxle);
  if(motor){
    const tank=solid(frame,new THREE.SphereGeometry(1,32,16),paint,0,.493,.062);
    tank.scale.set(.135,.085,.196);
    const console=solid(fork,new THREE.CylinderGeometry(.042,.046,.023,28),dark,0,.577-radius,.115);
    console.rotation.x=Math.PI/2+.27;
    const lamp=solid(fork,new THREE.SphereGeometry(1,28,14),glass,0,.521-radius,.160);
    lamp.scale.set(.066,.062,.037);
    for(let i=0;i<6;i++)solid(frame,new THREE.BoxGeometry(.172,.012,.085),i%2?alloy:dark,0,.239+i*.022,.063);
    for(const side of [-1,1]){
      frame.add(tube([v(side*.073,.306,.112),v(side*.101,.193,.092),v(side*.109,.169,-.242),
        v(side*.117,.185,-.358)],.013,alloy,false,26));
      const muffler=bar(frame,v(side*.119,.167,-.210),v(side*.119,.180,-.375),.026,dark);
      muffler.castShadow=true;
    }
  }else{
    bar(frame,v(-.043,bottom.y,bottom.z),v(.043,bottom.y,bottom.z),.052,dark);
    const guard=solid(frame,new THREE.TorusGeometry(.053,.0045,8,40),alloy,.052,bottom.y,bottom.z);
    guard.rotation.y=Math.PI/2;
    for(const y of [bottom.y+.045,bottom.y-.045])bar(frame,v(.054,y,bottom.z),v(.057,radius,rearZ),.0026,dark);
    const bell=solid(fork,new THREE.SphereGeometry(.022,20,12),alloy,-.094,gripHeight-radius+.019,gripZ-steeringAxis);
    bell.scale.y=.56;
  }
  for(const side of [-1,1]){
    const pedal=new THREE.Group();
    if(motor){
      pedal.position.set(side*(sideLever+.007),-.021,-.062);
      bar(pedal,v(-.032,0,0),v(.032,0,0),.012,rubber);
    }else{
      const sign=side<0?1:-1;
      bar(pedalAxle,v(side*.058,0,0),v(side*sideLever,.088*sign,0),.009,alloy);
      pedal.position.set(side*(sideLever+.013),.088*sign,0);
      solid(pedal,new THREE.BoxGeometry(.056,.017,.056),rubber,0,0,0);
      solid(pedal,new THREE.BoxGeometry(.041,.009,.002),reflector,0,0,.030);
    }
    pedalAxle.add(pedal);
    const foot=new THREE.Object3D();foot.position.set(0,.034,0);pedal.add(foot);
    footrests.push({pedal,foot});
  }

  const contacts={hands:handlebars,feet:footrests.map(({foot})=>foot)};
  let wheelTurn=0,frontTurn=0,crank=0;
  const maximum=(motor?2.58:1.65)*scale;
  // Turn the wheels by the distance travelled (negative rolls them backwards). The cranks only
  // turn while the rider pedals; a bicycle freewheels when it coasts or is walked backwards.
  function roll(distance,steer,lean,pedalling=true){
    wheelTurn+=distance/(radius*scale);
    frontTurn+=distance/(radius*scale*Math.max(.74,Math.cos(steer)));
    if(!motor&&pedalling&&distance>0)crank+=distance/(radius*scale)*.66;
    visual.rotation.z=lean;
    fork.rotation.y=steer;
    rear.rotation.x=wheelTurn;front.rotation.x=frontTurn;
    if(!motor){
      pedalAxle.rotation.x=crank;
      for(const {pedal} of footrests)pedal.rotation.x=-crank;
    }
  }
  function resetRoll(){
    wheelTurn=frontTurn=crank=0;visual.rotation.z=0;
    rear.rotation.x=front.rotation.x=fork.rotation.y=pedalAxle.rotation.x=0;
    for(const {pedal} of footrests)pedal.rotation.x=0;
  }
  // ~70 primitives become a handful of meshes; wheels, fork, cranks and pedals still move.
  mergeLeafMeshes(group);
  return {group,visual,motor,scale,radius,wheelbase,maximum,riderLean,contacts,roll,resetRoll,
    seatPosition,seatDepth,get crank(){return crank;}};
}

export function createStudioRide(type,fit){
  const ride=buildRide(type,fit);
  const {group,visual,motor,scale,wheelbase,maximum,riderLean,seatPosition,seatDepth,contacts}=ride;
  let speed=0,yaw=0,steer=0,lean=0,mountTime=0;
  function reset(){
    speed=yaw=steer=lean=mountTime=0;
    group.position.set(-1.75,0,0);group.rotation.y=0;
    ride.resetRoll();
  }
  function tick(dt,{manual,left,right,forward,brake}){
    mountTime=Math.min(.58,mountTime+dt);
    const mount=smoothstep(mountTime,0,.58);
    const radiusLimit=1.75;
    const directed=Number(right)-Number(left);
    const autoSteer=Math.atan(wheelbase*scale/radiusLimit);
    const requested=manual?directed*lerp(.56,.37,clamp(speed/maximum,0,1)):autoSteer;
    steer=damp(steer,requested,8,dt);
    const drive=(manual?Number(forward):.85)*smoothstep(mount,.60,1);
    const drag=.22+speed*speed*(motor?.16:.27);
    const torque=drive*(motor?2.93:1.98)*(1-.65*speed/maximum);
    const braking=manual&&brake?(motor?4.8:3.0):0;
    speed=clamp(speed+(torque-drag-braking)*dt,0,maximum);
    const distance=speed*dt, turn=speed*Math.tan(steer)/(wheelbase*scale);
    yaw+=turn*dt;
    const x=group.position.x+Math.sin(yaw-turn*dt*.5)*distance;
    const z=group.position.z+Math.cos(yaw-turn*dt*.5)*distance;
    const blocked=manual&&(Math.abs(x)>3.6||Math.abs(z)>3.5);
    let travelled=0;
    if(blocked){
      speed=Math.max(0,speed-dt*4.0);
      if(speed<.17)yaw+=Math.sign(directed||1)*dt*1.9;
    }else{
      group.position.set(x,0,z);
      travelled=distance;
    }
    const corner=-Math.atan2(speed*turn,9.81);
    lean=damp(lean,corner,5.4,dt);
    group.rotation.y=yaw;
    visual.position.y=PET_FLOOR;
    ride.roll(travelled,steer,lean);
    group.updateMatrixWorld(true);
    return {lean,speed,motor,mount,riderLean,seatHeight:seatPosition+visual.position.y,seatDepth,crank:ride.crank,contacts};
  }
  return {group,reset,tick};
}
