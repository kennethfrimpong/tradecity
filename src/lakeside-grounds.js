import * as THREE from 'three';
import { courseTrees, groundAt, lakesideHoles, parkedCarts, cartPoint, courseWings, rangeMarks } from './lakeside-golf-rules.js';
export {courseTrees,groundAt};
export {sideTrees} from './lakeside-golf-rules.js';

// A seamless close-up blade texture. The terrain vertices provide the broad mowing pattern.
export function turfTexture(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  let seed=5401;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  ctx.fillStyle='#bdbba9';ctx.fillRect(0,0,256,256);
  for(let i=0;i<28500;i++){
    const x=random()*256,y=random()*256,lean=random()*2.4-1.2,length=.5+3*random();
    ctx.strokeStyle=random()<.58?'rgba(68,76,43,.32)':'rgba(244,242,204,.54)';
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+lean,y-length);ctx.stroke();
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.repeat.set(101,55);map.anisotropy=4;
  return map;
}

export function cartTrack(b,m){
  const positions=[],uv=[],indices=[];
  for(let i=0;i<=320;i++){
    const point=cartPoint(i/320);
    for(const side of [-1,1]){
      const x=point.x+point.dz*side*1.03,z=point.z-point.dx*side*1.03;
      positions.push(x,groundAt(x,z)+.047,z);uv.push((side+1)/2,i*.52);
    }
    const k=i*2;
    if(i)indices.push(k-2,k,k-1,k,k+1,k-1);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
  const gravel=m.paver[2].clone();gravel.userData.uvScale=0;gravel.side=THREE.DoubleSide;gravel.color.set('#b4aa93');
  b.mesh(g,gravel,0,0,0,{shadow:false});
}

export function clubhouseFurniture(b,m){
  const x=-20,z=98.7,y=groundAt(x,z);
  const cream=m.cream,wood=m.oak,metal=m.darkGreen;
  b.floor(x,z,7.8,3.2,y+.11,m.paver[1],.19);
  for(const dx of [-3.5,3.5])for(const dz of [-1.38,1.38]){
    b.box(x+dx,y+1.47,z+dz,.16,2.74,.16,wood);

  }
  for(const dz of [-.94,.94])b.box(x,y+2.98,z+dz,8.55,.13,2.04,metal,{rotation:[dz<0?-.18:.18,0,0]});
  for(const dx of [-1.72,1.72]){
    const bx=x+dx,bz=z-.75;
    for(const offset of [-.19,0,.19])b.box(bx,y+.58,bz+offset,2.54,.07,.15,wood);
    b.box(bx,y+.90,bz-.25,2.54,.23,.07,wood);
    for(const leg of [-.96,.96])b.box(bx+leg,y+.36,bz,.12,.46,.39,metal);

  }
  // Bag racks at the starter's shelter, plus rakes laid on the grass beside bunkers.
  for(const [dx,color] of [[-.68,'#773f31'],[.04,'#284e53']]){
    const leather=new THREE.MeshStandardMaterial({color,roughness:.8});
    const bx=x+dx,bz=z+.95;
    b.cylinder(bx,y+.65,bz,.185,.145,1.03,leather,{},16);
    b.box(bx,y+.52,bz+.12,.27,.48,.22,leather);
    b.cylinder(bx,y+1.15,bz,.193,.193,.06,cream,{},16);
    for(let i=0;i<5;i++){
      const sx=bx+.09*Math.cos(i*2.4),sz=bz+.09*Math.sin(i*2.4),top=y+1.39+(i%3)*.085;
      b.line([sx,y+1.1,sz],[sx+.04,top,sz],.012,m.zinc);
      b.box(sx+.075,top,sz,.13,.055,.055,m.zinc);
    }
  }
  for(const hole of lakesideHoles)for(const sand of hole.hazards.filter(v=>v.kind==='sand')){
    const rx=hole.origin[0]+hole.direction*sand.x,rz=hole.origin[1]+sand.z+ (sand.z>0?-1:1)*(sand.rz+.6);
    const ry=groundAt(rx,rz);
    b.line([rx-.85,ry+.10,rz],[rx+.65,groundAt(rx+.65,rz+.23)+.1,rz+.23],.021,wood);
    b.box(rx-.85,ry+.07,rz,.07,.07,.48,metal);
    for(let i=-3;i<=3;i++)b.box(rx-.91,ry+.05,rz+i*.066,.14,.025,.018,metal);
  }
}

export function cartFleet(b,m,placements=parkedCarts){
  const green=new THREE.MeshStandardMaterial({color:'#235542',roughness:.38,metalness:.28});
  const vinyl=new THREE.MeshStandardMaterial({color:'#d6bf91',roughness:.72});
  const rubber=new THREE.MeshStandardMaterial({color:'#272a26',roughness:.94});
  const glass=new THREE.MeshStandardMaterial({color:'#c4e3da',roughness:.12,transparent:true,opacity:.23,depthWrite:false});
  const chrome=m.zinc;
  for(const [x,z] of placements){
    const y=groundAt(x,z);
    const box=(dx,dy,dz,w,h,d,mat)=>b.box(x+dx,y+dy,z+dz,w,h,d,mat);
    const rod=(ax,ay,az,bx,by,bz,r,mat)=>b.line([x+ax,y+ay,z+az],[x+bx,y+by,z+bz],r,mat);
    box(0,.36,0,1.17,.14,2.25,rubber);
    box(0,.53,.79,1.25,.32,.62,green);
    box(0,.69,.81,1.27,.085,.64,green);
    box(0,.38,1.13,1.26,.095,.09,rubber);
    box(0,.51,-.59,1.20,.32,.73,green);
    box(0,.72,-.43,1.20,.13,.53,vinyl);
    box(0,1.01,-.67,1.18,.37,.15,vinyl);
    box(0,1.76,-.01,1.40,.12,2.40,vinyl);
    box(0,1.79,0,1.31,.085,2.26,m.cream);
    box(0,1.22,.58,1.12,.66,.023,glass);
    for(const side of [-1,1]){
      rod(side*.56,.64,.70,side*.58,1.71,.45,.03,chrome);
      rod(side*.56,.65,-.83,side*.58,1.71,-.88,.03,chrome);
      box(side*.43,.58,1.115,.25,.095,.027,m.cream);
      box(side*.55,.56,-.975,.12,.07,.04,m.red);
      for(const dz of [-.75,.79]){
        const opts={rotation:[0,0,Math.PI/2]};
        b.cylinder(x+side*.58,y+.26,z+dz,.255,.255,.18,rubber,opts,18);
        b.cylinder(x+side*.68,y+.26,z+dz,.134,.134,.018,chrome,opts,12);
      }
    }
    rod(-.28,.44,.47,-.28,.89,.28,.027,chrome);
    b.mesh(new THREE.TorusGeometry(.15,.018,6,18),rubber,x-.28,y+.9,z+.28,{rotation:[-.96,0,0]});
    for(const side of [-.32,.29]){
      b.cylinder(x+side,y+.77,z-1.01,.13,.11,.71,green,{},12);
      for(let i=0;i<3;i++){
        const top=1.25+i*.07,off=(i-1)*.05;
        rod(side+off,.98,-1.01,side+off+.04,top,-1.02,.011,chrome);
        box(side+off+.075,top,-1.02,.10,.045,.055,chrome);
      }
    }
  }
}

export function waterAndRough(b,m){
  const water=new THREE.MeshStandardMaterial({color:'#407f79',roughness:.22,metalness:.26});
  const glint=new THREE.MeshStandardMaterial({color:'#92b4a1',roughness:.3});
  const reed=m.darkGreen;
  for(const h of lakesideHoles)for(const hazard of h.hazards.filter(v=>v.kind==='water')){
    const x=h.origin[0]+h.direction*hazard.x,z=h.origin[1]+hazard.z;
    const pond=new THREE.CircleGeometry(1,72);
    pond.rotateX(-Math.PI/2);pond.scale(hazard.rx,.01,hazard.rz);
    b.mesh(pond,water,x,.342,z,{shadow:false});
    for(let i=0;i<24;i++){
      const a=i*2.4,r=Math.sqrt((i+.5)/24)*.92;
      const xx=x+Math.cos(a)*r*hazard.rx,zz=z+Math.sin(a)*r*hazard.rz;
      b.ellipsoid(xx,.348,zz,.14+(i%4)*.12,.006,.032,glint,{shadow:false});
    }
    for(let i=0;i<18;i++){
      const a=i*2.4,xx=x+Math.cos(a)*hazard.rx*.99,zz=z+Math.sin(a)*hazard.rz*.99;
      for(let j=0;j<4;j++)b.line([xx+.035*j,.32,zz],[xx+.06*j,.62+.11*Math.sin(i+j),zz+.07*Math.cos(j)],.014,reed,{shadow:false});
    }
  }
}

export function buildCourseWings(b,m,paintedSign){
  const grass=new THREE.MeshStandardMaterial({color:'#758953',roughness:.95});
  for(const {left,right,front,back} of courseWings)b.floor((left+right)/2,(front+back)/2,right-left,back-front,.002,grass,.18);
  // Surround the district with landscaped ground below the playable boundaries.
  const landscape=new THREE.MeshStandardMaterial({color:'#70805a',roughness:1});
  b.box(-97,-1.35,147,470,.25,410,landscape,{shadow:false});
  b.floor(-159,131.8,2.8,120,.035,m.paver[2],.08);
  b.floor(-78,183,161,3.1,.04,m.paver[1],.08);
  b.floor(-116,180,3.4,6,.035,m.paver[1],.08);
  b.floor(-26,86,3.15,9,.035,m.paver[2],.08);
  const brass=new THREE.MeshStandardMaterial({color:'#d7ac64',roughness:.55});
  const white=m.cream;
  for(const [i,d] of rangeMarks.entries()){
    const x=-25-d,z=80;
    const ring=new THREE.RingGeometry(2.65,3,48);ring.rotateX(-Math.PI/2);
    b.mesh(ring,i===1?brass:white,x,.025,z,{shadow:false});
    b.cylinder(x,.83,z,.028,.035,1.64,m.zinc);
    b.box(x+.31,1.46,z,.62,.29,.035,i===1?brass:m.red);
    const sign=paintedSign.wayfinding([d+' M'],320,140);
    b.mesh(new THREE.PlaneGeometry(1.6,.7),sign,x+.09,.48,z,{rotation:[0,Math.PI/2,0],shadow:false});
  }
  b.floor(-25,80,2.3,4,.06,m.darkGreen,.08);
  for(const [x,z,title,line] of [[-23.7,84,'DRIVING RANGE','35 / 65 / 95 M'],[-118.7,180,'GALLERY WALK','CEDAR BEND · GREEN 3']]){
    b.box(x,.85,z,.12,1.7,.12,m.oak);b.block(x,z,.13,.14,0,1.7,true);
    const sign=paintedSign.wayfinding([title,line],620,196);
    b.mesh(new THREE.PlaneGeometry(2.4,.76),sign,x,1.29,z+.09);
    b.mesh(new THREE.PlaneGeometry(2.4,.76),sign,x,1.29,z-.09,{rotation:[0,Math.PI,0]});
  }
  for(const x of [-143,-129,-115,-98,-76,-53,-31,-10]){
    const z=185.4;
    for(const dx of [-1.14,1.14])b.box(x+dx,.21,z,.13,.42,.63,m.darkGreen);
    for(let i=-1;i<=1;i++)b.box(x,.48,z+i*.17,3,.08,.15,m.oak);
    b.box(x,.81,z+.29,3,.25,.09,m.oak);b.block(x,z,3,.61,0,.93,true);
    for(const dx of [-.85,0,.85])b.seat(x+dx,.018,z-.09,0,'Gallery bench');
  }
}

// A few thousand tapered blades in a single draw, confined to tree wells
// and pond banks. Roots stay fixed while the tips bend in the breeze.
export function roughBlades(scene){
  const positions=[],colors=[],flex=[],indices=[];
  let state=40171;
  const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  for(const [cx,cz] of courseTrees){
    for(let i=0;i<84;i++){
      const a=random()*Math.PI*2,r=.34+random()**.65*1.45;
      const x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r,y=groundAt(x,z);
      const width=.014+random()*.016,h=.09+random()*.17;
      const j=positions.length/3,c=Math.cos(a)*width,s=Math.sin(a)*width;
      positions.push(x-c,y,z-s,x+c,y,z+s,x+.06*Math.cos(a+.8),y+h,z+.06*Math.sin(a+.8));
      colors.push(.10,.16,.05,.10,.16,.05,.25,.32,.11);flex.push(0,0,1);indices.push(j,j+1,j+2);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setAttribute('flex',new THREE.Float32BufferAttribute(flex,1));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const material=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  const time={value:0};
  material.onBeforeCompile=shader=>{
    shader.uniforms.windTime=time;
    shader.vertexShader='attribute float flex; uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      transformed.x+=flex*.043*sin(windTime*1.7+position.x*.59+position.z*.35);
    `);
  };
  const mesh=new THREE.Mesh(geometry,material);mesh.receiveShadow=true;
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)mesh.onBeforeRender=()=>{time.value=performance.now()*.001;};
  scene.add(mesh);
}
