import {extensions,reserveOffset,streetGardens} from './city-roads.js';
import { districtTrees, inArena } from './sports-layout.js';
import { courseTrees,groundAt,sideTrees } from './lakeside-grounds.js';
import { commonsTrees } from './park-commons.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { parkBackdropTrees, parkTrees } from './accra-park-layout.js';
import {makeCrowns} from './canopy.js';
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
  // The far tree shares all textures, vertex data and wind animation with
  // the close model. Only the index buffer changes (tools/tree-lod.mjs).
  const lodData=fetch(new URL('./assets/market/shade-tree-lod.bin',import.meta.url))
    .then(r=>r.ok?r.arrayBuffer():null).catch(()=>null);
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
  const indices=new Uint16Array(await lodData),farTrees=new Map();
  let cursor=0;
  models.get('acacia').pivot.traverse(part=>{
    if(!part.isMesh)return;
    const size=indices[cursor++],length=indices[cursor++];
    const source=part.geometry;
    if(size===source.attributes.position.count&&length&&cursor+length<=indices.length){
      const reduced=new THREE.BufferGeometry();
      for(const [name,attr] of Object.entries(source.attributes))reduced.setAttribute(name,attr);
      reduced.setIndex(new THREE.BufferAttribute(indices.subarray(cursor,cursor+length),1));
      farTrees.set(source,reduced);
    }
    cursor+=length;
  });
  // Every tree, plant, crate and chair of one kind is drawn together: each part of the model
  // becomes one InstancedMesh (split by whether it casts shadows) instead of a clone per spot.
  const placements=new Map(),bases=[];
  const transform=new THREE.Object3D();
  function place(id,x,y,z,height,angle,shadows=true) {
    const {height:original} = models.get(id);
    transform.position.set(x,y,z);
    transform.rotation.set(0,angle,0);
    const scale=height/original;
    const variety=.5+.5*Math.sin(x*7.13+z*13.76);
    if(id==='acacia'){
      // Broad, spreading umbrellas alternate with upright, narrower street trees.
      const width=variety<.31?.61:variety>.74?1.28:1;
      bases.push({x,y,z,h:height,aspect:width});
      transform.scale.set(scale*width,scale,scale*width*(.86+.22*variety));
    }else if(id==='palm'){
      transform.rotation.z=(variety-.5)*.12;
      transform.scale.set(scale*(.88+variety*.3),scale,scale*(1.2-variety*.26));
    }else transform.scale.setScalar(scale);
    transform.updateMatrix();
    const key=id+(shadows?':shadow':':flat')+(z>194?':south'+Math.floor(z/100):'');
    if(!placements.has(key))placements.set(key,{id,shadows,matrices:[]});
    placements.get(key).matrices.push(transform.matrix.clone());
  }
  const breeze={value:0};
  const windEnabled=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  function animateCanopy(part,mesh){

    const mat=part.material.clone();
    mat.customProgramCacheKey=()=> 'tree-wind-v2';
    part.geometry.computeBoundingBox();
    const box=part.geometry.boundingBox,height=Math.max(.01,box.max.y-box.min.y);
    mat.onBeforeCompile=shader=>{
      shader.uniforms.treeTime=breeze;
      shader.uniforms.treeHeight={value:height};
      shader.uniforms.treeBase={value:box.min.y};
      shader.vertexShader='varying vec2 leafShade; uniform float treeTime,treeHeight,treeBase;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float crown=smoothstep(.38,1.,(position.y-treeBase)/treeHeight);
        vec2 site=instanceMatrix[3].xz;
        float phase=treeTime+dot(site,vec2(.19,.23));
        float gust=smoothstep(-.38,.96,sin(.62*treeTime+dot(site,vec2(.043,.078))));
        float sway=(.008+.013*gust)*sin(phase)+.003*sin(phase*2.1+position.z);
        float flutter=.003*gust*sin(phase*4.3+dot(position.xz,vec2(6.,8.)));
        float farFade=1.-smoothstep(23.,90.,distance(site,cameraPosition.xz));
        transformed.x+=treeHeight*crown*(sway+flutter*farFade);
        transformed.z+=treeHeight*crown*(sin(phase*.79)*.005+flutter*farFade);
        leafShade=vec2(fract(sin(dot(floor(site),vec2(7.4,33.1)))*734.51),crown);
      `);
      shader.fragmentShader='varying vec2 leafShade;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float foliage=smoothstep(.006,.06,diffuseColor.g-diffuseColor.b);
        vec3 tone=mix(vec3(.65,.94,.78),vec3(1.29,1.12,.74),leafShade.x);
        diffuseColor.rgb*=mix(vec3(1.),tone*(.82+.37*leafShade.y),foliage);
      `);
    };
    mesh.material=mat;
    mesh.onBeforeRender=()=>{breeze.value=windEnabled?performance.now()*.001:0;};
  }
  function buildInstances(){
    const instance=new THREE.Matrix4(),treeBatches=[],crowns=makeCrowns(scene,bases,windEnabled);
    for(const {id,shadows,matrices} of placements.values()){
      const {pivot}=models.get(id);
      pivot.updateMatrixWorld(true);
      const tree=id==='acacia'||id==='palm';
      const parts=[],far=[];
      if(tree){
        const bounds=new THREE.Box3().setFromObject(pivot).getBoundingSphere(new THREE.Sphere());
        bounds.radius*=1.16; // include the moving canopy
        treeBatches.push({id,parts,far,shadows,bounds:matrices.map(m=>bounds.clone().applyMatrix4(m))});
      }
      pivot.traverse(part=>{
        if(!part.isMesh)return;
        const mesh=new THREE.InstancedMesh(part.geometry,part.material,matrices.length);
        if(tree)animateCanopy(part,mesh);
        matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,instance.multiplyMatrices(matrix,part.matrixWorld)));
        mesh.instanceMatrix.needsUpdate=true;
        mesh.castShadow=shadows;mesh.receiveShadow=true;
        mesh.computeBoundingSphere();
        if(tree){
          mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          const source=mesh.instanceMatrix.array.slice();
          parts.push({mesh,source});
          if(id==='acacia'){
            const distant=new THREE.InstancedMesh(farTrees.get(part.geometry)??part.geometry,mesh.material,matrices.length);
            distant.onBeforeRender=mesh.onBeforeRender;
            distant.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
            distant.boundingSphere=mesh.boundingSphere.clone();
            distant.count=0;
            scene.add(distant);
            far.push({mesh:distant,source});
          }
        }
        scene.add(mesh);
      });
    }
    // Frustum testing a whole forest as one mesh used to submit every tree
    // in the district. Pack just the visible transforms for each camera,
    // keeping nearby off-screen casters for shadows on the pavement.
    const clip=new THREE.Matrix4(),view=new THREE.Frustum();
    function pack(camera,race=false){
      clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      view.setFromProjectionMatrix(clip);
      const {x,y,z}=camera.position;
      const indoor=inArena(x,z)&&z>229&&y<13&&y>0;
      crowns.pack(camera,view,race,indoor);
      const reach=race?115:camera.far;
      const detail=Math.max(20,Math.min(45,24*65/(camera.fov||65)));
      for(const {parts,far,bounds,shadows} of treeBatches){
        let count=0,reduced=0;
        for(let i=0;i<bounds.length;i++){
          const sphere=bounds[i],d=sphere.center.distanceToSquared(camera.position);
          if(d>(reach+sphere.radius)**2)continue;
          if(indoor&&sphere.center.z>224)continue;
          if(!view.intersectsSphere(sphere)&&(race||!shadows||d>22**2))continue;
          const distant=far.length&&d>detail**2;
          const n=distant?reduced++:count++;
          for(const {mesh,source} of distant?far:parts){
            const dest=mesh.instanceMatrix.array;
            for(let k=0;k<16;k++)dest[n*16+k]=source[i*16+k];
          }
        }
        upload(parts,count);
        upload(far,reduced);
      }
    }
    function upload(parts,count){
      for(const {mesh} of parts){
        mesh.count=count;
        if(!count)continue;
        mesh.instanceMatrix.clearUpdateRanges();
        mesh.instanceMatrix.addUpdateRange(0,count*16);
        mesh.instanceMatrix.needsUpdate=true;
      }
    }
    const previous=scene.onBeforeRender;
    scene.onBeforeRender=function(renderer,sceneArg,camera,...rest){
      previous.call(this,renderer,sceneArg,camera,...rest);
      pack(camera);
    };
    return {trees:[crowns.cards,...treeBatches.flatMap(batch=>[...batch.parts,...batch.far].map(part=>part.mesh))],pack};
  }
  for(const [id,x,z,h,angle] of [['acacia',-10.5,5.85,5.4,.6],['acacia',14.7,6.6,5.35,-.8],['palm',-17,1.8,5.2,-1.55],['acacia',-19,-8.9,7.6,1],['palm',9,-8.6,8.3,-.8],['palm',22,19.4,6.7,-.3],['acacia',-23,15.7,6.4,2.3]])place(id,x,0,z,h,angle);
  for(const [i,[x,z]] of grove.entries()){
    const palm=i%3===1||i>9;
    place(palm?'palm':'acacia',x,.055,z,palm?5.7+(i%3)*.44:4.1+(i%4)*.36,i*2.39,false);
  }
  for (const [i,[x,z,height,palm]] of [...parkTrees,...commonsTrees].entries())place(palm?'palm':'acacia',x,.006,z,height,i*2.39,i%12===0);
  for(const [i,[x,z]] of streetGardens.entries()){
    place(i%3?'palm':'acacia',x,.34,z,5.8+Math.sin(i)*1.2,i*2.12,true);
  }
  for(let i=0;i<17;i++){
    const z=283+i*7.78;
    if(Math.abs(z-311)>5)place('palm',209+3.1*Math.sin(i*2.47),.05,z,5.65+1.8*Math.sin(i*4.7),i*1.83,false);
  }
  // Stagger the shelter belts so the next district has room for development.
  for(const [x,z,dx,dz] of extensions){
    for(let i=0;i<32;i++){
      const s=22+i*6.13+2*Math.sin(i+x);
      if(x===-96&&s<69)continue;
      const lateral=reserveOffset(s)+(i%2?1:-1)*(9+5*Math.cos(i*1.79)**2);
      place(i%3?'palm':'acacia',x+dx*s-dz*lateral,-.18,z+dz*s+dx*lateral,6.6+i%6,i*1.73,false);
    }
  }
  // Groves around the gallery, driving range and horizon frame the playable district.
  // Clustered woodland beyond the fence, sharing the street tree instances.
  for(let i=0;i<100;i++){
    const h=8+5*Math.abs(Math.cos(i*6.18)),z=162+i*2.54;
    if(Math.abs(z-206)>8)place('acacia',-171-6*Math.sin(i*23.61),-.18,z,h,i*1.2,false);
    if(i%2&&Math.abs(-163+i*3-30)>8)place('acacia',-163+i*3, -.18,425+5*Math.sin(i),h,i*3.71,false);
  }
  for(const x of [42.64,119.36])for(const z of [228,238,251,262,275])place('plant',x,5.4,z,1.67,z*.67,false);
  for(const [i,[x,z,h,palm]] of districtTrees.entries())place(palm?'palm':'acacia',x,.01,z,h,i*2.4,i%7===0);
  for(const [i,[x,z,h]] of sideTrees.entries())place(i%5===0?'palm':'acacia',x,.01,z,h,i*2.4,false);
  for(let i=0;i<42;i++){
    const x=i<16?-172-(i%3)*3:-236+(i%26)*11,z=i<16?54+i*10:221+Math.sin(i*2.6)*4;
    place(i%5===1?'palm':'acacia',x,-.18,z,6+(i%6)*.8,i*1.9,false);
  }
  for(const [i,[x,z,height]] of courseTrees.entries())place(i%7===0?'palm':'acacia',x,groundAt(x,z),z,height,i*2.39,i%3===0);
  for(let i=0;i<145;i++){
    const x=-158+(i*27.51%303),z=10+(i*23.84%400);
    if(Math.abs(x-30)>8&&i%2)place('acacia',x,-.16,431+8*Math.sin(i),6+i%6,i*2.7,false);
    if(Math.abs(z-206)>9&&Math.abs(z-288)>8&&z>20)place(i%6?'acacia':'palm',144+5*Math.sin(i),-.17,z,6+i%6,i*2.3,false);
    if(i%2&&Math.abs(x-128)>8)place('acacia',x,-.16,-13-4*Math.sin(i),7+i%5,i*2.1,false);
  }
  for(const [i,[x,z,height]] of parkBackdropTrees.entries())if(x>82&&x<89&&Math.abs(z-125)>4)place(i%5===0?'palm':'acacia',x,-.13,z,height,i*1.34,false);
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
  return buildInstances();
}
