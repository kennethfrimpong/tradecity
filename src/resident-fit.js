import {BufferGeometry, MathUtils, Quaternion, Vector3} from 'three';
import {builds as residentBuilds} from './resident-styles.js';
// Staff-only fits are not selectable in the resident outfit catalogue.
const builds={...residentBuilds,security:[1.30,1.12,1.19,-.06,.055,.24]};

const fitted=new WeakMap();
const {smoothstep}=MathUtils;
// Refit the garment and skin in their rest pose. Reuse weights, UVs and
// indices across the cast. The hand anchors and the shoe soles stay put.
function reshape(source,key,hips){
  if(!fitted.has(source))fitted.set(source,new Map());
  const cache=fitted.get(source);
  if(cache.has(key))return cache.get(key);
  const [,,,waist,hip,chest]=builds[key];
  const geometry=new BufferGeometry();
  for(const [name,attr] of Object.entries(source.attributes))geometry.setAttribute(name,attr);
  geometry.setIndex(source.index);
  const vertices=source.attributes.position.clone();
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i),y=vertices.getY(i)-hips,z=vertices.getZ(i);
    if(y<-.39||y>.51||Math.abs(x)>.34)continue;
    const mid=waist*Math.exp(-((y-.15)**2)/.027);
    const low=hip*Math.exp(-((y+.04)**2)/.026);
    const high=chest*Math.exp(-((y-.34)**2)/.012);
    const amount=(mid+low+high)*(1-smoothstep(Math.abs(x),.18,.34))*smoothstep(y,-.39,-.16)*(1-smoothstep(y,.38,.51));
    vertices.setXYZ(i,x*(1+amount*.85),y+hips,z*(1+amount)+mid*.024*smoothstep(z,.01,.1));
  }
  geometry.setAttribute('position',vertices);
  cache.set(key,geometry);
  return geometry;
}

export function fitBuild(person,key,layered=false){
  if(!builds[key])return;
  const {body}=person;
  const [width,height,depth]=builds[key];
  const hips=body.getObjectByName('Hips').position.y;
  // Tailored garments supply their own waist and hip topology.
  if(!layered)for(const name of ['Body','Clothing']){
    const mesh=body.getObjectByName(name);
    mesh.geometry=reshape(mesh.geometry,key,hips);
  }
  body.scale.set(width,height,depth);
  const head=body.getObjectByName('Head');
  head.scale.set(1/Math.sqrt(width),1/Math.sqrt(height),1/Math.sqrt(depth));
  body.userData.stature=height;
  body.updateWorldMatrix(true,true);
  // Rotate in the shoulder's own frame. Derive the outward direction once
  // from the rest pose so the same adjustment works on every skeleton.
  const [, , , waist, hip]=builds[key];
  const spread=.038+Math.max(0,waist*.21+hip*.27)+(layered?.045:0);
  body.userData.armSpace=['LeftArm','RightArm'].map(name=>{
    const arm=body.getObjectByName(name);
    const side=Math.sign(body.worldToLocal(arm.getWorldPosition(new Vector3())).x);
    const inverse=arm.parent.getWorldQuaternion(new Quaternion()).invert();
    const axis=new Vector3(0,0,side).applyQuaternion(body.getWorldQuaternion(new Quaternion())).applyQuaternion(inverse);
    return {axis,spread};
  });
}

// Vary secondary outfits on the existing streets. Fixed by slot so returning
// visitors recognise the same resident regardless of device or local time.
const rotation=['curvy','tall','compact','athletic','petite','broad','lean','fuller','solid'];
export function pedestrianStyle(look,index){
  if(look.build||look.portrait)return look;
  return {...look,build:rotation[index%rotation.length],
    print:look.print??(index%3===0?0:5+(index*5+Math.floor(index/6))%6)};
}
