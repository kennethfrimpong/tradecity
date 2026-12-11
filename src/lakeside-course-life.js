import * as THREE from 'three';
import { practiceRange } from './lakeside-practice.js';
import { actor } from './visit-people.js';
import { dressStreetPerson } from './street-wardrobe.js';
import { arm } from './character-poses.js';
import { courseStaff, golfShuttleAt, groundAt } from './lakeside-golf-rules.js';

const shaft=new THREE.MeshStandardMaterial({color:'#a5aaa3',metalness:.8,roughness:.24});
const grip=new THREE.MeshStandardMaterial({color:'#39403b',roughness:.81});
const shaftShape=new THREE.CylinderGeometry(.012,.008,.84,8);
const handleShape=new THREE.CylinderGeometry(.022,.018,.19,8);
const ironShape=new THREE.BoxGeometry(.17,.075,.09);
export function golfSwing(person){
  const pivot=new THREE.Group(),club=new THREE.Group();
  pivot.add(club);person.group.add(pivot);
  for(const [geometry,material,x,y] of [[shaftShape,shaft,0,-.43],[handleShape,grip,0,-.055],[ironShape,shaft,.05,-.85]]){
    const part=new THREE.Mesh(geometry,material);part.position.set(x,y,0);club.add(part);
  }
  const hands=person.pet?[]:['Left','Right'].map(side=>arm(person,side));
  const point=new THREE.Vector3();
  return {
    pose(angle){
      pivot.position.set(0,.93,-.34);pivot.rotation.set(.32,0,angle);
      hands.forEach((solve,i)=>solve(club.localToWorld(point.set(0,-.09*i,0)),1));
    },
    dispose(){pivot.removeFromParent();},
  };
}

export function createCourseLife(scene,shuttle){
  const range=practiceRange(scene);
  let physicsWorld,current,collider,actors=[],loading=false,retryAt=0,clock=0;
  const button=document.createElement('button');
  button.type='button';button.className='lakeside-cart';button.hidden=true;
  document.body.append(button);
  let riding=false,leave=false,boardable=false;
  button.onclick=()=>{if(riding)leave=true;else if(boardable)riding=true;};
  const point=new THREE.Vector3();
  async function staff(){
    loading=true;
    const cast=[
      ...courseStaff.map(s=>[s.id,'Idle',s.x,s.z,s.yaw,s.shirt]),
      ['diner','Seated',-.29,-.4,Math.PI,'#4d7058'],
    ];
    // Load independently so one failed accessory or rig can't break the course.
    const results=await Promise.allSettled(cast.map(async ([id,idle,x,z,angle,top],i)=>{
      const person=await actor(i===3?shuttle:scene,id,idle);
      dressStreetPerson(person,{top,bottom:'#b9ac8f',hair:'cap',hairColor:0xe5dabe});
      person.group.position.set(x,i===3?.22:groundAt(x,z)+(i===0?.12:0),z);
      person.group.rotation.y=angle;
      return {person,swing:i===1||i===2?golfSwing(person):null};
    }));
    actors=results.flatMap(r=>r.status==='fulfilled'?[r.value]:[]);
    loading=false;retryAt=Date.now()+60_000;
  }
  return {
    start(physics){physicsWorld=physics;collider=physics.movingObstacle(-7,96,1.28,2.3,1.26,{visitorOnly:true});},
    update(dt,p){
      current=golfShuttleAt(Date.now());
      const {x,z,dx,dz}=current,y=groundAt(x,z);
      shuttle.position.set(x,y,z);shuttle.rotation.y=Math.atan2(dx,dz);
      collider?.(x,z,false,y,shuttle.rotation.y);
      const near=p.x<30&&p.x>-178&&p.z>75&&p.z<195;
      shuttle.visible=near;
      if(near&&!actors.length&&!loading&&Date.now()>retryAt)void staff();
      clock+=dt;
      for(const [i,{person,swing}] of actors.entries()){
        person.group.visible=near;
        if(!near)continue;
        person.animate(dt);
        if(swing){
          const phase=(clock+i*4)%11;
          const angle=phase<1?1.85*Math.sin(phase*Math.PI/2):phase<1.44?1.85-4*(phase-1)/.44:
            phase<2.9?-2.15*(2.9-phase)/1.46:0;
          swing.pose(angle);
        }
      }
    },
    rider(p,available,place){
      range(p,available&&!riding);
      if(!current)return false;
      const {x,z,dx,dz,waiting}=current;
      boardable=available&&waiting&&Math.hypot(p.x-x,p.z-z)<3.5&&Math.abs(p.y-groundAt(x,z))<1.3;
      button.hidden=!(riding||boardable);
      button.textContent=riding?'Leave golf cart':'Ride golf cart';
      if(!riding)return false;
      if(leave||!available){
        for(const [side,ahead] of [[1.5,0],[-1.5,0],[0,-1.8],[0,1.8]]){
          const ex=x+dz*side+dx*ahead,ez=z-dx*side+dz*ahead;
          const spot=physicsWorld.followerSpawn({x:ex,z:ez,y:groundAt(ex,ez)+.08},.25,1.68);
          if(!spot)continue;
          leave=false;riding=false;button.hidden=true;p.pose=0;
          place(spot.x,spot.y+.035,spot.z);return true;
        }
      }
      shuttle.localToWorld(point.set(.30,.22,-.40));
      place(point.x,point.y,point.z);
      p.facing=Math.atan2(dx,-dz);p.pose=1;
      return true;
    },
    release(){if(riding){riding=false;leave=false;button.hidden=true;return true;}return false;},
  };
}
