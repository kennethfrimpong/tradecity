import * as THREE from 'three';
import { arm } from './character-poses.js';
import { courtyard } from './district.js';
import { inGardenDistrict } from './garden-layout.js';
import { gazeAt, turnToward, walkVelocity } from './pedestrian-motion.js';
import { dressStreetPerson } from './street-wardrobe.js';
import { handGrip, shoppingBag } from './street-props.js';
import { actor } from './visit-people.js';

const sidewalk=[
  {id:'court-bench-s',point:[24.0,57.7],look:[27.0,57.5],activity:'phone'},
  {id:'court-gate',point:[26.15,42.75],look:[25.7,38.4],activity:'wait'},
  {id:'lane-browse',point:[25.6,34.75],look:[28,35.1],activity:'browse'},
  {id:'court-bench-n',point:[26.2,61.35],look:[23.4,62.1],activity:'phone'},
  {id:'court-stand-a',point:[25.25,51.64],look:[26.24,52.25],activity:'talk'},
  {id:'court-stand-b',point:[26.26,52.25],look:[25.25,51.64],activity:'talk'},
  {id:'garden-walk-edge',point:[18.3,85.8],look:[21.3,85.2],activity:'wait'},
  {id:'garden-friend-a',point:[24.75,91.4],look:[25.75,91.95],activity:'talk'},
  {id:'garden-friend-b',point:[25.75,91.95],look:[24.75,91.4],activity:'talk'},
  {id:'garden-entry',point:[28.37,78.35],look:[31.0,80.05],activity:'browse'},
  {id:'garden-pavilion',point:[32.5,92.28],look:[35.4,94.11],activity:'wait'},
];
const stops=new Map([...courtyard.map(shop=>({...shop,look:[shop.x+shop.side*2.15,shop.z],activity:shop.food?'pickup':'browse'})),...sidewalk].map(spot=>[spot.id,spot]));
const staffLooks=[
  {model:'ama',idle:'Serve',top:'#7f583c',bottom:'#423d4a',apron:'#8c453a',hair:'wrap',hairColor:0xe5aa51},
  {model:'hawker',idle:'Serve',top:'#d4c49e',bottom:'#333f4b',apron:'#34584d',hair:'crop'},
  {model:'ama',idle:'Serve',top:'#6c485f',bottom:'#394843',print:1,hair:'braids'},
  {model:'agent',idle:'Serve',top:'#473c48',bottom:'#462f32',apron:'#363634',hair:'crop'},
  {model:'neighbor',idle:'Idle',top:'#a1ad83',bottom:'#393938',hair:'cap',hairColor:0x536b5d},
];
const people=[
  {name:'Sena',model:'customer',gait:'quick',top:'#c89640',bottom:'#594c6b',print:1,hair:'braids',accessories:['earrings'],tote:true,start:[27.2,50.5],pace:1.04,visits:['naa-kitchen','court-bench-s','cedi-barber','court-gate']},
  {name:'Kwaku',model:'visitor',gait:'long',top:'#738183',bottom:'#4f4436',hair:'cap',hairColor:0x8e5934,accessories:['backpack'],start:[24.6,49.4],pace:1.18,visits:['kojo-grill','court-bench-n','kofi-repairs','court-gate']},
  {name:'Mansa',model:'customer',gait:'stroll',top:'#8f425d',bottom:'#706b51',hair:'puff',accessories:['earrings','satchel'],start:[23.25,54.3],pace:.91,visits:['abla-tailor','court-stand-a','naa-kitchen','court-bench-s']},
  {name:'Yao',model:'neighbor',gait:'long',top:'#d0b997',bottom:'#30434f',print:2,hair:'crop',accessories:['glasses'],start:[29.0,56],pace:1.10,visits:['cedi-barber','court-stand-b','kofi-repairs','court-gate']},
  {name:'Betty',model:'reader',gait:'measured',top:'#4d6878',bottom:'#53524a',hair:'wrap',hairColor:0x7d5145,accessories:['earrings','backpack'],start:[23.85,61.9],pace:.94,visits:['kofi-repairs','court-bench-n','abla-tailor','lane-browse']},
  {name:'Kobby',model:'visitor',gait:'quick',top:'#a76547',bottom:'#494a48',hair:'crop',start:[25.2,36.4],pace:1.23,visits:['court-gate','kojo-grill','court-bench-s','lane-browse']},
  {name:'Dela',model:'customer',gait:'measured',top:'#838443',bottom:'#594351',print:2,hair:'wrap',hairColor:0x6b7577,start:[28.2,63.8],pace:1.02,visits:['cedi-barber','court-gate','lane-browse','naa-kitchen']},
];

function handObject(person, geometry, color, side='Right') {
  const object=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color,roughness:.85}));
  person.body.getObjectByName(side+'Hand').add(object);
  object.position.set(.011,.058,.019);
  return object;
}

export async function courtyardPeople(scene) {
  const staff=await Promise.all(staffLooks.map(async (look,i)=>{
    const person=await actor(scene,look.model,look.idle);
    dressStreetPerson(person,look);
    const shop=courtyard[i],p=person.group.position;
    p.set(shop.x+shop.side*2.18,.028,shop.z);
    person.group.rotation.y=-shop.side*Math.PI/2;
    const target=new THREE.Vector3(shop.x+shop.side*2.94,1.11,shop.z);
    return {person,shop,target,hand:arm(person,'Right'),heading:person.group.rotation.y};
  }));
  const walkers=await Promise.all(people.map(async (spec,i)=>{
    const person=await actor(scene,spec.model,'Idle',{gait:spec.gait});
    dressStreetPerson(person,spec);
    const [x,z]=spec.start;
    person.group.position.set(x,.003,z);
    person.group.scale.setScalar([.98,1.04,.94,1.02,.96,1.01,.93,1.02,.97][i]);
    person.body.traverse(o=>{if(o.isMesh)o.castShadow=false;});
    const phone=handObject(person,new THREE.BoxGeometry(.067,.017,.102),0x2c3335,'Left');
    const bag=spec.visits.some(id=>stops.get(id).activity==='pickup')?shoppingBag(spec.tote?'tote':'paper'):null;
    const carton=spec.tote?new THREE.Mesh(new THREE.BoxGeometry(.133,.055,.108),new THREE.MeshStandardMaterial({color:0xe1dac5,roughness:.88})):null;
    if(bag){bag.group.visible=false;scene.add(bag.group);}
    if(carton){carton.visible=false;scene.add(carton);}
    phone.visible=false;
    return {person,spec,phone,bag,carton,grip:handGrip(person),hand:arm(person,'Right'),phoneHand:arm(person,'Left'),next:0,wait:i*.28,activity:'walking',
      path:[],index:0,elapsed:0,stallTime:0,strideOffset:i*2.12,carry:false,visits:0,target:new THREE.Vector3()};
  }));
  const walkerPositions=walkers.map(({person})=>person.group.position);
  const staffPositions=staff.map(({person})=>person.group.position);
  let findRoute;
  function start(physics,route) {
    findRoute=route;
    for(const npc of walkers){
      const p=npc.person.group.position;
      npc.body=physics.character(p.x,p.z,.035,.19,true);
    }
  }

  const {smoothstep}=THREE.MathUtils;
  const toteRest=new THREE.Vector3(), cartonRest=new THREE.Vector3(), gripPosition=new THREE.Vector3();

  function counterGoods(spot){
    toteRest.set(spot.look[0]+spot.side*.92,1.353,spot.look[1]+.11);
    cartonRest.set(spot.look[0]+spot.side*.94,1.02,spot.look[1]-.20);
  }

  function beginActivity(npc,spot){
    npc.activity=spot.activity;
    npc.path=[];
    npc.elapsed=0;
    npc.wait=2.45+(npc.strideOffset%2)*.92+Math.sin(npc.visits*.8)*.43;
    if(spot.activity==='pickup'){
      npc.wait=npc.carton?4.8:3.6;
      if(npc.carton){
        counterGoods(spot);
        npc.carry=false;
        npc.bag.rest(toteRest.x,toteRest.y,toteRest.z,Math.PI/2);
        npc.bag.shape(1,0);
        npc.carton.position.copy(cartonRest);
        npc.carton.visible=npc.bag.group.visible=true;
      }
    }
    if(spot.activity==='talk')npc.wait=4.6;
  }

  function carryBag(npc,dt){
    if(npc.carry)npc.bag.carry(npc.grip(gripPosition),npc.person.group.rotation.y,dt);
  }

  function pickup(npc,spot,dt){
    const {bag,carton,hand,target,elapsed,person}=npc;
    if(!carton){
      target.set(spot.look[0]+spot.side*.72,1.08,spot.look[1]-.16);
      hand(target,smoothstep(elapsed,.50,1.25)*(1-smoothstep(elapsed,1.9,2.7)));
      if(elapsed>=1.42){npc.carry=bag.group.visible=true;bag.shape(0,1);}
      carryBag(npc,dt);
      return;
    }
    counterGoods(spot);
    const pack=smoothstep(elapsed,1.33,2.32), release=smoothstep(elapsed,2.20,2.66);
    const lift=smoothstep(elapsed,3.08,3.89);
    target.copy(cartonRest).lerp(toteRest,pack);
    target.y+=.067+.093*Math.sin(pack*Math.PI);
    if(elapsed<2.77){
      hand(target,.97*smoothstep(elapsed,.41,1.02)*(1-smoothstep(elapsed,2.55,2.77)));
      npc.grip(gripPosition);gripPosition.y-=.04;
      carton.position.copy(cartonRest).lerp(gripPosition,smoothstep(elapsed,.94,1.22));
      carton.position.lerp(target.set(toteRest.x,toteRest.y-.21,toteRest.z),release);
      carton.visible=release<.985;
    }else {
      hand(toteRest,.93*smoothstep(elapsed,2.80,3.20)*(1-smoothstep(elapsed,3.81,4.62)));
    }
    bag.shape(1-smoothstep(elapsed,2.78,3.92),release);
    if(lift>0){
      target.copy(toteRest).lerp(npc.grip(gripPosition),lift);
      bag.carry(target,person.group.rotation.y,dt);
      if(lift===1)npc.carry=true;
    }
  }

  function interact(npc,spot,dt,visitor){
    const {person,phone,hand,phoneHand,target}=npc,p=person.group.position;
    npc.wait-=dt;npc.elapsed+=dt;
    const partner=npc.activity==='talk'&&walkers.find(other=>other!==npc&&other.activity==='talk'&&other.person.group.position.distanceTo(p)<2.1)?.person.group.position;
    turnToward(person,(partner?.x??spot.look[0])-p.x,(partner?.z??spot.look[1])-p.z,dt,3.1);
    const checking=npc.activity==='phone',browsing=npc.activity==='browse';
    person.animate(dt,0,checking?0:gazeAt(person,visitor)*.44,0,checking?.34:browsing?.22:.035);
    if(checking){
      phone.visible=true;
      person.group.localToWorld(target.set(-.18,1.30,-.33));
      phoneHand(target,THREE.MathUtils.smoothstep(npc.elapsed,0,.50)*THREE.MathUtils.smoothstep(npc.wait,0,.48));
    }
    if(npc.activity==='pickup')pickup(npc,spot,dt);
    if(partner){
      person.group.localToWorld(target.set(.24,1.23,-.29));
      hand(target,Math.max(0,Math.sin(npc.elapsed*1.9+npc.strideOffset))*.43);
    }
    if(npc.activity!=='pickup')carryBag(npc,dt);
    if(npc.wait>0)return;
    phone.visible=false;
    npc.next=(npc.next+1)%npc.spec.visits.length;
    npc.visits++;
    npc.activity='walking';
  }

  function tick(dt,visitor,neighbors) {
    const nearby=[visitor,...neighbors,...walkerPositions,...staffPositions];
    for(const npc of walkers){
      const {person}=npc,p=person.group.position;
      if(inGardenDistrict(...npc.spec.start)){
        person.group.visible=Math.hypot(p.x-visitor.x,p.z-visitor.z)<42;
        if(!person.group.visible)continue;
      }
      const spot=stops.get(npc.spec.visits[npc.next]);
      if(npc.activity!=='walking'){
        const drop=npc.body.move(0,0);p.set(drop.x,drop.y,drop.z);
        interact(npc,spot,dt,visitor);
        continue;
      }
      if(npc.wait>0){
        npc.wait-=dt;person.animate(dt,0);carryBag(npc,dt);
        continue;
      }
      if(!npc.path.length){
        npc.path=findRoute([p.x,p.z],spot,true);
        npc.index=1;
        if(!npc.path.length){npc.next=(npc.next+1)%npc.spec.visits.length;continue;}
      }
      const [x,z]=npc.path[npc.index]??spot.point;
      let last=npc.index>=npc.path.length-1;
      if(Math.hypot(x-p.x,z-p.z)<(last?.25:.30)){
        if(last){beginActivity(npc,spot);npc.vx=npc.vz=0;continue;}
        npc.index++;
        last=npc.index>=npc.path.length-1;
      }
      const aim=npc.path[npc.index]??spot.point;
      const freedom=last||p.z>39.9&&p.z<44.8?.12:.66;
      const speed=walkVelocity(npc,p,...aim,npc.spec.pace,dt,nearby,last,{person,next:npc.path[npc.index+1],freedom});
      const result=npc.body.move(npc.vx,npc.vz);
      const travelled=Math.hypot(result.x-p.x,result.z-p.z);
      p.set(result.x,result.y,result.z);
      person.animate(dt,travelled/dt,gazeAt(person,visitor)*.51,0,0,npc.carry);
      carryBag(npc,dt);
      npc.stallTime=travelled<.001&&speed>.20?npc.stallTime+dt:0;
      if(npc.stallTime>1.2){npc.path=[];npc.stallTime=0;npc.wait=.35;}
    }
    for(const {person,shop,hand,target,heading} of staff){
      const p=person.group.position;
      const inFront=q=>Math.abs(q.z-shop.z)<1.45&&(q.x-p.x)*shop.side>.27;
      let guest=visitor,dist=Math.hypot(visitor.x-p.x,visitor.z-p.z);
      let pickingUp=false;
      for(const npc of walkers){
        const q=npc.person.group.position,d=Math.hypot(q.x-p.x,q.z-p.z);
        if(d<dist&&inFront(q)){
          dist=d;guest=q;pickingUp=npc.activity==='pickup'&&npc.elapsed>.55&&npc.elapsed<2.1;
        }
      }
      const serving=dist<3.0&&inFront(guest);
      if(serving)turnToward(person,guest.x-p.x,guest.z-p.z,dt,2.2);
      else turnToward(person,-Math.sin(heading),-Math.cos(heading),dt,2.0);
      person.animate(dt,0,serving?gazeAt(person,guest)*.35:0,0,pickingUp?.19:.04);
      if(pickingUp)hand(target,.70);
    }
  }
  return {start,tick,positions:walkerPositions,state:()=>walkers.map(npc=>({name:npc.spec.name,activity:npc.activity,errands:npc.visits,
    carrying:npc.carry,packing:Boolean(npc.carton?.visible),gait:npc.person.gaitState(),
    position:[+npc.person.group.position.x.toFixed(2),+npc.person.group.position.z.toFixed(2)]}))};
}
