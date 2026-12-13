import {actor} from '../../src/visit-people.js';
import {dressStreetPerson} from '../../src/street-wardrobe.js';
import {monsterRig} from '../../src/night-cast.js';
import * as T from 'three';

import {locals as wardrobe} from '../../src/city-locals.js';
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
