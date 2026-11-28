import { MathUtils, Vector3 } from 'three';
import { arm } from './character-poses.js';
import { turnToward, walkVelocity } from './pedestrian-motion.js';
import { babyPram, handGrip, shoppingBag } from './street-props.js';
import { dressStreetPerson } from './street-wardrobe.js';
import { actor } from './visit-people.js';

const turns = [
  {
    area: 'Palm Court', start: [24.0,51.8], side: 1, pace: .86,
    people: [
      {model:'reader',gait:'stroll',top:'#a25f59',bottom:'#4d5542',print:2,hair:'wrap',hairColor:0xc69144,accessories:['earrings','satchel']},
      {model:'browser',gait:'measured',top:'#547689',bottom:'#514641',hair:'crop',accessories:['glasses']},
    ],
    path: [[24.25,48.45],[24.42,46.64,2.5],[26.55,45.67],[28.12,48.45],[27.35,52.34],[27.93,54.9],
      [27.15,57.23,3.8],[24.82,58.36],[23.67,55.1],[24.0,51.8]],
  },
  {
    area: 'Arcade pavement', start: [3.3,20.64], side: 1, pace: 1.03,
    people: [
      {model:'neighbor',gait:'long',top:'#b19566',bottom:'#4e5363',hair:'cap',hairColor:0x494641,accessories:['backpack']},
      {model:'customer',gait:'quick',top:'#446d5b',bottom:'#67475c',print:1,hair:'braids',accessories:['earrings','glasses'],shopping:'rubber'},
    ],
    path: [[5.65,20.96],[7.25,20.91,2.9],[7.19,21.37],[5.03,21.36],[1.71,21.25],[-3.8,21.17],
      [-6.71,21.31,3.1],[-7.25,21.49],[-6.63,21.14],[-4.44,20.96],[-.65,20.83],[3.3,20.64]],
  },
];

const stroll = [[27.56,49.47],[27.38,46.5],[26.12,45.07,3.1],[24.18,45.35],[23.82,48.16],[24.32,51.29],
  [24.06,54.04],[23.82,56.97],[25.2,58.62,4.2],[27.69,57.4],[28.17,54.97],[27.55,51.67]];
const {clamp,damp,smoothstep}=MathUtils;

async function walker(scene,look,x,z,yaw) {
  const person=await actor(scene,look.model,'Idle',{gait:look.gait});
  dressStreetPerson(person,look);
  person.group.position.set(x,.003,z);
  person.group.rotation.y=yaw;
  person.body.traverse(node=>{if(node.isMesh)node.castShadow=false;});
  const bag=look.shopping?shoppingBag(look.shopping):null;
  const grip=bag?handGrip(person):null;
  if(bag){bag.shape(0,.82);bag.group.visible=false;scene.add(bag.group);}
  return {person,p:person.group.position,vx:0,vz:0,hand:arm(person,'Right'),left:arm(person,'Left'),bag,grip};
}

export async function streetCompanions(scene) {
  const [pairs,parent]=await Promise.all([
    Promise.all(turns.map(async (entry,index)=>{
      const [x,z]=entry.start, onCourt=index===0;
      const people=await Promise.all([
        walker(scene,entry.people[0],x,z,onCourt?0:-Math.PI/2),
        walker(scene,entry.people[1],x+(onCourt?.72:-.30),z+(onCourt?.30:.67),onCourt?0:-Math.PI/2),
      ]);
      return { ...entry, people, index:0, wait:0, clock:0, dx:onCourt?0:1, dz:onCourt?-1:0, separation:.74, pauses:0 };
    })),
    walker(scene,{model:'visitor',gait:'balanced',top:'#a88158',bottom:'#3e424c',hair:'crop',accessories:['glasses']},27.55,51.67,0),
  ]);
  const pram=babyPram();scene.add(pram.group);
  const nose=new Vector3(27.55,0,50.55);
  const target=new Vector3();
  const all=[...pairs.flatMap(pair=>pair.people),parent];
  const positions=[...all.map(npc=>npc.p),nose];
  let cartIndex=0,cartWait=0,cartClock=0,rollDistance=0,checks=0,cartSpeed=0,cartCollider;

  function move(walker,dt) {
    const old=walker.p;
    const next=walker.body.move(walker.vx,walker.vz);
    const distance=Math.hypot(next.x-old.x,next.z-old.z);
    old.set(next.x,next.y,next.z);
    return distance/dt;
  }

  function start(physics) {
    for(const walker of all) walker.body=physics.character(walker.p.x,walker.p.z,.035,.21,true);
    cartCollider=physics.movingObstacle(nose.x,nose.z,.61,.64,.93,{visitorOnly:true});
  }

  function partnerGaze(walker,other) {
    const yaw=Math.atan2(walker.p.x-other.p.x,walker.p.z-other.p.z)-walker.person.group.rotation.y;
    return clamp(Math.atan2(Math.sin(yaw),Math.cos(yaw)),-.68,.68);
  }

  function updatePair(pair,dt,nearby) {
    const [first,second]=pair.people;
    const [x,z,pause]=pair.path[pair.index];
    const distance=Math.hypot(x-first.p.x,z-first.p.z);
    const apart=Math.hypot(first.p.x-second.p.x,first.p.z-second.p.z);
    const nearPlanter=pair.area==='Arcade pavement'&&[-6.66,5].some(x=>Math.abs(x-first.p.x)<1.11);
    const avoiding=nearPlanter||nearby.some(other=>Math.hypot(other.x-first.p.x,other.z-first.p.z)<1.10&&other!==first.p&&other!==second.p);
    const others=nearby.filter(other=>other!==first.p&&other!==second.p);
    pair.clock+=dt;
    pair.separation=damp(pair.separation,avoiding?.41:.77,3.5,dt);
    if(pair.wait>0){
      pair.wait=Math.max(0,pair.wait-dt);
      if(!pair.wait){pair.index=(pair.index+1)%pair.path.length;pair.pauses++;}
    } else if(distance<.29){
      if(pause)pair.wait=pause;
      else pair.index=(pair.index+1)%pair.path.length;
    } else {
      const [nextX,nextZ]=pair.path[(pair.index+1)%pair.path.length];
      const bend = pause ? 0 : 1-smoothstep(distance,.20,1.15);
      const tx = (x-first.p.x)/distance, tz = (z-first.p.z)/distance;
      const leg = Math.hypot(nextX-x,nextZ-z)||1;
      pair.dx=damp(pair.dx,tx*(1-bend)+(nextX-x)/leg*bend,5,dt);
      pair.dz=damp(pair.dz,tz*(1-bend)+(nextZ-z)/leg*bend,5,dt);
      const speed=pair.pace*(1-.61*smoothstep(apart,.93,1.87));
      walkVelocity(first,first.p,x,z,speed,dt,others,Boolean(pause),
        {person:first.person,next:[nextX,nextZ],freedom:pair.area==='Palm Court'?.62:.12});
    }
    if(pair.wait>0||distance<.29){first.vx=damp(first.vx,0,15,dt);first.vz=damp(first.vz,0,15,dt);}
    const mag=Math.hypot(pair.dx,pair.dz)||1, dx=pair.dx/mag,dz=pair.dz/mag;
    const stagger=avoiding?.59:.22+.10*Math.sin(pair.clock*.81);
    const side=pair.side*pair.separation;
    const fx=first.p.x-dz*side-dx*stagger, fz=first.p.z+dx*side-dz*stagger;
    const talking=pair.wait>0&&apart<1.25&&Math.hypot(fx-second.p.x,fz-second.p.z)<.46;
    walkVelocity(second,second.p,fx,fz,pair.pace*(1.1+.45*smoothstep(apart,.88,1.53)),dt,others,pair.wait>0,
      {person:talking?null:second.person,freedom:0});
    for(const [walker,other] of [[first,second],[second,first]]){
      const speed=move(walker,dt), pauseToTalk=pair.wait>0&&apart<1.25;
      if(pauseToTalk&&speed<.3)turnToward(walker.person,other.p.x-walker.p.x,other.p.z-walker.p.z,dt,2.6);
      const talking=pauseToTalk?1:Math.max(0,Math.sin(pair.clock*.78+(walker===first?0:1.92)))**3;
      walker.person.animate(dt,speed,partnerGaze(walker,other)*talking,0,0,Boolean(walker.bag));
      if(walker.bag){
        walker.bag.group.visible=true;
        walker.bag.carry(walker.grip(target),walker.person.group.rotation.y,dt);
      }
      if(pauseToTalk&&walker===first){
        walker.person.group.localToWorld(target.set(.22,1.18,-.33));
        walker.hand(target,.38*Math.max(0,Math.sin(pair.wait*2.6)));
      }
    }
  }

  function updateParent(dt,visitor,nearby) {
    const [x,z,pause]=stroll[cartIndex];
    const distance=Math.hypot(x-parent.p.x,z-parent.p.z);
    cartClock+=dt;
    const gap=Math.hypot(nose.x-visitor.x,nose.z-visitor.z);
    if(cartWait>0){
      cartWait=Math.max(0,cartWait-dt);
      if(!cartWait){cartIndex=(cartIndex+1)%stroll.length;checks++;}
    } else if(distance<.34){
      if(pause)cartWait=pause;
      else cartIndex=(cartIndex+1)%stroll.length;
    }
    const previous=parent.person.group.rotation.y;
    if(cartWait>0||distance<.34||gap<.68){parent.vx=damp(parent.vx,0,19,dt);parent.vz=damp(parent.vz,0,19,dt);}
    else walkVelocity(parent,parent.p,x,z,.76,dt,nearby.filter(p=>p!==nose),Boolean(pause),
      {person:parent.person,next:stroll[(cartIndex+1)%stroll.length],freedom:.40});
    cartSpeed=move(parent,dt);
    const yaw=parent.person.group.rotation.y;
    const change=Math.atan2(Math.sin(yaw-previous),Math.cos(yaw-previous));
    pram.group.position.copy(parent.p);
    pram.group.position.y=.007;
    pram.group.rotation.y=yaw;
    nose.set(0,0,-1.054);pram.group.localToWorld(nose);
    cartCollider(nose.x,nose.z);
    const travelled=cartSpeed*dt;
    rollDistance+=travelled;
    pram.roll(travelled,change/dt,cartClock);
    const checking=cartWait>0 ? smoothstep(cartWait,.32,1.2) : 0;
    parent.person.animate(dt,cartSpeed,0,0,.04+checking*.35);
    pram.group.localToWorld(target.set(-.178,1.018,-.437));parent.left(target,.98);
    pram.group.localToWorld(target.set(.178,1.018-.238*checking,-.437-.449*checking));parent.hand(target,.98);
  }

  return {positions,start,
    update(dt,visitor,neighbors){
      const nearby=[visitor,...positions,...neighbors];
      for(const pair of pairs) updatePair(pair,dt,nearby);
      updateParent(dt,visitor,nearby);
    },
    state:()=>({
      pairs:pairs.map(pair=>({area:pair.area,pauses:pair.pauses,talking:pair.wait>0,index:pair.index,carrying:pair.people.some(p=>p.bag?.group.visible),
        separation:+pair.people[0].p.distanceTo(pair.people[1].p).toFixed(2),people:pair.people.map(p=>p.p.toArray().map(n=>+n.toFixed(2)))})),
      pram:{position:nose.toArray().map(n=>+n.toFixed(2)),distance:+rollDistance.toFixed(2),speed:+cartSpeed.toFixed(2),checks,checking:cartWait>0},
    }),
  };
}
