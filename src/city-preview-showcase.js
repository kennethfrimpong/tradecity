import * as THREE from 'three';
import { actor } from './visit-people.js';
import { arm } from './character-poses.js';
import { dressStreetPerson } from './street-wardrobe.js';
import { createDressedPlayer } from './player-looks.js';
import { nameTag } from './player-name-tag.js';
import { cityPreviewDialogue } from './city-preview-dialogue.js';

const previewTimelines = {
  lagos: {
    arrival: {from:[-7.4,3.3,14.1], toward:[9.2,2.18,-2.2]},
    shop: {x:5.85, z:-1.42, face:'#985243', name:'Bisi', model:'ama', buyer:'Tunde', buyerModel:'neighbor'},
    order: {from:[10.82,2.47,1.95], toward:[5.1,1.35,-2.08]},
    people: {x:14.4,z:12.58, from:[16.29,2.51,15.91], toward:[14.24,1.53,12.62], names:['Sade','Kunle'], looks:[1,6]},
  },
  london: {
    arrival: {from:[-4.4,3.32,11.2], toward:[20.7,6.48,-27.1]},
    shop: {x:9.3, z:-6.5, face:'#455d63', name:'Nina', model:'customer', buyer:'Ellis', buyerModel:'neighbor'},
    order: {from:[14.05,2.36,-2.85], toward:[9.3,1.48,-6.95]},
    people: {x:18.7,z:-10.1, from:[16.14,2.42,-5.95], toward:[19.3,1.88,-11.21], names:['Mina','Arthur'], looks:[9,3]},
  },
  'new-york': {
    arrival: {from:[-7.2,3.17,14.6], toward:[10.9,3.01,-.7]},
    shop: {x:6.36, z:1.55, face:'#77474b', name:'Marisol', model:'reader', buyer:'Andre', buyerModel:'browser'},
    order: {from:[10.05,2.49,5.6], toward:[5.94,1.45,1.57]},
    people: {x:13.8,z:12.73, from:[16.62,2.46,15.83], toward:[13.6,1.58,12.58], names:['Nia','Julian'], looks:[4,2]},
  },
};

export function makeCityShowcase(id, scene, box, sign, glass) {
  const {arrival,shop,order,people}=previewTimelines[id];
  const pickStory=cityPreviewDialogue(id);
  let loop=0, start=0, story=pickStory(loop);
  const opening=5.8;
  const span=()=>opening+story.tradeDuration+story.chatDuration;
  const {x,z}=shop;
  const pavement=.18;
  if(id!=='lagos') {
    const cart=id==='london';
    box(x,.58,z-.25,cart?1.94:1.84,.81,.72,shop.face);
    box(x,1.006,z-.23,cart?2.01:1.91,.079,.81,'#b49779');
    if(cart){
      for(const dx of [-.89,.89])for(const dz of [-.51,.12])box(x+dx,1.82,z+dz,.064,1.75,.068,'#35414b');
      box(x,2.674,z-.28,2.23,.11,1.23,shop.face).rotation.x=.13;
      box(x,2.42,z-.2,.53,.06,.082,glass);
      sign('RIVERSIDE COFFEE',x,2.86,z+.32,1.83,'#465c64');
      for(const dx of [-.61,.66]){
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.21,.21,.075,18),new THREE.MeshStandardMaterial({color:'#36363c'}));
        wheel.rotation.x=Math.PI/2;
        wheel.position.set(x+dx,.27,z+.14);
        scene.add(wheel);
      }
      for(const dx of [-.62,-.44,.62])box(x+dx,1.08,z-.28,.088,.121,.088,'#e8d7b8');
    }else{
      for(const dx of [-.62,.64])box(x+dx,1.086,z-.27,.24,.13,.29,'#a28166');
    }
  }

  const handoff = new THREE.Group();
  box(0,.10,0,.23,.19,.135,'#ad825a',handoff);
  box(0,.206,0,.19,.027,.13,'#c3966b',handoff);
  for(const dx of [-.063,.063])box(dx,.244,0,.022,.081,.065,'#bd9c7a',handoff);
  handoff.visible=false;
  scene.add(handoff);

  const handset=new THREE.Group();
  box(0,0,0,.066,.128,.013,'#343341',handset);
  box(0,.009,.008,.051,.094,.004,'#8aa7b1',handset);
  handset.visible=false;
  scene.add(handset);

  const tradeLight=new THREE.PointLight('#ffe8d5',14,8,2);
  tradeLight.position.set(x+.7,2.74,z+1.3);
  const voiceLight=new THREE.PointLight('#ffdfcd',16,8,2);
  voiceLight.position.set(people.x+.15,2.62,people.z+1.9);
  scene.add(tradeLight,voiceLight);

  let clerk, buyer, give, receive, checkPhone;
  const players=[];
  const face = person => {
    person.group.traverse(mesh=>{if(mesh.isMesh)mesh.receiveShadow=false;});
    person.group.visible=false;
    return person;
  };
  const failure = error => console.warn('Could not load a city showcase character',error);
  actor(scene,shop.model,'Idle',{relaxedStanding:true}).then(person=>{
    clerk=face(person);
    dressStreetPerson(clerk,{top:'#79624d',bottom:'#444956',hair:'braids',apron:shop.face});
    give=arm(clerk,'Right');
  }).catch(failure);
  actor(scene,shop.buyerModel,'Idle',{relaxedStanding:true}).then(person=>{
    buyer=face(person);
    dressStreetPerson(buyer,{top:'#7e624f',bottom:'#404856',hair:'crop'});
    receive=arm(buyer,'Left');
    checkPhone=arm(buyer,'Right');
  }).catch(failure);
  for(const [index,look] of people.looks.entries()){
    createDressedPlayer(scene,look).then(person=>{
      const tag=nameTag(people.names[index]);
      tag.material.opacity=1;
      tag.scale.multiplyScalar(1.15);
      person.group.add(tag);
      players[index]={person:face(person),tag};
    }).catch(failure);
  }

  const names={seller:shop.name,buyer:shop.buyer,first:people.names[0],second:people.names[1]};
  const handTarget=new THREE.Vector3();
  const smooth=(time,from,to)=>THREE.MathUtils.smoothstep(time,from,to);
  function position(person, x, z, yaw, y=pavement) {
    if(!person)return;
    person.group.position.set(x,y,z);
    person.group.rotation.y=yaw;
  }
  function gesture(person,speak,now) {
    if(!person||!speak)return;
    const head=person.body.getObjectByName('Head');
    const shoulder=person.body.getObjectByName('RightArm');
    if(head){head.rotation.x+=.036*Math.sin(now*5.3);head.rotation.y+=.03*Math.sin(now*2.8);}
    if(shoulder)shoulder.rotation.z+=.067*Math.sin(now*4.8);
  }

  function buyerX(elapsed) {
    return x+.14-1.37*(1-smooth(elapsed,0,2.0))+1.64*smooth(elapsed,story.tradeDuration-1.55,story.tradeDuration);
  }

  function trade(elapsed,dt,speaker) {
    const px=buyerX(elapsed);
    const handoffEnd=story.handoff+1.18;
    const depart=smooth(elapsed,story.tradeDuration-1.55,story.tradeDuration);
    position(buyer,px,z+.75+.50*depart,-1.47*(1-smooth(elapsed,1.33,2.02))-1.80*depart,id==='lagos'?-.045:pavement);
    if(dt>0){
      buyer?.animate(dt,Math.abs(px-buyerX(elapsed-dt))/dt,-.12,0,elapsed<story.handoff?.08:0);
      gesture(clerk,speaker==='seller',elapsed);
      gesture(buyer,speaker==='buyer',elapsed);
    }
    const showPhone=story.shopping[2].from;
    handset.visible=Boolean(buyer)&&elapsed>=showPhone-.56&&elapsed<story.handoff;
    if(handset.visible){
      const lift=smooth(elapsed,showPhone-.56,showPhone+.12);
      handTarget.set(px-.18,1.04+lift*.26,z+.38);
      if(dt>0)checkPhone(handTarget,.84);
      buyer.body.getObjectByName('RightHand').getWorldPosition(handset.position);
      handset.position.y+=.029;
      handset.rotation.set(.17,Math.PI,.06);
    }
    handoff.visible=Boolean(clerk&&buyer)&&elapsed>=story.handoff-.35;
    if(!handoff.visible)return;
    const pass=smooth(elapsed,story.handoff-.25,handoffEnd);
    handTarget.set(THREE.MathUtils.lerp(x-.31,px-.22,pass),THREE.MathUtils.lerp(1.20,.93,pass),THREE.MathUtils.lerp(z-.26,z+.43+.50*depart,pass));
    if(dt>0){
      if(pass<.76)give(handTarget,1);
      if(pass>.23)receive(handTarget,1);
    }
    const carrying=pass>.54;
    const hand=(carrying?buyer:clerk).body.getObjectByName(carrying?'LeftHand':'RightHand');
    hand.getWorldPosition(handoff.position);
    handoff.position.y-=.224;
    handoff.rotation.y=carrying?.14:0;
  }

  function nearby(elapsed,dt,speaker) {
    for(const [index,entry] of players.entries()){
      if(!entry)continue;
      const {person,tag}=entry;
      const a=index===0;
      const step=a ? smooth(elapsed,0,1.35) : 1;
      position(person,people.x+(a?-.48-(1-step)*.85:.61),people.z+(a?.37-(1-step)*.26:-.19),a?-1.14:1.96,id==='london'?.16:.20);
      const speaking=speaker===(a?'first':'second');
      tag.visible=!speaking;
      tag.scale.set(1.06,.24,1);
      if(dt>0){
        const advance=a&&elapsed<1.35 ? (step-smooth(elapsed-dt,0,1.35))*.89/dt : 0;
        person.animate(dt,advance,a?-.08:.09);
        gesture(person,speaking,elapsed);
      }
    }
  }

  return {frame(time,dt) {
    if(time<start){start=0;loop=0;story=pickStory(loop);}
    while(time>=start+span()){
      start+=span();
      story=pickStory(++loop);
    }
    const at=time-start;
    const shopEnd=opening+story.tradeDuration;
    const shot=at<opening?0:at<shopEnd?1:2;
    const elapsed=shot===0?at:shot===1?at-opening:at-shopEnd;
    const lines=shot===1?story.shopping:shot===2?story.talking:[];
    const line=lines.find(({from,to})=>elapsed>=from&&elapsed<to);
    const kind=shot===2?'Nearby voice · preview':story.tradeKind;
    const cue=line?{clip:line.clip,id:`${id}-${loop}-${shot}-${line.from}`,name:names[line.role],text:line.text,locale:story.locale,kind,player:shot===2,role:line.role}:null;
    const camera=[arrival,order,people][shot];
    const nextAt=start+[opening,shopEnd,span()][shot];
    tradeLight.visible=shot===1;
    voiceLight.visible=shot===2;
    if(clerk)clerk.group.visible=true;
    position(clerk,x-.13,z-.75,Math.PI,id==='lagos'?-.045:pavement);
    if(dt>0)clerk?.animate(dt,0,.1);
    if(buyer)buyer.group.visible=shot===1;
    for(const player of players)if(player)player.person.group.visible=shot===2;
    handset.visible=handoff.visible=false;
    if(shot===1)trade(elapsed,dt,line?.role);
    if(shot===2)nearby(elapsed,dt,line?.role);
    const actor={seller:clerk,buyer,first:players[0]?.person,second:players[1]?.person}[line?.role];
    const speaker=actor?.body.getObjectByName('Head');
    return {from:camera.from,toward:camera.toward,shot,cue,nextAt,speaker};
  }};
}
