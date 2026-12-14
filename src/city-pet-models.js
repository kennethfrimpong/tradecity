import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { addDogGroom, addDogWhiskers } from './city-pet-groom.js';
import { addFaceShapes, createPetExpression, earTuckShape } from './city-pet-expression.js';
import { createPetFoot, createPetReach, petPace, PET_FLOOR, PET_TURN } from './city-pet-motion.js';
import { createPetWardrobe } from './city-pet-wardrobe.js';
import { fitStudioPhone, petGloss } from './city-pet-styles.js';
import tabby from './assets/pets/tabby.glb?url';
import chihuahua from './assets/pets/chihuahua.glb?url';
import { cityPets } from './city-pet-catalog.js';
export { cityPets } from './city-pet-catalog.js';
import { refineStandingSurface, studioFloatAttribute } from './city-pet-breeds.js';
import { reshapePetGeometry } from './city-pet-shapes.js';

const {clamp,lerp,smoothstep}=THREE.MathUtils;
const shoulderTurn=new THREE.Quaternion(),verticalAxis=new THREE.Vector3(0,1,0);
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const loadedPets=new Map();
const vector=coordinates=>new THREE.Vector3(...coordinates);
const angle=(a,b)=>Math.atan2(a.z-b.z,a.y-b.y);

async function petMesh(pet) {
  if(!loadedPets.has(pet.asset)){
    const url=new URL(pet.asset,location.href);
    const model=fetch(url,{signal:AbortSignal.timeout(90000)}).then(response=>{
      if(!response.ok)throw new Error('Could not load '+pet.name+' ('+response.status+')');
      return response.arrayBuffer();
    }).then(data=>loader.parseAsync(data,new URL('.',url).href)).catch(error=>{
      loadedPets.delete(pet.asset);throw error;
    });
    loadedPets.set(pet.asset,model);
  }
  const {scene}=await loadedPets.get(pet.asset);
  scene.updateMatrixWorld(true);
  let source;
  scene.traverse(object=>{if(object.isMesh)source=object;});
  if(!source)throw new Error('The pet mesh is missing.');
  const geometry=source.geometry.clone();
  for(const name of ['position','normal','uv']){
    geometry.setAttribute(name,studioFloatAttribute(geometry.getAttribute(name)));
  }
  geometry.applyMatrix4(source.matrixWorld).rotateY(pet.yaw)
    .translate(pet.centerX??0,0,0).scale(pet.scale,pet.scale,pet.scale);
  const shape=pet.shape?reshapePetGeometry(geometry,pet.scale,pet.shape):null;
  const dog=pet.asset===chihuahua;
  const coat=pet.coat??(dog?'cream':pet.asset===tabby?'tabby':null);
  const material=coat?coatMaterial(source.material,coat):source.material.clone();
  return {geometry,material,shape,strands:dog?coatMaterial(source.material,coat,true):null};
}

function coatMaterial(base,coat,strands=false) {
  const material=base.clone();
  const dog=!['tabby','black','calico'].includes(coat);
  if(dog)material.metalness=0;
  if(strands){
    material.side=THREE.DoubleSide;
    material.vertexColors=true;
    material.roughnessMap=material.normalMap=null;
  }
  // The base's own eyes and nose stay; the nose takes the coat's nose colour.
  const keepFace=nose=>`
    float eyeCup = length(vec2((abs(rest.x) - .138) / .056, (rest.y - .427) / .047));
    float eyeKeep = (1. - smoothstep(.61, 1.12, eyeCup)) * smoothstep(.756, .796, rest.z);
    float noseTip = (1. - smoothstep(.43, 1., length(rest.xy - vec2(0., .328)) * 19.)) * smoothstep(.851, .912, rest.z);
    diffuseColor.rgb = mix(mix(diffuseColor.rgb, ${nose} + sampleDepth * .05, noseTip), original, eyeKeep);`;
  const marks=coat==='black'? `
    vec3 fur = vec3(.015, .012, .014) + sampleDepth * vec3(.049, .046, .051);
    float eyeBand = smoothstep(.332, .342, rest.y) * (1. - smoothstep(.364, .378, rest.y))
      * smoothstep(.143, .179, rest.z);
    float amber = smoothstep(-.014, .023, original.g - original.r)
      * smoothstep(.038, .135, original.g - original.b) * smoothstep(.14, .32, original.g);
    diffuseColor.rgb = mix(fur, original, eyeBand * amber);
  ` : coat==='black-and-tan'? `
    vec3 black = vec3(.016, .013, .015) + sampleDepth * .045;
    vec3 tan = (.61 + sampleDepth * .6) * vec3(.44, .218, .088);
    float brow = 1. - smoothstep(.40, 1., length(vec2((abs(rest.x) - .142) / .065, (rest.y - .484) / .044)));
    brow *= smoothstep(.58, .78, rest.z) * .88;
    float cheek = smoothstep(.65, .84, rest.z) * (1. - smoothstep(.318, .405, rest.y))
      * smoothstep(.041, .123, abs(rest.x));
    float toes = 1. - smoothstep(-.67 + .031 * sin(rest.z * 19.), -.43, rest.y);
    float bib = smoothstep(.292, .444, rest.z) * (1. - smoothstep(.04, .17, abs(rest.x)))
      * smoothstep(-.39, -.24, rest.y) * (1. - smoothstep(-.06, .094, rest.y));
    float ear = smoothstep(.49, .61, rest.y) * smoothstep(.355, .56, rest.z) * smoothstep(.20, .29, abs(rest.x));
    diffuseColor.rgb = mix(mix(black, tan, max(max(cheek, toes), brow)), tan * .67, max(bib *.72, ear*.72));
    float eyes = 1. - smoothstep(.63, 1.08, length(vec2((abs(rest.x) - .137) / .037, (rest.y - .426) / .035)));
    diffuseColor.rgb = mix(diffuseColor.rgb, original * .84, eyes * smoothstep(.765, .795, rest.z));
  ` : coat==='beagle'? `
    float wob = .018 * sin(rest.x * 29. + rest.z * 11.) + .022 * sin(rest.z * 19. - rest.y * 13.);
    vec3 white = (.70 + sampleDepth * .36) * vec3(.97, .94, .88);
    vec3 tan = (.46 + sampleDepth * .62) * vec3(.74, .42, .18);
    vec3 black = vec3(.018, .015, .013) + sampleDepth * .05;
    float saddle = smoothstep(-.10 + wob, .02 + wob, rest.y) * smoothstep(-.84, -.68, rest.z) * (1. - smoothstep(.12, .30, rest.z + wob));
    float under = 1. - smoothstep(-.34 + wob, -.18 + wob, rest.y);
    float chest = smoothstep(.20, .36, rest.z) * (1. - smoothstep(.02, .22, rest.y + wob)) * (1. - smoothstep(.62, .80, rest.z));
    float muzzle = smoothstep(.78, .86, rest.z) * (1. - smoothstep(.33, .40, rest.y + wob * .5));
    float blaze = (1. - smoothstep(.035, .065, abs(rest.x))) * smoothstep(.62, .72, rest.z) * smoothstep(.40, .47, rest.y) * (1. - smoothstep(.62, .70, rest.y));
    float tip = 1. - smoothstep(.05, .09, length(rest - vec3(0., .25, -.63)));
    float light = max(max(under, chest), max(max(muzzle, blaze), tip));
    diffuseColor.rgb = mix(mix(tan, black, saddle), white, light);
    ${keepFace('vec3(.035, .03, .03)')}
  ` : coat==='rabbit'? `
    float wob = .02 * sin(rest.x * 27. + rest.z * 13.) + .02 * sin(rest.z * 21. - rest.y * 15.);
    vec3 agouti = (.20 + sampleDepth * .38) * vec3(.66, .52, .38);
    vec3 cream = (.72 + sampleDepth * .30) * vec3(.95, .90, .81);
    float under = (1. - smoothstep(-.44 + wob, -.32 + wob, rest.y)) * smoothstep(-.62, -.52, rest.y) * (1. - smoothstep(.10, .30, abs(rest.x)));
    float chest = smoothstep(.26, .40, rest.z) * (1. - smoothstep(-.16, .02, rest.y + wob)) * (1. - smoothstep(.56, .72, rest.z)) * (1. - smoothstep(.08, .20, abs(rest.x)));
    float chin = smoothstep(.76, .88, rest.z) * (1. - smoothstep(.26, .34, rest.y));
    float puff = smoothstep(-.70, -.78, rest.z) * smoothstep(-.02, .06, rest.y);
    float ear = smoothstep(.53, .66, rest.y) * smoothstep(.13, .25, abs(rest.x));
    diffuseColor.rgb = mix(agouti * (1. - ear * .16), cream, max(max(under, chest), max(chin, puff)));
    ${keepFace('vec3(.50, .33, .31)')}
  ` : coat==='squirrel'? `
    float wob = .02 * sin(rest.x * 25. + rest.z * 14.) + .016 * sin(rest.z * 23. - rest.y * 12.);
    vec3 red = (.40 + sampleDepth * .58) * vec3(.80, .35, .13);
    vec3 cream = (.74 + sampleDepth * .30) * vec3(.97, .92, .83);
    float under = (1. - smoothstep(-.40 + wob, -.28 + wob, rest.y)) * smoothstep(-.60, -.50, rest.y) * (1. - smoothstep(.12, .24, abs(rest.x)));
    float chest = smoothstep(.20, .36, rest.z) * (1. - smoothstep(-.04, .14, rest.y + wob)) * (1. - smoothstep(.70, .84, rest.z)) * (1. - smoothstep(.12, .24, abs(rest.x)));
    float chin = smoothstep(.70, .86, rest.z) * (1. - smoothstep(.20, .28, rest.y));
    float ring = length(vec2((abs(rest.x) - .15) / .10, (rest.y - .425) / .085));
    ring = smoothstep(.86, .98, ring) * (1. - smoothstep(1.02, 1.16, ring)) * smoothstep(.70, .76, rest.z);
    float tail = smoothstep(-.70, -.78, rest.z) * smoothstep(-.02, .08, rest.y);
    float tips = smoothstep(.53, .66, rest.y) * smoothstep(.13, .25, abs(rest.x)) * smoothstep(.74, .86, rest.y);
    vec3 fur = mix(red, red * vec3(.86, .80, .76), tail);
    diffuseColor.rgb = mix(mix(fur, red * .45, tips), cream, max(max(under, chest), max(chin, ring * .55)));
    ${keepFace('vec3(.04, .03, .03)')}
  ` : coat==='calico'? `
    float wob = .008 * sin(rest.x * 61. + rest.z * 23.) + .006 * sin(rest.z * 47. - rest.y * 31.);
    float lum = dot(original, vec3(.2126, .7152, .0722));
    float chroma = max(max(original.r, original.g), original.b) - min(min(original.r, original.g), original.b);
    float whiteFur = smoothstep(.28, .46, lum) * (1. - smoothstep(.13, .26, chroma));
    float low = 1. - smoothstep(.11 + wob, .17 + wob, rest.y);
    float n1 = sin(rest.x * 38. + rest.z * 21. + 1.3) + sin(rest.z * 33. - rest.y * 27.) + sin(rest.y * 29. + rest.x * 24. + .7);
    float n2 = sin(rest.x * 31. - rest.z * 26. + 2.1) + sin(rest.z * 24. + rest.y * 35. + .4) + sin(rest.y * 22. - rest.x * 30. + 1.9);
    float ginger = smoothstep(.25, .65, n1 + wob * 20.);
    float dark = smoothstep(.45, .85, n2 + wob * 20.) * (1. - ginger * .85);
    vec3 white = (.70 + sampleDepth * .34) * vec3(.97, .94, .89);
    vec3 orange = (.30 + sampleDepth * .80) * vec3(.88, .47, .17);
    vec3 black = vec3(.03, .026, .024) + sampleDepth * .085;
    vec3 patched = mix(mix(white, orange, ginger), black, dark);
    // A white lower face, below the eyes, as most calicos have.
    float lowerFace = smoothstep(.29, .30, rest.y) * (1. - smoothstep(.336, .346, rest.y + wob)) * smoothstep(.10, .14, rest.z);
    diffuseColor.rgb = mix(patched, white, max(max(whiteFur, low), lowerFace));
    // The tabby's eyes, where they sit on the (turned) head; kept exactly as painted.
    float eyeKeep = max(1. - smoothstep(.017, .025, length(rest - vec3(.061, .355, .227))),
      1. - smoothstep(.017, .025, length(rest - vec3(.092, .354, .185))));
    float pink = smoothstep(.08, .16, original.r - original.g) * smoothstep(.10, .2, original.r - original.b)
      * smoothstep(.45, .6, original.r) * smoothstep(.15, .19, rest.z) * smoothstep(.30, .33, rest.y)
      * (1. - smoothstep(.04, .10, original.g - original.b));
    diffuseColor.rgb = mix(diffuseColor.rgb, original, max(eyeKeep, pink));
    float catNose = 1. - smoothstep(.006, .011, length((rest - vec3(.095, .3215, .2235)) * vec3(1., 1.5, 1.)));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.70, .42, .42) * (.7 + sampleDepth * .4), catNose);
  ` : `
    float cream = smoothstep(.21, .79, rest.z) * smoothstep(-.17, .45, rest.y);
    float back = smoothstep(-.12, .31, rest.y) * (1. - smoothstep(.06, .48, rest.z));
    diffuseColor.rgb *= mix(vec3(1.), vec3(1.045, .99, .92), .71 * cream + .29 * back);
  `;
  material.customProgramCacheKey=()=>coat+(strands?'-hair':'-surface');
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 petRest;\nvarying vec3 vPetRest;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvPetRest = petRest;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vPetRest;')
      .replace('#include <map_fragment>',`#include <map_fragment>
        vec3 rest = vPetRest;
        vec3 original = diffuseColor.rgb;
        float sampleDepth = pow(dot(original,vec3(.2126,.7152,.0722)),.66);
        ${coat==='tabby'?'':marks}
        ${!dog?`
          float undercoat=sin(rest.x*1980.+sin(rest.y*172.)*3.+rest.z*620.);
          float nap=1.-smoothstep(.12,.65,fwidth(rest.x)*300.);
          diffuseColor.rgb*=1.+.085*nap*undercoat;
        `:''}
        ${dog?`
          float fiber = rest.x * 1320. + rest.z * 549. + sin(rest.y * 127. + rest.z * 54.) * 1.3;
          float visibility = 1. - smoothstep(.42, 2.2, fwidth(fiber));
          diffuseColor.rgb *= 1. + visibility * (.096 * sin(fiber) + .06 * cos(fiber * .61 + rest.y * 102.));
        `:''}`);
    if(!dog)shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      float eyeDist=min(length(rest-vec3(.061,.355,.227)),length(rest-vec3(.092,.354,.185)));
      roughnessFactor=mix(.19,clamp(roughnessFactor,.72,.97),smoothstep(.013,.024,eyeDist));
    `);
    if(dog&&!strands)shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      float cup = length(vec2((abs(rest.x)-.138)/.056,(rest.y-.427)/.047));
      float iris = (1.-smoothstep(.61,1.12,cup))*smoothstep(.756,.796,rest.z);
      float nose = (1.-smoothstep(.43,1.,length(rest.xy-vec2(0.,.328))*19.))*smoothstep(.851,.912,rest.z);
      float wet = max(iris,nose*.82);
      roughnessFactor = mix(clamp(roughnessFactor,.76,.96),.22,wet);
    `);
  };
  return material;
}

function rigPetModel(pet,geometry,material,strands,sourceBones,shape) {
  const hips=vector(pet.hips).multiplyScalar(pet.scale);
  const bones=[],points=[];
  const model=new THREE.Group();
  const root=new THREE.Bone();
  bones.push(root);points.push(hips);
  function joint(parent,point) {
    const bone=new THREE.Bone(),center=point.clone();
    bone.position.copy(center).sub(points[parent]);
    bones[parent].add(bone);points.push(center);bones.push(bone);
    return bones.length-1;
  }
  const spine=joint(0,hips);
  const neck=joint(spine,vector(pet.neck).multiplyScalar(pet.scale));
  const head=joint(neck,vector(pet.head).multiplyScalar(pet.scale));
  const jaw=joint(head,vector(pet.jaw).multiplyScalar(pet.scale));
  const ears=[-1,1].map(side=>joint(head,vector(pet.ear).multiplyScalar(pet.scale).multiply(new THREE.Vector3(side,1,1))));
  const tail=joint(0,vector(pet.tail).multiplyScalar(pet.scale));
  function makeLeg(kind,side) {
    const fore=kind==='fore',chain=pet[kind].map(coordinates=>{
      const p=vector(coordinates).multiplyScalar(pet.scale);p.x*=side;
      return p;
    });
    const upper=joint(fore?spine:0,chain[0]),lower=joint(upper,chain[1]),paw=joint(lower,chain[2]);
    const [a,b,c]=chain;
    return {side,upper,lower,paw,chain,upperLength:a.distanceTo(b),lowerLength:b.distanceTo(c),upperAngle:angle(a,b),lowerAngle:angle(b,c)};
  }
  const fore=[-1,1].map(side=>makeLeg('fore',side)),hind=[-1,1].map(side=>makeLeg('hind',side));

  const vertices=geometry.getAttribute('position'),joints=[],weights=[];
  const rest=new Float32Array(vertices.count*3);
  const cat=pet.sourceRig?pet.kind==='cat':pet.hips[1]>0;
  const native=Boolean(sourceBones);
  const labeled={hips:0,spine,neck,head,jaw,tail,'ear-left':ears[0],'ear-right':ears[1]};
  for(const [kind,limbs] of [['fore',fore],['hind',hind]])for(const item of limbs){
    const side=item.side<0?'left':'right';
    for(const joint of ['upper','lower','paw'])labeled[kind+'-'+side+'-'+joint]=item[joint];
  }
  const sourceIndices=native?geometry.getAttribute('skinIndex'):null;
  const sourceWeights=native?geometry.getAttribute('skinWeight'):null;
  const schema=cat?{
    bodyLow:.097,bodyHigh:.187,legSplit:-.012,legRadiusX:.039,legRadiusZ:.062,tailStart:-.159,tailHeight:.253,
    faceStart:.126,faceFront:.207,faceLow:.257,faceHigh:.326,jawLow:.280,jawHigh:.307,earLow:.363,earHigh:.410,
  }:{
    bodyLow:-.490,bodyHigh:-.303,legSplit:-.214,legRadiusX:.137,legRadiusZ:.190,tailStart:-.724,tailHeight:.041,
    faceStart:.446,faceFront:.763,faceLow:.078,faceHigh:.326,jawLow:.188,jawHigh:.278,earLow:.524,earHigh:.777,
  };
  for(let i=0;i<vertices.count;i++){
    // A reshaped mesh is rigged and marked on its original layout (see city-pet-shapes.js).
    const original=geometry.userData.rest;
    const x=original?original[i*3]:vertices.getX(i)/pet.scale,y=original?original[i*3+1]:vertices.getY(i)/pet.scale,
      z=original?original[i*3+2]:vertices.getZ(i)/pet.scale;
    rest.set([x,y,z],i*3);
    if(native){
      for(const lane of ['X','Y','Z','W']){
        joints.push(labeled[sourceBones[sourceIndices['get'+lane](i)]]??0);
        weights.push(sourceWeights['get'+lane](i));
      }
      vertices.setXYZ(i,vertices.getX(i)-hips.x,vertices.getY(i)-hips.y,vertices.getZ(i)-hips.z);
      continue;
    }
    const side=x<0?0:1,leg=z>schema.legSplit?fore[side]:hind[side];
    const [upper,knee,paw]=leg.chain;
    const high=y>=knee.y/pet.scale;
    const a=high?upper:knee,b=high?knee:paw;
    const along=clamp((y*pet.scale-a.y)/(b.y-a.y),0,1);
    const axisX=lerp(a.x,b.x,along)/pet.scale,axisZ=lerp(a.z,b.z,along)/pet.scale;
    const distance=Math.hypot((x-axisX)/schema.legRadiusX,(z-axisZ)/schema.legRadiusZ);
    const boundary=smoothstep(y,schema.bodyLow,schema.bodyHigh);
    const belowBelly=cat?1-smoothstep(y,.101,.125):1-smoothstep(y,-.509,-.454);
    const limb=Math.max(belowBelly,(1-boundary)*(1-smoothstep(distance,1.02,1.61))*smoothstep(Math.abs(x),cat?.006:.016,cat?.024:.07));
    const kneeY=knee.y/pet.scale,upperY=upper.y/pet.scale,pawY=paw.y/pet.scale;
    const bend=1-smoothstep(y,kneeY-(upperY-kneeY)*.42,kneeY+(upperY-kneeY)*.41);
    const toe=1-smoothstep(y,pawY-(kneeY-pawY)*.17,pawY+(kneeY-pawY)*.22);
    const neckShare=smoothstep(z,schema.faceStart-(schema.faceFront-schema.faceStart)*.49,schema.faceFront);
    const crown=cat?smoothstep(y,.274,.328)*smoothstep(z,.066,.122):
      smoothstep(y,.116,.327)*smoothstep(z,.308,.449);
    const face=Math.max(crown,smoothstep(y,schema.faceLow,schema.faceHigh)*neckShare,smoothstep(z,schema.faceStart,schema.faceFront));
    const wag=(1-smoothstep(z,schema.tailStart-.022/pet.scale,schema.tailStart+.03/pet.scale))
      *smoothstep(y,schema.tailHeight-.025/pet.scale,schema.tailHeight+.09/pet.scale);
    const bite=smoothstep(z,pet.jaw[2]-.040/pet.scale,pet.jaw[2]+.011/pet.scale)
      *(1-smoothstep(y,schema.jawLow,schema.jawHigh))*smoothstep(y,schema.jawLow-.062/pet.scale,schema.jawLow);
    const earShare=smoothstep(y,schema.earLow,schema.earHigh)*smoothstep(Math.abs(x),pet.ear[0]*.55,pet.ear[0]*1.34);
    const trunk=(1-wag)*(1-limb);
    const spineShare=smoothstep(z,pet.hips[2]-.014/pet.scale,pet.hips[2]+.145/pet.scale);
    const blend=[
      [leg.upper,limb*(1-bend)],[leg.lower,limb*bend*(1-toe)],[leg.paw,limb*toe],
      [0,trunk*(1-face)*(1-spineShare)],[spine,trunk*(1-face)*spineShare*(1-neckShare*.77)],
      [neck,trunk*(1-face)*spineShare*neckShare*.77],[tail,wag*(1-limb)],
      [head,trunk*face*(1-bite)*(1-earShare)],[jaw,trunk*face*bite],[ears[side],trunk*face*(1-bite)*earShare],
    ];
    blend.sort((a,b)=>b[1]-a[1]);
    const weight=blend[0][1]+blend[1][1]+blend[2][1]+blend[3][1]||1;
    for(let j=0;j<4;j++){joints.push(blend[j][0]);weights.push(blend[j][1]/weight);}
    vertices.setXYZ(i,vertices.getX(i)-hips.x,vertices.getY(i)-hips.y,vertices.getZ(i)-hips.z);
  }
  // Elongate along each limb's own axis. The paws translate as a unit,
  // preserving their shape, the coat UVs and the original skin weights.
  const stretches=new Map();
  for(const [limbs,factor] of [[fore,cat?1.21:1.34],[hind,cat?1.27:1.44]]){
    for(const item of limbs){
      const [a,b,c]=item.chain,axis=b.clone().sub(a),shin=c.clone().sub(b);
      const extra=axis.clone().multiplyScalar(factor-1),lowerExtra=shin.clone().multiplyScalar(factor-1);
      stretches.set(item.upper,{origin:a.clone().sub(hips),axis,extra,offset:new THREE.Vector3()});
      stretches.set(item.lower,{origin:b.clone().sub(hips),axis:shin,extra:lowerExtra,offset:extra});
      stretches.set(item.paw,{offset:extra.clone().add(lowerExtra)});
      bones[item.lower].position.multiplyScalar(factor);
      bones[item.paw].position.multiplyScalar(factor);
      b.add(extra);c.add(extra).add(lowerExtra);
      item.upperLength*=factor;item.lowerLength*=factor;
    }
  }
  const point=new THREE.Vector3(),displaced=new THREE.Vector3(),relative=new THREE.Vector3();
  for(let i=0;i<vertices.count;i++){
    point.fromBufferAttribute(vertices,i);displaced.copy(point);
    for(let j=0;j<4;j++){
      const weight=weights[4*i+j],part=stretches.get(joints[4*i+j]);
      if(!weight||!part)continue;
      displaced.addScaledVector(part.offset,weight);
      if(part.axis){
        const along=clamp(relative.copy(point).sub(part.origin).dot(part.axis)/part.axis.lengthSq(),0,1);
        displaced.addScaledVector(part.extra,weight*along);
      }
    }
    vertices.setXYZ(i,displaced.x,displaced.y,displaced.z);
  }
  geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(joints,4));
  geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  geometry.setAttribute('petRest',new THREE.BufferAttribute(rest,3));
  geometry.computeBoundingSphere();
  const skin=new THREE.SkinnedMesh(geometry,material);
  skin.castShadow=true;skin.receiveShadow=true;skin.frustumCulled=false;
  skin.add(root);
  skin.bind(new THREE.Skeleton(bones));
  model.add(skin);
  const floor=pet.floor*pet.scale+hind[0].chain[2].y-pet.hind[2][1]*pet.scale,ankleDepth=.012;
  const height=Math.min(...hind.map(({upper,chain,upperLength,lowerLength})=>{
    const reach=upperLength+lowerLength-.003;
    return chain[2].y-floor-bones[upper].position.y+
      Math.sqrt(reach*reach-(ankleDepth-bones[upper].position.z)**2);
  }));
  const chestLift=-Math.atan2(pet.neck[2]-pet.hips[2],pet.neck[1]-pet.hips[1]);
  const neckLift=-Math.atan2(pet.head[2]-pet.neck[2],pet.head[1]-pet.neck[1]);
  if(native){
    const compact=pet.kind==='dog'?.86:pet.kind==='cat'?.80:.94;
    bones[neck].position.multiplyScalar(compact);
    bones[head].position.y*=pet.kind==='dog'?.86:pet.kind==='cat'?.82:1;
  }
  const feet=hind.map(({side,chain})=>createPetFoot(side,chain));
  const react=createPetExpression(cityPets.findIndex(item=>item.name===pet.name)+1,cat);
  const armTargets=fore.map(({side,chain})=>createPetReach(chain,[side*.55,-.88,-.29]));
  const pedalTargets=hind.map(({side,chain})=>createPetReach(chain,[side*.12,.03,1]));
  const reachPhone=armTargets[1];
  const phoneTarget=new THREE.Vector3();
  const armShoulder=new THREE.Vector3(),armTarget=new THREE.Vector3(),armBend=new THREE.Vector3(),armParent=new THREE.Matrix4();
  const rideHip=new THREE.Vector3(),rideFoot=new THREE.Vector3(),rideAxis=new THREE.Vector3();
  // Where a rider puts a foot down: on the road, a little outside and ahead of that hip.
  function groundFoot(i,ground){
    const {upper,side}=hind[i];
    bones[upper].updateWorldMatrix(true,false);
    bones[upper].getWorldPosition(rideHip);
    rideFoot.copy(rideHip)
      .addScaledVector(rideAxis.setFromMatrixColumn(model.matrixWorld,0).normalize(),side*.06)
      .addScaledVector(rideAxis.setFromMatrixColumn(model.matrixWorld,2).normalize(),.04);
    rideFoot.y=ground+.012;
    return rideFoot;
  }
  let wardrobe, phone, petFur, floorOffset=0, cover=0, ready=false;
  let riderShoulderHeight=0,gaze=0,nod=0,tailLag=0;
  function pose({time=0,dt=0,phase=0,gait=0,attention=0,pitch=0,run=0,speed=0,turnRate=0,pace=petPace(cat,0),talk=0,gesture=0,wave=0,call=0,ride=null,crouch=0,tuck=0,drift=null}={}){
    const stride=phase*PET_TURN;
    const walkWeight=gait*(1-run),runWeight=gait*run,restWeight=1-gait;
    const step=Math.sin(stride),rock=step*gait;
    const headingLean=clamp(turnRate*.039,-.15,.15)*gait;
    const rhythm=Math.cos(stride*2+.63);
    const lean=ride?ride.riderLean*ride.mount:walkWeight*.025+runWeight*.13+crouch*.30;
    const breath=Math.sin(time*1.86);
    const stand=chestLift+(native?.042:0)+lean+breath*(.003+restWeight*.010);
    // The pelvis turns furthest at each heel strike, the reaching leg's hip forward; the shoulders
    // answer the other way and the neck takes it out again, so the head keeps looking ahead.
    // Kept to a person's few degrees (2026-12-07: pets swung side to side far more than people).
    const hipTurn=Math.cos(stride)*(.07*walkWeight+.095*runWeight);
    const balance=(Math.sin(time*.76)*.014-.008)*restWeight;
    // The pelvis shifts over each stance foot only a little, as a person's does.
    const sway=step*((cat?.007:.005)*walkWeight+.006*runWeight)+gesture*.012+balance;
    // A person's stance leg straightens under the body: only a small bob, not a crouch.
    const travelHeight=((cat?-.012:-.007)-.011*rhythm)*walkWeight+
      (-.038+.044*Math.cos(2*stride+1))*runWeight;
    const expression=react(time,dt,gait,talk,wave);
    const standingExtension=ready?(cat?.016:.013)*restWeight:0;
    root.position.set(sway,height-(cat?.023:.015)+standingExtension+travelHeight+breath*restWeight*.002,0);
    // Crouching drops the hips; the feet stay planted and the knees take it.
    root.position.y-=crouch*height*.40;
    // Stopped, the rider puts the left foot down; walking the ride backwards puts both down.
    const footDown=ride&&!ride.chair?[1-smoothstep(ride.speed,.025,.20),smoothstep(-ride.speed,.02,.12)]:[0,0];
    if(ride){
      root.position.set(sway*(1-ride.mount),lerp(root.position.y,ride.seatHeight,ride.mount),ride.seatDepth*ride.mount);
      // A short-legged rider can't reach the road from the saddle. It slides forward and down off it,
      // only as far as the foot needs (a cat's long legs reach without moving).
      const down=footDown[0]*ride.mount;
      if(down>.001){
        const {upperLength,lowerLength}=hind[0];
        groundFoot(0,ride.ground??.026);
        const scale=model.getWorldScale(rideAxis).x,reach=(upperLength+lowerLength)*scale*.95;
        const across=Math.hypot(rideHip.x-rideFoot.x,rideHip.z-rideFoot.z);
        const drop=clamp(rideHip.y-rideFoot.y-Math.sqrt(Math.max(0,reach*reach-across*across)),0,.12)/scale;
        root.position.y-=drop*down;
        root.position.z+=drop*(ride.motor?.35:.9)*down;
      }
    }
    root.rotation.set(0,hipTurn,headingLean*.38-Math.cos(stride)*walkWeight*.007-balance*.28);
    // The shoulders answer the hips by turning about the vertical. (As the Euler Y of the pitched-up
    // spine this was a sideways roll that swung the whole upper body left and right.)
    bones[spine].rotation.set(stand,0,headingLean-rock*.012+gesture*.024);
    bones[spine].quaternion.premultiply(shoulderTurn.setFromAxisAngle(verticalAxis,-hipTurn*1.85));
    const damp=THREE.MathUtils.damp;
    gaze=damp(gaze,clamp(-attention*.61-turnRate*.042,-.58,.58)*(1-call),11,dt);
    nod=damp(nod,clamp(pitch*.46,-.19,.26)+call*.16,9,dt);
    tailLag=damp(tailLag,clamp(-turnRate*.17,-.52,.52),6,dt);
    bones[neck].rotation.set(neckLift-stand+lean*.42+nod*.27,hipTurn*.80+gaze*.24,-headingLean*.33);
    bones[head].rotation.set(-neckLift+nod*.73+expression.pitch-Math.sin(stride*2)*gait*.018,
      (pet.lookYaw??0)+gaze*.76+expression.yaw+gesture*.15,expression.roll-headingLean*.38);
    bones[jaw].rotation.x=(native&&pet.kind==='dog'?-.11:0)+talk*.081+expression.mouth*.09;
    if(skin.morphTargetInfluences){
      skin.morphTargetInfluences[0]=expression.blink;
      skin.morphTargetInfluences[1]=expression.cheek;
    }
    bones[tail].rotation.set(pet.kind==='cat'?.42+gait*.14:cat?-.72+gait*.23:pet.kind==='squirrel'?-.22:-.03+gait*.13,
      tailLag+Math.sin(time*(cat?1.96:3.7)+Math.sin(time*.93))*(gait*.28+(cat?.20:.24)),rock*.21-headingLean*.7);
    cover=THREE.MathUtils.damp(cover,wardrobe?.earCover??0,19,dt);
    if(skin.morphTargetInfluences)skin.morphTargetInfluences[2]=cover;
    if(petFur)petFur.morphTargetInfluences[0]=cover;
    ears.forEach((i,j)=>{
      const ear=(expression.ears*(j===0?-.63:1)+gaze*(j===0?.42:.31)-.18*runWeight)*(1-cover*.83);
      bones[i].rotation.set(talk*.10+Math.sin(time*2.75+j*2.7)*.026+Math.abs(ear)*.26+cover*.27,
        ear+Math.sin(time*2.12+j*3.0)*.035,ear*.27+(j===0?-1:1)*cover*.53);
    });
    const sleeveClearance=wardrobe?.dressed?(cat?.030:.015):0;
    // Not while rigging: the mesh, fur and garments are bound in the original arm pose.
    const hang=ready?(1-tuck)*(ride?1-ride.mount:1)*(1-crouch*.7):0;
    for(const item of fore){
      const {upper,lower,paw,side,upperAngle,lowerAngle}=item;
      const hand=side>0?gesture:gesture*.22;
      const armPhase=Math.sin(stride+side*.13);
      const swing=side*armPhase*(walkWeight*(cat?.34:.32)+runWeight*.66);
      const aim=-.040-restWeight*.025+swing-hand*1.09-tuck*.55;
      const chestY=points[upper].y-hips.y,chestZ=points[upper].z-hips.z;
      const riderReach=ride?Math.sin(lean)*riderShoulderHeight*.94:0;
      const shoulderDepth=chestY*Math.sin(stand)+chestZ*Math.cos(stand)-.022-.035*hang-riderReach;
      bones[upper].position.set(points[upper].x-hips.x+side*((native?.007:.015)+runWeight*.007+sleeveClearance),
        chestY-shoulderDepth*Math.sin(stand)+Math.max(0,-swing)*.027,chestZ-shoulderDepth*Math.cos(stand));
      bones[upper].rotation.set(aim-stand-upperAngle,side*(hand*.27-swing*.13),
        side*((native?.091:.127)+hand*.27+wave*.19+Math.abs(swing)*.08+sleeveClearance*3));
      const flex=.081*restWeight+.16*walkWeight+.92*runWeight+Math.max(0,-swing)*.26+hand*.76;
      bones[lower].rotation.set(-flex+upperAngle-lowerAngle,-side*(.066+.14*runWeight),
        side*(.021+.065*runWeight));
      bones[paw].rotation.set(-.080-hand*.20-swing*.15+runWeight*.12,
        side*(.11+walkWeight*.05+runWeight*.17),side*.047);
    }
    // Upright like a person: the forelegs hang at the sides as arms and swing from the shoulder,
    // each against the leg on its own side, elbows bending back, more on the back swing and the run.
    if(hang>.001){
      model.updateWorldMatrix(true,true);
      for(const item of fore){
        const {upper,lower,paw,side,upperLength,lowerLength}=item;
        const hand=side>0?gesture:gesture*.22;
        const weight=hang*(1-smoothstep(hand,.02,.4));
        if(weight<.001)continue;
        const legAhead=Math.cos(stride+(side>0?Math.PI:0));
        // Hands rest a little ahead of the hip line and swing about that. The back swing stays
        // shallower: an animal's shoulder skin tears if the arm goes far behind the body.
        const sway=-legAhead*(walkWeight*(cat?.50:.56)+runWeight*.85);
        const swing=.16+.12*runWeight+(sway<0?sway*(cat?.45:.62):sway);
        const back=Math.max(0,-swing);
        const arm=upperLength+lowerLength;
        const reach=arm*(.988-walkWeight*(.035+.12*back)-runWeight*(.30+.16*back));
        const out=(cat?.13:.13)+sleeveClearance*2.2+runWeight*.05;
        bones[upper].getWorldPosition(armShoulder);model.worldToLocal(armShoulder);
        armTarget.set(side*Math.sin(out),-Math.cos(out)*Math.cos(swing),Math.sin(swing))
          .multiplyScalar(reach).add(armShoulder);
        model.localToWorld(armTarget);
        armBend.set(side*(cat?.16:.28),-.12-runWeight*.3,-1).transformDirection(model.matrixWorld)
          .transformDirection(armParent.copy(bones[upper].parent.matrixWorld).invert());
        armTargets[fore.indexOf(item)](bones[upper],bones[lower],bones[paw],armTarget,weight,'relaxed',
          1.0+back*.25+runWeight*.20,armBend);
      }
    }
    if(phone){
      phone.group.visible=call>.15;
      if(call>.001){
        phone.grip.getWorldPosition(phoneTarget);
        const {upper,lower,paw}=fore[1];
        reachPhone(bones[upper],bones[lower],bones[paw],phoneTarget,call);
      }
    }
    if(ride){
      for(const [i,{upper,lower,paw}] of fore.entries()){
        ride.contacts.hands[i].getWorldPosition(phoneTarget);
        armTargets[i](bones[upper],bones[lower],bones[paw],phoneTarget,ride.mount,worldYaw(model),.40);
      }
      for(const [i,{upper,lower,paw}] of hind.entries()){
        feet[i]({model,root,upper:bones[upper],lower:bones[lower],paw:bones[paw],phase,pace,gait,run,speed,turnRate,
          floor:floor-floorOffset,cat,drift});
        ride.contacts.feet[i].getWorldPosition(phoneTarget);
        // A foot that comes off the pedal goes down on the road beside the frame.
        const support=footDown[i];
        if(support>0)phoneTarget.lerp(groundFoot(i,ride.ground??.026),support);
        pedalTargets[i](bones[upper],bones[lower],bones[paw],phoneTarget,ride.mount,worldYaw(model));
      }
    }else hind.forEach(({upper,lower,paw},i)=>feet[i]({model,root,upper:bones[upper],lower:bones[lower],paw:bones[paw],
      // In the air the feet draw up under the body.
      phase,pace,gait,run,speed,turnRate,floor:floor-floorOffset-tuck*height*.34,cat,drift}));
    wardrobe?.tick(time,phase,gait,run,expression.blink);
  }
  pose();
  model.updateMatrixWorld(true);
  const face=bones[head].getWorldPosition(new THREE.Vector3());
  const shoulder=bones[fore[0].upper].getWorldPosition(new THREE.Vector3());
  riderShoulderHeight=shoulder.y-root.position.y;
  const riderFit={stature:face.y,arm:fore[0].upperLength+fore[0].lowerLength,
    shoulderHeight:riderShoulderHeight,shoulderWidth:Math.abs(shoulder.x)};
  const form=pet.kind??(cat?'tabby':null);
  shapeStandingRest(skin,root.position.y,face.y,[0,spine,neck],form);
  if(form)refineStandingSurface(geometry,root.position.y,face.y,form);
  geometry.computeBoundingBox();
  floorOffset=PET_FLOOR-geometry.boundingBox.min.y;
  if(!native)addFaceShapes(skin,cat,pet.scale);
  if(pet.faceOnly)return {skin};
  if(strands){
    petFur=addDogGroom(model,skin,strands);
    petFur.geometry.morphTargetsRelative=true;
    petFur.geometry.morphAttributes.position=[earTuckShape(petFur.geometry,cat)];
    petFur.updateMorphTargets();
    addDogWhiskers(bones[head],points[head],pet.scale,Boolean(pet.coat),shape);
  }
  if(!native){
    const gloss=petGloss(material,cat,Boolean(pet.coat||strands||pet.asset===tabby));
    phone=fitStudioPhone({cat});
    const mount=new THREE.Group();
    mount.matrix.copy(bones[head].matrixWorld).invert();mount.matrixAutoUpdate=false;
    mount.add(phone.group);bones[head].add(mount);
    wardrobe=createPetWardrobe({body:skin,cat,root,spine:bones[spine],neck:bones[neck],head:bones[head],
      thighs:hind.map(({upper})=>bones[upper]),groom:petFur,gloss});
  }
  ready=true;
  return {group:model,pose,wardrobe,riderFit,phone:Boolean(phone),headHeight:face.y,headDepth:face.z+.082,pace:run=>petPace(cat,run),
    cat,skin,legLength:hind[0].upperLength+hind[0].lowerLength};
}

const facingScratch=new THREE.Vector3();
// The direction the pet faces in the world, also when it sits inside a turned player group.
function worldYaw(model) {
  facingScratch.set(0,0,1).transformDirection(model.matrixWorld);
  return Math.atan2(facingScratch.x,facingScratch.z);
}

function shapeStandingRest(mesh,pelvisY,headY,torsoJoints,kind) {
  mesh.skeleton.update();
  const p=mesh.geometry.getAttribute('position'),n=mesh.geometry.getAttribute('normal');
  const joints=mesh.geometry.getAttribute('skinIndex'),weights=mesh.geometry.getAttribute('skinWeight');
  const rest=new Float32Array(p.count*3),directions=new Float32Array(p.count*3);
  const base=new THREE.Vector3(),tip=new THREE.Vector3(),normal=new THREE.Vector3();
  for(let i=0;i<p.count;i++){
    const grip=torsoJoints.includes(joints.getX(i))*weights.getX(i)+torsoJoints.includes(joints.getY(i))*weights.getY(i)+
      torsoJoints.includes(joints.getZ(i))*weights.getZ(i)+torsoJoints.includes(joints.getW(i))*weights.getW(i);
    base.fromBufferAttribute(p,i);
    tip.copy(base).addScaledVector(normal.fromBufferAttribute(n,i),.001);
    mesh.applyBoneTransform(i,base);
    mesh.applyBoneTransform(i,tip);
    const level=(base.y-pelvisY)/(headY-pelvisY);
    const chest=smoothstep(level,.13,.48)*(1-smoothstep(level,.72,.99));
    const nape=smoothstep(level,.61,.84)*(1-smoothstep(level,.96,1.19))*(1-smoothstep(base.z,-.067,-.009));
    const waist=smoothstep(level,-.17,.09)*(1-smoothstep(level,.22,.54));
    tip.sub(base);
    tip.z*=1-.36*chest*grip;
    tip.normalize();
    base.z+=grip*(nape*.052-chest*(.033+.32*base.z)-waist*clamp(base.z-.016,0,.18)*.25);
    if(kind==='tabby'){
      const thigh=smoothstep(level,-.31,-.09)*(1-smoothstep(level,.04,.24));
      const upperLeg=1-grip*.36;
      base.z+=thigh*upperLeg*clamp(-base.z+.012,-.07,.11)*.36;
      base.x*=1-thigh*upperLeg*.055;
      const collar=smoothstep(level,.46,.69)*(1-smoothstep(level,.83,1.04));
      base.z+=grip*collar*(base.z<-.055?.032:-.010);
    }else if(kind){
      // Keep the chest and waist connected as the originally horizontal torso is straightened.
      const belly=smoothstep(level,-.12,.13)*(1-smoothstep(level,.38,.73));
      const collar=smoothstep(level,.38,.62)*(1-smoothstep(level,.80,1.01));
      const neckWidth=kind==='cat'?.23:kind==='dog'?.19:.12;
      base.x*=1+grip*(belly*.21+collar*neckWidth);
      const breast=clamp(base.z-.045,0,.16);
      base.z+=grip*(belly*clamp(base.z+.032,-.08,.10)*.28-collar*breast*(kind==='dog'?.67:.42));
      const croup=smoothstep(level,-.31,-.05)*(1-smoothstep(level,.04,.28));
      base.z+=croup*clamp(-base.z-.048,0,.16)*(kind==='rabbit'?.25:.49);
      if(kind==='squirrel')base.x*=1-.14*smoothstep(level,.90,1.29);
    }
    rest.set(base.toArray(),i*3);directions.set(tip.toArray(),i*3);
  }
  mesh.geometry.setAttribute('position',new THREE.BufferAttribute(rest,3));
  mesh.geometry.setAttribute('normal',new THREE.BufferAttribute(directions,3));
  mesh.geometry.computeBoundingSphere();
  mesh.bind(mesh.skeleton);
}

export async function createCityPet(pet) {
  const fitting=await petMesh(pet);
  const {geometry,material,strands,names,shape}=fitting;
  return rigPetModel(fitting.pet??pet,geometry,material,strands,names,shape);
}
