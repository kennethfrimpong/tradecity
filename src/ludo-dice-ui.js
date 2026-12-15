import { Matrix4, Quaternion, Vector3 } from 'three';
import { h } from './business/kit.js';
import { diceToss } from './ludo-dice-physics.js';

const pipLayouts=[[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]];
const faceTransforms=['','translateZ(14px)','rotateY(90deg) translateZ(14px)','rotateX(90deg) translateZ(14px)',
  'rotateX(-90deg) translateZ(14px)','rotateY(-90deg) translateZ(14px)','rotateX(180deg) translateZ(14px)'];
// Cubes are drawn in a CSS basis with table height along the vertical axis.
const basis=new Quaternion().setFromAxisAngle(new Vector3(1,0,0),Math.PI/2);
const inverse=basis.clone().invert(), q=new Quaternion(), matrix=new Matrix4();
const pips=face=>pipLayouts[face].map(index=>h('i',{style:`grid-area:${1+Math.floor(index/3)}/${1+index%3}`}));

export function rollTray({request,enabled,last,animate}) {
  const tray=h('div.ludo-tray');
  const throwing=animate&&last?.launch&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
  const die=h('div.ludo-flight',{'aria-hidden':'true'},
    faceTransforms.slice(1).map((transform,index)=>h('div.ludo-flight-face',{style:`transform:${transform}`},pips(index+1))));
  const label=h('span',enabled?'Roll dice':'Waiting for roll');
  const button=h('button.ludo-roll',{type:'button',disabled:!enabled,
    onclick:()=>{
      if(button.disabled)return;
      button.disabled=true;
      label.textContent='Rolling…';
      request();
      // A missed network reply must not leave the tray locked.
      setTimeout(()=>{if(button.isConnected){button.disabled=false;label.textContent='Roll dice';}},2500);
    }},label);
  tray.append(button);
  if(enabled){
    tray.append(die);
    tray.dataset.ready='true';
    die.style.transform='translateX(-58px) rotateX(-18deg) rotateY(24deg) rotateZ(-14deg)';
  }
  if(throwing){
    const {seed,flick}=last.launch;
    const {frames,duration}=diceToss(seed,flick,true);
    const poses=frames.map(([x,y,z,a,b,c,w])=>{
      q.set(a,b,c,w).premultiply(basis).multiply(inverse);
      matrix.makeRotationFromQuaternion(q);
      return {transform:`translate3d(${x*30}px,${-z*10-y*16+6}px,${y*10}px) matrix3d(${matrix.elements.join(',')})`};
    });
    label.textContent='';button.setAttribute('aria-label','Rolling dice');tray.append(die);
    die.animate(poses,{duration:last.launch.duration??duration,fill:'forwards'});
  }else if(!enabled)label.textContent=last?.roll?'Rolled '+last.roll:'Waiting for roll';
  return tray;
}
