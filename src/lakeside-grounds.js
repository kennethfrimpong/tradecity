import { extensions,reserveOffset } from './city-roads.js';
import { buildRangeMarket } from './range-market.js';
import * as THREE from 'three';
import { courseTrees, groundAt, lakesideHoles, cartPoint, courseWings, rangeMarks } from './lakeside-golf-rules.js';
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

export function createDrivableCart(m){
  const green=new THREE.MeshStandardMaterial({color:'#235542',roughness:.36,metalness:.30});
  const vinyl=new THREE.MeshStandardMaterial({color:'#d6bf91',roughness:.72});
  const rubber=new THREE.MeshStandardMaterial({color:'#272a26',roughness:.94});
  const glass=new THREE.MeshStandardMaterial({color:'#c4e3da',roughness:.12,transparent:true,opacity:.26,depthWrite:false});
  const headMat=new THREE.MeshStandardMaterial({color:'#fff6da',emissive:'#ffe6a3',emissiveIntensity:.25,roughness:.3});
  const tailMat=new THREE.MeshStandardMaterial({color:'#a42424',emissive:'#5c0e0e',emissiveIntensity:.25,roughness:.4});
  const chrome=m.zinc;
  const group=new THREE.Group();
  const body=new THREE.Group();
  group.add(body);
  const add=(geo,mat,x,y,z,rx=0,ry=0,rz=0,parent=body)=>{
    const mesh=new THREE.Mesh(geo,mat);
    mesh.position.set(x,y,z);
    if(rx||ry||rz)mesh.rotation.set(rx,ry,rz);
    mesh.castShadow=mesh.receiveShadow=true;
    parent.add(mesh);
    return mesh;
  };
  const rod=(ax,ay,az,bx,by,bz,r,mat,parent=body)=>{
    const a=new THREE.Vector3(ax,ay,az),b=new THREE.Vector3(bx,by,bz);
    const len=a.distanceTo(b);
    const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,len,8),mat);
    mesh.position.copy(a).add(b).multiplyScalar(.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),b.sub(a).normalize());
    mesh.castShadow=true;
    parent.add(mesh);
    return mesh;
  };
  add(new THREE.BoxGeometry(1.17,.14,2.25),rubber,0,.36,0);
  add(new THREE.BoxGeometry(1.25,.32,.62),green,0,.53,.79);
  add(new THREE.BoxGeometry(1.27,.085,.64),green,0,.69,.81);
  add(new THREE.BoxGeometry(1.26,.095,.09),rubber,0,.38,1.13);
  add(new THREE.BoxGeometry(1.20,.32,.73),green,0,.51,-.59);
  add(new THREE.BoxGeometry(1.20,.13,.53),vinyl,0,.72,-.43);
  add(new THREE.BoxGeometry(1.18,.37,.15),vinyl,0,1.01,-.67);
  add(new THREE.BoxGeometry(1.40,.12,2.40),vinyl,0,1.76,-.01);
  add(new THREE.BoxGeometry(1.31,.085,2.26),m.cream,0,1.79,0);
  const wind=add(new THREE.BoxGeometry(1.12,.66,.023),glass,0,1.22,.58);
  wind.castShadow=false;
  for(const side of [-1,1]){
    rod(side*.56,.64,.70,side*.58,1.71,.45,.03,chrome);
    rod(side*.56,.65,-.83,side*.58,1.71,-.88,.03,chrome);
    add(new THREE.BoxGeometry(.25,.095,.027),headMat,side*.43,.58,1.115);
    add(new THREE.BoxGeometry(.12,.07,.04),tailMat,side*.55,.56,-.975);
  }
  rod(-.28,.44,.47,-.28,.89,.28,.027,chrome);
  const steerPivot=new THREE.Group();
  steerPivot.position.set(-.28,.90,.28);
  steerPivot.rotation.set(-.96,0,0);
  body.add(steerPivot);
  const wheelRim=new THREE.Mesh(new THREE.TorusGeometry(.15,.018,6,18),rubber);
  const wheelSpoke=new THREE.Mesh(new THREE.BoxGeometry(.27,.02,.02),chrome);
  steerPivot.add(wheelRim,wheelSpoke);
  // Twin golf bags strapped on the rear rack.
  for(const side of [-.32,.29]){
    add(new THREE.CylinderGeometry(.13,.11,.71,12),green,side,.77,-1.01);
    for(let i=0;i<3;i++){
      const top=1.25+i*.07,off=(i-1)*.05;
      rod(side+off,.98,-1.01,side+off+.04,top,-1.02,.011,chrome);
      add(new THREE.BoxGeometry(.10,.045,.055),chrome,side+off+.075,top,-1.02);
    }
  }
  const tireGeo=new THREE.CylinderGeometry(.255,.255,.18,18);
  tireGeo.rotateZ(Math.PI/2);
  const hubGeo=new THREE.CylinderGeometry(.134,.134,.025,12);
  hubGeo.rotateZ(Math.PI/2);
  const frontPivots=[],spinners=[];
  for(const dz of [-.75,.79]){
    for(const side of [-1,1]){
      const pivot=new THREE.Group();
      pivot.position.set(side*.58,.26,dz);
      group.add(pivot);
      const wheel=new THREE.Group();
      pivot.add(wheel);
      const tire=new THREE.Mesh(tireGeo,rubber);tire.castShadow=true;
      const hub=new THREE.Mesh(hubGeo,chrome);hub.position.x=side*.095;
      const lug=new THREE.Mesh(new THREE.BoxGeometry(.02,.18,.03),rubber);lug.position.x=side*.105;
      wheel.add(tire,hub,lug);
      spinners.push(wheel);
      if(dz>0)frontPivots.push(pivot);
    }
  }
  let rollAngle=0;
  return {
    group,
    roll(distance,steer,pitch=0,lean=0,braking=false,night=0){
      rollAngle+=distance/.255;
      for(const w of spinners)w.rotation.x=rollAngle;
      for(const p of frontPivots)p.rotation.y=-steer*.55;
      steerPivot.rotation.z=-steer*1.65;
      body.rotation.x=pitch;
      body.rotation.z=lean;
      headMat.emissiveIntensity=.25+night*1.2;
      tailMat.emissiveIntensity=braking?1.45:.25+night*.4;
    },
  };
}

export function waterAndRough(b,m,scene){
  const water=new THREE.MeshStandardMaterial({color:'#347378',roughness:.14,metalness:.32});
  const shore=new THREE.MeshStandardMaterial({color:'#8b9166',roughness:.92});
  const reed=m.darkGreen;
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
  for(const h of lakesideHoles)for(const hazard of h.hazards.filter(v=>v.kind==='water')){
    const x=h.origin[0]+h.direction*hazard.x,z=h.origin[1]+hazard.z;
    const rim=new THREE.RingGeometry(.96,1.08,72);
    rim.rotateX(-Math.PI/2);rim.scale(hazard.rx,1,hazard.rz);
    b.mesh(rim,shore,x,.328,z,{shadow:false});
    const pond=new THREE.CircleGeometry(1,72);
    pond.rotateX(-Math.PI/2);pond.scale(hazard.rx,.01,hazard.rz);
    if(scene){
      const time={value:0};
      water.onBeforeCompile=shader=>{
        shader.uniforms.pondTime=time;
        shader.vertexShader='varying vec2 pondXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npondXZ=position.xz;');
        shader.fragmentShader='uniform float pondTime; varying vec2 pondXZ;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          float ripple=sin(pondXZ.x*2.1+pondXZ.y*.8+pondTime*1.8);
          float crossWave=cos(pondXZ.y*3.7-pondXZ.x*.6+pondTime*1.1);
          normal=normalize(normal+vec3(ripple*.09,crossWave*.07,0.0));
          diffuseColor.rgb+=.055*pow(max(0.0,ripple*crossWave),5.0);
        `);
      };
      const surface=new THREE.Mesh(pond,water);surface.position.set(x,.344,z);
      if(!reducedMotion)surface.onBeforeRender=()=>{time.value=performance.now()*.001;};
      scene.add(surface);
    }else b.mesh(pond,water,x,.344,z,{shadow:false});
    for(let i=0;i<22;i++){
      const a=i*2.4,xx=x+Math.cos(a)*hazard.rx*.99,zz=z+Math.sin(a)*hazard.rz*.99;
      for(let j=0;j<4;j++)b.line([xx+.035*j,.31,zz],[xx+.06*j,.64+.13*Math.sin(i+j),zz+.07*Math.cos(j)],.014,reed,{shadow:false});
    }
  }
}

export function buildCourseWings(b,m,paintedSign){
  const blades=turfTexture();
  for(const {left,right,front,back} of courseWings){
    const map=blades.clone();
    map.repeat.set((right-left)*.6,(back-front)*.6);
    const grass=new THREE.MeshStandardMaterial({color:'#9fb96d',map,roughness:.95});
    b.floor((left+right)/2,(front+back)/2,right-left,back-front,.002,grass,.18);
  }
  // Surround the district with landscaped ground below the playable boundaries.
  // A continuous, softly eroded shoulder outside the playable land.
  // Its inner edge stays below every street, even at the larger south boundary.
  const hills=new THREE.PlaneGeometry(1060,1160,176,193);
  hills.rotateX(-Math.PI/2);
  const vertices=hills.attributes.position,colors=[];
  const shade=new THREE.Color();
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i),z=vertices.getZ(i)+176;
    // Grade a shallow cutting for each reserve. The road vanishes behind a
    // ridge well before its mesh ends, keeping the horizon continuous.
    let distance=Math.max(0,-x-181,x-179,z-444,-z-54);
    for(const [sx,sz,dx,dz,width] of extensions){
      const along=(x-sx)*dx+(z-sz)*dz, across=Math.abs((z-sz)*dx-(x-sx)*dz-reserveOffset(along));
      if(along>0)distance=Math.min(distance,Math.max(0,across-width/2-13,along-230));
    }
    const f=THREE.MathUtils.smoothstep(distance,0,83);
    const ridge=Math.sin(x*.047+Math.sin(z*.023))*Math.cos(z*.039)+.29*Math.sin(z*.096+x*.107)+.11*Math.sin(z*.24-x*.26);
    const seaCut=THREE.MathUtils.smoothstep(x,172,194)*(1-THREE.MathUtils.smoothstep(Math.abs(z-345),92,184));
    vertices.setY(i,THREE.MathUtils.lerp(-.18+f*(16+11*ridge)+Math.max(0,distance-110)*.057,-2.6,seaCut));
    const field=.5+.5*Math.sin(x*.092+Math.sin(z*.017))*Math.cos(z*.087);
    shade.setHSL(.218+.041*ridge,.38+.065*ridge,.134+.032*ridge+.065*field);
    colors.push(shade.r,shade.g,shade.b);
  }
  hills.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  hills.computeVertexNormals();
  blades.repeat.set(325,356);
  const horizon=new THREE.MeshStandardMaterial({vertexColors:true,map:blades,roughness:1});
  horizon.userData.circuitBackdrop=true;
  b.mesh(hills,horizon,0,0,176,{shadow:false});
  b.floor(-159,131.8,2.8,120,.035,m.paver[2],.08);
  b.floor(-78,183,161,3.1,.04,m.paver[1],.08);
  b.floor(-116,180,3.4,6,.035,m.paver[1],.08);
  b.floor(-26,86,3.15,9,.035,m.paver[2],.08);
  const brass=new THREE.MeshStandardMaterial({color:'#d7ac64',roughness:.55});
  const white=m.cream;
  for(const [i,d] of rangeMarks.entries()){
    const x=-25-d,z=84.25;
    const ring=new THREE.RingGeometry(2.65,3,48);ring.rotateX(-Math.PI/2);
    b.mesh(ring,i===1?brass:white,x,.025,80,{shadow:false});
    b.cylinder(x,.83,z,.028,.035,1.64,m.zinc);
    b.block(x,z,.07,.07,0,1.65);
    b.block(x+.09,z,.06,1.6,.13,.83,true);
    b.box(x+.31,1.46,z,.62,.29,.035,i===1?brass:m.red);
    const sign=paintedSign.wayfinding([d+' M'],320,140);
    b.mesh(new THREE.PlaneGeometry(1.6,.7),sign,x+.09,.48,z,{rotation:[0,Math.PI/2,0],shadow:false});
  }
  buildRangeMarket(b,m);
  b.floor(-25,80,2.3,4,.06,m.darkGreen,.08);
  for(const [x,z,title,line] of [[-28.65,88.6,'DRIVING RANGE','DAILY TARGET  /  RANGE MARKET'],[-118.7,180,'GALLERY WALK','CEDAR BEND · GREEN 3']]){
    b.box(x,.85,z,.12,1.7,.12,m.oak);b.block(x,z,.13,.14,0,1.7,true);
    b.block(x,z,2.4,.18,.91,1.67,true);
    const sign=paintedSign.wayfinding([title,line],620,196);
    b.mesh(new THREE.PlaneGeometry(2.4,.76),sign,x,1.29,z+.09);
    b.mesh(new THREE.PlaneGeometry(2.4,.76),sign,x,1.29,z-.09,{rotation:[0,Math.PI,0]});
  }
  for(const x of [-143,-129,-115,-98,-76,-53,-31,-10]){
    const z=185.4;
    // Slatted, cantilevered shade above the gallery. Posts stay behind the seats.
    if([-129,-98,-53,-10].includes(x)){
      for(const dx of [-1.68,1.68]){
        b.box(x+dx,1.22,z+.57,.13,2.44,.13,m.darkGreen);
        b.block(x+dx,z+.57,.13,.13,0,2.44,true);
        b.box(x+dx,2.4,z,.14,.15,1.84,m.oak);
        b.box(x+dx,.16,z+.57,.23,.32,.23,m.darkGreen);
      }
      for(let j=-4;j<=4;j++)b.box(x,2.525,z+j*.215,3.85,.09,.16,m.oak);
    }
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
