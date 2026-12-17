import {fitBuild,pedestrianStyle} from './resident-fit.js';
import { galleryShoppers } from './shopper-cast.js';
import { fitPortrait } from './junction-portraits.js';
import {openingSoon} from './accra-brand-catalog.js';
import * as THREE from 'three';
import { arm } from './character-poses.js';
import { exchangeShops, inGardenDistrict } from './garden-layout.js';
import { havenPoint, insideMall, mallLevels, mallShops } from './mall-layout.js';
import { wingShops } from './mall-wing-layout.js';
import { gazeAt, turnToward, walkVelocity } from './pedestrian-motion.js';
import { handGrip, shoppingBag } from './street-props.js';
import { dressStreetPerson } from './street-wardrobe.js';
import { actor } from './visit-people.js';
import { REMARKS, nextLines, orderFor, thanksFor } from './chatter.js';
import { CLERKS } from './conversations.js';
import { PITCHES, crowdReactions, talker } from './district-talk.js';
import { brandImage } from './accra-brand-media.js';
import { isNkutoShop, nkutoCounterExchanges } from './nkuto-dialogue.js';

const shops=[...mallShops,...exchangeShops].filter(s=>!openingSoon(s.id));
const staffModels=['agent','hawker','neighbor','ama','customer','agent','neighbor','hawker','ama','hawker','agent','neighbor','customer','reader','hawker'];
const galleryClerks=['Nii','Efua','Dede','Kojo','Abena','Fiifi'];
const uniforms=['#447477','#be8960','#7f6950','#546364','#763949','#a18461','#4d6566','#386b9e','#d0ad63','#91465d','#685346','#416768','#c08463','#695884','#9da283'];
const visits=[
  ['Nana','reader','measured','#395d70','#443d58','puff',['books','sips-munchies']],
  ['Aba','customer','quick','#ad6848','#595647','wrap',['sips-munchies','tech']],
  ['Kweku','browser','long','#426259','#494650','crop',['provisions','papaye']],
  ['Afi','visitor','stroll','#74718a','#50463e','cap',['skin-gourmet','tech'],[11.95,25.13]],
  ['Adoma','reader','measured','#b46754','#4b514b','wrap',['kiki','cloth']],
  ['Kwabena','visitor','long','#637fa0','#514d48','cap',['decathlon','cloth']],
  ['Enyo','customer','quick','#aa7299','#4d5552','braids',['skin-gourmet','sips-munchies']],
  ['Yawson','neighbor','stroll','#b19763','#424e55','crop',['casa-trasacco','kiki'],[-4.60,35.11]],
  ['Atsu','neighbor','stroll','#a18442','#434d55','crop',['pizzaman','papaye']],
  ['Dzifa','customer','measured','#b47850','#4c6267','puff',['osu-coffee','pizzaman']],
  ['Kojo','browser','long','#577368','#5c5045','crop',['papaye','osu-coffee']],
  ['Akos','reader','quick','#a96977','#504c50','braids',['pizzaman','osu-coffee'],[5.85,33.16]],
  ['Fiifi','visitor','long','#65829c','#535146','cap',['volt-cycle','sankofa-print']],
  ['Efua','customer','quick','#aa5c65','#6a565d','braids',['clay-cane','greenroom']],
  ['Naki','reader','measured','#8a6949','#4a5654','wrap',['greenroom','volt-cycle']],
  ['Ebo','neighbor','stroll','#ab8d68','#4f5750','crop',['sankofa-print','clay-cane'],[31.05,80.50]],
  ...galleryShoppers.map(([name,model,gait,top,bottom,hair,voice,portrait], index) => {
    const floor = Math.floor(index / 4) * 6;
    const starts = [[-43, 45.6], [-30.1, 51.5], [-24.25, 53.4], [-47.9, 46.3], [-48, 42.4], [-31.6, 42.7], [-18.1, 46.5], [-25.8, 59.6], [-42.8, 42.65], [-27.4, 42.65], [-57.1, 52.5], [-18, 55]];
    return [name,model,gait,top,bottom,hair, [wingShops[floor + index % 4].id, wingShops[floor + (index + 2) % 6].id], starts[index],voice,portrait];
  }),
];

// The side aisle points leave the shop entrance and the player's counter approach clear.
const browsing={
  grocery:[8.52,-1.07,8.60,-2.14], fabric:[8.48,1.38,8.52,2.92],
  books:[8.27,-1.08,8.29,-2.16], tech:[8.42,1.02,8.32,2.04],
  fashion:[8.69,1.24,8.63,2.70], beauty:[8.24,-1.01,8.08,-2.03],
  home:[8.30,-.67,8.77,-2.00], sport:[8.62,-.87,8.26,-2.25],
  food:[8.54,-.83,11.30,-.30], coffee:[8.40,.78,10.02,.73], drinks:[8.46,-.91,11.3,-1.64],
};
const { smoothstep }=THREE.MathUtils;
const posePoint=new THREE.Vector3(), fromHand=new THREE.Vector3(), toHand=new THREE.Vector3();
const shopperParcelGeometry=new THREE.BoxGeometry(.151,.063,.128);
const shopperParcelPaper=new THREE.MeshStandardMaterial({color:0xd6ae75,roughness:.87});

function shoppingStops(shop){
  const level=shop.level??0, y=mallLevels[level].y;
  const at=(name,point,look)=>({id:shop.id+'-'+name,point,look});
  if(shop.flagship)return {
    shop,level,zone:'arcade',y,
    browse:at('display',havenPoint(3.86,4.9),havenPoint(5.65,4.9)),
    checkout:at('till',shop.point,shop.look),
    leave:at('concourse',[4.15,shop.z],[2,shop.z]),
    clerk:[shop.look[0],.03,shop.z],heading:Math.PI/2,
    handover:new THREE.Vector3(shop.x+6.53,1.09,shop.z),pitch:.16,
  };
  if (shop.gallery) {
    const {x, side, face} = shop;
    return {
      shop, level, zone:'arcade', y,
      browse:at('display',[x + 4.25,face + side * 2.98],[x + 5.24,face + side * 1.48]),
      checkout:at('till',shop.point,shop.look),
      leave:at('concourse',[x,face - side * 1.25],[x,face - side * 2.7]),
      clerk:[shop.look[0],y + .004,shop.look[1]], heading:side > 0 ? 0 : Math.PI,
      handover:new THREE.Vector3(x + .32,y + 1.23,face + side * 5.13), pitch:.06,
    };
  }
  if(shop.centre){
    const {x,z,front}=shop, side=front===1?-1:1;
    return {
      shop,level,zone:'garden',y,
      browse:at('display',[x+side*.87,z+front*1.02],[x+side*2.14,z+front*.31]),
      checkout:at('till',[x+.34,z-front*.58],[x+.18,z-front*1.96]),
      leave:at('concourse',[x+side*.73,80.06],[x+side*2.8,80.06]),
      clerk:[x,y+.025,z-front*1.96],heading:front===1?Math.PI:0,
      handover:new THREE.Vector3(x+.35,y+1.35,z-front*1.28),
      pitch:.24,
    };
  }
  const {wing,z}=shop;
  const [u,v,lookU,lookV]=browsing[shop.display];
  return {
    shop,level,zone:'arcade',y,
    browse:at('display',[wing*u,z+v],[wing*lookU,z+lookV]),
    checkout:at('till',[wing*9.45,z+.43],[wing*10.84,z+.18]),
    leave:at('concourse',[wing*4.89,z+1.00],[0,z+1.50]),
    clerk:[wing*10.84,y+.004,z+.18],heading:wing*Math.PI/2,
    handover:new THREE.Vector3(wing*10.13,y+1.35,z+.43),
    pitch:shop.display==='food'?-.26:shop.display==='fashion'?.02:.25,
  };
}

function queueClaim(reservations,shop,npc){
  if(reservations.has(shop.id)&&reservations.get(shop.id)!==npc)return false;
  reservations.set(shop.id,npc);
  return true;
}

export async function mallPeople(scene,speech){
  const stops=new Map(shops.map(shop=>[shop.id,shoppingStops(shop)]));
  const [staff,shoppers,diners]=await Promise.all([
    Promise.all(shops.map(async (shop,index)=>{
      const layout=stops.get(shop.id);
      const model=staffModels[index % staffModels.length];
      const person=await actor(scene,model,model==='agent'||model==='hawker'?'Serve':'Idle');
      const palette={top:uniforms[index % uniforms.length],bottom:'#3d4545',hair:index%2?'crop':'wrap',hairColor:0x463b30};
      if(shop.food)palette.apron=shop.color;
      if(shop.niche&&!shop.real){
        palette.top=shop.niche.id==='furniture'?'#e9d9b8':shop.color;
        palette.bottom='#292422';
        if(shop.niche.id==='clothing')palette.apron='#a97e58';
      }
      if(shop.id==='skin-gourmet'){
        palette.top='#573425';
        palette.bottom='#342d29';
        palette.mark={url:brandImage('nkuto-logo-dark'),height:1.30};
      }
      dressStreetPerson(person,palette);
      person.group.position.set(...layout.clerk);
      person.group.rotation.y=layout.heading;
      if(shop.niche)person.animate(.04,0,0);
      return {person,layout,name:CLERKS[shop.id] ?? galleryClerks[index % galleryClerks.length],hand:arm(person,'Right'),grip:handGrip(person),voice:index%2?'m':'f'};
    })),
    Promise.all(visits.map(async ([name,model,gait,top,bottom,hair,itinerary,start,voice,portrait],index)=>{
      const person=await actor(scene,model,'Idle',{gait});
      const accessories=portrait ? [] : index%3===0?['satchel']:index%3===1?['earrings']:['backpack'];
      const look=pedestrianStyle({top,bottom,hair,portrait,print:portrait==='kobby'?3:index%4===1?1:undefined,hairColor:0x8d623c,accessories},index+5);
      dressStreetPerson(person,look);
      fitBuild(person,look.build);
      if(portrait)await fitPortrait(person.body,portrait);
      itinerary=itinerary.map(id=>openingSoon(id)?(itinerary.includes('books')?'tech':'books'):id);
      const layout=stops.get(itinerary[0]);
      const mode=index===1||index===9||index===12?'checkout':'browse';
      const first=layout[mode];
      const [x,z]=start??first.point;
      person.group.position.set(x,layout.y+.035,z);
      person.group.rotation.y=Math.atan2(x-first.look[0],z-first.look[1]);
      const bag=shoppingBag(index%4===0?'tote':'paper');
      bag.shape(0,1);
      bag.group.visible=false;
      scene.add(bag.group);
      const parcel=new THREE.Mesh(shopperParcelGeometry,shopperParcelPaper);
      parcel.visible=false;scene.add(parcel);
      const receive=arm(person,'Right');
      return {name,person,itinerary,layout,mode,bag,parcel,ownsBag:false,hadBag:false,received:false,
        id:'mall-'+index,voice:voice??(['puff','wrap','braids'].includes(hair)?'f':'m'),pitch:PITCHES[(index+1)%PITCHES.length],talk:talker(person,receive),said:false,
        receive,stow:arm(person,'Left'),grip:handGrip(person),leftGrip:handGrip(person,'Left'),
        step:0,path:[],index:0,elapsed:start?null:mode==='checkout'?.15:index%3,
        stuck:0,visits:0,purchases:0,strideOffset:index*1.32,pace:.96+(index%5)*.077};
    })),
    Promise.all([[8.25,37.73,8.247,0,'#8e594e'],[10.18,39.91,8.247,0,'#467984'],
      [-44.2,47.175,.113,Math.PI,'#8e594e'],[-27.9,54.225,.113,0,'#467984']].map(async ([x,z,y,yaw,top],i)=>{
      const person=await actor(scene,'diner','Seated');
      dressStreetPerson(person,{top,bottom:'#404144',hair:['puff','crop','braids','wrap'][i],print:[0,6,9,8][i]});
      person.group.position.set(x,y,z);
      person.group.rotation.y=yaw;
      return person;
    })),
  ]);
  for(const person of [...staff.map(entry=>entry.person),...shoppers.map(entry=>entry.person),...diners]){
    person.body.traverse(node=>{if(node.isMesh)node.castShadow=false;});
  }

  const reservations=new Map();
  const groups=['arcade:0','arcade:1','arcade:2','garden:0'].map(key=>
    shoppers.filter(({layout})=>layout.zone+':'+layout.level===key));
  let route;
  function start(physics,findRoute){
    route=findRoute;
    for(const npc of shoppers){
      const p=npc.person.group.position;
      npc.capsule=physics.character(p.x,p.z,p.y,.20,true);
      if(npc.mode==='checkout')queueClaim(reservations,npc.layout.shop,npc);
    }
  }

  const closeBy=(p,visitor)=>Math.hypot(p.x-visitor.x,p.z-visitor.z)<30&&Math.abs(p.y-visitor.y)<8.85;

  function setMode(npc,mode){
    npc.mode=mode;
    npc.elapsed=null;
    npc.path=[];
    npc.vx=npc.vz=0;
    npc.stuck=0;
    npc.arc=null;
    npc.hadBag=npc.ownsBag;
    npc.received=false;
    npc.said=false;
  }

  // At the till the customer asks for something from the shop and the clerk answers; browsing
  // now and then gets a comment. Only when you're close enough to hear it.
  let seen=null, nkutoClerkEngaged=false;
  const hearing=npc=>seen&&Math.abs(npc.person.group.position.y-seen.y)<1.2&&
    Math.hypot(npc.person.group.position.x-seen.x,npc.person.group.position.z-seen.z)<15;
  function speak(npc){
    npc.said=true;
    if(!speech||!hearing(npc))return;
    const say=(who,text,cast)=>speech.say(who.person,text,{voice:who.voice,cast,rate:who.pitch??1});
    if(npc.mode==='checkout'){
      const clerk=staff.find(c=>c.layout.shop===npc.layout.shop);
      const shop=npc.layout.shop;
      if(isNkutoShop(shop)){
        if(!clerk||nkutoClerkEngaged)return;
        const [question,answer]=speech.pick(nkutoCounterExchanges);
        npc.counterReplyPending=true;
        function reply(){
          if(npc.mode!=='checkout'||nkutoClerkEngaged||!hearing(npc)){
            npc.counterReplyPending=false;
            return;
          }
          if(speech.talking(npc.person)){speech.after(.2,reply);return;}
          npc.counterReplyPending=false;
          say(clerk,answer,'nkuto');
        }
        speech.after(say(npc,question,'nkutoShopper'),reply);
        return;
      }
      if(clerk&&speech.random()<.5)say(clerk,speech.pick(nextLines()),'staff');
      speech.after(clerk?.6:0,()=>npc.mode==='checkout'&&say(npc,orderFor(shop,speech.pick),'crowd1'));
      if(clerk)speech.after(2.6,()=>say(clerk,speech.pick(thanksFor(shop.food)),'staff'));
    }else if(npc.mode==='browse'&&speech.random()<.3)say(npc,speech.pick(REMARKS.browse),'crowd1');
  }

  function standing(npc,dt){
    const {person,mode,layout}=npc,p=person.group.position;
    const {shop}=layout;
    const stop=layout[mode];
    npc.elapsed+=dt;
    const frame=npc.elapsed;
    if(!npc.said&&frame>(mode==='browse'?1.4:.05))speak(npc);
    turnToward(person,stop.look[0]-p.x,stop.look[1]-p.z,dt,3.4);
    const pitch=mode==='browse'?layout.pitch*(.68+.32*Math.sin(frame*1.13+npc.strideOffset)):mode==='checkout'?.11:.03;
    const glance=mode==='browse'?Math.sin(frame*.95+npc.strideOffset)*.26:0;
    person.animate(dt,0,glance,0,pitch,npc.ownsBag);
    if(mode==='browse'){
      // Look from shelf to shelf, then gesture toward the display before moving to the till.
      const inspect=smoothstep(frame,1.1,1.85)*(1-smoothstep(frame,2.75,3.6));
      const dx=stop.look[0]-p.x,dz=stop.look[1]-p.z;
      const lookDistance=Math.hypot(dx,dz)||1;
      posePoint.set(p.x+dx*.50/lookDistance,layout.y+(shop.food?1.23:1.06),p.z+dz*.50/lookDistance);
      npc.stow(posePoint,inspect*.57);
      if(frame>4.4+(npc.strideOffset%3.6) && queueClaim(reservations,shop,npc))setMode(npc,'checkout');
    }else if(mode==='checkout'){
      if(frame>3.42&&!npc.counterReplyPending){
        reservations.delete(shop.id);
        setMode(npc,'leave');
      }
    }else if(frame>1.45+(npc.strideOffset%2.0)){
      npc.step=(npc.step+1)%npc.itinerary.length;
      npc.layout=stops.get(npc.itinerary[npc.step]);
      npc.visits++;
      setMode(npc,'browse');
    }
  }

  function walking(npc,dt,visitor,nearby){
    const {person,layout,mode}=npc,p=person.group.position;
    const stop=layout[mode];
    if(!npc.path.length){
      npc.path=route([p.x,p.z],stop,true,layout.level);
      npc.index=1;
    }
    const goal=npc.path[npc.index]??stop.point;
    const last=npc.index>=npc.path.length-1;
    const distance=Math.hypot(goal[0]-p.x,goal[1]-p.z);
    if(distance<(last?.17:.32)){
      if(last){
        npc.elapsed=0;
        npc.vx=npc.vz=0;
        npc.path=[];
        person.animate(dt,0,0,0,0,npc.ownsBag);
        return;
      }
      npc.index++;
    }
    const target=npc.path[npc.index]??stop.point;
    const ending=npc.index>=npc.path.length-1;
    const speed=walkVelocity(npc,p,...target,npc.pace,dt,nearby,ending,
      {person,next:npc.path[npc.index+1],freedom:ending?.06:mode==='leave'?.27:.13,precision:ending});
    // Keep concourse traffic outside the player's body, using the same collision floor as the player.
    const position=npc.capsule.move(npc.vx,npc.vz);
    const travelled=Math.hypot(position.x-p.x,position.z-p.z);
    p.set(position.x,position.y,position.z);
    person.animate(dt,travelled/dt,gazeAt(person,visitor)*.32,0,0,npc.ownsBag);
    npc.stuck=travelled<.0011&&speed>.12?npc.stuck+dt:0;
    if(npc.stuck>.85){npc.path=[];npc.vx=npc.vz=0;npc.stuck=0;npc.arc=null;}
  }

  function handover(clerk,npc,dt){
    const t=npc.elapsed;
    const mark=clerk.layout.handover;
    const reach=smoothstep(t,.42,1.33)*(1-smoothstep(t,2.18,2.94));
    const accept=smoothstep(t,.92,1.84)*(1-smoothstep(t,2.20,2.89));
    clerk.hand(mark,reach*.98);
    const receive=npc.hadBag?npc.stow:npc.receive;
    receive(mark,accept);

    clerk.grip(fromHand);
    const grip=npc.hadBag?npc.leftGrip:npc.grip;
    grip(toHand);
    const transfer=smoothstep(t,1.61,2.12);
    if(!npc.hadBag){
      if(t>.48 && !npc.ownsBag){
        posePoint.copy(mark).lerp(fromHand,smoothstep(t,.48,1.23)).lerp(toHand,transfer);
        npc.bag.group.visible=true;
        npc.bag.rest(posePoint.x,posePoint.y,posePoint.z,npc.person.group.rotation.y);
      }
    }else if(t>.72&&t<2.78){
      npc.parcel.visible=true;
      npc.parcel.rotation.y=npc.person.group.rotation.y;
      npc.grip(posePoint);
      posePoint.y-=.12;
      npc.parcel.position.copy(fromHand).lerp(toHand,transfer).lerp(posePoint,smoothstep(t,2.10,2.78));
      npc.parcel.position.y-=.029;
    }
    if(transfer>=1&&!npc.received){
      npc.received=true;
      npc.ownsBag=true;
      npc.purchases++;
    }
  }

  const react=speech?crowdReactions(speech):null;
  function tick(dt,visitor){
    seen=visitor;
    react?.(dt,visitor,shoppers.map(npc=>({person:npc.person,p:npc.person.group.position,voice:npc.voice,pitch:npc.pitch,busy:npc.talk.state.engaged})));
    const inArcade=insideMall(visitor.x,visitor.z);
    const inGarden=inGardenDistrict(visitor.x,visitor.z);
    for(const group of groups){
      const positions=group.map(npc=>npc.person.group.position);
      const sameFloor=Math.abs(group[0].layout.y-visitor.y)<.73;
      const nearby=sameFloor?[visitor,...positions]:positions;
      for(const npc of group){
        const p=npc.person.group.position;
        const visible=closeBy(p,visitor);
        npc.person.group.visible=visible;
        npc.bag.group.visible=false;
        npc.parcel.visible=false;
        if(!visible)continue;
        if(npc.talk.hold(dt,visitor))continue;
        const active=npc.layout.zone==='arcade'?inArcade:inGarden && visitor.z>68;
        if(!active)npc.person.animate(dt,0,0,0,0,npc.ownsBag);
        else if(npc.elapsed!==null)standing(npc,dt);
        else walking(npc,dt,visitor,nearby);
      }
    }
    for(const clerk of staff){
      const {person,layout}=clerk;
      const p=person.group.position;
      person.group.visible=closeBy(p,visitor);
      if(!person.group.visible)continue;
      const npc=reservations.get(layout.shop.id);
      const serving=npc?.mode==='checkout' && npc.elapsed!==null &&
        (layout.zone==='arcade'?inArcade:inGarden&&visitor.z>68);
      const guest=serving?npc.person.group.position:
        Math.abs(visitor.y-p.y)<.65&&Math.hypot(visitor.x-p.x,visitor.z-p.z)<2.55?visitor:null;
      turnToward(person,guest?guest.x-p.x:-Math.sin(layout.heading),guest?guest.z-p.z:-Math.cos(layout.heading),dt,3);
      person.animate(dt,0,guest?gazeAt(person,guest)*.34:0);
      if(serving)handover(clerk,npc,dt);
    }
    for(const npc of shoppers){
      if(!npc.ownsBag||!npc.person.group.visible)continue;
      npc.bag.group.visible=true;
      npc.bag.carry(npc.grip(posePoint),npc.person.group.rotation.y,dt);
    }
    for(const person of diners){
      person.group.visible=closeBy(person.group.position,visitor);
      if(person.group.visible)person.animate(dt,0);
    }
  }

  const find=id=>shoppers.find(npc=>npc.id===id)?.talk;
  return {start,tick,
    // Who you could talk to: shoppers not at the till, and every clerk.
    talkers:()=>[
      ...shoppers.filter(npc=>npc.person.group.visible&&!(npc.mode==='checkout'&&npc.elapsed!==null))
        .map(npc=>({id:npc.id,name:npc.name,voice:npc.voice,pitch:npc.pitch,person:npc.person,p:npc.person.group.position,who:'shopper'})),
      ...staff.filter(c=>c.person.group.visible)
        .map(c=>({id:'clerk-'+c.layout.shop.id,name:c.name,voice:c.voice,person:c.person,p:c.person.group.position,who:'clerk',shop:c.layout.shop})),
    ],
    engage(id){if(id==='clerk-skin-gourmet')nkutoClerkEngaged=true;else find(id)?.engage();},
    release(id){if(id==='clerk-skin-gourmet')nkutoClerkEngaged=false;else find(id)?.release();},
    point:(id,x,z)=>find(id)?.point(x,z),
    ambientCount:()=>groups[0].filter(npc=>npc.person.group.visible).length,
    state:()=>shoppers.map(npc=>({
      name:npc.name,zone:npc.layout.zone,level:npc.layout.level,shop:npc.layout.shop.id,
      activity:npc.elapsed===null?'walking to '+npc.mode:npc.mode,visits:npc.visits,purchases:npc.purchases,
      bag:npc.bag.group.visible,visible:npc.person.group.visible,elapsed:npc.elapsed===null?null:+npc.elapsed.toFixed(1),
      x:+npc.person.group.position.x.toFixed(2),y:+npc.person.group.position.y.toFixed(2),z:+npc.person.group.position.z.toFixed(2),
    })),
  };
}
