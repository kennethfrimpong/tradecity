import * as THREE from 'three';
import { courseFences, courseObjects, golfHeight, golfLocalPoint, golfSurface, golfWorldPoint, lakesideBounds, lakesideEntrance, lakesideHoles, lakesidePath } from './lakeside-golf-rules.js';

import { buildCourseWings, cartTrack, clubhouseFurniture, waterAndRough, turfTexture } from './lakeside-grounds.js';

const colors={tee:'#839e69',rough:'#657947',fairway:'#819b60',green:'#a8b877',sand:'#dfc48e',water:'#397990',out:'#566b42'};
const material=color=>new THREE.MeshStandardMaterial({color,roughness:.89});
const flat={shadow:false};

export function buildLakesideGolf(b, materials, paintedSign, scene) {
  const {left,right,front,back}=lakesideBounds;
  const width=right-left, depth=back-front;
  const terrain=new THREE.PlaneGeometry(width,depth,width*2,depth*2);
  terrain.rotateX(-Math.PI/2);
  terrain.translate((left+right)/2,0,(front+back)/2);
  const vertices=terrain.attributes.position, tint=[];
  const color=new THREE.Color(),edge=new THREE.Color();
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i),z=vertices.getZ(i);
    const hole=lakesideHoles.find(h=>Math.abs(h.origin[1]-z)<14);
    const local=hole&&golfLocalPoint(hole,x,z);
    const surface=hole?golfSurface(hole,...local):'out';
    const height=hole?golfHeight(hole,...local):0;
    vertices.setY(i,height);
    const stripe=local&&surface==='fairway'?.115*Math.tanh(3*Math.sin((local[0]*.85+local[1]*.4)*Math.PI/4.4)):0;
    const grain=Math.sin(x*6.87+z*2.19)*.014+Math.sin(x*.73-z*.81)*.028;
    color.set(colors[surface]);
    if(hole&&local){
      const [lx,lz]=local;
      const edgeDistance=Math.hypot((lx-hole.cup[0])/10,(lz-hole.cup[1])/7);
      if(edgeDistance>=1&&edgeDistance<1.16)color.lerp(edge.set('#95a96e'),1-THREE.MathUtils.smoothstep(edgeDistance,1.06,1.16));
      for(const hazard of hole.hazards){
        const d=Math.hypot((lx-hazard.x)/hazard.rx,(lz-hazard.z)/hazard.rz);
        if(d<1||d>1.12)continue;
        color.lerp(edge.set(colors[hazard.kind]),1-THREE.MathUtils.smoothstep(d,1,1.12));
      }
    }
    color.multiplyScalar(1+stripe+grain);
    tint.push(color.r,color.g,color.b);
  }
  terrain.setAttribute('color',new THREE.Float32BufferAttribute(tint,3));
  terrain.computeVertexNormals();
  const turf=turfTexture();
  const grass=new THREE.MeshStandardMaterial({map:turf,bumpMap:turf,bumpScale:.018,vertexColors:true,roughness:.91});
  const cups=lakesideHoles.map(h=>new THREE.Vector2(...golfWorldPoint(h,...h.cup)));
  grass.onBeforeCompile=shader=>{
    shader.uniforms.golfCups={value:cups};
    shader.vertexShader='varying vec2 cupPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncupPosition=position.xz;');
    shader.fragmentShader='uniform vec2 golfCups[3]; varying vec2 cupPosition;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>','#include <alphatest_fragment>\nfor(int i=0;i<3;i++){if(distance(cupPosition,golfCups[i])<0.054)discard;}');
  };
  b.terrain(terrain,grass);
  buildCourseWings(b,materials,paintedSign);
  cartTrack(b,materials);clubhouseFurniture(b,materials);waterAndRough(b,materials,scene);

  const wood=material('#674b36'), dark=material('#2c4934'), pale=material('#e4dfc5');
  const flagColors=['#f0c765','#df7053','#e7e1cb'].map(color=>{
    const flag=material(color);flag.side=THREE.DoubleSide;return flag;
  });
  const path=materials.paver[3].clone();
  path.color.set('#bdaf8a');
  const connector=lakesidePath;
  b.floor((connector.left+connector.right)/2,(connector.front+connector.back)/2,
    connector.right-connector.left,connector.back-connector.front,.01,path,.12);
  for(const [x,z,w,d] of courseFences){
    const alongX=w>d,length=Math.max(w,d);
    for(const y of [.35,.73]) b.box(x,y,z,alongX?length:.1,.1,alongX?.1:length,wood,flat);
    for(let d=-length/2+.15;d<length/2;d+=3.2)b.box(x+(alongX?d:0),.48,z+(alongX?0:d),.14,.96,.14,wood,flat);
  }

  const flags=[];
  for(const [index,hole] of lakesideHoles.entries()){
    const [cx,cz]=golfWorldPoint(hole,...hole.cup);
    const cupY=golfHeight(hole,...hole.cup);
    b.cylinder(cx,cupY-.13,cz,.054,.054,.012,new THREE.MeshStandardMaterial({color:'#181a15',roughness:.95}),flat,20);
    const rim=new THREE.RingGeometry(.054,.064,24);rim.rotateX(-Math.PI/2);
    b.mesh(rim,pale,cx,cupY+.007,cz,flat);
    const sleeve=new THREE.CylinderGeometry(.054,.054,.13,24,1,true);
    const liner=material('#928e78');liner.side=THREE.BackSide;
    b.mesh(sleeve,liner,cx,cupY-.063,cz,flat);
    b.block(cx,cz,.025,.025,cupY,cupY+1.98);
    b.cylinder(cx,cupY+.99,cz,.009,.011,1.98,pale,flat,8);
    const flagGeo=new THREE.PlaneGeometry(.76,.44,8,2);
    flagGeo.translate(.38,-.22,0);
    const pos=flagGeo.attributes.position;
    for(let i=0;i<pos.count;i++){
      const fx=pos.getX(i);
      pos.setY(i,pos.getY(i)*(1-.36*(fx/.76)));
    }
    flagGeo.computeVertexNormals();
    if(scene){
      const flag=new THREE.Mesh(flagGeo,flagColors[index]);
      flag.position.set(cx,cupY+1.99,cz);
      scene.add(flag);
      flags.push({mesh:flag,base:flagGeo.attributes.position.array.slice(),phase:index*1.7});
    }else{
      b.mesh(flagGeo,flagColors[index],cx,cupY+1.99,cz,flat);
    }
    for(const side of [-1,1]){
      const [x,z]=golfWorldPoint(hole,hole.tee[0]-.45,side*1.65);
      const ty=golfHeight(hole,hole.tee[0]-.45,side*1.65);
      b.cylinder(x,ty+.035,z,.016,.016,.07,wood,flat,8);
      b.ellipsoid(x,ty+.085,z,.075,.075,.075,flagColors[index],flat);
    }
    for(const dist of [50,100]){
      if(hole.length-dist<22)continue;
      const [mx,mz]=golfWorldPoint(hole,hole.length-8-dist,8.4);
      const my=golfHeight(hole,hole.length-8-dist,8.4);
      b.cylinder(mx,my+.16,mz,.03,.035,.32,dist===100?pale:wood,flat,8);
      b.cylinder(mx,my+.31,mz,.033,.033,.04,dist===100?flagColors[1]:pale,flat,8);
    }
    const [tx,tz]=golfWorldPoint(hole,hole.tee[0]-1,-3.4);
    const signY=golfHeight(hole,hole.tee[0]-1,-3.4);
    const sign=paintedSign.wayfinding([String(index+1)+' · '+hole.name.toUpperCase(),'PAR '+hole.par+' · '+(hole.length-15)+' M'],650,196);
    b.box(tx,signY+.55,tz,.10,1.1,.10,wood);
    b.mesh(new THREE.PlaneGeometry(1.45,.44),sign,tx,signY+1.06,tz+.06,flat);
  }
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let windAngle=0,windSpeed=2.2;
  for(const f of flags){
    f.mesh.onBeforeRender=()=>{
      f.mesh.rotation.y=windAngle;
      if(reducedMotion)return;
      const t=performance.now()*.0042*(.7+windSpeed*.18);
      const attr=f.mesh.geometry.attributes.position;
      for(let i=0;i<attr.count;i++){
        const bx=f.base[i*3],by=f.base[i*3+1];
        const amp=.055*(bx/.76)*(.65+windSpeed*.14);
        attr.setZ(i,Math.sin(t-bx*5.5+f.phase+by*1.4)*amp);
      }
      attr.needsUpdate=true;
    };
  }
  for(const o of courseObjects)b.block(o.x,o.z,o.w,o.d,o.bottom,o.top,true);
  const [entranceX,entranceZ]=lakesideEntrance;
  const clubSign=paintedSign.wayfinding(['LAKESIDE GOLF','TEE 1  ·  CLUBHOUSE'],900,225);
  for(const z of [entranceZ-5.6,entranceZ-3.7])b.box(entranceX+7.6,1.06,z,.18,2.12,.18,wood);
  b.block(entranceX+7.6,entranceZ-4.65,.10,2.8,1.64,2.34,true);
  b.mesh(new THREE.PlaneGeometry(2.8,.70),clubSign,entranceX+7.6,1.99,entranceZ-4.65,{rotation:[0,Math.PI/2,0],shadow:false});
  return {setWind(wind){if(wind){windAngle=-wind.angle*Math.PI/180;windSpeed=wind.speed;}}};
}
