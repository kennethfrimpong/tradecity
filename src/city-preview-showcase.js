import * as THREE from 'three';
import { actor } from './visit-people.js';
import { arm } from './character-poses.js';
import { dressStreetPerson } from './street-wardrobe.js';

const previewTimelines = {
  lagos: {
    arrival: {from:[-7.4,3.3,14.1], toward:[9.2,2.18,-2.2]},
    shop: {x:5.85, z:-1.42, face:'#985243', name:'Bisi', model:'ama', buyer:'Tunde', item:'plantains', buyerModel:'neighbor'},
    order: {from:[10.82,2.47,1.95], toward:[5.1,1.35,-2.08]},
    people: {x:14.4,z:11.8, from:[17.5,2.64,15.1], toward:[14.4,1.23,11.35], names:['Sade','Kunle'], line1:'Are you taking the ferry?', line2:'Yes, it’s just beyond the blue canopy.'},
    locale:'en-NG',
  },
  london: {
    arrival: {from:[-4.4,3.32,11.2], toward:[20.7,6.48,-27.1]},
    shop: {x:9.3, z:-6.5, face:'#455d63', name:'Nina', model:'customer', buyer:'Ellis', item:'coffee', buyerModel:'neighbor'},
    order: {from:[14.05,2.36,-2.85], toward:[9.3,1.48,-6.95]},
    people: {x:18.7,z:-10.1, from:[14.0,2.44,-5.7], toward:[23.3,3.29,-20.9], names:['Mina','Arthur'], line1:'Fancy a walk along the river?', line2:'Yeah, let’s head towards the bridge.'},
    locale:'en-GB',
  },
  'new-york': {
    arrival: {from:[-7.2,3.17,14.6], toward:[10.9,3.01,-.7]},
    shop: {x:6.36, z:1.0, face:'#77474b', name:'Marisol', model:'reader', buyer:'Andre', item:'sandwich', buyerModel:'browser'},
    order: {from:[10.25,2.45,5.21], toward:[6.34,1.5,.91]},
    people: {x:13.8,z:12.84, from:[17.9,2.43,15.27], toward:[13.4,1.36,12.56], names:['Nia','Julian'], line1:'You coming back to the block tonight?', line2:'Yeah, I’ll meet you by the corner store.'},
    locale:'en-US',
  },
};

export function makeCityShowcase(id, scene, box, sign, glass) {
  const {arrival,shop,order,people,locale}=previewTimelines[id];
  const opening=6.6, ordering=11.2, chatting=8.3;
  const duration=opening+ordering+chatting;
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

  let clerk, buyer, first, second, give, receive;
  const ready = (key,model,look) => actor(scene,model,'Idle',{relaxedStanding:true}).then(person=>{
    dressStreetPerson(person,look);
    person.group.visible=false;
    if(key==='clerk'){clerk=person;give=arm(person,'Right');}
    if(key==='buyer'){buyer=person;receive=arm(person,'Left');}
    if(key==='first')first=person;
    if(key==='second')second=person;
  }).catch(error=>console.warn('Could not load a city showcase actor',error));
  ready('clerk',shop.model,{top:'#79624d',bottom:'#444956',hair:'braids',apron:shop.face});
  ready('buyer',shop.buyerModel,{top:'#7e624f',bottom:'#404856',hair:'crop',accessories:['satchel']});
  ready('first','reader',{top:'#657f75',bottom:'#514956',hair:'puff',accessories:['earrings']});
  ready('second','visitor',{top:'#766780',bottom:'#413f4f',hair:'crop'});

  const shotLines=[
    [],
    [[2.2,4.9,shop.buyer,`Hi, I’m here for the ${shop.item} I ordered.`],
      [5.0,7.3,shop.name,'Here you go. I’ve marked it as picked up.'],
      [7.4,9.2,shop.buyer,'Perfect, thanks!']],
    [[1.1,4.0,people.names[0],people.line1],
      [4.2,7.1,people.names[1],people.line2]],
  ];
  const handTarget=new THREE.Vector3();
  function position(person, x, z, yaw) {
    if(!person)return;
    person.group.position.set(x,pavement,z);
    person.group.rotation.y=yaw;
  }
  function gesture(person,speak,now) {
    if(!person||!speak)return;
    const head=person.body.getObjectByName('Head');
    const shoulder=person.body.getObjectByName('RightArm');
    if(head){head.rotation.x+=.042*Math.sin(now*5.3);head.rotation.y+=.037*Math.sin(now*2.8);}
    if(shoulder)shoulder.rotation.z+=.085*Math.sin(now*4.8);
  }

  return {frame(time,dt) {
    const loop=Math.floor(time/duration), at=time%duration;
    const shot=at<opening?0:at<opening+ordering?1:2;
    const elapsed=shot===0?at:shot===1?at-opening:at-opening-ordering;
    const line=shotLines[shot].find(([from,to])=>elapsed>=from&&elapsed<to);
    const cue=line?{id:`${id}-${loop}-${shot}-${line[0]}`,name:line[2],text:line[3],locale}:null;
    const camera=[arrival,order,people][shot];
    if(clerk)clerk.group.visible=true;
    position(clerk,x-.13,z-.75,Math.PI);
    if(dt>0)clerk?.animate(dt,0,.1);
    if(buyer)buyer.group.visible=shot===1;
    if(first)first.group.visible=shot===2;
    if(second)second.group.visible=shot===2;
    handoff.visible=shot===1&&elapsed>=4.8&&Boolean(clerk&&buyer);
    if(shot===1){
      const arrival=THREE.MathUtils.smoothstep(elapsed,0,2);
      const leaving=THREE.MathUtils.smoothstep(elapsed,8.6,11.1);
      const px=x+.14-1.36*(1-arrival)+1.7*leaving;
      position(buyer,px,z+.76+.48*leaving,leaving>0?-1.82:arrival<.94?-1.05:0);
      if(dt>0){
        buyer?.animate(dt,arrival<.96||leaving>.02?.81:0,-.15);
        gesture(clerk,cue?.name===shop.name,elapsed);
        gesture(buyer,cue?.name===shop.buyer,elapsed);
      }
      const pass=THREE.MathUtils.smoothstep(elapsed,4.8,6.7);
      handoff.position.set(THREE.MathUtils.lerp(x-.05,px-.21,pass),THREE.MathUtils.lerp(.94,.88,pass),THREE.MathUtils.lerp(z-.03,z+.46+.48*leaving,pass));
      if(handoff.visible&&dt>0){
        handTarget.copy(handoff.position).y+=.23;
        if(elapsed<6.55)give?.(handTarget,.81);
        if(elapsed>=5.64)receive?.(handTarget,.68);
      }
    }
    if(shot===2){
      position(first,people.x-.47,people.z,.55-Math.PI/2);
      position(second,people.x+.59,people.z-.27,Math.PI/2);
      if(dt>0){
        first?.animate(dt,0,-.23);
        second?.animate(dt,0,.16);
        gesture(first,cue?.name===people.names[0],elapsed);
        gesture(second,cue?.name===people.names[1],elapsed);
      }
    }
    return {from:camera.from,toward:camera.toward,shot,cue};
  }};
}
