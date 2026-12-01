import * as THREE from 'three';
import { createDressedPlayer } from './player-looks.js';

export async function startPreviewWalk(preview, look) {
  const avatar=await createDressedPlayer(preview.scene,look);
  const position=new THREE.Vector3(preview.crossingX+6.1,.2,11.48);
  const velocity=new THREE.Vector2();
  const held=new Set();
  let yaw=-.74, pitch=0;
  avatar.group.position.copy(position);
  avatar.group.rotation.y=yaw;
  const ground = (x,z) => preview.groundAt(x,z);

  return {
    position,
    input(direction,pressed) { if(pressed)held.add(direction); else held.delete(direction); },
    clear() { held.clear(); },
    rotate(dx,dy) {
      yaw-=dx*.006;
      pitch=THREE.MathUtils.clamp(pitch+dy*.008,-.56,.78);
    },
    frame(dt, eye, target) {
      const forward=Number(held.has('up'))-Number(held.has('down'));
      const right=Number(held.has('right'))-Number(held.has('left'));
      const speed=3.45/Math.max(1,Math.hypot(forward,right));
      const sin=Math.sin(yaw), cos=Math.cos(yaw);
      velocity.x=THREE.MathUtils.damp(velocity.x,speed*(-sin*forward+cos*right),14,dt);
      velocity.y=THREE.MathUtils.damp(velocity.y,speed*(-cos*forward-sin*right),14,dt);
      const x=position.x+velocity.x*dt, z=position.z+velocity.y*dt;
      const previousX=position.x, previousZ=position.z;
      if(ground(x,position.z)!==null)position.x=x;
      if(ground(position.x,z)!==null)position.z=z;
      const elevation=ground(position.x,position.z)??.2;
      position.y=THREE.MathUtils.damp(position.y,elevation,20,dt);
      const dx=position.x-previousX,dz=position.z-previousZ;
      const distance=Math.hypot(dx,dz);
      if(distance>.002) {
        const facing=Math.atan2(-dx,-dz), current=avatar.group.rotation.y;
        const turn=Math.atan2(Math.sin(facing-current),Math.cos(facing-current));
        avatar.group.rotation.y=current+turn*(1-Math.exp(-16*dt));
      }
      avatar.group.position.copy(position);
      avatar.animate(dt,dt>0?distance/dt:0);
      eye.set(position.x+sin*3.75,position.y+2.28+pitch,THREE.MathUtils.clamp(position.z+cos*3.75,.45,16.05));
      target.set(position.x-sin*1.02,position.y+1.23+pitch*.36,position.z-cos*1.02);
    },
    nearGuide() { return preview.hasGuide()&&Math.hypot(position.x-preview.local.x,position.z-preview.local.z)<2.22; },
    dispose() { held.clear(); avatar.dispose(); },
  };
}
