import * as T from 'three';
import {createCityPet} from './city-pet-models.js';
import {petInfo} from './pet-avatar-catalog.js';

// Coordinates are in the upright tabby's bind pose, before its world scale.
function fitFace(body){
  const {position:p,petRest:rest}=body.geometry.attributes;

  // Soften the old quadruped neck ridge behind the upright head.
  const v=new T.Vector3();
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i);
    if(v.y<1.13||v.z>-.03)continue;
    const nape=T.MathUtils.smoothstep(v.y,1.13,1.235)*(1-T.MathUtils.smoothstep(v.y,1.27,1.4));
    p.setZ(i,v.z+(-.03-v.z)*nape*.46);
  }
  for(const point of [[.061,.355,.227],[.092,.354,.185]]){
    const center=new T.Vector3(),eye=new T.Vector3(...point);
    let total=0;
    for(let k=0;k<p.count;k++){
      const d=v.fromBufferAttribute(rest,k).distanceToSquared(eye);
      if(d>.00065)continue;
      const w=Math.exp(-d/.000042);
      center.addScaledVector(v.fromBufferAttribute(p,k),w);
      total+=w;
    }
    if(!total)continue;
    center.divideScalar(total);
    for(let k=0;k<p.count;k++){
      v.fromBufferAttribute(p,k).sub(center);
      if(v.lengthSq()>.018)continue;
      v.multiplyScalar(1+.56*Math.exp(-v.lengthSq()/.00185)).add(center);
      p.setXYZ(k,v.x,v.y,v.z);
    }
  }
}

// Fit the textured face in the same bind space as the street avatar's head.
// Reuse the CPU template across players, with independent blink weights and GPU lifetimes.
const faces=new Map();
export async function catFace(name){
  if(!faces.has(name))faces.set(name,buildFace(name).catch(error=>{faces.delete(name);throw error;}));
  const {geometry,material}=await faces.get(name);
  const surface=material.clone();
  surface.onBeforeCompile=material.onBeforeCompile;
  surface.customProgramCacheKey=material.customProgramCacheKey;
  const face=new T.Mesh(geometry.clone(),surface);
  face.castShadow=face.receiveShadow=true;
  return face;
}

async function buildFace(name){
  const {skin}=await createCityPet({...petInfo(name),faceOnly:true});
  fitFace(skin);
  const g=skin.geometry,p=g.attributes.position;
  const keep=[],pt=new T.Vector3();
  for(let i=0;i<g.index.count;i+=3){
    const a=g.index.getX(i),b=g.index.getX(i+1),c=g.index.getX(i+2);
    if(Math.min(p.getY(a),p.getY(b),p.getY(c))>1.13)keep.push(a,b,c);
  }
  g.setIndex(keep);
  const eyes=[];
  for(const target of [[.061,.355,.227],[.092,.354,.185]]){
    let d=Infinity;const t=new T.Vector3(...target),center=new T.Vector3();
    for(let i=0;i<p.count;i++){
      const l=pt.fromBufferAttribute(g.attributes.petRest,i).distanceToSquared(t);
      if(l<d){d=l;center.fromBufferAttribute(p,i);}
    }
    eyes.push(center);
  }
  const midpoint=eyes[0].clone().lerp(eyes[1],.5);
  const across=eyes[1].clone().sub(eyes[0]);
  const angle=Math.atan2(across.z,across.x);
  for(let i=0;i<p.count;i++){
    pt.fromBufferAttribute(p,i);
    const h=pt.y;
    pt.sub(midpoint).applyAxisAngle(T.Object3D.DEFAULT_UP,angle).multiplyScalar(1.32);
    pt.z+=.146;pt.y=pt.y*.96+.057;
    const blend=T.MathUtils.smoothstep(h,1.208,1.327);
    pt.x=pt.x*(.57+.43*blend)+.038*(1-blend);
    pt.z*=.50+.50*blend;
    // Round out the nape above the collar, keeping the jaw in front of it.
    if(pt.z<-.06)pt.z=-.06-.085*Math.tanh((-pt.z-.06)/.095);
    pt.y-=.018*(1-blend);
    p.setXYZ(i,pt.x,pt.y,pt.z);
    const n=g.attributes.normal;
    pt.fromBufferAttribute(n,i).applyAxisAngle(T.Object3D.DEFAULT_UP,angle);
    n.setXYZ(i,pt.x,pt.y,pt.z);
  }
  // Keep only vertices referenced by the face. No leg or body buffers on the player.
  const vertices=[...new Set(keep)],ids=new Map(vertices.map((v,i)=>[v,i]));
  const subset=attribute=>{
    const n=attribute.itemSize;
    const data=new attribute.array.constructor(vertices.length*n);
    vertices.forEach((v,i)=>data.set(attribute.array.subarray(v*n,v*n+n),i*n));
    return new T.BufferAttribute(data,n,attribute.normalized);
  };
  const geometry=new T.BufferGeometry();
  for(const key of ['position','normal','uv','petRest'])geometry.setAttribute(key,subset(g.attributes[key]));
  geometry.setIndex(keep.map(index=>ids.get(index)));
  geometry.morphTargetsRelative=true;
  geometry.morphAttributes.position=[subset(g.morphAttributes.position[0])];
  skin.skeleton.dispose();
  g.dispose();
  return {geometry,material:skin.material};
}
