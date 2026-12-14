import {suits,uniform} from './pet-outfit.js';
import {playerAvatar} from './visit-people.js';
import {animalFeatures} from './pet-sculpt.js';
export {petInfo,petOutfits,playablePets} from './pet-avatar-catalog.js';

export async function petAvatar(scene,name){
  if(['Bella','Max'].includes(name)){
    const {chihuahuaAvatar}=await import('./chihuahua-avatar.js');
    return chihuahuaAvatar(scene,name);
  }
  if(!Object.hasOwn(suits,name))throw new Error('Unknown pet '+name);
  const actor=await playerAvatar(scene,'visitor');
  try{
    actor.body.traverse(part=>{if(part.isMesh)part.visible=false;});
    const suit=uniform(actor,name);
    const face=['Milo','Luna','Daisy'].includes(name)
      ?await (await import('./playable-cat.js')).catFace(name):null;
    const features=animalFeatures(actor,name,face);
    const {dispose,animate}=actor;
    let yaw=actor.group.rotation.y;
    actor.pet=name;actor.model='pet:'+name;
    actor.animate=(dt,speed=0,attention=0,seat=0,...rest)=>{
      const step=animate(dt,speed,attention,seat,...rest);
      const angle=actor.group.rotation.y-yaw;
      features.tick(dt,speed,Math.atan2(Math.sin(angle),Math.cos(angle))/Math.max(dt,.001),seat);
      yaw=actor.group.rotation.y;
      return step;
    };
    actor.dispose=()=>{
      for(const object of [suit,...features.parts]){
        object.removeFromParent();
        object.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
      }
      dispose();
    };
    return actor;
  }catch(err){actor.dispose();throw err;}
}
