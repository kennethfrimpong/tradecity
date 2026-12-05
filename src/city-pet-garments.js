// Clothes cut from the animal's own skin. A garment is the body surface inside a smooth region
// (above the waist, below the neckline, away from the arms and tail), lifted a few millimetres
// along the surface normal and skinned with the body's own bone weights, so it bends exactly
// with the body and can't drift off the shoulders or let an arm pass through it. Cut edges are
// clipped along the region boundary, so hems and armholes are smooth curves instead of
// stair-stepped triangles. Skirts hang from the waist and are simulated: they lag, swing and
// are pushed aside by the legs, tail and hands instead of intersecting them.
import * as THREE from 'three';

const TAU=Math.PI*2;
const {clamp,lerp,smoothstep}=THREE.MathUtils;

// Skeleton layout from rigPetModel: 0 hips, 1 spine, 2 neck, 3 head, 4 jaw, 5–6 ears, 7 tail,
// 8–13 arms (upper, lower, paw for each side), 14–19 legs.
export const BONE={hips:0,spine:1,neck:2,head:3,jaw:4,tail:7,arms:[8,9,10,11,12,13],legs:[14,15,16,17,18,19],ears:[5,6]};
const lanes=['X','Y','Z','W'];

// Per-vertex facts a garment region can be written in terms of: height as a share of the
// pelvis-to-head span, which way the surface faces, and how much each body part owns it.
export function bodyFacts(mesh,frame) {
  const g=mesh.geometry,attributes=['position','normal','skinIndex','skinWeight'].map(name=>g.getAttribute(name));
  return Array.from({length:attributes[0].count},(_,i)=>factsAt(i,...attributes,frame));
}

export function factsAt(i,P,N,J,W,{pelvisY,headY,centerX=0,centerZ=0}) {
  let torso=0,arm=0,leg=0,tail=0,head=0,ear=0,foot=0;
  for(const lane of lanes){
    const bone=J['get'+lane](i),weight=W['get'+lane](i);
    if(bone===16||bone===19)foot+=weight;
    if(bone<=BONE.neck)torso+=weight;
    else if(bone===BONE.head||bone===BONE.jaw)head+=weight;
    else if(bone===5||bone===6)ear+=weight;
    else if(bone===BONE.tail)tail+=weight;
    else if(bone>=8&&bone<=13)arm+=weight;
    else if(bone>=14)leg+=weight;
  }
  const x=P.getX(i),y=P.getY(i),z=P.getZ(i);
  const nx=N.getX(i),nz=N.getZ(i),flat=Math.hypot(nx,nz)||1;
  return {x,y,z,level:(y-pelvisY)/(headY-pelvisY),theta:Math.atan2(x-centerX,z-centerZ),
    front:(nz/flat+1)*.5,torso,arm,leg,tail,head,ear,foot};
}

function mergeWeights(a,b,t) {
  const sum=new Map();
  for(const [bone,weight] of a)sum.set(bone,(sum.get(bone)||0)+weight*(1-t));
  for(const [bone,weight] of b)sum.set(bone,(sum.get(bone)||0)+weight*t);
  const ranked=[...sum].sort((p,q)=>q[1]-p[1]).slice(0,4);
  const total=ranked.reduce((s,[,w])=>s+w,0)||1;
  while(ranked.length<4)ranked.push([0,0]);
  return ranked.map(([bone,weight])=>[bone,weight/total]);
}

// The garment surface: body triangles where region(facts) ≥ 0, clipped along region = 0.
export function conformSurface(body,facts,region,{offset=.01,uvScale=[2,2.6],centerX=0,centerZ=0,fullIndex,binding=region}={}) {
  const g=body.geometry,P=g.getAttribute('position'),N=g.getAttribute('normal');
  const J=g.getAttribute('skinIndex'),W=g.getAttribute('skinWeight');
  const index=fullIndex??g.index;
  // value decides what is cloth; trim decides where the contrasting binding is drawn, so hidden
  // cuts (where the arm meets the body) can stay plain.
  const value=new Float32Array(P.count),trim=new Float32Array(P.count);
  for(let i=0;i<P.count;i++){value[i]=region(facts[i]);trim[i]=binding(facts[i]);}
  const vertex=i=>({
    p:new THREE.Vector3().fromBufferAttribute(P,i),n:new THREE.Vector3().fromBufferAttribute(N,i),
    w:lanes.map(lane=>[J['get'+lane](i),W['get'+lane](i)]),f:value[i],trim:trim[i],
  });
  const cache=new Map(),cut=new Map();
  const at=i=>{if(!cache.has(i))cache.set(i,vertex(i));return cache.get(i);};
  const edge=(a,b)=>{
    const key=a<b?a+':'+b:b+':'+a;
    if(!cut.has(key)){
      const A=at(a),B=at(b),t=A.f/(A.f-B.f);
      cut.set(key,{p:A.p.clone().lerp(B.p,t),n:A.n.clone().lerp(B.n,t).normalize(),w:mergeWeights(A.w,B.w,t),f:0,trim:lerp(A.trim,B.trim,t)});
    }
    return cut.get(key);
  };
  const triangles=[],boundary=[];
  const count=index?index.count:P.count;
  for(let k=0;k<count;k+=3){
    const ids=[0,1,2].map(j=>index?index.getX(k+j):k+j);
    const inside=ids.map(i=>value[i]>=0);
    const n=inside.filter(Boolean).length;
    if(!n)continue;
    if(n===3){triangles.push(ids.map(at));continue;}
    // Rotate so the lone vertex (inside when n=1, outside when n=2) comes first; winding is kept.
    let r=0;
    while(inside[r]!==(n===1))r++;
    const [a,b,c]=[ids[r],ids[(r+1)%3],ids[(r+2)%3]];
    if(n===1){const ab=edge(a,b),ac=edge(a,c);triangles.push([at(a),ab,ac]);boundary.push([ab,ac]);}
    else{
      const ab=edge(a,b),ca=edge(c,a);
      triangles.push([ab,at(b),at(c)],[ab,at(c),ca]);
      boundary.push([ab,ca]);
    }
  }
  const position=new Float32Array(triangles.length*9),normal=new Float32Array(triangles.length*9);
  const uv=new Float32Array(triangles.length*6),edgeBand=new Float32Array(triangles.length*3);
  const skinIndex=new Uint16Array(triangles.length*12),skinWeight=new Float32Array(triangles.length*12);
  const [repeatU,repeatV]=uvScale;
  triangles.forEach((tri,t)=>{
    const us=tri.map(v=>(Math.atan2(v.p.x-centerX,v.p.z-centerZ)/TAU+.5)*repeatU);
    // A triangle straddling the back seam takes the near copy of the repeat.
    const high=Math.max(...us);
    tri.forEach((v,j)=>{
      const o=t*3+j;
      position.set([v.p.x+v.n.x*offset,v.p.y+v.n.y*offset,v.p.z+v.n.z*offset],o*3);
      normal.set([v.n.x,v.n.y,v.n.z],o*3);
      uv.set([high-us[j]>repeatU*.5?us[j]+repeatU:us[j],v.p.y*repeatV],o*2);
      edgeBand[o]=v.trim;
      v.w.forEach(([bone,weight],lane)=>{skinIndex[o*4+lane]=bone;skinWeight[o*4+lane]=weight;});
    });
  });
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(position,3));
  geometry.setAttribute('normal',new THREE.BufferAttribute(normal,3));
  geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  geometry.setAttribute('garmentEdge',new THREE.BufferAttribute(edgeBand,1));
  geometry.setAttribute('skinIndex',new THREE.BufferAttribute(skinIndex,4));
  geometry.setAttribute('skinWeight',new THREE.BufferAttribute(skinWeight,4));
  geometry.computeBoundingSphere();
  // The cut edge, segment by segment, for piping (see pipeEdges).
  geometry.userData.boundary=boundary;
  geometry.userData.offset=offset;
  return geometry;
}

// Piping: a thin round cord sewn along a garment's cut edges, skinned to the body like the cloth.
// Only edges cut by the garment's own shape get it (trim below maxTrim); where cloth simply stops
// at an arm or the tail, the edge stays plain. A real cord keeps an even width however coarse the
// body's triangles are, where a painted band would blotch.
export function pipeEdges(geometry,body,material,{radius=.0032,maxTrim=.01}={}) {
  const lift=(geometry.userData.offset??0)+radius*.55;
  const links=new Map();
  const link=(a,b)=>{if(!links.has(a))links.set(a,[]);links.get(a).push(b);};
  for(const [a,b] of geometry.userData.boundary??[]){
    if(Math.max(a.trim,b.trim)>maxTrim||a.p.distanceToSquared(b.p)<1e-12)continue;
    link(a,b);link(b,a);
  }
  const used=new Set(),group=new THREE.Group();
  // Start open chains from their ends, then whatever is left is a loop.
  const starts=[...[...links].filter(([,next])=>next.length===1).map(([point])=>point),...links.keys()];
  for(const start of starts){
    if(used.has(start))continue;
    const chain=[start];used.add(start);
    for(let at=start;;){
      const next=links.get(at).find(point=>!used.has(point));
      if(!next)break;
      chain.push(next);used.add(next);at=next;
    }
    if(chain.length<4)continue;
    const closed=links.get(chain.at(-1)).includes(start)&&chain.length>4;
    let points=chain.map(v=>v.p.clone().addScaledVector(v.n,lift));
    // Even out the little zigzags the triangle cuts leave behind.
    for(let pass=0;pass<3;pass++){
      const copy=points.map(point=>point.clone());
      for(let i=0;i<points.length;i++){
        if(!closed&&(i===0||i===points.length-1))continue;
        const before=copy[(i+points.length-1)%points.length],after=copy[(i+1)%points.length];
        points[i].copy(copy[i]).multiplyScalar(2).add(before).add(after).multiplyScalar(.25);
      }
    }
    const segments=Math.max(8,chain.length*2),radial=6;
    const tube=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points,closed),segments,radius,radial,closed);
    const count=tube.getAttribute('position').count;
    const skinIndex=new Uint16Array(count*4),skinWeight=new Float32Array(count*4);
    for(let j=0;j<count;j++){
      const t=Math.floor(j/(radial+1))/segments;
      const source=chain[Math.min(chain.length-1,Math.round(t*(closed?chain.length:chain.length-1)))%chain.length];
      source.w.forEach(([bone,weight],lane)=>{skinIndex[j*4+lane]=bone;skinWeight[j*4+lane]=weight;});
    }
    tube.setAttribute('skinIndex',new THREE.BufferAttribute(skinIndex,4));
    tube.setAttribute('skinWeight',new THREE.BufferAttribute(skinWeight,4));
    const cord=new THREE.SkinnedMesh(tube,material);
    cord.bind(body.skeleton,body.bindMatrix);
    cord.castShadow=true;cord.frustumCulled=false;
    group.add(cord);
  }
  return group;
}

// Cloth with a contrasting binding where the region value is small (along every cut edge).
export function bindingMaterial(cloth,accent,band) {
  const material=cloth.clone();
  const color=new THREE.Color(accent);
  material.customProgramCacheKey=()=>'garment-binding';
  material.onBeforeCompile=shader=>{
    shader.uniforms.bindingColor={value:color};
    shader.uniforms.bindingBand={value:band};
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float garmentEdge;\nvarying float vGarmentEdge;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvGarmentEdge = garmentEdge;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 bindingColor;\nuniform float bindingBand;\nvarying float vGarmentEdge;')
      .replace('#include <map_fragment>',`#include <map_fragment>
        float binding = 1. - smoothstep(bindingBand * .82, bindingBand, vGarmentEdge);
        diffuseColor.rgb = mix(diffuseColor.rgb, bindingColor, binding);`);
  };
  return material;
}

export function skinnedGarment(geometry,material,body) {
  const garment=new THREE.SkinnedMesh(geometry,material);
  garment.bind(body.skeleton,body.bindMatrix);
  garment.castShadow=true;garment.receiveShadow=true;garment.frustumCulled=false;
  return garment;
}

// Distance from a point to the bind-pose bone segment, minus the limb's reach: negative inside the
// limb's sleeve of skin. Smooth in space, so armholes and tail openings cut cleanly.
export function limbClearance(body,from,to,scale=1.15,reach=null,shift=[0,0]) {
  const a=bindPosition(body,from),b=bindPosition(body,to);
  if(reach!==null){
    // Move the joint's sphere outward and down by shares of its radius, keeping the shoulder top covered.
    const r=reach*bindPosition(body,from+1).distanceTo(a);
    a.x+=Math.sign(a.x)*shift[0]*r;a.y-=shift[1]*r;b.copy(a);
  }
  // A joint (from === to) is a sphere whose size is a share of the limb's length.
  const radius=reach!==null?reach*bindPosition(body,from+1).distanceTo(a):limbRadius(body,[from],a,b)*scale,p=new THREE.Vector3();
  return f=>{
    p.set(f.x,f.y,f.z);segment.subVectors(b,a);
    const t=clamp(toPoint.subVectors(p,a).dot(segment)/(segment.lengthSq()||1),0,1);
    return p.distanceTo(closest.copy(a).addScaledVector(segment,t))-radius;
  };
}

// ── Skirts ───────────────────────────────────────────────────────────────────────────────────
const closest=new THREE.Vector3(),segment=new THREE.Vector3(),toPoint=new THREE.Vector3();
function pushOut(point,a,b,radius) {
  segment.subVectors(b,a);
  const length=segment.lengthSq()||1e-6;
  const t=clamp(toPoint.subVectors(point,a).dot(segment)/length,0,1);
  closest.copy(a).addScaledVector(segment,t);
  toPoint.subVectors(point,closest);
  const distance=toPoint.length();
  if(distance>=radius)return;
  if(distance<1e-5)toPoint.set(0,0,1);else toPoint.divideScalar(distance);
  point.copy(closest).addScaledVector(toPoint,radius);
}

function boneBind(body,bone) {
  return new THREE.Matrix4().copy(body.skeleton.boneInverses[bone]).invert();
}

// How far the body surface reaches from the bone segment a→b (bind pose), for collision radii.
function bindPosition(body,bone) {
  return new THREE.Vector3().setFromMatrixPosition(boneBind(body,bone)).applyMatrix4(body.bindMatrixInverse);
}

function limbRadius(body,bones,a,b,share=.9) {
  const P=body.geometry.getAttribute('position'),J=body.geometry.getAttribute('skinIndex'),W=body.geometry.getAttribute('skinWeight');
  const distances=[],point=new THREE.Vector3();
  for(let i=0;i<P.count;i++){
    let share=0;
    for(const lane of lanes)if(bones.includes(J['get'+lane](i)))share+=W['get'+lane](i);
    if(share<.7)continue;
    point.fromBufferAttribute(P,i);
    segment.subVectors(b,a);
    const t=clamp(toPoint.subVectors(point,a).dot(segment)/(segment.lengthSq()||1),0,1);
    distances.push(point.distanceTo(closest.copy(a).addScaledVector(segment,t)));
  }
  distances.sort((p,q)=>p-q);
  return distances[Math.floor(distances.length*share)]??.04;
}

export function createSkirt(body,facts,{pelvisY,headY,centerX,centerZ,waist,hem,offset,flare,material,rows=14,columns=48,uvScale=[2,2.6]}) {
  const g=body.geometry,P=g.getAttribute('position'),N=g.getAttribute('normal');
  const span=headY-pelvisY,waistY=pelvisY+waist*span,hemY=pelvisY+hem*span;
  const bindWorld=body.bindMatrix;
  const bindAt=bone=>bindPosition(body,bone);

  // Waist anchors: one body vertex per column, at the waistline, carried by the skin each frame.
  const anchors=[];
  for(let c=0;c<columns;c++){
    const theta=c/columns*TAU-Math.PI;
    let best=-1,score=Infinity;
    for(let i=0;i<facts.length;i++){
      const f=facts[i];
      if(f.torso<.75||f.tail>.1||Math.abs(f.y-waistY)>span*.035)continue;
      const d=Math.abs(Math.atan2(Math.sin(f.theta-theta),Math.cos(f.theta-theta)))+Math.abs(f.y-waistY)/span*2;
      if(d<score){score=d;best=i;}
    }
    // Where the skin offers no waist point near this angle (the tail's root), the column hangs
    // from the pelvis instead of borrowing a point from round the side, which would twist the cloth.
    anchors.push(score<.3?best:-1);
  }

  // The skirt's resting shape: an A-line from the waist to a hem that clears hips and legs (feet
  // go under the hem), centred over the legs so it hangs straight in side view.
  const rowHeight=(waistY-hemY)/rows,bodyReach=[],centres=[];
  const smooth=(ring,passes)=>{
    for(let pass=0;pass<passes;pass++){
      const copy=ring.slice();
      for(let c=0;c<columns;c++)ring[c]=(copy[(c+columns-1)%columns]+copy[c]*2+copy[(c+1)%columns])/4;
    }
    return ring;
  };
  for(let r=0;r<=rows;r++){
    const t=r/rows,y=lerp(waistY,hemY,t);
    const near=facts.filter(f=>f.tail<.3&&f.arm<.3&&f.foot<.4&&Math.abs(f.y-y)<rowHeight*.8);
    const mean=near.reduce((m,f)=>[m[0]+f.x,m[1]+f.z],[0,0]).map(value=>value/(near.length||1));
    const share=smoothstep(t,0,.45)*.8;
    // Only follow the legs forward or back; any sideways shift would skew the skirt.
    const cx=centerX,cz=near.length?lerp(centerZ,mean[1],share):centerZ;
    centres.push([cx,cz]);
    const ring=new Float32Array(columns);
    for(const f of near){
      const column=Math.round((Math.atan2(f.x-cx,f.z-cz)+Math.PI)/TAU*columns)%columns,radius=Math.hypot(f.x-cx,f.z-cz);
      for(const c of [column-1,column,column+1]){const k=(c+columns)%columns;ring[k]=Math.max(ring[k],radius);}
    }
    bodyReach.push(smooth(ring,1));
  }
  const ease=t=>offset*(1.6+t*2.2);
  const hemRing=new Float32Array(columns);
  for(let c=0;c<columns;c++){
    for(let r=1;r<=rows;r++)hemRing[c]=Math.max(hemRing[c],bodyReach[r][c]+ease(1));
    hemRing[c]+=flare*(1+.2*Math.cos(c/columns*TAU-Math.PI));
  }
  smooth(hemRing,6);
  // Profile per column: never narrower than the body below the waist, never narrowing on the way
  // down, and smoothed from row to row so knees and thighs don't leave a ledge.
  const radius=Array.from({length:rows+1},(_,r)=>{
    const t=r/rows,ring=new Float32Array(columns);
    for(let c=0;c<columns;c++)ring[c]=Math.max(lerp(bodyReach[0][c]+ease(0),hemRing[c],Math.pow(t,.85)),bodyReach[r][c]+ease(t));
    return smooth(ring,2);
  });
  for(let c=0;c<columns;c++){
    for(let r=1;r<=rows;r++)radius[r][c]=Math.max(radius[r][c],radius[r-1][c]);
    for(let pass=0;pass<4;pass++)for(let r=1;r<rows;r++){
      const floor=bodyReach[r][c]+ease(r/rows);
      radius[r][c]=Math.max(floor,(radius[r-1][c]+radius[r][c]*2+radius[r+1][c])/4);
    }
  }
  const rest=[];
  for(let r=0;r<=rows;r++)for(let c=0;c<columns;c++){
    const theta=c/columns*TAU-Math.PI;
    rest.push(new THREE.Vector3(centres[r][0]+Math.sin(theta)*radius[r][c],lerp(waistY,hemY,r/rows),centres[r][1]+Math.cos(theta)*radius[r][c]));
  }
  // Rest points held in the pelvis bone's frame, so the skirt turns and sways with the hips.
  const pelvisInverse=body.skeleton.boneInverses[BONE.hips];
  const local=rest.map(p=>p.clone().applyMatrix4(bindWorld).applyMatrix4(pelvisInverse));
  const anchorRest=anchors.map((i,c)=>{
    if(i<0)return null;
    const p=new THREE.Vector3().fromBufferAttribute(P,i),n=new THREE.Vector3().fromBufferAttribute(N,i);
    n.y=0;n.normalize();
    // Lift off the skin, and level every anchor onto the same waistline so the seam is straight.
    return {i,lift:n.multiplyScalar(offset*1.6).add(new THREE.Vector3(0,waistY-p.y,0))};
  });
  // Each column's panel lengths at rest; the cloth may not stretch past them.
  const panel=rest.map((p,k)=>k<columns?0:p.distanceTo(rest[k-columns]));

  // Collision capsules, measured once in bind pose.
  const legs=[[14,15,16],[17,18,19]],arms=[[9,10],[12,13]];
  const radii={
    // Typical (median) leg reach: the haunch's widest point would bulge the cloth at the knee.
    thigh:legs.map(([a,b])=>limbRadius(body,[a],bindAt(a),bindAt(b),.5)),
    shin:legs.map(([,b,c])=>limbRadius(body,[b],bindAt(b),bindAt(c),.5)),
    forearm:arms.map(([a,b])=>limbRadius(body,[a,b],bindAt(a),bindAt(b))),
  };
  let tailTip=new THREE.Vector3(),farthest=0;
  for(const f of facts)if(f.tail>.8){
    const d=Math.hypot(f.x-bindAt(BONE.tail).x,f.y-bindAt(BONE.tail).y,f.z-bindAt(BONE.tail).z);
    if(d>farthest){farthest=d;tailTip.set(f.x,f.y,f.z);}
  }
  radii.tail=limbRadius(body,[BONE.tail],bindAt(BONE.tail),tailTip)*.8;
  const tailLocal=tailTip.clone().applyMatrix4(bindWorld).applyMatrix4(body.skeleton.boneInverses[BONE.tail]);

  // Mesh: a grid with a duplicated seam column so the cloth texture wraps cleanly.
  const count=(rows+1)*(columns+1);
  const geometry=new THREE.BufferGeometry();
  const position=new THREE.BufferAttribute(new Float32Array(count*3),3).setUsage(THREE.DynamicDrawUsage);
  const uv=new Float32Array(count*2),edge=new Float32Array(count),indices=[];
  for(let r=0;r<=rows;r++)for(let c=0;c<=columns;c++){
    const k=r*(columns+1)+c;
    uv.set([c/columns*uvScale[0],rest[r*columns+c%columns].y*uvScale[1]],k*2);
    edge[k]=Math.min(r/rows*.9+.02,(1-r/rows)*.9);
    if(r&&c){const a=k-columns-2,b=k-columns-1;indices.push(a,k,b,a,k-1,k);}
  }
  geometry.setAttribute('position',position);
  geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  geometry.setAttribute('garmentEdge',new THREE.BufferAttribute(edge,1));
  geometry.setIndex(indices);
  const skirt=new THREE.Mesh(geometry,material);
  skirt.castShadow=true;skirt.receiveShadow=true;skirt.frustumCulled=false;

  const points=rest.map(()=>new THREE.Vector3()),last=rest.map(()=>new THREE.Vector3()),targets=rest.map(()=>new THREE.Vector3());
  const drape=Array.from({length:columns},()=>new THREE.Vector3());
  const bones=body.skeleton.bones,scratch=new THREE.Vector3(),rotation=new THREE.Quaternion(),bindRotation=new THREE.Quaternion();
  boneBind(body,BONE.hips).decompose(scratch,bindRotation,new THREE.Vector3());
  bindRotation.invert();
  const world=bone=>new THREE.Vector3().setFromMatrixPosition(bones[bone].matrixWorld);
  const inverse=new THREE.Matrix4(),pelvisPosition=new THREE.Vector3(),pelvisScale=new THREE.Vector3();
  let settled=false,clock=null;

  function update(time) {
    body.parent.updateWorldMatrix(true,true);
    body.skeleton.update();
    const dt=clock===null?0:clamp(time-clock,0,1/20);
    clock=time;
    const pelvis=bones[BONE.hips].matrixWorld;
    // Sizes below were measured on the unscaled body; the cloth runs in world space, so a pet
    // grown to street size (its group scaled) needs them grown by the same factor.
    const unit=pelvisScale.setFromMatrixScale(body.matrixWorld).x;
    pelvis.decompose(pelvisPosition,rotation,pelvisScale);
    rotation.multiply(bindRotation);
    for(let k=0;k<rest.length;k++)targets[k].copy(local[k]).applyMatrix4(pelvis);
    for(let c=0;c<columns;c++){
      if(!anchorRest[c])continue;
      const {i,lift}=anchorRest[c];
      body.applyBoneTransform(i,targets[c].fromBufferAttribute(P,i)).applyMatrix4(body.matrixWorld)
        .add(scratch.copy(lift).multiplyScalar(unit).applyQuaternion(rotation));
    }
    const jump=settled&&points[0].distanceToSquared(targets[0])>.25;
    if(!settled||jump||dt===0){
      for(let k=0;k<points.length;k++){points[k].copy(targets[k]);last[k].copy(targets[k]);}
      settled=true;
    }else{
      const step=dt*60;
      for(let r=0;r<=rows;r++){
        const t=r/rows,follow=1-Math.pow(1-lerp(.55,.075,Math.pow(t,.7)),step);
        for(let c=0;c<columns;c++){
          const k=r*columns+c,p=points[k];
          if(r===0){last[k].copy(p);p.copy(targets[k]);continue;}
          scratch.subVectors(p,last[k]).multiplyScalar(Math.pow(.88,step));
          last[k].copy(p);
          p.add(scratch);p.y-=1.6*dt*dt;
          p.lerp(targets[k],follow);
        }
      }
      const colliders=[];
      for(const [side,[hip,knee,paw]] of legs.entries()){
        colliders.push([world(hip),world(knee),(radii.thigh[side]*.85+offset)*unit],[world(knee),world(paw),(radii.shin[side]*.85+offset)*unit]);
      }
      for(const [side,[elbow,wrist]] of arms.entries()){
        const a=world(elbow),b=world(wrist);
        colliders.push([a,b.clone().add(b.clone().sub(a).multiplyScalar(.35)),(radii.forearm[side]+offset)*unit]);
      }
      colliders.push([world(BONE.tail),tailLocal.clone().applyMatrix4(bones[BONE.tail].matrixWorld),(radii.tail+offset)*unit]);
      for(let pass=0;pass<3;pass++){
        // Cloth pushed out by a knee hangs straight down from it instead of tucking back in
        // under the bump, and spreads a little round the sides, so no ledge forms at the knee.
        for(let r=2;r<=rows;r++){
          for(let c=0;c<columns;c++){
            const k=r*columns+c,p=points[k],above=points[k-columns],t=targets[k],ta=targets[k-columns];
            const ax=pelvisPosition.x,az=pelvisPosition.z;
            const hangX=t.x+(above.x-ta.x),hangZ=t.z+(above.z-ta.z);
            if(Math.hypot(hangX-ax,hangZ-az)>Math.hypot(p.x-ax,p.z-az)){p.x=hangX;p.z=hangZ;}
          }
          const row=r*columns;
          for(let c=0;c<columns;c++)drape[c].set(points[row+c].x-targets[row+c].x,0,points[row+c].z-targets[row+c].z);
          for(let c=0;c<columns;c++){
            const l=drape[(c+columns-1)%columns],m=drape[c],n=drape[(c+1)%columns];
            points[row+c].x=targets[row+c].x+(l.x+m.x*2+n.x)/4;
            points[row+c].z=targets[row+c].z+(l.z+m.z*2+n.z)/4;
          }
        }
        for(let r=1;r<=rows;r++)for(let c=0;c<columns;c++){
          const k=r*columns+c,p=points[k],above=points[k-columns];
          const d=p.distanceTo(above),limit=panel[k]*1.03*unit;
          if(d>limit)p.sub(above).multiplyScalar(limit/d).add(above);
          for(const [index,[a,b,radius]] of colliders.entries())if(r>2||index<4||(index===6&&r>1))pushOut(p,a,b,radius);
        }
      }
    }
    inverse.copy(skirt.matrixWorld).invert();
    for(let r=0;r<=rows;r++)for(let c=0;c<=columns;c++){
      scratch.copy(points[r*columns+c%columns]).applyMatrix4(inverse);
      position.setXYZ(r*(columns+1)+c,scratch.x,scratch.y,scratch.z);
    }
    position.needsUpdate=true;
    geometry.computeVertexNormals();
    // The seam column shares its normals with column 0 so no crease shows down the back.
    const normal=geometry.getAttribute('normal');
    for(let r=0;r<=rows;r++){
      const a=r*(columns+1),b=a+columns;
      scratch.fromBufferAttribute(normal,a).add(toPoint.fromBufferAttribute(normal,b)).normalize();
      normal.setXYZ(a,scratch.x,scratch.y,scratch.z);normal.setXYZ(b,scratch.x,scratch.y,scratch.z);
    }
    geometry.computeBoundingSphere();
  }
  return {mesh:skirt,update,reset(){settled=false;clock=null;}};
}
