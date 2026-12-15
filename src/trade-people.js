import { shelfPrice } from './merchant-prices.js';
import * as THREE from 'three';
import { actor } from './visit-people.js';

import { arm, leg } from './character-poses.js';
import { taxiBoarding } from './taxi-boarding.js';
import { dressStreetPerson } from './street-wardrobe.js';
import { packingSeconds, producePacking } from './market-packing.js';
import { handGrip } from './street-props.js';
import { turnToward as turn, walkVelocity } from './pedestrian-motion.js';
import { BARGAINS, TRADER_CALLS } from './chatter.js';
import { stalls } from './district.js';

const onMat=(x,z)=>(z>36.37&&z<38.09&&Math.abs(x-20.2)<1.89)||(z>34.32&&z<36.04&&Math.abs(x-28.65)<1.89);
function move(person,x,z,dt,pace,visitor,carrying=false){
  const p=person.group.position,d=Math.hypot(x-p.x,z-p.z);
  if(d<.075){person.vx=person.vz=0;return true;}
  const freedom=(p.z>32.9&&p.z<37.2)||p.z<20.5?.12:.49;
  walkVelocity(person,p,x,z,pace,dt,[visitor],true,{person,freedom,precision:true});
  let dx=person.vx*dt,dz=person.vz*dt;
  if(onMat(p.x+dx,p.z+dz)&&!onMat(x,z)&&!onMat(p.x,p.z)){
    if(onMat(p.x+dx,p.z))dx=0;
    if(onMat(p.x,p.z+dz))dz=0;
  }
  p.x+=dx;p.z+=dz;
  person.animate(dt,Math.hypot(dx,dz)/dt,0,0,0,carrying);return false;
}
function parcel(){
  const group=new THREE.Group(), paper=new THREE.MeshStandardMaterial({color:0xb68b56,roughness:1});
  const sack=new THREE.Mesh(new THREE.CylinderGeometry(.117,.10,.255,8),paper);
  sack.scale.z=.73;sack.position.y=-.186;sack.castShadow=true;group.add(sack);
  for(const z of [-.035,.035]){
    const loop=new THREE.Mesh(new THREE.TorusGeometry(.044,.007,4,14,Math.PI),paper);
    loop.position.set(0,-.062,z);group.add(loop);
  }
  return group;
}
function stallExchange(scene,seller,sellerSide,buyer,rest,meetingPoint){
  const goods=parcel();
  scene.add(goods);
  const give=arm(seller,sellerSide),take=arm(buyer,'Right');
  const sellerGrip=new THREE.Vector3(),buyerGrip=new THREE.Vector3(),reachTarget=new THREE.Vector3();
  const inSellerHand=handGrip(seller,sellerSide),inBuyerHand=handGrip(buyer);
  const {smoothstep}=THREE.MathUtils;
  function stock(){goods.position.copy(rest);goods.rotation.y=.1;goods.visible=true;}
  function carry(){inBuyerHand(goods.position);goods.rotation.y=buyer.group.rotation.y;}
  stock();
  return {
    stock,carry,
    pass(time){
      const lift=smoothstep(time,.56,1.55),receive=smoothstep(time,1.89,2.21);
      reachTarget.lerpVectors(rest,meetingPoint,lift);
      give(reachTarget,smoothstep(time,.05,.59)*(1-smoothstep(time,2.20,3.15)));
      take(meetingPoint,smoothstep(time,.88,1.83)*(1-smoothstep(time,2.37,3.67)));
      inSellerHand(sellerGrip);
      inBuyerHand(buyerGrip);
      goods.position.copy(rest).lerp(sellerGrip,smoothstep(time,.53,.86)).lerp(buyerGrip,receive);
      const yaw=seller.group.rotation.y,delta=buyer.group.rotation.y-yaw;
      goods.rotation.y=yaw+Math.atan2(Math.sin(delta),Math.cos(delta))*receive;
      return receive>=1;
    },
  };
}

function produceCustomer(scene,shopper,seller,onBuy=()=>{}){
  shopper.group.position.set(17.2,.007,35.94);
  const sellerPos=seller.group.position;
  const exchange=producePacking(scene,seller,shopper);
  let phase='browse',seconds=0,index=0,count=0,holding=false;
  const browse=[[18.9,35.90],[20.45,35.96],[21.39,35.90]];
  const aisle=[[22.55,35.90],[22.55,38.35],[21.65,38.43]];
  const home=[[22.55,38.4],[21.81,39.21],[18.1,39.18],[15.65,39.15]];
  const returning=[[16.6,37.92],[17.73,36.6],[17.75,35.85]];
  function next(newPhase){phase=newPhase;seconds=0;index=0;if(newPhase==='return')exchange.reset();if(newPhase==='buy')onBuy();}
  function path(points,after,dt,visitor){
    const [x,z]=points[index];
    if(move(shopper,x,z,dt,.87,visitor,holding)&&++index===points.length)next(after);
  }
  return {state:()=>({produceSales:count,producePhase:phase,packed:exchange.packed(),rubberBag:holding,
    producePosition:shopper.group.position.toArray().map(v=>+v.toFixed(2))}),update(dt,visitor){
    const p=shopper.group.position;
    seconds+=dt;
    const close=p.distanceTo(sellerPos)<2.2;
    const watch=close?p:Math.hypot(visitor.x-sellerPos.x,visitor.z-sellerPos.z)<3?visitor:null;
    if(watch)turn(seller,watch.x-sellerPos.x,watch.z-sellerPos.z,dt,2.4);
    seller.animate(dt,0,watch ? .04 : 0,0,phase==='buy'?.15:.045);
    if(phase==='browse'){
      let site=browse[count%browse.length];
      if(Math.hypot(visitor.x-site[0],visitor.z-site[1])<.95)
        site=browse.reduce((best,pt)=>Math.hypot(visitor.x-pt[0],visitor.z-pt[1])>Math.hypot(visitor.x-best[0],visitor.z-best[1])?pt:best);
      if(move(shopper,...site,dt,.91,visitor))next('inspect');
    }else if(phase==='inspect'){
      turn(shopper,20.45-p.x,37.25-p.z,dt);shopper.animate(dt,0,0,0,.28);
      if(seconds>2.9+count%3 && Math.hypot(visitor.x-21.65,visitor.z-38.43)>.8)next('approach');
    }else if(phase==='approach')path(aisle,'buy',dt,visitor);
    else if(phase==='buy'){
      turn(shopper,sellerPos.x-p.x,sellerPos.z-p.z,dt);shopper.animate(dt,0,0,0,seconds>1&&seconds<2.7?.19:.06);
      if(exchange.pack(seconds,dt) && !holding){holding=true;count++;}
      if(seconds>packingSeconds)next('carry home');
    }else if(phase==='carry home')path(home,'deliver',dt,visitor);
    else if(phase==='deliver'){
      shopper.animate(dt,0);turn(shopper,0,1,dt);
      if(seconds>1.4&&holding){holding=false;exchange.remove();}
      if(seconds>9)next('return');
    }else {
      path(returning,'browse',dt,visitor);
    }
    if(holding&&phase!=='buy')exchange.carry(dt);
  }};
}
function trotroRider(scene,passenger){
  const {group,body,contact}=passenger;
  const hips=body.getObjectByName('Hips'),spine=body.getObjectByName('Spine');
  const leftFoot=body.getObjectByName('LeftFoot'),rightFoot=body.getObjectByName('RightFoot');
  const plantLeft=leg(passenger,'Left'),plantRight=leg(passenger,'Right'),holdRail=arm(passenger,'Right');
  const leftStart=new THREE.Vector3(),rightStart=new THREE.Vector3(),start=new THREE.Vector3();
  const leftStep=new THREE.Vector3(-1.066,.366,-.12),leftFloor=new THREE.Vector3(-.41,.599,-.12);
  const rightFloor=new THREE.Vector3(-.53,.599,.18),goal=new THREE.Vector3(),foot=new THREE.Vector3();
  const {smoothstep,lerp}=THREE.MathUtils;
  const walkFromArcade=[[.5,25.05],[.54,21.06],[-8.7,21.05],[-9.75,20]];
  let stage='waiting',time=0,boardings=0,exits=0,lap=0,waypoint=0,rest=0;
  group.position.set(-9.75,.006,19.98);

  function step(bus,solve,from,to,progress,weight){
    foot.lerpVectors(from,to,progress);
    foot.y+=Math.sin(progress*Math.PI)*.095;
    solve(bus.group.localToWorld(foot),weight);
  }
  function pose(dt,bus){
    const first=smoothstep(time,.12,.70),second=smoothstep(time,.67,1.40),third=smoothstep(time,1.39,2.03);
    const sit=smoothstep(time,2.02,2.97),seat=smoothstep(time,2.22,2.97);
    group.position.set(
      start.x+(-1.11-start.x)*first+.37*second+.36*third+.56*sit,
      start.y+(.25-start.y)*first+.18*second+.095*third,
      lerp(start.z,-.395,sit),
    );
    group.rotation.y=lerp(-Math.PI/2,-Math.PI,sit);
    passenger.animate(dt,0,0,seat);
    const duck=smoothstep(time,.10,.93)*(1-seat);
    hips.position.y-=.19*duck;
    spine.rotation.x+=.35*duck;
    const footWeight=smoothstep(time,0,.20)*(1-smoothstep(time,2.05,2.50));
    if(time<1.39)step(bus,plantLeft,leftStart,leftStep,first,footWeight);
    else step(bus,plantLeft,leftStep,leftFloor,third,footWeight);
    step(bus,plantRight,rightStart,rightFloor,second,footWeight);
    goal.set(-.91,1.41,.69);
    holdRail(bus.group.localToWorld(goal),smoothstep(time,.05,.60)*(1-smoothstep(time,1.54,2.21)));
  }
  function update(dt,visitor,bus){
    if(stage==='riding'){
      passenger.animate(dt,0,0,1);
      if((bus.laps??0)!==lap&&bus.atStop&&bus.opening>.87&&Math.hypot(visitor.x+10.63,visitor.z-18.0)>.75)stage='alighting';
      return;
    }
    if(stage==='alighting'){
      time=Math.max(0,time-dt);pose(dt,bus);
      if(time===0){scene.attach(group);contact.visible=true;stage='walk away';waypoint=walkFromArcade.length-1;bus.served=true;exits++;}
      return;
    }
    if(stage==='walk away'){
      if(move(passenger,...walkFromArcade[waypoint],dt,1.02,visitor)&&--waypoint<0){rest=3.8;stage='resting';}
      return;
    }
    if(stage==='resting'){
      rest-=dt;passenger.animate(dt,0);
      if(rest<=0){waypoint=0;stage='walk to stop';}
      return;
    }
    if(stage==='walk to stop'){
      if(move(passenger,...walkFromArcade[waypoint],dt,1.12,visitor)&&++waypoint===walkFromArcade.length)stage='waiting';
      return;
    }
    if(stage==='waiting'){
      passenger.animate(dt,0);
      if(Math.abs(bus.x+10)<11)turn(passenger,bus.x-group.position.x,bus.z-group.position.z,dt);
      if(bus.atStop&&bus.opening>.87&&bus.speed<.09)stage='walk to door';
      return;
    }
    if(stage==='walk to door'){
      goal.set(-1.29,.067,.03);bus.group.localToWorld(goal);
      const atDoor=move(passenger,goal.x,goal.z,dt,1,visitor);
      group.position.y=.006*smoothstep(group.position.z,17.98,19.05);
      if(!atDoor)return;
      turn(passenger,0,-1,dt,6.5);
      passenger.animate(dt,0);
      if(Math.abs(Math.atan2(Math.sin(group.rotation.y),Math.cos(group.rotation.y)))>.10)return;
      bus.group.worldToLocal(leftFoot.getWorldPosition(leftStart));
      bus.group.worldToLocal(rightFoot.getWorldPosition(rightStart));
      bus.group.attach(group);group.rotation.y=-Math.PI/2;
      contact.visible=false;
      start.copy(group.position);
      lap=bus.laps??0;time=0;stage='climbing';
      return;
    }
    time=Math.min(2.97,time+dt);pose(dt,bus);
    if(time===2.97){stage='riding';boardings++;bus.served=true;}
  }
  return {update,state:()=>({rider:stage,boarding:stage==='walk to door'||stage==='climbing',boardings,busExits:exits,
    riderPosition:group.getWorldPosition(goal).toArray().map(v=>+v.toFixed(2))})};
}

const commuters=[
  ['customer','quick','#a07a58','#5d6052','crop'],
  ['neighbor','measured','#8a5d49','#40444c','cap'],
  ['browser','balanced','#866d83','#51453c','wrap'],
  ['visitor','long','#637a65','#546271','crop'],
  ['reader','stroll','#a19b69','#475a61','braids'],
  ['neighbor','balanced','#69728b','#555149','crop'],
  ['browser','quick','#a15f59','#604d61','braids'],
  ['customer','long','#9c8264','#474741','cap'],
  ['reader','measured','#608080','#4e5266','wrap'],
  ['visitor','stroll','#8f775d','#444f4f','crop'],
];
async function trotroQueue(scene){
  const people=await Promise.all(commuters.map(async ([model,gait,top,bottom,hair],i)=>{
    const person=await actor(scene,model,'Idle',{gait});
    dressStreetPerson(person,{top,bottom,hair,print:i%3,accessories:i%4===0?['backpack']:[]});
    person.group.visible=false;
    return person;
  }));
  const queue=[], free=people.slice(), door=new THREE.Vector3(), entry=new THREE.Vector3(), start=new THREE.Vector3();
  let target=3, nextArrival=0, boarding=null, dwell=0, boarded=0, trips=0, service=false, doorPassed=false;
  function setHour(hour){
    const rush=hour>=7&&hour<9.5||hour>=16&&hour<19;
    target=rush?people.length:hour>=6&&hour<21?3:1;
    if(!queue.length&&free.length===people.length&&boarded===0){
      // Already at the stop when the player arrives. The remaining commuters walk in.
      for(let i=0;i<Math.ceil(target*.7);i++)join(true);
    }
  }
  function spot(i){return [-10.3-i*.78,19.74+Math.sin(i*2.1)*.16];}
  function join(alreadyWaiting=false){
    const person=free.shift(),[x,z]=spot(queue.length);
    person.group.position.set(alreadyWaiting?x:-20.85,.006,alreadyWaiting?z:20.52);
    person.group.rotation.y=alreadyWaiting?0:-Math.PI/2;
    person.group.visible=true;
    person.contact.visible=true;
    person.vx=person.vz=0;
    queue.push(person);
  }
  function release(person){
    person.group.visible=false;
    free.push(person);
  }
  function update(dt,visitor,bus){
    if(!bus.atStop&&service){service=false;doorPassed=false;dwell=0;if(boarding){release(boarding.person);boarding=null;}}
    nextArrival-=dt;
    if(!bus.atStop&&nextArrival<=0&&queue.length<target&&free.length){
      join();
      nextArrival=target>=8?1.25:6;
    }
    if(!service&&bus.atStop&&bus.served&&queue.length){
      service=true;
      trips++;
    }
    if(service){
      bus.served=false;
      dwell+=dt;
      if(bus.opening>.85){
        if(!boarding&&queue.length&&dwell<29)boarding={person:queue.shift(),time:0};
        if(boarding){
          const {person}=boarding,p=person.group.position;
          bus.group.localToWorld(door.set(-1.28,.067,.03));
          if(!doorPassed){
            const atDoor=move(person,door.x,door.z,dt,1.23,visitor);
            p.y=.006*THREE.MathUtils.smoothstep(p.z,18.05,19);
            if(atDoor){start.copy(p);doorPassed=true;person.contact.visible=false;}
            else if(dwell>33){queue.unshift(person);boarding=null;}
          }else{
            boarding.time+=dt;
            const up=THREE.MathUtils.smoothstep(boarding.time,0,.68);
            const inBus=THREE.MathUtils.smoothstep(boarding.time,.38,1.15);
            bus.group.localToWorld(entry.set(-1.08+.94*inBus,.067+.495*up,.03));
            p.copy(start).lerp(entry,up);
            turn(person,0,-1,dt,9);
            person.animate(dt,.7,0,0,.18);
            if(inBus===1){
              release(person);
              boarding=null;
              doorPassed=false;
              boarded++;
            }
          }
        }
        if(!boarding&&(!queue.length||dwell>=29))bus.served=true;
      }
    }
    for(const [i,person] of queue.entries()){
      const [x,z]=spot(i+(boarding?1:0));
      if(move(person,x,z,dt,1.02,visitor)){
        turn(person,0,-1,dt,2.2);
        person.animate(dt,0);
      }
    }
  }
  return {setHour,update,state:()=>({waiting:queue.length,boarding:Boolean(boarding),boarded,trips})};
}

export async function marketPeople(scene,speech){
  const [vendor,clothSeller,buyer,passenger,produceBuyer,queue]=await Promise.all([
    actor(scene,'diner','Seated'),actor(scene,'hawker','Serve'),actor(scene,'customer','Idle',{rides:true,gait:'measured'}),
    actor(scene,'neighbor','Idle',{rides:true,gait:'long'}),actor(scene,'browser','Idle',{gait:'stroll'}),trotroQueue(scene),
  ]);
  dressStreetPerson(vendor,{top:'#ae7546',bottom:'#745b56',apron:'#674234',hair:'wrap',hairColor:0xd29053});
  dressStreetPerson(clothSeller,{top:'#72556b',bottom:'#514c50',print:2,hair:'crop',accessories:['glasses']});
  dressStreetPerson(buyer,{top:'#8a5f87',bottom:'#52404e',print:1,hair:'braids'});
  dressStreetPerson(passenger,{top:'#817754',bottom:'#433d38',hair:'cap',hairColor:0x60483c});
  dressStreetPerson(produceBuyer,{top:'#6b846e',bottom:'#575546',hair:'crop',accessories:['backpack']});
  vendor.group.position.set(20.9,.005,38.67);
  clothSeller.group.position.set(28.1,.008,36.16);
  buyer.group.position.set(22.96,.007,20.75);
  const rider=trotroRider(scene,passenger);
  // Talk on Market Lane: Afia and Efe call out to passers-by, haggle with their customers, and
  // you can stop and bargain with them yourself (src/conversations.js).
  const [produceStall,clothStall]=stalls;
  const traders=[
    {id:'market-'+produceStall.id,stall:produceStall,person:vendor,voice:'f',engaged:false,callIn:4},
    {id:'market-'+clothStall.id,stall:clothStall,person:clothSeller,voice:'m',engaged:false,callIn:11},
  ];
  let seen=null;
  const hears=person=>seen&&person.group.visible!==false&&Math.hypot(person.group.position.x-seen.x,person.group.position.z-seen.z)<16;
  // A customer and the trader agree a price, a line each.
  function bargain(buyer,buyerVoice,trader){
    if(!speech||!hears(trader.person)||trader.engaged)return;
    const [item,,price]=speech.pick(trader.stall.products);
    const fill=text=>text.replace('{elder}',trader.voice==='f'?'Auntie':'Uncle').replace('{item}',item.toLowerCase()).replace('{price}',shelfPrice(trader.stall,price))
      .replace('{offer}',shelfPrice(trader.stall,Math.max(1,Math.round(price*.75)))).replace('{deal}',shelfPrice(trader.stall,Math.max(1,Math.round(price*.88))));
    const lines=speech.pick(BARGAINS).map(fill);
    const line=i=>{
      if(i>=lines.length||trader.engaged)return;
      const seller=i%2;
      const seconds=speech.say(seller?trader.person:buyer,lines[i],{voice:seller?trader.voice:buyerVoice,cast:seller?'staff':'crowd1'});
      speech.after(seconds+.2,()=>line(i+1));
    };
    line(0);
  }
  function calls(dt){
    if(!speech)return;
    for(const t of traders){
      t.callIn-=dt;
      if(t.callIn>0)continue;
      t.callIn=14+Math.random()*12;
      if(!t.engaged&&!speech.talking(t.person)&&hears(t.person))speech.say(t.person,speech.pick(TRADER_CALLS[t.stall.id]),{voice:t.voice});
    }
  }
  const produce=produceCustomer(scene,produceBuyer,vendor,()=>bargain(produceBuyer,'m',traders[0]));
  const exchange=stallExchange(scene,clothSeller,'Left',buyer,new THREE.Vector3(28.48,.839,36.33),new THREE.Vector3(27.73,1.02,36.04));
  const taxiRide=taxiBoarding(scene,buyer),curb=new THREE.Vector3(),grip=new THREE.Vector3();
  const touchDoor=arm(buyer,'Left');
  let phase='taxi rank',elapsed=0,trades=0,carries=true,taxiFares=0,taxiExits=0,taxiLap=0,returning=0;
  const backToMarket=[[24.2,20.6],[24.28,24.6],[24.18,30.4],[24.32,32.6]];
  const steps=[
    ['approach',27.2,33.4],['come around the display',26.5,33.82],['meet seller',26.5,35.9],['collect parcel',27.33,36.14],
    ['leave stall',26.5,35.9],['return to aisle',26.5,33.7],['take purchase home',24.1,32.25],['enter passage',24.1,25.4],['leave district',24.2,20.1],
  ];
  let at=0;
  function update(dt,visitor,bus,taxi){
    seen=visitor;calls(dt);
    const p=buyer.group.position;
    const sellerPos=clothSeller.group.position;
    const interested=Math.hypot(p.x-sellerPos.x,p.z-sellerPos.z)<2.1 && buyer.group.visible;
    const nearby=Math.hypot(visitor.x-sellerPos.x,visitor.z-sellerPos.z)<2.8;
    const watch=interested?p:nearby?visitor:null;
    turn(clothSeller,watch?watch.x-sellerPos.x:0,watch?watch.z-sellerPos.z:-1,dt,2.6);
    produce.update(dt,visitor);clothSeller.animate(dt,0,0,0,phase==='exchange'?.17:.055);
    if(phase==='exchange'){
      elapsed+=dt;
      turn(buyer,28.1-p.x,36.16-p.z,dt);
      buyer.animate(dt,0,.04,0,elapsed>.53&&elapsed<2.8?.23:.04);
      if(exchange.pass(elapsed)&&!carries){carries=true;trades++;}
      if(elapsed>4){at++;phase=steps[at][0];}
    }else if(phase==='taxi rank'){
      buyer.animate(dt,0);turn(buyer,taxi.x-p.x,taxi.z-p.z,dt);
      if(taxi.atStop&&taxi.speed<.12)phase='taxi approach';
    }else if(phase==='taxi approach'){
      taxi.group.localToWorld(curb.set(-1.38,.067,taxi.boardingZ));
      if(move(buyer,curb.x,curb.z,dt,.98,visitor,carries))phase='taxi handle';
    }else if(phase==='taxi handle'){
      turn(buyer,0,-1,dt);buyer.animate(dt,0);
      taxi.group.localToWorld(grip.set(-.85,.90,taxi.boardingZ-.32));
      touchDoor(grip,1-taxi.opening*.66);
      if(taxi.opening>.83){taxiRide.begin(taxi);phase='taxi boarding';}
    }else if(phase==='taxi boarding'){
      if(taxiRide.run(dt,taxi)){
        taxi.served=true;taxiFares++;taxiLap=taxi.laps??0;phase='taxi ride';
      }
    }else if(phase==='taxi ride'){
      buyer.animate(dt,0,0,1);
      if((taxi.laps??0)!==taxiLap&&taxi.atStop&&taxi.opening>.86&&Math.hypot(visitor.x-taxi.x,visitor.z-taxi.z-1.3)>.73)phase='taxi exit';
    }else if(phase==='taxi exit'){
      if(taxiRide.run(dt,taxi,true)){
        taxi.served=true;taxiExits++;phase='taxi return';returning=0;
      }
    }else if(phase==='taxi return'){
      if(move(buyer,...backToMarket[returning],dt,1.05,visitor,carries)&&++returning===backToMarket.length){
        carries=false;exchange.stock();at=0;phase=steps[0][0];
      }
    }else{
      const [,x,z]=steps[at];
      if(move(buyer,x,z,dt,.97,visitor,carries)){
        if(at===3){phase='exchange';elapsed=0;bargain(buyer,'f',traders[1]);}
        else if(at===steps.length-1){phase='taxi rank';}
        else {at++;phase=steps[at][0];}
      }
    }
    if(carries&&phase!=='exchange')exchange.carry();
    rider.update(dt,visitor,bus);
    queue.update(dt,visitor,bus);
  }
  const returningTaxi=taxi=>phase==='taxi ride'&&(taxi.laps??0)!==taxiLap;
  const find=id=>traders.find(t=>t.id===id);
  return {update,setHour:queue.setHour,
    talkers:()=>traders.map(t=>({id:t.id,name:t.stall.id==='produce-mat'?'Afia':'Efe',voice:t.voice,person:t.person,p:t.person.group.position,who:'trader',shop:t.stall})),
    engage:id=>{const t=find(id);if(t)t.engaged=true;},release:id=>{const t=find(id);if(t)t.engaged=false;},
    needsTaxi:taxi=>returningTaxi(taxi)||['taxi rank','taxi approach','taxi handle','taxi boarding','taxi exit'].includes(phase),
    wantsTaxiDoor:taxi=>returningTaxi(taxi)||['taxi handle','taxi boarding','taxi exit'].includes(phase),
    state:()=>({buyer:phase,...produce.state(),purchases:trades,carrying:carries,taxiFares,taxiExits,...rider.state(),trotroQueue:queue.state()})};
}
