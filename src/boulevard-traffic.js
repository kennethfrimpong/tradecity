import {cityLanes} from './traffic-paths.js';
import * as T from 'three';
import {parkingBays} from './city-roads.js';
import {seatDriver} from './traffic-vehicle.js';

const colors=[0xb8b5b1,0x295461,0x662725,0x272938,0x9a795d,0xf6e6c7,0x254f78];
export async function boulevardTraffic(scene,parked){
  const copy=i=>parked[i%parked.length].copyCar(colors[i%colors.length],'GS '+(3311+i*127)+' P');
  const bays=parkingBays.filter(v=>v.used).map(({x,z,yaw},i)=>{
    const g=copy(i+32).group;
    g.rotation.y=yaw;g.position.set(x,z>=194?.07:.003,z);scene.add(g);return g;
  });
  const cars=[],routes=cityLanes();
  for(const [index,route] of routes.entries()){
    const n=Math.min(22,Math.ceil(route.length/(index===2?26:30)));
    for(let i=0;i<n;i++){
      const id=cars.length;
      const car=copy(id);
      car.group.position.set(0,0,0);
      const s=route.length*(i+.33+.18*Math.sin(i*3.8+index))/n;
      const position=route.at(s,new T.Vector3());
      cars.push({...car,route,s,position,id:id+20,pace:6.6+1.8*Math.sin(i*5),speed:5,
        ahead:new T.Vector3(),forward:new T.Vector3()});
    }
  }
  await Promise.all(cars.map((c,i)=>seatDriver(c,['customer','visitor','browser','reader'][i%4],i+12)));
  for(const car of cars){
    car.group.position.copy(car.position);car.group.userData.vehicle=true;scene.add(car.group);
  }
  function start(physics){
    for(const car of cars)car.collider=physics.movingObstacle(car.position.x,car.position.z,car.w,car.length,car.height);
  }
  function update(dt,p,visitors,night){
    for(const bay of bays)bay.visible=Math.hypot(bay.position.x-p.x,bay.position.z-p.z)<90;
    for(const c of cars){
      const {route,position:at,forward,group}=c;
      route.at(c.s+.35,forward).sub(at).setY(0).normalize();
      const ahead=route.at(c.s+5,c.ahead).sub(at).setY(0).normalize();
      let wanted=forward.dot(ahead)<.93?3.8:c.pace;
      // Keep a queue behind stopped cars. Test pedestrians in vehicle
      // space rather than assuming that the road runs along the X axis.
      const yieldTo=(point,margin,width)=>{
        if(!Number.isFinite(point?.x)||!Number.isFinite(point.z)||point.y>1.65)return;
        const x=point.x-at.x,z=point.z-at.z;
        const gap=x*forward.x+z*forward.z;
        if(gap<.02||gap>15||Math.abs(x*forward.z-z*forward.x)>width)return;
        const available=Math.max(0,gap-margin);
        wanted=Math.min(wanted,Math.sqrt(8*available),available*1.8);
        if(available<.35){wanted=0;c.speed=0;}
      };
      yieldTo(p,3.25,1.72);
      for(const person of visitors)yieldTo(person,3.25,1.72);
      for(const other of cars){
        if(c===other)continue;
        if(c.route===other.route){
          const gap=(other.s-c.s+route.length)%route.length;
          wanted=Math.min(wanted,Math.max(0,(gap-5.74)*.9));
        }else if(forward.dot(other.forward)>-.48&&c.id>other.id)yieldTo(other.position,5.6,2);
      }
      c.speed+=T.MathUtils.clamp(wanted-c.speed,-7.4*dt,2.7*dt);
      c.s=(c.s+dt*c.speed)%route.length;
      route.at(c.s,at);at.y=at.z>194 ? (at.x>123 ? .083 : .054) : -.004;
      group.position.copy(at);group.rotation.y=Math.atan2(forward.x,forward.z);
      c.collider(at.x,at.z,false,at.y,group.rotation.y);
      group.visible=Math.hypot(p.x-at.x,p.z-at.z)<92;
      if(!group.visible)continue;
      c.lights(wanted<.5||wanted<c.speed-.25,night);
      for(const {pivot,radius} of c.wheels)pivot.rotation.x=(pivot.rotation.x+c.speed*dt/radius)%(2*Math.PI);
    }
  }
  return {start,update,sound:()=>cars.filter(c=>c.group.visible).map(({id,position:{x,z},speed,pace})=>({id,x,z,speed,pace})),
    state:()=>cars.map(c=>[c.position.x,c.position.z,c.speed])};
}
