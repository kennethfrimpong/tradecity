import { Matrix4, Quaternion, Vector3 } from 'three';
import { h } from './business/kit.js';
import { diceFlick, diceToss } from './ludo-dice-physics.js';

const pipLayouts=[[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]];
const faceTransforms=['','translateZ(14px)','rotateY(90deg) translateZ(14px)','rotateX(90deg) translateZ(14px)',
  'rotateX(-90deg) translateZ(14px)','rotateY(-90deg) translateZ(14px)','rotateX(180deg) translateZ(14px)'];
// Cubes are drawn in a CSS basis with table height along the vertical axis.
const basis=new Quaternion().setFromAxisAngle(new Vector3(1,0,0),Math.PI/2);
const inverse=basis.clone().invert(), q=new Quaternion(), matrix=new Matrix4();
const pips=face=>pipLayouts[face].map(index=>h('i',{style:`grid-area:${1+Math.floor(index/3)}/${1+index%3}`}));

export function flickTray({request,enabled,last,animate}) {
  const tray=h('div.ludo-tray');
  const die=h('div.ludo-flight',{'aria-hidden':'true'},
    faceTransforms.slice(1).map((transform,index)=>h('div.ludo-flight-face',{style:`transform:${transform}`},pips(index+1))));
  const button=h('button.ludo-flick',{type:'button',disabled:!enabled,'aria-label':'Roll die. Drag and release to flick it.',
    onclick:event=>{if(event.detail===0)request([45,-17]);}},enabled?'Flick or tap to roll':'Dice tray');
  let start;
  button.onpointerdown=event=>{
    if(!event.isPrimary||event.button!==0)return;
    button.setPointerCapture(event.pointerId);
    start=[event.clientX,event.clientY,performance.now()];
  };
  button.onpointerup=event=>{
    if(!start)return;
    const [x,y,at]=start;start=null;
    const dx=event.clientX-x,dy=event.clientY-y,gain=1.3*Math.min(1.2,210/Math.max(130,performance.now()-at));
    request(Math.hypot(dx,dy)<9?[45,-17]:diceFlick([dx*gain,dy*gain]));
  };
  button.onpointercancel=()=>{start=null;};
  if(animate&&last?.launch&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const {seed,flick}=last.launch;
    const {frames}=diceToss(seed,flick,true);
    const poses=frames.map(([x,y,z,a,b,c,w])=>{
      q.set(a,b,c,w).premultiply(basis).multiply(inverse);
      matrix.makeRotationFromQuaternion(q);
      return {transform:`translate3d(${x*27}px,${z*16-y*22}px,${y*10}px) matrix3d(${matrix.elements.join(',')})`};
    });
    tray.append(die);
    die.animate(poses,{duration:Math.min(1050,Math.max(650,12*frames.length)),fill:'none'}).onfinish=()=>die.remove();
  }
  tray.append(button);
  return tray;
}
