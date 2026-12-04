import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import tabby from './assets/pets/tabby.glb?url';
import chihuahua from './assets/pets/chihuahua.glb?url';

const basePets=[
  { name:'Kofi',breed:'Brown mackerel tabby',color:'#a28668',asset:tabby,scale:2.15,yaw:.66,centerX:.038,lookYaw:-.59,floor:.008,
    hips:[0,.237,-.142],neck:[-.010,.269,.125],head:[-.007,.328,.168],
    fore:[[.058,.211,.119],[.058,.115,.112],[.057,.020,.124]],
    hind:[[.063,.215,-.132],[.064,.090,-.122],[.059,.019,-.159]],
    tail:[.003,.265,-.168],jaw:[-.007,.303,.194],ear:[.038,.373,.173],
    lines:['Is that mango for me? I’ve been waiting by the stall.','Meet me by the park gate. I know a shortcut.'] },
  { name:'Sena',breed:'Cream Chihuahua',color:'#b2a08b',asset:chihuahua,scale:.49,yaw:0,floor:-.907,
    hips:[0,-.142,-.552],neck:[0,.015,.369],head:[0,.305,.595],
    fore:[[.214,-.224,.225],[.219,-.552,.252],[.204,-.837,.282]],
    hind:[[.216,-.198,-.568],[.219,-.590,-.748],[.190,-.843,-.724]],
    tail:[.002,.046,-.723],jaw:[0,.244,.773],ear:[.206,.542,.555],
    lines:['Wait for me. My legs are shorter than yours.','I’ll race you to that bench. Ready?'] },
];

export const cityPets=[
  basePets[0],
  {...basePets[0],name:'Esi',breed:'Black shorthair',color:'#5c5759',coat:'black',
    lines:['I called next at the Oware table. Are you coming?','I think they saved us a seat under the light.']},
  basePets[1],
  {...basePets[1],name:'Kweku',breed:'Black-and-tan Chihuahua',color:'#72574a',coat:'black-and-tan',
    lines:['Hold on. I want to see what they’re selling.','That bench over there is free. Come on.']},
];

const {clamp,lerp,smoothstep}=THREE.MathUtils;
const TAU=2*Math.PI;
export const petStrideRate=6.8;
const stanceFraction=.60;
const loader=new GLTFLoader();
const loadedPets=new Map();
const vector=coordinates=>new THREE.Vector3(...coordinates);
const angle=(a,b)=>Math.atan2(a.z-b.z,a.y-b.y);
const arc=(n)=>Math.acos(clamp(n,-1,1));

async function petMesh(pet) {
  if(!loadedPets.has(pet.asset))loadedPets.set(pet.asset,loader.loadAsync(pet.asset));
  const {scene}=await loadedPets.get(pet.asset);
  scene.updateMatrixWorld(true);
  let source;
  scene.traverse(object=>{if(object.isMesh)source=object;});
  if(!source)throw new Error('The pet mesh is missing.');
  const geometry=source.geometry.clone();
  geometry.applyMatrix4(source.matrixWorld).rotateY(pet.yaw)
    .translate(pet.centerX??0,0,0).scale(pet.scale,pet.scale,pet.scale);
  return {geometry,material:pet.coat?coatMaterial(source.material,pet.coat):source.material};
}

function coatMaterial(base,coat) {
  const material=base.clone();
  const marks=coat==='black'? `
    vec3 fur = vec3(.015, .012, .014) + sampleDepth * vec3(.049, .046, .051);
    float eyeBand = smoothstep(.332, .342, rest.y) * (1. - smoothstep(.364, .378, rest.y))
      * smoothstep(.143, .179, rest.z);
    float amber = smoothstep(-.014, .023, original.g - original.r)
      * smoothstep(.038, .135, original.g - original.b) * smoothstep(.14, .32, original.g);
    diffuseColor.rgb = mix(fur, original, eyeBand * amber);
  ` : `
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
  `;
  material.customProgramCacheKey=()=>coat;
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 petRest;\nvarying vec3 vPetRest;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvPetRest = petRest;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vPetRest;')
      .replace('#include <map_fragment>',`#include <map_fragment>
        vec3 rest = vPetRest;
        vec3 original = diffuseColor.rgb;
        float sampleDepth = pow(dot(original,vec3(.2126,.7152,.0722)),.66);
        ${marks}`);
  };
  return material;
}

function rigPetModel(pet,geometry,material) {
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

  const vertices=geometry.getAttribute('position'),joints=[],weights=[],rest=pet.coat?new Float32Array(vertices.count*3):null;
  const cat=pet.hips[1]>0;
  const schema=cat?{
    bodyLow:.097,bodyHigh:.187,legSplit:-.012,legRadiusX:.039,legRadiusZ:.062,tailStart:-.159,tailHeight:.253,
    faceStart:.126,faceFront:.207,faceLow:.257,faceHigh:.326,jawLow:.280,jawHigh:.307,earLow:.363,earHigh:.410,
  }:{
    bodyLow:-.490,bodyHigh:-.303,legSplit:-.214,legRadiusX:.137,legRadiusZ:.190,tailStart:-.724,tailHeight:.041,
    faceStart:.446,faceFront:.763,faceLow:.078,faceHigh:.326,jawLow:.188,jawHigh:.278,earLow:.524,earHigh:.777,
  };
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i)/pet.scale,y=vertices.getY(i)/pet.scale,z=vertices.getZ(i)/pet.scale;
    if(rest)rest.set([x,y,z],i*3);
    const side=x<0?0:1,leg=z>schema.legSplit?fore[side]:hind[side];
    const [upper,knee,paw]=leg.chain;
    const high=y>=knee.y/pet.scale;
    const a=high?upper:knee,b=high?knee:paw;
    const along=clamp((y*pet.scale-a.y)/(b.y-a.y),0,1);
    const axisX=lerp(a.x,b.x,along)/pet.scale,axisZ=lerp(a.z,b.z,along)/pet.scale;
    const distance=Math.hypot((x-axisX)/schema.legRadiusX,(z-axisZ)/schema.legRadiusZ);
    const boundary=smoothstep(y,schema.bodyLow,schema.bodyHigh);
    const limb=(1-boundary)*(1-smoothstep(distance,1.02,1.61))*smoothstep(Math.abs(x),cat?.006:.016,cat?.024:.07);
    const kneeY=knee.y/pet.scale,upperY=upper.y/pet.scale,pawY=paw.y/pet.scale;
    const bend=1-smoothstep(y,kneeY-(upperY-kneeY)*.42,kneeY+(upperY-kneeY)*.41);
    const toe=1-smoothstep(y,pawY-(kneeY-pawY)*.17,pawY+(kneeY-pawY)*.22);
    const neckShare=smoothstep(z,schema.faceStart-(schema.faceFront-schema.faceStart)*.49,schema.faceFront);
    const crown=cat?smoothstep(y,.274,.328)*smoothstep(z,.066,.122):0;
    const face=Math.max(crown,smoothstep(y,schema.faceLow,schema.faceHigh)*neckShare,smoothstep(z,schema.faceStart,schema.faceFront));
    const wag=(1-smoothstep(z,schema.tailStart-.022/pet.scale,schema.tailStart+.03/pet.scale))
      *smoothstep(y,schema.tailHeight-.025/pet.scale,schema.tailHeight+.09/pet.scale);
    const bite=smoothstep(z,pet.jaw[2]-.040/pet.scale,pet.jaw[2]+.011/pet.scale)
      *(1-smoothstep(y,schema.jawLow,schema.jawHigh))*smoothstep(y,schema.jawLow-.062/pet.scale,schema.jawLow);
    const earShare=smoothstep(y,schema.earLow,schema.earHigh)*smoothstep(Math.abs(x),pet.ear[0]*.55,pet.ear[0]*1.34);
    const trunk=(1-wag)*(1-limb);
    const spineShare=smoothstep(z,pet.hips[2]-.026/pet.scale,pet.fore[0][2]-.018/pet.scale);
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
  geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(joints,4));
  geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  if(rest)geometry.setAttribute('petRest',new THREE.BufferAttribute(rest,3));
  geometry.computeBoundingSphere();
  const skin=new THREE.SkinnedMesh(geometry,material);
  skin.castShadow=true;skin.receiveShadow=true;skin.frustumCulled=false;
  skin.add(root);
  skin.bind(new THREE.Skeleton(bones));
  model.add(skin);
  const height=hips.y-pet.floor*pet.scale;
  const foreReach=fore[0].upperLength+fore[0].lowerLength;
  function pose({time=0,stride=0,gait=0,talk=0,gesture=0,wave=0}={}){
    const rock=Math.sin(stride)*gait;
    const stand=-1.40+gait*.074+Math.sin(time*1.82)*.016;
    const hipTurn=rock*.066;
    const sway=rock*.022+gesture*.017;
    root.position.set(sway,height-gait*.016*(1+Math.cos(stride*2))*.5-.011,0);
    root.rotation.y=hipTurn;
    bones[spine].rotation.set(stand,-hipTurn*.55,-rock*.037+gesture*.026);
    bones[neck].rotation.set(-stand*.47,-hipTurn*.3,0);
    bones[head].rotation.set(-stand*.53+Math.sin(time*2.1)*.035+talk*.049,
      (pet.lookYaw??0)+Math.sin(time*.94)*.062+gesture*.19,Math.sin(time*1.32)*.022);
    bones[jaw].rotation.x=talk*.068;
    bones[tail].rotation.set(pet.floor>-.1?-.91:.065,Math.sin(time*2.35)*(gait*.35+.20),rock*.13);
    ears.forEach((i,j)=>bones[i].rotation.set(talk*.11+Math.sin(time*2.75+j*2.7)*.032,Math.sin(time*2.12+j*3.0)*.065,0));
    for(const item of fore){
      const {upper,lower,paw,side,upperAngle,lowerAngle}=item;
      const hand=side>0?gesture:gesture*.22;
      const aim=-.15+side*rock*.49-hand*1.07;
      bones[upper].position.x=(points[upper].x-hips.x)+side*.012;
      bones[upper].rotation.set(aim-stand-upperAngle,side*hand*.27,side*(.15+hand*.27+wave*.19));
      const elbow=-.14-Math.max(0,-side*rock)*.24-hand*.76;
      bones[lower].rotation.x=elbow+upperAngle-lowerAngle;
      bones[paw].rotation.x=-.12-hand*.24;
    }
    for(const item of hind){
      const {upper,lower,paw,side,chain,upperLength,lowerLength,upperAngle,lowerAngle}=item;
      const cycle=((stride/TAU+(side>0?.5:0))%1+1)%1,stance=stanceFraction;
      const swing=(cycle-stance)/(1-stance),reach=foreReach*.46*gait;
      const strideZ=cycle<stance?lerp(reach/2,-reach/2,cycle/stance):lerp(-reach/2,reach/2,smoothstep(swing,0,1));
      const lift=cycle<stance?0:Math.sin(Math.PI*swing)*reach*.52;
      const y=chain[2].y-pet.floor*pet.scale+lift-root.position.y-bones[upper].position.y;
      const z=.028+strideZ, distance=Math.min(upperLength+lowerLength-.002,Math.hypot(y,z));
      const bend=Math.PI-arc((upperLength**2+lowerLength**2-distance**2)/(2*upperLength*lowerLength));
      const tilt=Math.atan2(-z,-y)-arc((upperLength**2+distance**2-lowerLength**2)/(2*upperLength*distance));
      bones[upper].rotation.set(tilt-upperAngle,-hipTurn,side*.085);
      bones[lower].rotation.x=bend+upperAngle-lowerAngle;
      bones[paw].rotation.x=lowerAngle-tilt-bend;
      bones[paw].rotation.y=side*.12;
    }
  }
  pose();
  model.updateMatrixWorld(true);
  const face=bones[head].getWorldPosition(new THREE.Vector3());
  return {group:model,pose,headHeight:face.y,headDepth:face.z+.082,walkSpeed:foreReach*.46*petStrideRate/TAU/stanceFraction};
}

export async function createCityPet(pet) {
  const {geometry,material}=await petMesh(pet);
  return rigPetModel(pet,geometry,material);
}
