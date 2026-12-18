import * as T from 'three';
import {arm,leg} from './character-poses.js';
import {playerAvatar} from './visit-people.js';
import {fitBuild} from './resident-fit.js';
import {dressStreetPerson} from './street-wardrobe.js';
import {createDressedPlayer} from './player-looks.js';
import badge from './assets/terrace-security.svg';

const smooth=T.MathUtils.smoothstep;

import {guards} from './venue-cast.js';
export async function security(scene,i,index=i){
  const g=guards[index];
  const p=await playerAvatar(scene,g.model);
  const base=new Set();
  p.body.traverse(o=>{if(o.isMesh)base.add(o);});
  dressStreetPerson(p,{top:g.top,bottom:'#151a28',hair:g.hair,hairColor:g.hairColor,
    accessories:g.accessory?[g.accessory]:[],mark:{url:badge,height:1.32}});
  // The clothing material, hair and glasses are individual. The body,
  // tailored geometry, shirt logo and metal earring finish are shared.
  const owned=new Set([p.body.getObjectByName('Clothing').material]);
  p.body.traverse(o=>{
    if(!o.isMesh||base.has(o))return;
    owned.add(o.geometry);
    if(g.accessory!=='earrings'||o.parent.isBone)owned.add(o.material);
  });
  const release=p.dispose;
  p.dispose=()=>{for(const resource of owned)resource.dispose();release();};
  fitBuild(p,'security');
  p.reach=arm(p,i?'Left':'Right',undefined,1.18);
  return p;
}

// Alternate the supporting foot before each lift. Solve back to the same
// stage spots so a long celebration doesn't skate across the carpet.
function footwork(actor,style){
  const hips=actor.body.getObjectByName('Hips');
  if(!hips||actor.unit)return ()=>{};
  const world=new T.Vector3();
  const feet=['Left','Right'].map((side,i)=>{
    const foot=actor.body.getObjectByName(side+'Foot');
    return {sign:i?1:-1,plant:leg(actor,side),foot,anchor:null};
  });
  return t=>{
    const blend=smooth(t,.1,.45)*(1-smooth(t,2.12,2.72));
    if(!blend)return;
    const phase=8.5*(t-.16),beat=Math.sin(phase);
    for(const f of feet)if(!f.anchor)f.anchor=actor.group.worldToLocal(f.foot.getWorldPosition(new T.Vector3()));
    hips.position.x+=beat*.074*blend;
    hips.position.y-=(.045+.035*Math.cos(phase*2))*blend;
    hips.rotation.y+=.12*Math.cos(phase)*blend;
    for(const f of feet){
      const lift=Math.max(0,-beat*f.sign)**2;
      world.copy(f.anchor);
      world.y+=lift*(style===1?.16:.09);
      if(style===1)world.z-=.20*lift;
      else world.x+=f.sign*lift*(style===2?.19:.085);
      f.plant(actor.group.localToWorld(world),blend);
    }
  };
}

// The portrait has a transparent background. Only the winner gets a second
// rig. Frame relative to the head so different builds share the same eyeline.
export async function celebration({look,outfit,extras,style=0,size,ludo}){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.01,12);
  const lead=await createDressedPlayer(scene,look,outfit,extras);
  let renderer,trophy;
  function dispose(){
    trophy?.dispose();
    lead.dispose();
    renderer?.dispose();renderer?.forceContextLoss();
  }
  try{
    if(ludo)trophy=(await import('./victory-pieces.js')).ludoTrophy(ludo);
    renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});
    renderer.setSize(size,size,false);
    const light=(color,power,x,y,z)=>{
      const lamp=new T.DirectionalLight(color,power);
      lamp.position.set(x,y,z);scene.add(lamp);
    };
    light(0xffedcb,2.65,3,4,-5);
    light(ludo?0xffc468:0x72e6ff,5.3,-3,2,3);
    light(0xffbe55,4,2,1,3);
    scene.add(new T.HemisphereLight(0xe0edff,0x807692,1.65));
    lead.group.rotation.y=0;
    lead.alignPreview?.();
    lead.animate(.02,0);
    const head=lead.body.getObjectByName('Head');
    const height=head?.getWorldPosition(new T.Vector3()).y||1.55;
    const scale=height/1.55;
    if(ludo)camera.setViewOffset(1000,1000,-85,-10,1000,1000);
    const steps=footwork(lead,style);
    const side=style===2?-1:1;
    const bone=side===1?'Right':'Left';
    const reach=!lead.unit&&lead.body.getObjectByName(bone+'ForeArm')?arm(lead,bone,undefined,scale):null;
    const fingers=lead.body.getObjectByName(bone+'HandFinger1');
    const wrist=lead.body.getObjectByName(bone+'Hand');
    const direction=new T.Vector3(),knuckle=new T.Vector3();
    const turn=new T.Quaternion(),rotation=new T.Quaternion(),parent=new T.Quaternion();
    const target=new T.Vector3();
    let last=-1;
    function frame(t){
      const dt=last<0?.04:T.MathUtils.clamp(t-last,.001,.085);
      if(last<0)lead.playEmote?.('dance');
      last=t;
      lead.group.rotation.y=side*(.38-.67*smooth(t,0,2.35));
      lead.animate(dt,0,.2*Math.sin(t*3));
      steps(t);
      const finish=smooth(t,2.05,2.65);
      if(reach&&finish){
        const punch=smooth(t,2.47,2.81)-smooth(t,2.95,3.69);
        target.set(side*(.38+.1*punch),1.59+.29*punch,-.26-.09*punch);
        reach(lead.group.localToWorld(target.multiplyScalar(scale)),finish);
        if(fingers&&wrist){
          // Wave to the table as the camera pushes in.
          direction.set(side*(.23+.48*Math.sin(10*t)),1,-.16).transformDirection(lead.group.matrixWorld);
          fingers.getWorldPosition(knuckle).sub(wrist.getWorldPosition(target)).normalize();
          turn.setFromUnitVectors(knuckle,direction);
          wrist.getWorldQuaternion(rotation).premultiply(turn);
          wrist.parent.getWorldQuaternion(parent).invert();
          wrist.quaternion.slerp(rotation.premultiply(parent),finish);
        }
      }
      // Start close, pull back for the footwork, then push into the pose.
      const pull=smooth(t,.02,.85),push=smooth(t,1.9,3.87);
      const offset=.43*Math.sin(t*1.38)*pull;
      camera.position.set(offset,1.36-.54*pull+.33*push,-2.45-1.58*pull+1.52*push).multiplyScalar(scale);
      camera.lookAt(0,(1.28-.32*pull+.27*push)*scale,0);
      renderer.render(scene,camera);
      trophy?.draw(renderer,t);
      return renderer.domElement;
    }
    return {frame,dispose};
  }catch(error){dispose();throw error;}
}
