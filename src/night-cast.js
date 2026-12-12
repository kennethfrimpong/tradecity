import {beastRig} from './hunt-beasts.js';
import {octopusRig} from './hunt-octopus.js';

// Street and practice avatars share the same hunter rig and coordinate frame.
const rigs=new WeakMap();
export function monsterRig(kind){
  return kind==='octopus'?octopusRig():beastRig(kind);
}
export function skinHunter(avatar,hunter,speed){
  let rig=rigs.get(avatar);
  if(!rig&&!hunter)return;
  if(rig&&rig.kind!==hunter?.creature){
    rig.dispose();rigs.delete(avatar);avatar.body.visible=true;rig=null;
  }
  if(!hunter)return;
  if(!rig){
    rig=monsterRig(hunter.creature);rig.kind=hunter.creature;
    avatar.group.add(rig.group);avatar.body.visible=false;rigs.set(avatar,rig);
  }
  rig.animate(performance.now()*.001,speed,hunter.powered);
}
