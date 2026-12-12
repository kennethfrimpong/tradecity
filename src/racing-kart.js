import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const rubber=new T.MeshStandardMaterial({color:0x151619,roughness:.72});
const powder=new T.MeshStandardMaterial({color:0x20232b,metalness:.46,roughness:.34});
const steel=new T.MeshStandardMaterial({color:0xc0c5c8,metalness:.8,roughness:.32});
const alloy=new T.MeshStandardMaterial({color:0x747883,metalness:.62,roughness:.46});
const brass=new T.MeshStandardMaterial({color:0xffbc4a,metalness:.72,roughness:.28});
const glass=new T.MeshPhysicalMaterial({color:0x091723,metalness:.74,roughness:.13,clearcoat:1});
const white=new T.MeshStandardMaterial({color:0xeeeadd,roughness:.31});
const colors=[0xec4820,0x00a4bf,0xe5a41f,0x6140c7,0x148558,0xf1f1eb,0xad1249,0x1662d8];
const vec=(...args)=>new T.Vector3(...args);
const makeGroup=p=>{const g=new T.Group();p.add(g);return g;};
function part(p,geo,m,x=0,y=0,z=0){
  const o=new T.Mesh(geo,m);p.add(o);o.position.set(x,y,z);return o;
}
function round(p,m,x,y,z,w,h,d,r=.025){
  return part(p,new RoundedBoxGeometry(w,h,d,2,r),m,x,y,z);
}
function rod(p,m,r,...points){
  const curve=new T.CatmullRomCurve3(points.map(v=>vec(...v)));
  return part(p,new T.TubeGeometry(curve,points.length===2?1:points.length*4,r,8),m);
}
function cylinder(p,m,r,h,x,y,z,axis='x'){
  const o=part(p,new T.CylinderGeometry(r,r,h,24),m,x,y,z);
  if(axis==='x')o.rotation.z=Math.PI/2;
  if(axis==='z')o.rotation.x=Math.PI/2;
  return o;
}
// Bake all the small fasteners, ribs and chassis tubes into a few draw calls.
function bake(g){
  const groups=new Map();
  for(const m of g.children){
    m.updateMatrix();
    const geo=m.geometry.index?m.geometry.toNonIndexed():m.geometry;
    geo.applyMatrix4(m.matrix);
    if(!groups.has(m.material))groups.set(m.material,[]);
    groups.get(m.material).push(geo);
  }
  g.clear();
  for(const [mat,parts] of groups){
    const m=part(g,mergeGeometries(parts),mat);m.castShadow=true;m.receiveShadow=true;
    for(const geo of parts)geo.dispose();
  }
  return g;
}
function tyre(rear){
  const g=new T.Group(),r=rear?.157:.144,w=rear?.19:.139;
  const profile=[[.077,-w*.45],[.105,-w*.54],[r-.018,-w*.51],[r-.006,-w*.46],[r,-w*.36],
    [r,w*.36],[r-.006,w*.46],[r-.018,w*.51],[.105,w*.54],[.077,w*.45],[.077,-w*.45]];
  part(g,new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),40),rubber).rotation.z=Math.PI/2;
  cylinder(g,powder,.083,w*.95,0,0,0);
  for(const s of [-1,1]){
    const x=s*w*.49;
    for(const [rad,thickness,m] of [[.081,.006,steel],[.12,.0018,powder],[.055,.004,alloy]]){
      part(g,new T.TorusGeometry(rad,thickness,6,32),m,x,0,0).rotation.y=Math.PI/2;
    }
    cylinder(g,alloy,.029,.025,x,0,0);
    for(let j=0;j<5;j++){
      const a=j*Math.PI*.4;
      cylinder(g,steel,.006,.016,x+s*.008,Math.cos(a)*.038,Math.sin(a)*.038);
    }
  }
  for(const side of [-1,1])part(g,new T.TorusGeometry(r,.0013,5,40),powder,side*w*.24,0,0).rotation.y=Math.PI/2;
  return bake(g);
}
function buildFrame(){
  const f=new T.Group();
  // Tubular chassis, axle, spindle ties, pedals and bucket seat.
  round(f,powder,0,.115,-.05,.68,.04,1.31);
  cylinder(f,steel,.032,1.23,0,.165,.56);
  for(const s of [-1,1]){
    rod(f,powder,.027,[s*.32,.2,.79],[s*.35,.13,.55],[s*.25,.13,-.39],[s*.38,.16,-.61],[s*.23,.15,-.8]);
    rod(f,steel,.014,[0,.23,-.38],[s*.54,.17,-.54]);
    rod(f,alloy,.012,[s*.4,.19,-.45],[s*.25,.15,-.62]);
    rod(f,powder,.026,[s*.31,.12,-.29],[s*.57,.12,-.29],[s*.58,.12,.3],[s*.32,.14,.34]);
    rod(f,powder,.021,[s*.18,.12,-.51],[s*.16,.33,-.62]);
    round(f,rubber,s*.16,.35,-.62,.105,.12,.03).rotation.x=.27;
    rod(f,steel,.013,[s*.21,.16,.58],[s*.216,.51,.38]);
    round(f,rubber,s*.205,.372,.21,.062,.24,.38,.03).rotation.x=.24;
  }
  round(f,rubber,0,.274,.117,.42,.1,.39,.046);
  round(f,powder,0,.523,.342,.485,.54,.111,.055).rotation.x=.29;
  round(f,rubber,0,.51,.298,.42,.48,.099,.042).rotation.x=.29;
  rod(f,alloy,.024,[0,.16,-.62],[0,.69,-.305]);
  // Air-cooled engine, cooling ribs, fuel line, chain and silencer.
  round(f,alloy,-.369,.319,.348,.246,.276,.292);
  for(let j=0;j<10;j++)round(f,steel,-.359,.399+j*.016,.347,.241,.006,.227,.002);
  round(f,powder,-.36,.563,.35,.217,.045,.22);
  cylinder(f,powder,.104,.136,-.454,.32,.37);
  cylinder(f,brass,.109,.016,-.27,.17,.56);
  cylinder(f,alloy,.086,.022,.281,.17,.56);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    cylinder(f,powder,.011,.025,.281,.17+.062*Math.cos(a),.56+.062*Math.sin(a));
  }
  rod(f,powder,.018,[-.3,.46,.33],[-.27,.62,.27],[-.392,.58,.224],[-.408,.36,.173]);
  rod(f,alloy,.034,[-.34,.48,.43],[-.4,.51,.64],[-.15,.46,.69],[.12,.439,.69]);
  cylinder(f,alloy,.084,.49,.125,.438,.69);
  for(const x of [-.08,.28])cylinder(f,steel,.087,.029,x,.438,.69);
  cylinder(f,rubber,.046,.02,.377,.438,.69);
  round(f,rubber,0,.178,.88,1.37,.144,.139,.06);
  for(const x of [-.5,.5])round(f,powder,x,.18,.916,.26,.056,.085);
  round(f,powder,0,.175,-.917,1.34,.105,.18,.046);
  return bake(f);
}
function bodywork(m){
  const g=new T.Group();
  for(const s of [-1,1]){
    const skirt=round(g,m,s*.51,.273,.002,.28,.246,.677,.077);
    skirt.rotation.x=.04;
    round(g,white,s*.65,.256,0,.012,.039,.536,.006).rotation.x=.12;
    round(g,m,s*.468,.301,-.852,.378,.2,.246,.086).rotation.y=s*.22;
    rod(g,m,.021,[s*.19,.145,.49],[s*.2,.14,.73],[s*.13,.319,.825]);
    round(g,m,s*.473,.216,.94,.329,.068,.036,.017);
  }
  round(g,m,0,.294,-.922,.91,.226,.29,.095);
  round(g,m,0,.469,-.658,.26,.088,.624,.04).rotation.x=-.72;
  round(g,white,0,.518,-.681,.056,.01,.51,.005).rotation.x=-.72;
  round(g,m,-.366,.553,.339,.243,.066,.244);
  return bake(g);
}
function numberPlate(g,i){
  const cv=document.createElement('canvas');cv.width=384;cv.height=200;
  const ctx=cv.getContext('2d');
  ctx.fillStyle='#ffc72f';ctx.fillRect(0,0,384,200);
  ctx.fillStyle='#12161a';ctx.fillRect(0,0,384,48);
  ctx.textAlign='center';ctx.font='900 32px Arial';ctx.fillStyle='white';ctx.fillText('PALM  MOTOR  PARK',192,36);
  ctx.fillStyle='#13131b';ctx.font='italic 1000 170px Arial';ctx.fillText(String(i+1).padStart(2,'0'),185,185);
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  part(g,new T.PlaneGeometry(.375,.196),new T.MeshStandardMaterial({map}),0,.298,.962);
}
let frame,wheelPair,shadow;
function softShadow(g){
  if(!shadow){
    const cv=document.createElement('canvas');cv.width=cv.height=128;
    const ctx=cv.getContext('2d'),gradient=ctx.createRadialGradient(64,64,18,64,64,64);
    gradient.addColorStop(0,'#000c');gradient.addColorStop(.62,'#0007');gradient.addColorStop(1,'#0000');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
    shadow=new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),transparent:true,depthWrite:false});
  }
  part(g,new T.PlaneGeometry(2.19,2.96),shadow,0,.012,0).rotation.x=-Math.PI/2;
}
export function makeKart(parent,i){
  const g=makeGroup(parent),wheels=[];
  const shell=new T.MeshPhysicalMaterial({color:colors[i],roughness:.31,metalness:.25,clearcoat:.8});
  frame??=buildFrame();wheelPair??=[tyre(false),tyre(true)];
  g.add(frame.clone(),bodywork(shell));numberPlate(g,i);softShadow(g);
  for(const side of [-1,1])for(const rear of [0,1]){
    const wheel=wheelPair[rear].clone();g.add(wheel);
    wheel.position.set(side*(rear?.571:.532),rear?.157:.144,rear?.56:-.535);
    wheels.push(wheel);
  }
  const column=makeGroup(g);
  column.position.set(0,.696,-.31);column.rotation.x=-.42;
  const steering=makeGroup(column);
  part(steering,new T.TorusGeometry(.184,.023,12,44),rubber);
  part(steering,new T.TorusGeometry(.184,.024,10,10,Math.PI*.452,.29),brass);
  for(let j=0;j<3;j++){
    const a=j*Math.PI*2/3-Math.PI/2;
    rod(steering,alloy,.013,[0,0,0],[.175*Math.cos(a),.175*Math.sin(a),0]);
  }
  cylinder(steering,powder,.051,.048,0,0,0,'z');
  bake(steering);
  const helmet=makeGroup(g);
  const dome=part(helmet,new T.SphereGeometry(.173,36,24),shell);
  dome.scale.set(1,1.07,1.15);
  const visor=part(helmet,new T.SphereGeometry(.183,36,12,Math.PI*.95,Math.PI*1.1,1.13,.69),glass,0,0,-.011);
  visor.scale.set(1,1,1.12);
  round(helmet,shell,0,-.089,-.076,.297,.117,.249,.053);
  for(const a of [-1,1]){
    cylinder(helmet,steel,.021,.021,.175*a,.008,-.035);
    const stripe=part(helmet,new T.SphereGeometry(.175,10,24,Math.PI*1.5+a*.24-.074,.148,0,Math.PI),white);
    stripe.scale.set(1,1.07,1.15);
  }
  return {g,wheels,helmet,steering};
}
