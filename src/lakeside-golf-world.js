import * as THREE from 'three';
import { courseFences, courseObjects, golfHeight, golfLocalPoint, golfSurface, golfWorldPoint, lakesideBounds, lakesideEntrance, lakesideHoles, lakesidePath } from './lakeside-golf-rules.js';

import { buildCourseWings, cartTrack, clubhouseFurniture, cartFleet, waterAndRough, turfTexture } from './lakeside-grounds.js';

const colors={tee:'#839e69',rough:'#657947',fairway:'#819b60',green:'#a8b877',sand:'#dfc48e',water:'#397990',out:'#566b42'};
const material=color=>new THREE.MeshStandardMaterial({color,roughness:.89});
const flat={shadow:false};

export function buildLakesideGolf(b, materials, paintedSign) {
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
  b.terrain(terrain,new THREE.MeshStandardMaterial({map:turf,bumpMap:turf,bumpScale:.018,vertexColors:true,roughness:.91}));
  buildCourseWings(b,materials,paintedSign);
  cartTrack(b,materials);clubhouseFurniture(b,materials);cartFleet(b,materials);waterAndRough(b,materials);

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

  for(const [index,hole] of lakesideHoles.entries()){
    const [cx,cz]=golfWorldPoint(hole,...hole.cup);
    const cupY=golfHeight(hole,...hole.cup);
    b.cylinder(cx,cupY+.019,cz,.48,.48,.012,dark,flat,24);
    b.cylinder(cx,cupY+.99,cz,.021,.028,1.98,pale,flat,8);
    const flag=new THREE.BufferGeometry();
    flag.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,0,-.47,0,0,-.24,.73],3));
    flag.computeVertexNormals();
    b.mesh(flag,flagColors[index],cx,cupY+1.99,cz,flat);
    for(const side of [-1,1]){
      const [x,z]=golfWorldPoint(hole,hole.tee[0]-.45,side*1.65);
      b.ellipsoid(x,golfHeight(hole,hole.tee[0]-.45,side*1.65)+.10,z,.18,.105,.17,flagColors[index],flat);
    }
    const [tx,tz]=golfWorldPoint(hole,hole.tee[0]-1,-3.4);
    const signY=golfHeight(hole,hole.tee[0]-1,-3.4);
    const sign=paintedSign.wayfinding([String(index+1)+' · '+hole.name.toUpperCase(),'PAR '+hole.par+' · '+(hole.length-15)+' M'],650,196);
    b.box(tx,signY+.55,tz,.10,1.1,.10,wood);
    b.mesh(new THREE.PlaneGeometry(1.45,.44),sign,tx,signY+1.06,tz+.06,flat);
  }
  for(const o of courseObjects)b.block(o.x,o.z,o.w,o.d,o.bottom,o.top,true);
  const [entranceX,entranceZ]=lakesideEntrance;
  const clubSign=paintedSign.wayfinding(['LAKESIDE GOLF','TEE 1  ·  CLUBHOUSE'],900,225);
  for(const z of [entranceZ-3.2,entranceZ-1.3])b.box(entranceX+3,1.06,z,.18,2.12,.18,wood);
  b.mesh(new THREE.PlaneGeometry(2.8,.70),clubSign,entranceX+3,1.99,entranceZ-2.25,{rotation:[0,Math.PI/2,0],shadow:false});
}
