import * as THREE from 'three';
import { piloloArea,piloloCountdown } from './recreation-layout.js';

const {clamp,smoothstep}=THREE.MathUtils;

export function createPiloloVisuals(scene,sound) {
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const shaft=new THREE.CylinderGeometry(.035,.047,.58,8);
  const cap=new THREE.CylinderGeometry(.046,.046,.055,8);
  const marker=new THREE.RingGeometry(.19,.22,18).rotateX(-Math.PI/2);
  const wood=new THREE.MeshStandardMaterial({color:'#ca9247',roughness:.55,emissive:'#a65317',emissiveIntensity:.66});
  const wrapping=new THREE.MeshBasicMaterial({color:'#ffe590',toneMapped:false});
  const halo=new THREE.MeshBasicMaterial({color:'#ffd672',transparent:true,opacity:.48,depthWrite:false});
  const sticks=Array.from({length:4},()=>{
    const handle=new THREE.Group(), group=new THREE.Group();
    handle.add(new THREE.Mesh(shaft,wood));
    for (const y of [-.21,.18,.24]) {
      const band=new THREE.Mesh(cap,wrapping);
      band.position.y=y;handle.add(band);
    }
    handle.rotation.z=1.12;
    const foot=new THREE.Mesh(marker,halo);
    foot.position.y=.06;
    group.add(handle,foot);
    group.visible=false;
    scene.add(group);
    return {group,handle,foot};
  });

  const bounds=new THREE.Group();
  const {left,right,top,bottom}=piloloArea;
  const target=new THREE.Vector3((left+right)/2,.12,(top+bottom)/2);
  const edge=new THREE.MeshBasicMaterial({color:'#ffdb76',transparent:true,depthWrite:false,toneMapped:false});
  const marks=new THREE.PlaneGeometry(4,.36).rotateX(-Math.PI/2);
  for(const [x,z,dx,dz] of [[left,top,1,1],[right,top,-1,1],[left,bottom,1,-1],[right,bottom,-1,-1]]){
    const horizontal=new THREE.Mesh(marks,edge), vertical=new THREE.Mesh(marks,edge);
    horizontal.position.set(x+dx*2,.17,z);
    vertical.position.set(x,.17,z+dz*2);vertical.rotation.y=Math.PI/2;
    bounds.add(horizontal,vertical);
  }
  const area=new THREE.Mesh(new THREE.PlaneGeometry(right-left,bottom-top).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({color:'#ffd56b',transparent:true,opacity:0,depthWrite:false}));
  area.position.copy(target);
  bounds.add(area);
  bounds.visible=false;
  scene.add(bounds);

  const eye=new THREE.Vector3(), gaze=new THREE.Vector3();
  let start, elapsed=Infinity, stage=-1, found=0;

  function update(view,time) {
    const active=view?.game==='pilolo'&&view.winner===null;
    const animate=!motion.matches;
    if(!active){start=undefined;elapsed=Infinity;bounds.visible=false;}
    else{
      if(start!==view.started){
        start=view.started;stage=-1;found=view.found;
      }
      elapsed=time-start+piloloCountdown;
      const nextStage=elapsed<piloloCountdown?(elapsed<570?0:elapsed<1850?1:2):3;
      if(nextStage!==stage){
        if(elapsed>=0&&elapsed<piloloCountdown+1000&&(nextStage===3||animate))
          sound(['lift','reveal','return','whistle'][nextStage]);
        stage=nextStage;
      }
      if(view.found!==found){found=view.found;sound('collect');}
    }
    bounds.visible=active&&animate&&elapsed>=720&&elapsed<2550;
    if(bounds.visible){
      const opacity=smoothstep(elapsed,720,1250)*(1-smoothstep(elapsed,1970,2550));
      edge.opacity=.95*opacity;area.material.opacity=.135*opacity;
    }
    sticks.forEach(({group,handle,foot},i)=>{
      group.visible=active&&elapsed>=piloloCountdown&&!(view.found&(1<<i));
      if(!group.visible)return;
      const [x,z]=view.sticks[i], phase=(time-view.started)*.0028+i*1.9;
      group.position.set(x,0,z);
      handle.position.y=.77+(animate?Math.sin(phase)*.13:0);
      handle.rotation.y=i*1.8+(animate?phase*.28:0);
      foot.scale.setScalar(1+(animate?Math.sin(phase)*.2:0));
    });
  }

  function frame(camera,look) {
    if(motion.matches||elapsed<0||elapsed>=piloloCountdown)return;
    const pull=smoothstep(elapsed,0,560);
    const widen=smoothstep(elapsed,570,1330);
    const returnToPlayer=smoothstep(elapsed,1850,piloloCountdown);
    const strength=pull*(1-returnToPlayer);
    const height=clamp(43/Math.min(camera.aspect,.72),62,101);
    eye.copy(camera.position).lerp(
      gaze.set(look.x+(target.x-look.x)*widen,18+(height-18)*widen,look.z+6+(target.z+25-look.z-6)*widen),strength);
    gaze.copy(look).lerp(target,strength*widen);
    camera.position.copy(eye);
    camera.lookAt(gaze);
  }

  return { update,frame,starting:()=>elapsed>=0&&elapsed<piloloCountdown };
}
