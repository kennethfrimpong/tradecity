import { actor } from './visit-people.js';
import { nameTag } from './player-name-tag.js';
import { turnToward, walkVelocity } from './pedestrian-motion.js';
import { floorNumber, insideMall } from './mall-layout.js';

export function shopAssistant(scene,world,player) {
  let person, tag, task, revision=0;
  let path=[], waypoint=0, seconds=0;
  const clear=()=>{
    task=null;
    if(person)person.group.visible=false;
  };
  async function show(shop){
    if(task?.id===shop?.id)return;
    clear();
    const current=++revision;
    if(!shop?.point)return;
    task={id:shop.id,level:insideMall(player.x,player.z)?floorNumber(player.y):0,y:player.y};
    if(!person){
      const next=await actor(scene,'visitor','Idle',{gait:'balanced'});
      if(current!==revision || !task){next.dispose();return;}
      person=next;
      tag=nameTag('Shop assistant');
      tag.position.y=2.12;
      tag.material.opacity=1;
      person.group.add(tag);
    }
    const [px,pz]=shop.point;
    const x=player.x,z=player.z;
    const dx=px-x,dz=pz-z,length=Math.hypot(dx,dz)||1;
    const origin=length>1.8?[px,pz]:[px+1.4,pz];
    const goal=[x+.92*(dx/length||1),z+.92*dz/length];
    path=world.findRoute(origin,{point:goal},true,task.level);
    waypoint=1;
    seconds=0;
    if(path.length<2){clear();return;}
    person.group.position.set(path[0][0],task.y,path[0][1]);
    person.group.visible=true;
  }
  function tick(dt){
    if(!task||!person?.group.visible)return;
    const p=person.group.position;
    if(Math.abs(p.y-player.y)>.8||Math.hypot(p.x-player.x,p.z-player.z)>13){clear();return;}
    const next=path[waypoint];
    if(!next) {
      turnToward(person,player.x-p.x,player.z-p.z,dt,3);
      person.animate(dt,0);
      seconds+=dt;
      if(seconds>90)clear();
      return;
    }
    if(Math.hypot(next[0]-p.x,next[1]-p.z)<.14){waypoint++;return;}
    walkVelocity(person,p,next[0],next[1],1.12,dt,[player],true,{person,freedom:.10,precision:true});
    p.x+=person.vx*dt;
    p.z+=person.vz*dt;
    person.animate(dt,Math.hypot(person.vx,person.vz));
  }
  return {show,stop(){++revision;clear();},tick};
}
