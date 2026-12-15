import * as T from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {monsterRig} from './night-cast.js';

const ease=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);

// An isolated replay. Neither the game camera nor either network avatar is
// moved. Geometry and materials on the borrowed avatar belong to the street.
export function captureReplay({kind,incoming,scale},avatar,cue){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const plate=document.createElement('button');
  plate.type='button';plate.className='seek-finish';
  plate.textContent=incoming?'Caught':'Captured';
  plate.setAttribute('aria-label',plate.textContent+' · Skip replay');
  let skipped=false;
  plate.onclick=()=>{skipped=true;};
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.05,60);
  const animated=!reduced&&avatar?.body;
  let rig,actor,base,web;
  const owned=new Set();
  function mesh(shape,mat,parent=scene){
    owned.add(shape);owned.add(mat);
    const part=new T.Mesh(shape,mat);parent.add(part);return part;
  }
  if(animated){
    const model=clone(avatar.body);
    model.visible=true;
    actor=new T.Group();actor.add(model);
    actor.rotation.y=-.19;
    // Ignore invisible fitting guides and collision meshes in the wardrobe.
    const bounds=new T.Box3();
    actor.updateMatrixWorld(true);
    actor.traverseVisible(part=>{
      if(part.isMesh&&!part.isInstancedMesh)bounds.union(new T.Box3().setFromObject(part,true));
    });
    const h=bounds.max.y-bounds.min.y;
    if(h>.1&&h<2.65){
      actor.scale.setScalar(1.75/h);
      base=-bounds.min.y*actor.scale.y;
    }else base=0;
    rig=monsterRig(kind);
    scene.add(rig.group,actor,new T.HemisphereLight(0xffe8d5,0x595085,1.6));
    const rim=new T.DirectionalLight(0x56dfff,4),key=new T.DirectionalLight(0xffc698,2.4);
    rim.position.set(3,2,4);key.position.set(-3,5,-4);scene.add(rim,key);
    scene.background=new T.Color(0x111329);
    scene.fog=new T.FogExp2(0x111329,.044);
    const stage=mesh(new T.CircleGeometry(26,64),new T.MeshStandardMaterial({color:0x201927}));
    stage.rotation.x=-Math.PI/2;
    for(const r of [3.85,3.94,5.4,8]){
      const ring=mesh(new T.RingGeometry(r,r+.018,96),new T.MeshBasicMaterial({color:r<4?0xf9a557:0x5d6492}));
      ring.rotation.x=-Math.PI/2;ring.position.y=.01;
    }
    if(kind==='spider'){
      web=new T.Group();scene.add(web);
      const silk=new T.MeshBasicMaterial({color:0xd6eeff,transparent:true,opacity:.82});
      for(let i=0;i<13;i++){
        const line=mesh(new T.TorusGeometry(.36-.06*Math.cos(i*.5),.009,4,25),silk,web);
        line.position.y=i*.071;line.rotation.set(1.57+.7*Math.cos(i*3),.24*Math.sin(i),i);
      }
    }
  }
  document.body.append(plate);
  cue?.(incoming?'seek-caught':'seek-victory');
  const start=performance.now();
  return {
    render(renderer,aspect){
      const t=(performance.now()-start)/(animated?1670:640);
      if(t>=1||skipped)return false;
      if(!animated)return null;
      const grip=ease(t,0,.28),rise=ease(t,.26,.76),settle=ease(t,.75,1);
      const lift=kind==='octopus'?rise*(2.4+.16*Math.sin(t*9)):0;
      const distance=kind==='octopus'?3.65-1.58*rise:kind==='spider'?2.4-.95*rise:3.6-.45*grip;
      const size=Math.max(.6,scale??1);
      actor.position.set(0,base+lift*size,-distance*size);
      actor.rotation.z=.2*rise+.07*Math.sin(t*18)*grip;
      actor.rotation.x=-.12*rise;
      rig.group.scale.setScalar(size*(kind==='octopus'?1:kind==='spider'?2.12:2.26));
      rig.animate(t*1.67,0,kind!=='octopus'&&grip>.45,{grip,distance,y:lift+.87/size,size});
      if(web){web.position.copy(actor.position);web.position.y=.44;web.scale.setScalar(grip);}
      camera.aspect=aspect;camera.updateProjectionMatrix();
      const angle=1.01-.56*rise-.06*settle,radius=(aspect<1?Math.max(7.3,4.95/aspect):7.6)-.52*rise;
      camera.position.set(Math.sin(angle)*radius,2.22+.18*rise,-1.3-Math.cos(angle)*radius);
      camera.lookAt(0,1.26+(kind==='octopus'?.99:.28)*rise*size,-1.34);
      renderer.render(scene,camera);
      return true;
    },
    dispose(){
      plate.remove();rig?.dispose();
      actor?.traverse(part=>{if(part.isSkinnedMesh)part.skeleton.dispose();});
      for(const resource of owned)resource.dispose();
    }
  };
}
