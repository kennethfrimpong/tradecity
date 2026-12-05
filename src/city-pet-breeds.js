import * as THREE from 'three';

export function studioFloatAttribute(attribute){
  const size=attribute.itemSize;
  const data=new Float32Array(attribute.count*size);
  const components=['X','Y','Z','W'];
  for(let i=0;i<attribute.count;i++)for(let j=0;j<size;j++)data[i*size+j]=attribute['get'+components[j]](i);
  return new THREE.BufferAttribute(data,size);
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
