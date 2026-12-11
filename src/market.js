import { courseTrees,groundAt,sideTrees } from './lakeside-grounds.js';
import { commonsTrees } from './park-commons.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { parkBackdropTrees, parkTrees } from './accra-park-layout.js';
import { grove } from './garden-layout.js';
import { eastTrees } from './east-junction-layout.js';
import { installDistanceCull } from './distance-cull.js';

const files = {
  acacia:new URL('./assets/market/shade-tree.glb',import.meta.url).href,
  palm:new URL('./assets/market/palm.glb',import.meta.url).href,
  plant: new URL('./assets/market/potted_plant_02.glb',import.meta.url).href,
  crate: new URL('./assets/market/plastic_crate_02.glb',import.meta.url).href,
  fruit: new URL('./assets/market/bananas.glb',import.meta.url).href,
  chair: new URL('./assets/market/plastic_monobloc_chair_01.glb',import.meta.url).href,
};

export async function furnishMarket(scene) {
  // Runs once per street scene, so the scene-wide distance culling is installed here too.
  installDistanceCull(scene);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const models = new Map(await Promise.all(Object.entries(files).map(async ([id,url])=>{
    const { scene: model } = await loader.loadAsync(url);
    model.traverse(obj=>{
      if (!obj.isMesh) return;
      obj.castShadow = obj.receiveShadow = true;
      if (obj.material.map) obj.material.map.anisotropy = 4;
    });
    const bounds = new THREE.Box3().setFromObject(model);
    const center = bounds.getCenter(new THREE.Vector3());
    model.position.set(-center.x,-bounds.min.y,-center.z);
    const pivot = new THREE.Group();
    pivot.add(model);
    return [id,{pivot,height:bounds.max.y-bounds.min.y}];
  })));
  // Every tree, plant, crate and chair of one kind is drawn together: each part of the model
  // becomes one InstancedMesh (split by whether it casts shadows) instead of a clone per spot.
  const placements=new Map();
  const transform=new THREE.Object3D();
  function place(id,x,y,z,height,angle,shadows=true) {
    const {height:original} = models.get(id);
    transform.position.set(x,y,z);
    transform.rotation.set(0,angle,0);
    transform.scale.setScalar(height/original);
    transform.updateMatrix();
    const key=id+(shadows?':shadow':':flat');
    if(!placements.has(key))placements.set(key,{id,shadows,matrices:[]});
    placements.get(key).matrices.push(transform.matrix.clone());
  }
  const breeze={value:0};
  const windEnabled=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  function animateCanopy(part,mesh){
    if(!windEnabled)return;
    const mat=part.material.clone();
    part.geometry.computeBoundingBox();
    const box=part.geometry.boundingBox,height=Math.max(.01,box.max.y-box.min.y);
    mat.onBeforeCompile=shader=>{
      shader.uniforms.treeTime=breeze;
      shader.uniforms.treeHeight={value:height};
      shader.uniforms.treeBase={value:box.min.y};
      shader.vertexShader='uniform float treeTime,treeHeight,treeBase;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float crown=smoothstep(.38,1.,(position.y-treeBase)/treeHeight);
        float phase=treeTime+dot(instanceMatrix[3].xz,vec2(.19,.23));
        transformed.x+=treeHeight*crown*(sin(phase)*.008+sin(phase*1.57+position.z)*.003);
        transformed.z+=treeHeight*crown*sin(phase*.79)*.004;
      `);
    };
    mesh.material=mat;
    mesh.onBeforeRender=()=>{breeze.value=performance.now()*.001;};
  }
  function buildInstances(){
    const instance=new THREE.Matrix4();
    for(const {id,shadows,matrices} of placements.values()){
      const {pivot}=models.get(id);
      pivot.updateMatrixWorld(true);
      pivot.traverse(part=>{
        if(!part.isMesh)return;
        const mesh=new THREE.InstancedMesh(part.geometry,part.material,matrices.length);
        if(id==='acacia'||id==='palm')animateCanopy(part,mesh);
        matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,instance.multiplyMatrices(matrix,part.matrixWorld)));
        mesh.instanceMatrix.needsUpdate=true;
        mesh.castShadow=shadows;mesh.receiveShadow=true;
        mesh.computeBoundingSphere();
        scene.add(mesh);
      });
    }
  }
  for(const [id,x,z,h,angle] of [['acacia',-10.5,5.85,5.4,.6],['acacia',14.7,6.6,5.35,-.8],['palm',-17,1.8,5.2,-1.55],['acacia',-19,-8.9,7.6,1],['palm',9,-8.6,8.3,-.8],['palm',22,19.4,6.7,-.3],['acacia',-23,15.7,6.4,2.3]])place(id,x,0,z,h,angle);
  for(const [i,[x,z]] of grove.entries()){
    const palm=i%3===1||i>9;
    place(palm?'palm':'acacia',x,.055,z,palm?5.7+(i%3)*.44:4.1+(i%4)*.36,i*2.39,false);
  }
  for (const [i,[x,z,height,palm]] of [...parkTrees,...commonsTrees].entries())place(palm?'palm':'acacia',x,.006,z,height,i*2.39,i%12===0);
  // Groves around the gallery, driving range and horizon frame the playable district.
  for(const [i,[x,z,h]] of sideTrees.entries())place(i%5===0?'palm':'acacia',x,.01,z,h,i*2.4,false);
  for(let i=0;i<42;i++){
    const x=i<16?-172-(i%3)*3:-236+(i%26)*11,z=i<16?54+i*10:204+Math.sin(i*2.6)*4;
    place(i%5===1?'palm':'acacia',x,-1.1,z,6+(i%6)*.8,i*1.9,false);
  }
  for(const [i,[x,z,height]] of courseTrees.entries())place(i%7===0?'palm':'acacia',x,groundAt(x,z),z,height,i*2.39,i%3===0);
  for(const [i,[x,z,height]] of parkBackdropTrees.entries())place(i%5===0?'palm':'acacia',x,-.13,z,height,i*1.34,false);
  for (const [i, [x, z]] of eastTrees.entries()) {
    const palm = i === 2 || i === 4;
    place(palm ? 'palm' : 'acacia', x, .48, z, palm ? 5.6 : 4.15 + i % 3 * .35, i * 2.39, i < 3);
  }
  for (const [x,z,h,a] of [[-4.64,3.45,1.29,.1],[4.84,3.44,1.46,2],[-4.44,-1.32,.8,1.4],[4.89,-3.52,1.11,.6],[-8.52,3.46,.91,2.4]]) place('plant',x,0,z,h,a);
  for(const [x,z,h,angle] of [[-6.66,20.31,1.68,1.3],[5,20.11,1.51,2.5],[11.01,20.8,1.84,.4]]) place('plant',x,0,z,h,angle);
  place('acacia',16.7,0,37.4,5.7,2.18);
  place('palm',33.4,0,39.1,7.1,-.9);
  for(const [x,z,height,rotation] of [[16.15,42.6,5.7,.8],[35.4,53.4,6.8,-1.1],[33.75,64.1,5.8,2.2]])place('palm',x,.31,z,height,rotation);
  for(const [x,z] of [[18.8,36.9],[19.47,37.05],[30.28,36.65]]){
    place('crate',x,.01,z,.30,.13*x);place('fruit',x,.29,z,.21,.5*z);
  }
  for(const [z,height,angle] of [[33.59,3.53,.29],[36.53,3.73,-1.20]])place('palm',0,.45,z,height,angle);
  for(const [x,y,z,height,angle] of [[-.54,.45,34.67,.84,1.2],[.39,.45,35.63,1.11,2.6],[-3.3,4.58,25.91,.86,.47],
    [3.3,4.58,25.91,.93,-.4],[-10.37,8.71,44.97,1.20,.83],[10.37,8.71,44.97,1.21,-.76]])place('plant',x,y,z,height,angle);
  for (const [x,z] of [[-3.35,.58],[-3.38,-2.25],[3.57,.64],[3.70,-2.1]]) {
    place('chair',x,0,z+.76,.86,Math.PI);
    place('chair',x,0,z-.76,.86,0);
  }
  for(const [x,y,z,angle] of [[5.9,.01,4.43,.14],[6.62,.01,4.32,-.08],[6.62,.32,4.32,-.1],[-5.25,.0,4.39,.36]]) {
    place('crate',x,y,z,.31,angle);
    place('fruit',x,y+.26,z,.155,angle+.45);
  }
  for (const [x,z,a] of [[5.69,3.78,.2],[6.1,3.73,-.5],[6.54,3.69,.54]]) place('fruit',x,.81,z,.19,a);
  buildInstances();
}
