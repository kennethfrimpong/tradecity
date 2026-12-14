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
  const throwing=animate&&last?.launch&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
  const die=h('div.ludo-flight',{'aria-hidden':'true'},
    faceTransforms.slice(1).map((transform,index)=>h('div.ludo-flight-face',{style:`transform:${transform}`},pips(index+1))));
  const label=h('span',enabled?'Flick the die or tap':'Waiting for roll');
  const button=h('button.ludo-flick',{type:'button',disabled:!enabled,'aria-label':'Roll die. Drag and release to flick it.',
    onclick:event=>{if(event.detail===0&&enabled)request([45,-17]);}},label);
  tray.append(button);
  let start;
  if(enabled){
    tray.append(die);
    tray.dataset.ready='true';
    die.style.transform='translateX(-58px) rotateX(-18deg) rotateY(24deg) rotateZ(-14deg)';
  }
  function cancel(event){
    if(start?.id!==event.pointerId)return;
    start=null;tray.removeAttribute('data-dragging');
    label.textContent='Flick the die or tap';
    die.style.transform='translateX(-58px) rotateX(-18deg) rotateY(24deg) rotateZ(-14deg)';
  }
  function vector(event){
    const x=event.clientX-start.x,y=event.clientY-start.y;
    const speed=Math.hypot(x,y)/Math.max(35,event.timeStamp-start.at);
    const gain=.55+Math.min(1.6,speed*1.45);
    return Math.hypot(x,y)<7?[45,-17]:diceFlick([x*gain,y*gain]);
  }
  button.onpointerdown=event=>{
    if(!enabled||!event.isPrimary||event.button!==0||start)return;
    button.setPointerCapture(event.pointerId);
    start={x:event.clientX,y:event.clientY,at:event.timeStamp,id:event.pointerId};
    tray.dataset.dragging='true';
    label.textContent='Release to throw';
  };
  button.onpointermove=event=>{
    if(start?.id!==event.pointerId)return;
    const [dx,dy]=vector(event);
    const width=tray.clientWidth/2-24;
    const x=Math.max(-width,Math.min(width,event.clientX-tray.getBoundingClientRect().left-tray.clientWidth/2));
    const y=Math.max(-15,Math.min(15,event.clientY-start.y));
    die.style.transform='translate3d('+x+'px,'+y+'px,18px) rotateX('+(-18+dy*2)+'deg) rotateY('+(24+dx*2)+'deg)';
    label.textContent=Math.hypot(dx,dy)>80?'Strong throw':'Gentle throw';
  };
  button.onpointerup=event=>{
    if(start?.id!==event.pointerId)return;
    const flick=vector(event);
    cancel(event);request(flick);
  };
  button.onpointercancel=button.onlostpointercapture=cancel;
  if(throwing){
    const {seed,flick}=last.launch;
    const {frames,duration}=diceToss(seed,flick,true);
    const poses=frames.map(([x,y,z,a,b,c,w])=>{
      q.set(a,b,c,w).premultiply(basis).multiply(inverse);
      matrix.makeRotationFromQuaternion(q);
      return {transform:`translate3d(${x*30}px,${-z*10-y*16+6}px,${y*10}px) matrix3d(${matrix.elements.join(',')})`};
    });
    label.textContent='';tray.append(die);
    die.animate(poses,{duration:last.launch.duration??duration,fill:'forwards'});
  }else if(!enabled)label.textContent=last?.roll?'Rolled '+last.roll:'Waiting for roll';
  return tray;
}
