import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const { lerp, damp } = THREE.MathUtils;
const finish = (color, roughness = .72, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const gold = finish(0xc69547, .30, .64);
const dark = finish(0x28282e, .48);

function part(parent, geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x,y,z);
  parent.add(mesh);
  return mesh;
}

function round(parent, material, x,y,z,w,h,d,r=.016) {
  return part(parent,new RoundedBoxGeometry(w,h,d,2,r),material,x,y,z);
}

function bar(parent, material, start, end, radius) {
  const a = new THREE.Vector3(...start), b = new THREE.Vector3(...end), delta = b.clone().sub(a);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,delta.length(),8),material);
  mesh.position.copy(a).lerp(b,.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());
  parent.add(mesh);
}

function strap(parent, material, points, radius) {
  const curve = new THREE.CatmullRomCurve3(points.map(point=>new THREE.Vector3(...point)));
  part(parent,new THREE.TubeGeometry(curve,12,radius,6,false),material,0,0,0);
}

// The fittings are measured against the undeformed body. Using the idle
// animation's current head transform here makes a different fit each spawn.
export function fitStreetProp(body, bone, prop) {
  const source=body.getObjectByName('Body'),joint=body.getObjectByName(bone);
  const index=source.skeleton?.bones.indexOf(joint)??-1;
  if(index<0){body.add(prop);joint.attach(prop);return;}
  const local=source.skeleton.boneInverses[index].clone().multiply(source.bindMatrix);
  prop.applyMatrix4(local);
  joint.add(prop);
}

function batchPramParts(parent) {
  const materials=new Map();
  for(const mesh of parent.children) {
    if(!mesh.isMesh)continue;
    if(!materials.has(mesh.material))materials.set(mesh.material,[]);
    materials.get(mesh.material).push(mesh);
  }
  for(const [material,meshes] of materials){
    if(meshes.length<2)continue;
    const parts=meshes.map(mesh=>{
      mesh.updateMatrix();
      const geo=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
      return geo.applyMatrix4(mesh.matrix);
    });
    parent.add(new THREE.Mesh(mergeGeometries(parts),material));
    for(const mesh of meshes){mesh.removeFromParent();mesh.geometry.dispose();}
    for(const geo of parts)geo.dispose();
  }
}

export function streetAccessories(body, accessories) {
  const skin = body.getObjectByName('Body').geometry;
  if (!skin.boundingBox) skin.computeBoundingBox();
  const top = skin.boundingBox.max.y;
  if (accessories.includes('earrings') || accessories.includes('glasses')) {
    const face = new THREE.Group(), pos = skin.getAttribute('position');
    let front = -.1, side = .057, temple = 0;
    const line = top-.117;
    for (let i=0; i<pos.count; i++) {
      if (Math.abs(pos.getY(i)-line)>.023) continue;
      const x=Math.abs(pos.getX(i)), z=pos.getZ(i);
      if (x<.050) front=Math.max(front,z);
      if (x>side){side=x;temple=z;}
    }
    if (accessories.includes('earrings')) {
      for (const sign of [-1,1]) {
        part(face,new THREE.SphereGeometry(.008,8,6),gold,sign*(side-.008),line-.029,temple+.009);
        const hoop=part(face,new THREE.TorusGeometry(.014,.0028,7,22),gold,sign*(side-.006),line-.045,temple+.010);
        hoop.rotation.y=sign*.34;
      }
    }
    if (accessories.includes('glasses')) {
      const lens=finish(0x859ea4,.19,0),frame=finish(0x352519,.38);
      lens.transparent=true;lens.opacity=.16;lens.depthWrite=false;
      for (const sign of [-1,1]) {
        const rim=part(face,new THREE.TorusGeometry(.026,.003,7,28),frame,sign*.035,line,front+.002);
        rim.scale.set(1.11,.78,1);
        part(face,new THREE.CircleGeometry(.027,24),lens,sign*.035,line,front+.002).scale.set(1.05,.76,1);
        bar(face,frame,[sign*.064,line+.007,front+.006],[sign*(side+.002),line+.001,temple-.016],.0035);
      }
      bar(face,frame,[-.008,line+.004,front+.006],[.008,line+.004,front+.006],.004);
    }
    fitStreetProp(body,'Head',face);
  }

  if (accessories.includes('satchel')) {
    const bag = new THREE.Group(), leather=finish(0x97532e,.65), trim=finish(0x533328,.78);
    const hip=top-.725, shoulder=top-.267;
    round(bag,leather,-.187,hip,-.003,.166,.208,.085,.026);
    round(bag,trim,-.187,hip+.055,.040,.155,.070,.017);
    round(bag,gold,-.187,hip+.031,.054,.033,.024,.009,.004);
    strap(bag,trim,[[.122,shoulder,-.042],[.113,shoulder+.018,.037],[.087,shoulder-.056,.132],[.018,shoulder-.162,.167],[-.084,hip+.178,.155],[-.145,hip+.126,.098],[-.184,hip+.10,.039]],.013);
    strap(bag,trim,[[.122,shoulder,-.042],[.093,shoulder-.13,-.104],[-.081,hip+.161,-.091],[-.184,hip+.090,-.041]],.012);
    fitStreetProp(body,'Spine1',bag);
  }

  if (accessories.includes('backpack')) {
    const pack=new THREE.Group(), canvas=finish(0x474c6b,.92), pocket=finish(0x777592,.88);
    const height=top-.548, shoulder=top-.258;
    round(pack,canvas,0,height,-.112,.294,.374,.174,.063);
    round(pack,pocket,0,height-.076,-.201,.241,.148,.045,.023);
    bar(pack,dark,[-.103,height-.040,-.228],[.103,height-.040,-.228],.0038);
    for(const x of [-.111,.111]) strap(pack,canvas,[[x,height+.112,-.15],[x,shoulder,.016],[x,height+.182,.126],[x,height+.080,.153],[x,height-.050,.147],[x*1.22,height-.121,.066],[x,height-.135,-.075]],.018);
    fitStreetProp(body,'Spine1',pack);
  }
}

export function handGrip(person, side='Right') {
  const wrist=person.body.getObjectByName(side+'Hand');
  const fingers=person.body.getObjectByName(side+'HandFinger1');
  const finger = new THREE.Vector3();
  return target=>wrist.getWorldPosition(target).lerp(fingers.getWorldPosition(finger),.68);
}

// Grip at the origin. The pouch hangs below it and the top stays open while packing.
export function shoppingBag(kind='rubber') {
  const plastic=kind==='rubber', canvas=kind==='tote';
  const material=finish(plastic?0x262a2b:canvas?0xd9bf8f:0xaf743e,plastic?.32:.93);
  material.side=THREE.DoubleSide;
  const group=new THREE.Group();
  const rings=7, sides=24, xyz=[], full=[], uv=[], indices=[];
  for(let ring=0;ring<=rings;ring++) {
    const t=ring/rings, lower=1-t;
    const y=-.084-.292*lower;
    for(let index=0;index<=sides;index++) {
      const a=index/sides*Math.PI*2;
      const fold=plastic?1+(Math.sin(a*7+ring*.86)+Math.cos(a*11-ring))*.105:1+.018*Math.sin(a*7);
      const edge=plastic?.78:canvas?.44:.33;
      const width = ring === 0 ? .018 : (.130+.013*Math.sin(t*Math.PI))*fold;
      const depth = ring === 0 ? .018 : (.064+.008*Math.sin(t*Math.PI))*fold;
      const x=Math.sign(Math.cos(a))*Math.pow(Math.abs(Math.cos(a)),edge)*width;
      const z=Math.sign(Math.sin(a))*Math.pow(Math.abs(Math.sin(a)),edge)*depth;
      xyz.push(x*(.82+.18*t),y,z*(.26+.74*t));
      full.push(x*(1+.22*Math.sin(t*Math.PI)),y-.024*lower,z*(1+.49*Math.sin(t*Math.PI)));
      uv.push(index/sides,t);
      if(ring&&index){const k=ring*(sides+1)+index;indices.push(k-sides-2,k-1,k-sides-1,k-sides-1,k-1,k);}
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  geometry.morphAttributes.position=[new THREE.Float32BufferAttribute(full,3)];
  const pouch=part(group,geometry,material,0,0,0);
  const handles=[-1,1].map(sign=>{
    const loop=new THREE.Group();
    strap(loop,material,[[-.092,-.084,0],[-.051,-.018,0],[0,.015,0],[.051,-.018,0],[.092,-.084,0]],plastic?.009:.013);
    group.add(loop);
    return {loop,sign};
  });
  if(canvas){
    const seam=finish(0x435f67,.94);
    for(const z of [-.055,.055]) round(group,seam,0,-.126,z,.235,.028,.009,.002);
  }
  let swing=0, lastX=0,lastZ=0, carried=false;
  function shape(open,fill){
    pouch.scale.z=lerp(.61,1,Math.max(open,fill*.74));
    pouch.morphTargetInfluences[0]=fill;
    for(const {loop,sign} of handles){loop.position.z=sign*lerp(.013,.064,open);loop.rotation.x=sign*open*.31;}
  }
  shape(1,0);
  return {group,shape,
    rest(x,y,z,yaw=0){group.position.set(x,y,z);group.rotation.set(0,yaw,0);carried=false;swing=0;},
    carry(point,yaw,dt){
      const stride=carried?((point.x-lastX)*Math.sin(yaw)+(point.z-lastZ)*Math.cos(yaw))/Math.max(.01,dt):0;
      swing=damp(swing,THREE.MathUtils.clamp(stride*.19,-.25,.25),9,dt);
      group.position.copy(point);group.rotation.set(swing,yaw,-swing*.24);
      lastX=point.x;lastZ=point.z;carried=true;
    },
  };
}

export function babyPram() {
  const group=new THREE.Group();
  const metal=finish(0x777c81,.41,.54), rubber=finish(0x212226,.96), fabric=finish(0x304b65,.89);
  const lining=finish(0x9babb2,.92), blanket=finish(0xcb9c50,.97), skin=finish(0xa96e4c,.72);
  const wheels=[];
  const body=new THREE.Group();group.add(body);
  for(const side of [-1,1]){
    const x=side*.263;
    bar(group,metal,[x,.14,-.75],[x,.92,-.58],.014);
    bar(group,metal,[x,.15,-.76],[x*.82,.48,-1.26],.014);
    bar(group,metal,[x,.74,-.70],[x*.82,.16,-1.29],.013);
    bar(group,metal,[x,.92,-.58],[side*.195,1.018,-.437],.014);
    for(const [z,radius,width] of [[-.765,.145,.049],[-1.287,.092,.043]]){
      const mount=new THREE.Group();mount.position.set(x*(radius<.1?.82:1),radius+.004,z);group.add(mount);
      const wheel=new THREE.Group();mount.add(wheel);
      part(wheel,new THREE.CylinderGeometry(radius,radius,width,18).rotateZ(Math.PI/2),rubber,0,0,0);
      part(wheel,new THREE.CylinderGeometry(radius*.75,radius*.75,.013,16).rotateZ(Math.PI/2),metal,side*(width/2+.002),0,0);
      part(wheel,new THREE.CylinderGeometry(radius*.18,radius*.18,.022,10).rotateZ(Math.PI/2),dark,side*(width/2+.009),0,0);
      for(let i=0;i<5;i++){
        const angle=i*Math.PI*2/5;
        part(wheel,new THREE.SphereGeometry(radius*.093,6,5),rubber,side*(width/2+.008),Math.cos(angle)*radius*.48,Math.sin(angle)*radius*.48);
      }
      wheels.push({mount,wheel,radius});
      batchPramParts(wheel);
    }
  }
  bar(group,dark,[-.214,1.018,-.437],[.214,1.018,-.437],.024);
  round(group,lining,0,.315,-1.028,.36,.13,.46,.04);
  round(body,fabric,0,.605,-1.011,.469,.228,.596,.081);
  round(body,lining,0,.715,-1.04,.399,.071,.504,.032);
  for(const side of [-1,1]) round(body,fabric,side*.201,.752,-1.04,.056,.122,.522,.029);
  const hood=part(body,new THREE.SphereGeometry(1,20,11,0,Math.PI,0,Math.PI/2),fabric,0,.755,-.876);
  hood.scale.set(.238,.321,.269);
  fabric.side=THREE.DoubleSide;
  const swaddle=part(body,new THREE.SphereGeometry(1,14,10),blanket,0,.798,-1.104);
  swaddle.scale.set(.103,.068,.148);
  const head=part(body,new THREE.SphereGeometry(1,14,10),skin,0,.837,-.963);
  head.scale.set(.065,.062,.065);
  const cap=part(body,new THREE.SphereGeometry(1,14,8,0,Math.PI*2,0,1.42),lining,0,.855,-.944);
  cap.scale.set(.066,.049,.066);cap.rotation.x=.47;
  for (const x of [-.023,.023]) {
    const eye=part(body,new THREE.SphereGeometry(.007,7,5),dark,x,.868,-1.009);
    eye.scale.set(1,.35,.65);
  }
  part(body,new THREE.SphereGeometry(.011,8,6),skin,0,.872,-1.017);
  batchPramParts(body);
  batchPramParts(group);
  return {group,
    roll(distance,yawRate,time){
      for(const {mount,wheel,radius} of wheels){
        wheel.rotation.x-=distance/radius;
        if(radius<.10)mount.rotation.y=THREE.MathUtils.clamp(yawRate*.32,-.49,.49);
      }
      body.position.y=.003*Math.sin(time*3.4)+Math.min(distance,.022)*Math.sin(time*16)*.19;
    },
  };
}
