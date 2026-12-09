import * as THREE from 'three';
import { piloloBounds,piloloCountdown,piloloMaxSticks } from './recreation-layout.js';

const {clamp,smoothstep}=THREE.MathUtils;

export function createPiloloVisuals(scene,sound) {
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const shaft=new THREE.CylinderGeometry(.035,.047,.58,8);
  const cap=new THREE.CylinderGeometry(.046,.046,.055,8);
  const marker=new THREE.RingGeometry(.19,.22,18).rotateX(-Math.PI/2);
  const wood=new THREE.MeshStandardMaterial({color:'#ca9247',roughness:.55,emissive:'#a65317',emissiveIntensity:.66});
  const wrapping=new THREE.MeshBasicMaterial({color:'#ffe590',toneMapped:false});
  const halo=new THREE.MeshBasicMaterial({color:'#ffd672',transparent:true,opacity:.48,depthWrite:false});
  const sticks=Array.from({length:piloloMaxSticks},()=>{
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
  const target=new THREE.Vector3();
  const edge=new THREE.MeshBasicMaterial({color:'#ffdb76',transparent:true,depthWrite:false,toneMapped:false});
  const marks=new THREE.PlaneGeometry(1,.36).rotateX(-Math.PI/2);
  const corners=Array.from({length:4},()=>{
    const horizontal=new THREE.Mesh(marks,edge), vertical=new THREE.Mesh(marks,edge);
    vertical.rotation.y=Math.PI/2;
    bounds.add(horizontal,vertical);
    return [horizontal,vertical];
  });
  const area=new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({color:'#ffd56b',transparent:true,opacity:0,depthWrite:false}));
  bounds.add(area);
  let span=0;
  function setSearchArea(key) {
    const {left,right,top,bottom}=piloloBounds(key);
    span=Math.max(right-left,bottom-top);
    const marker=Math.min(12,span*.09);
    target.set((left+right)/2,.12,(top+bottom)/2);
    area.position.copy(target);
    area.scale.set(right-left,1,bottom-top);
    const positions=[[left,top,1,1],[right,top,-1,1],[left,bottom,1,-1],[right,bottom,-1,-1]];
    corners.forEach(([horizontal,vertical],index)=>{
      const [x,z,dx,dz]=positions[index];
      horizontal.scale.x=vertical.scale.x=marker;
      horizontal.position.set(x+dx*marker/2,.26,z);
      vertical.position.set(x,.26,z+dz*marker/2);
    });
  }
  bounds.visible=false;
  scene.add(bounds);

  const eye=new THREE.Vector3(), gaze=new THREE.Vector3();
  let start, elapsed=Infinity, stage=-1;

  function update(view,time) {
    const active=view?.game==='pilolo'&&view.winner===null;
    const animate=!motion.matches;
    if(!active){start=undefined;elapsed=Infinity;bounds.visible=false;}
    else{
      if(start!==view.started){
        start=view.started;stage=-1;setSearchArea(view.area);
      }
      elapsed=time-start+piloloCountdown;
      const nextStage=elapsed<piloloCountdown?(elapsed<650?0:elapsed<2350?1:2):3;
      if(nextStage!==stage){
        if(elapsed>=0&&elapsed<piloloCountdown+1000&&(nextStage===3||animate))
          sound(['lift','reveal','return','whistle'][nextStage]);
        stage=nextStage;
      }
    }
    bounds.visible=active&&animate&&elapsed>=790&&elapsed<3100;
    if(bounds.visible){
      const opacity=smoothstep(elapsed,790,1450)*(1-smoothstep(elapsed,2420,3100));
      edge.opacity=.95*opacity;area.material.opacity=.135*opacity;
    }
    sticks.forEach(({group,handle,foot},i)=>{
      group.visible=active&&i<view.sticks.length&&elapsed>=piloloCountdown&&!(view.found&(1<<i));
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
    const pull=smoothstep(elapsed,0,610);
    const widen=smoothstep(elapsed,650,1620);
    const returnToPlayer=smoothstep(elapsed,2350,piloloCountdown);
    const strength=pull*(1-returnToPlayer);
    const height=clamp(span*.85/Math.min(camera.aspect,1),52,260);
    eye.copy(camera.position).lerp(
      gaze.set(look.x+(target.x-look.x)*widen,18+(height-18)*widen,look.z+6+(target.z+span*.38-look.z-6)*widen),strength);
    gaze.copy(look).lerp(target,strength*widen);
    camera.position.copy(eye);
    camera.lookAt(gaze);
  }

  return { update,frame,starting:()=>elapsed>=0&&elapsed<piloloCountdown };
}
