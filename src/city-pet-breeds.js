import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import beagle from './assets/pets/koko-studio.glb?url';
import calico from './assets/pets/miso-studio.glb?url';
import rabbit from './assets/pets/lop-eared-rabbit-studio.glb?url';
import squirrel from './assets/pets/red-squirrel-studio.glb?url';

export const studioBreeds=[
  {name:'Koko',breed:'Beagle',kind:'dog',asset:beagle,scale:1.94,color:'#aa785d',
    lines:['I can smell lunch from here.','Want to go around the block?']},
  {name:'Miso',breed:'Calico shorthair',kind:'cat',asset:calico,scale:2.64,color:'#a98a6e',
    lines:['The sunny table by the railing is mine.','I’ll meet you at the corner.']},
  {name:'Nana',breed:'Lop-eared rabbit',kind:'rabbit',asset:rabbit,scale:4.12,color:'#ada193',
    lines:['I heard there’s a garden behind the shops.','Can we stop at the fruit stall?']},
  {name:'Pip',breed:'Red squirrel',kind:'squirrel',asset:squirrel,scale:5.32,color:'#986249',
    lines:['I’ll race you to the park gate.','I know where the big trees are.']},
].map(pet=>({...pet,yaw:0,floor:0,sourceRig:true}));

function sourceBoneName(name){
  if(name.startsWith('Tail'))return 'tail';
  if(name.startsWith('Ear'))return name.endsWith('_L')?'ear-right':'ear-left';
  if(name==='Head'||name==='Jaw')return name.toLowerCase();
  if(name.startsWith('Neck'))return 'neck';
  if(name==='Chest'||name==='Spine')return 'spine';
  if(name.startsWith('Front')||name.startsWith('Hind')){
    const limb=name.startsWith('Front')?'fore':'hind',side=name.endsWith('_L')?'right':'left';
    const joint=name.includes('Upper')?'upper':name.includes('Paw')?'paw':'lower';
    return limb+'-'+side+'-'+joint;
  }
  return 'hips';
}

const breedFinish={
  dog:{eye:[.93,.87,.81],coat:'#dac5ae',whisker:.43},
  cat:{eye:[.88,.80,.83],coat:'#e9dacc',whisker:.58},
  rabbit:{eye:[.76,.68,.72],coat:'#ddd0c1',whisker:.65},
  squirrel:{eye:[.78,.66,.73],coat:'#c5ad9c',whisker:.50},
};

function fitBreedEyes(geometry,scale,axis) {
  const position=geometry.getAttribute('position'),point=new THREE.Vector3();
  const eyes=[new THREE.Box3(),new THREE.Box3()];
  for(let i=0;i<position.count;i++){
    point.fromBufferAttribute(position,i);
    eyes[Number(point.x>=0)].expandByPoint(point);
  }
  const centers=eyes.map(box=>box.getCenter(new THREE.Vector3()));
  for(let i=0;i<position.count;i++){
    point.fromBufferAttribute(position,i);
    const center=centers[Number(point.x>=0)];
    point.sub(center).multiply(axis).add(center);
    point.z-=.003*scale;
    position.setXYZ(i,point.x,point.y,point.z);
  }
}

export function studioFloatAttribute(attribute){
  const size=attribute.itemSize;
  const data=new Float32Array(attribute.count*size);
  const components=['X','Y','Z','W'];
  for(let i=0;i<attribute.count;i++)for(let j=0;j<size;j++)data[i*size+j]=attribute['get'+components[j]](i);
  return new THREE.BufferAttribute(data,size);
}

export function adaptStudioBreed(scene,pet){
  const parts=[],materials=[];
  const finish=breedFinish[pet.kind];
  const bounds=new THREE.Box3().setFromObject(scene);
  const positions=new THREE.Vector3();
  const landmark=name=>{
    const node=scene.getObjectByName(name);
    return node.getWorldPosition(positions).toArray();
  };
  function limb(name){
    const joints=['Upper','Lower','Paw'].map(joint=>landmark(name+'_'+joint+'_L'));
    joints.forEach(point=>{point[0]=Math.abs(point[0]);});
    return joints;
  }
  const names=[];
  scene.traverse(part=>{
    const materialName=part.material?.name;
    if(!part.isSkinnedMesh||['Collar_Blue','Steel','Brass'].includes(materialName))return;
    const source=part.geometry,geom=new THREE.BufferGeometry();
    const position=source.getAttribute('position');
    geom.setAttribute('position',studioFloatAttribute(position));
    const normal=source.getAttribute('normal'),uv=source.getAttribute('uv');
    if(normal)geom.setAttribute('normal',studioFloatAttribute(normal));
    geom.setAttribute('uv',uv?studioFloatAttribute(uv):new THREE.BufferAttribute(new Float32Array(position.count*2),2));
    if(source.index)geom.setIndex(source.index.clone());
    else geom.setIndex(Array.from({length:source.getAttribute('position').count},(_,i)=>i));
    if(!normal)geom.computeVertexNormals();
    if(position.normalized){
      // Quantized skinned meshes store their position decode transform in the inverse bind matrices.
      // Resolve it in the source pose before binding the standalone studio geometry.
      part.skeleton.update();
      const points=geom.getAttribute('position'),normals=geom.getAttribute('normal');
      const point=new THREE.Vector3(),normalEnd=new THREE.Vector3();
      for(let i=0;i<points.count;i++){
        point.fromBufferAttribute(points,i);
        normalEnd.fromBufferAttribute(normals,i).multiplyScalar(.001).add(point);
        part.applyBoneTransform(i,point);
        part.applyBoneTransform(i,normalEnd);
        normalEnd.sub(point).normalize();
        points.setXYZ(i,point.x,point.y,point.z);
        normals.setXYZ(i,normalEnd.x,normalEnd.y,normalEnd.z);
      }
    }
    const color=source.getAttribute('color'),colors=new Float32Array(position.count*3);
    colors.fill(1);
    if(color)for(let i=0;i<position.count;i++)colors.set([color.getX(i),color.getY(i),color.getZ(i)],i*3);
    geom.setAttribute('color',new THREE.BufferAttribute(colors,3));
    geom.applyMatrix4(part.matrixWorld).scale(pet.scale,pet.scale,pet.scale);
    const sourceIndices=source.getAttribute('skinIndex'),mapped=new Uint16Array(sourceIndices.count*4);
    const bones=part.skeleton.bones.map(bone=>{
      const label=sourceBoneName(bone.name);
      if(!names.includes(label))names.push(label);
      return names.indexOf(label);
    });
    for(let i=0;i<sourceIndices.count;i++){
      mapped.set([bones[sourceIndices.getX(i)],bones[sourceIndices.getY(i)],
        bones[sourceIndices.getZ(i)],bones[sourceIndices.getW(i)]],i*4);
    }
    geom.setAttribute('skinIndex',new THREE.BufferAttribute(mapped,4));
    geom.setAttribute('skinWeight',source.getAttribute('skinWeight').clone());
    if(materialName?.startsWith('Eye_'))fitBreedEyes(geom,pet.scale,new THREE.Vector3(...finish.eye));
    const material=part.material.clone();
    material.side=THREE.DoubleSide;
    if(material.map)material.map.anisotropy=4;
    if(material.name==='Fur'){
      material.roughness=.84;material.metalness=0;
      material.color.set(finish.coat);
      material.normalScale.multiplyScalar(.62);
      if(pet.kind==='squirrel'){
        material.onBeforeCompile=shader=>{
          shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
            float coatValue=dot(diffuseColor.rgb,vec3(.29,.56,.15));
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(coatValue)*vec3(1.39,.96,.71),.32);
          `);
        };
      }
    }
    if(material.name?.startsWith('Eye_')){
      material.roughness=.37;material.clearcoat=.18;material.clearcoatRoughness=.32;
      material.color.multiplyScalar(pet.kind==='cat'?.68:.89);
    }
    if(material.name==='Whisker'){
      material.transparent=true;material.opacity=finish.whisker;material.depthWrite=false;
    }
    materials.push(material);parts.push(geom);
  });
  const geometry=mergeGeometries(parts,true);
  for(const part of parts)part.dispose();
  const ear=landmark('Ear_L');ear[0]=Math.abs(ear[0]);
  return {geometry,material:materials,names,pet:{...pet,hips:landmark('Hips'),neck:landmark('Neck2'),
    head:landmark('Head'),jaw:landmark('Jaw'),ear,fore:limb('Front'),hind:limb('Hind'),
    tail:landmark('Tail1'),floor:bounds.min.y}};
}

// Relax the neck and upper ribcage after the standing retarget. Welding positions
// across primitives keeps UV and material seams from pulling apart.
export function refineStandingSurface(geometry,pelvisY,headY,kind) {
  const position=geometry.getAttribute('position'),normal=geometry.getAttribute('normal');
  const index=geometry.index, unique=new Map(), mapping=new Uint32Array(position.count);
  const positions=[],rings=[],weights=[];
  const {smoothstep}=THREE.MathUtils;
  const head=(headY-pelvisY)||.5;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const key=[x,y,z].map(n=>Math.round(n*15000)).join(':');
    let shared=unique.get(key);
    if(shared===undefined){
      shared=positions.length;unique.set(key,shared);positions.push(new THREE.Vector3(x,y,z));rings.push(new Set());
      const height=(y-pelvisY)/head;
      const shoulder=smoothstep(height,.25,.57)*(1-smoothstep(height,.77,.98));
      const cheek=smoothstep(height,.83,.91)*(1-smoothstep(height,.94,1.06))*(1-smoothstep(z,.01,.11));
      weights.push(Math.max(shoulder,cheek*.47)*(kind==='tabby'?.43:.87));
    }
    mapping[i]=shared;
  }
  function edge(a,b){
    if(a!==b){rings[a].add(b);rings[b].add(a);}
  }
  for(let i=0;i<(index?.count??position.count);i+=3){
    const a=mapping[index?index.getX(i):i],b=mapping[index?index.getX(i+1):i+1],c=mapping[index?index.getX(i+2):i+2];
    edge(a,b);edge(b,c);edge(c,a);
  }
  const temp=positions.map(point=>point.clone()),sum=new THREE.Vector3(),result=new THREE.Vector3();
  for(let pass=0;pass<4;pass++){
    for(let i=0;i<positions.length;i++){
      const strength=weights[i];
      if(strength<.01||rings[i].size<3)continue;
      sum.set(0,0,0);
      for(const adjacent of rings[i])sum.add(positions[adjacent]);
      sum.multiplyScalar(1/rings[i].size).sub(positions[i]).clampLength(0,.025);
      temp[i].addScaledVector(sum,strength*.56);
    }
    for(let i=0;i<positions.length;i++)positions[i].copy(temp[i]);
  }
  for(let i=0;i<position.count;i++){
    const point=positions[mapping[i]];
    position.setXYZ(i,point.x,point.y,point.z);
  }
  const oldNormal=normal.clone();
  geometry.computeVertexNormals();
  const next=geometry.getAttribute('normal');
  for(let i=0;i<position.count;i++){
    result.fromBufferAttribute(oldNormal,i).lerp(sum.fromBufferAttribute(next,i),weights[mapping[i]]).normalize();
    next.setXYZ(i,result.x,result.y,result.z);
  }
}
