import {actor} from '../../src/visit-people.js';
import {dressStreetPerson} from '../../src/street-wardrobe.js';
import {monsterRig} from '../../src/night-cast.js';
import * as T from 'three';

const wardrobe=[
  {id:'ama',idle:'Serve',top:'#cc8e61',bottom:'#2d3941',apron:'#174b48',hair:'wrap',hairColor:0xd98b3a,accessories:['earrings']},
  {id:'neighbor',top:'#b67041',bottom:'#292d36',hair:'crop',print:2,accessories:['glasses']},
  {id:'customer',top:'#ffc257',bottom:'#514068',hair:'braids',print:1,accessories:['backpack','earrings']},
  {id:'reader',top:'#738951',bottom:'#55352a',hair:'puff',accessories:['satchel','earrings']},
  {id:'visitor',top:'#345e74',bottom:'#958668',hair:'cap',hairColor:0x1d372f,accessories:['backpack','glasses']}
];
export function local(id){
  const mount=new T.Group(),look=wardrobe[id];
  let time,person;
  const ready=actor(mount,look.id,look.idle||'Idle',{relaxedStanding:true}).then(npc=>{
    dressStreetPerson(npc,look);npc.group.rotation.y=Math.PI;
    npc.contact.visible=false;
    npc.animate(.016);person=npc;
  });
  return {mount,height:1.8,ready,tick(t,active){
    if(!person)return;
    const dt=Math.min(.05,Math.max(.001,t-(time??t-.016)));time=t;
    person.animate(dt,active?1.24:0,.25*Math.sin(t*.86));
  }};
}
export function hunter(id){
  const mount=new T.Group(),rig=monsterRig(['crab','spider','octopus'][id]);
  mount.add(rig.group);rig.group.rotation.y=Math.PI;
  rig.group.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});
  rig.animate(0,0,false);
  return {mount,height:3.3,tick(t,active){rig.animate(t,active?7:0,active);}};
}
