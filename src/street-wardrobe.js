import {streetKnit} from './street-knit.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fitStreetProp, streetAccessories } from './street-props.js';
import { dyeBaseLayers } from './modest-clothing.js';

const ink=new THREE.MeshStandardMaterial({color:0x201916,roughness:.91});
const weaveColors=new Map();
const shirtMarks=new Map();
function shirtMark(url){
  if(!shirtMarks.has(url)){
    const texture=new THREE.TextureLoader().load(url);
    texture.colorSpace=THREE.SRGBColorSpace;
    texture.anisotropy=4;
    shirtMarks.set(url,texture);
  }
  return shirtMarks.get(url);
}
function apronCloth(color){
  if(weaveColors.has(color))return weaveColors.get(color);
  const patch=document.createElement('canvas');
  patch.width=192;patch.height=256;
  const c=patch.getContext('2d');
  c.fillStyle=color;c.fillRect(0,0,192,256);
  c.fillStyle='#1d150f20';
  for(let i=0;i<192;i+=4)c.fillRect(i,0,1,256);
  c.fillStyle='#efdbb825';
  for(let i=0;i<256;i+=3)c.fillRect(0,i,192,1);
  c.fillStyle='#241b1930';c.fillRect(52,147,88,70);
  c.strokeStyle='#f8dec69b';c.lineWidth=1.4;c.setLineDash([3,3]);
  c.strokeRect(7,7,178,242);c.strokeRect(55,150,82,64);
  c.setLineDash([]);c.strokeStyle='#39292480';c.strokeRect(52,147,88,70);
  const map=new THREE.CanvasTexture(patch);map.colorSpace=THREE.SRGBColorSpace;
  const mat=new THREE.MeshStandardMaterial({map,roughness:.95,side:THREE.DoubleSide});
  weaveColors.set(color,mat);return mat;
}

function apron(body,color){
  const cloth=body.getObjectByName('Clothing');
  if(!cloth?.isSkinnedMesh)return;
  body.updateMatrixWorld(true);
  const bindHeight=name=>{
    const i=cloth.skeleton.bones.findIndex(b=>b.name===name);
    const bind=cloth.bindMatrixInverse.clone().multiply(cloth.skeleton.boneInverses[i].clone().invert());
    return bind.elements[13];
  };
  const hips=bindHeight('Hips'),neck=bindHeight('Neck');
  const shoulders=neck-.132;
  const source=cloth.geometry.getAttribute('position');
  const skeleton=cloth.skeleton;
  const hip=skeleton.bones.findIndex(bone=>bone.name==='Hips');
  const spine=skeleton.bones.findIndex(bone=>bone.name==='Spine');
  const upper=skeleton.bones.findIndex(bone=>bone.name==='Spine1');
  if(Math.min(hip,spine,upper)<0)return;
  const positions=[],uvs=[],joints=[],weights=[],indices=[];
  function surface(x,y){
    let front=-Infinity;
    for(let i=0;i<source.count;i++){
      if(Math.abs(source.getX(i)-x)<.037&&Math.abs(source.getY(i)-y)<.047)front=Math.max(front,source.getZ(i));
    }
    return Math.max(.072,Math.min(.21,front))+.010;
  }
  for(let row=0;row<13;row++){
    const t=row/12,y=THREE.MathUtils.lerp(hips-.31,shoulders,t);
    const width=.179-.073*THREE.MathUtils.smoothstep(t,.48,.77);
    for(let col=0;col<9;col++){
      const u=col/8,x=(u*2-1)*width;
      const z=surface(x,y)+Math.sin(col*1.95)*.005;
      positions.push(x,y,z);uvs.push(u,t);
      const upperWeight=THREE.MathUtils.smoothstep(y,hips+.19,shoulders);
      const middleWeight=THREE.MathUtils.smoothstep(y,hips-.02,hips+.22)*(1-upperWeight);
      joints.push(hip,spine,upper,0);weights.push(1-(middleWeight+upperWeight),middleWeight,upperWeight,0);
      if(row&&col){const k=row*9+col;indices.push(k-10,k-9,k-1,k-9,k,k-1);}
    }
  }
  for(const side of [-1,1]){
    const first=positions.length/3;
    const corners=[[side*.087-.012,shoulders-.012],[side*.087+.012,shoulders-.012],
      [side*.079-.010,neck-.016],[side*.079+.010,neck-.016]];
    for(const [x,y] of corners){
      positions.push(x,y,surface(x,y)+.006);uvs.push(.37,.7);joints.push(upper,0,0,0);weights.push(1,0,0,0);
    }
    indices.push(first,first+1,first+2,first+1,first+3,first+2);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(joints,4));
  geo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  geo.setIndex(indices);geo.computeVertexNormals();
  const mesh=new THREE.SkinnedMesh(geo,apronCloth(color));
  cloth.parent.add(mesh);mesh.bind(skeleton,cloth.bindMatrix);
  mesh.boundingSphere=cloth.boundingSphere.clone();
}

function dye(cloth,{top,bottom,print=0,mark}){
  const material=cloth.material.clone();
  material.roughness=.95;
  const logo=mark && shirtMark(mark.url);
  const knit=print===3||print===4;
  material.customProgramCacheKey=()=> logo ? 'street-cloth-v1-mark' : print>=5?'district-knit-v1':knit ? 'junction-knit' : 'street-cloth-v1';
  material.onBeforeCompile=shader=>{
    shader.uniforms.cTop={value:new THREE.Color(top)};
    shader.uniforms.cBottom={value:new THREE.Color(bottom??top)};
    shader.uniforms.printKind={value:print};
    if(logo){
      shader.uniforms.clothLogo={value:logo};
      shader.uniforms.logoHeight={value:mark.height};
    }
    shader.vertexShader='varying vec3 fabricPoint;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n fabricPoint=position;');
    shader.fragmentShader='varying vec3 fabricPoint; uniform vec3 cTop; uniform vec3 cBottom; uniform float printKind;\n'+
      (logo?'uniform sampler2D clothLogo; uniform float logoHeight;\n':'')+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      float ground = clamp(.34 + dot(diffuseColor.rgb,vec3(.28,.54,.18))*1.24, .36, 1.14);
      float topHalf=smoothstep(.92,.97,fabricPoint.y);
      vec3 fabric=mix(cBottom,cTop,topHalf);
      ${print>=5?streetKnit:knit?`
      float row = (fabricPoint.y-.97)*18.;
      float edge = min(.25,fwidth(row)*.6);
      float band = 1.-smoothstep(.13-edge,.13+edge+.001,abs(fract(row)-.5));
      float ribs = smoothstep(.8,1.,cos(fabricPoint.x*220.))*(1.-smoothstep(.002,.012,fwidth(fabricPoint.x)));
      vec3 piping = mix(vec3(.82,.67,.49),vec3(.97,.85,.7),step(3.5,printKind));
      float bandWeight = printKind>3.5 ? band : .08*band;
      float placket = step(0.,fabricPoint.z)*(1.-smoothstep(.012,.014,abs(fabricPoint.x)))*smoothstep(1.32,1.33,fabricPoint.y);
      float buttons = 1.-smoothstep(.004,.006,length(vec2(fabricPoint.x,mod(fabricPoint.y-.012,.042)-.021)));
      fabric = mix(fabric,piping,bandWeight*topHalf);
      if(printKind<3.5)fabric = mix(fabric,fabric*.63+piping*buttons,placket);
      fabric *= 1.-.1*ribs*topHalf;
      `:`
      vec2 p=fract(vec2(fabricPoint.x+fabricPoint.z*.74,fabricPoint.y)*vec2(18.,15.))-.5;
      float diamond=(1.-smoothstep(.27,.35,abs(p.x)+abs(p.y)))*step(.5,printKind);
      float stripe=(1.-smoothstep(.07,.17,abs(p.y)))*step(1.5,printKind);
      float design=(printKind<1.5?diamond:stripe)*topHalf;
      fabric=mix(fabric, mix(fabric*1.55,vec3(.53,.33,.11),.35),design*.74);
      `}
      ${logo?`
      // Print in the shirt's rest pose so the logo deforms with the cloth and sleeves.
      float back = 1.0 - step(0.0, fabricPoint.z);
      vec2 printUV = vec2((mix(fabricPoint.x, -fabricPoint.x, back) + .018 * (1. - back)) / mix(.203,.257,back), (fabricPoint.y - logoHeight) / .126) + .5;
      vec2 insideMark = step(vec2(0.0),printUV) * step(printUV,vec2(1.0));
      vec4 markInk = texture2D(clothLogo, clamp(printUV,0.0,1.0));
      fabric = mix(fabric,markInk.rgb,markInk.a * insideMark.x * insideMark.y * smoothstep(.036,.055,abs(fabricPoint.z)) * .93);
      ` : ''}
      diffuseColor.rgb=fabric*ground;
    `);
  };
  cloth.material=material;
}

function hair(body,style,color){
  const original=body.getObjectByName('Hair');
  const head=body.getObjectByName('Head');
  const skin=body.getObjectByName('Body');
  if(!original||!head||!skin?.isMesh)return;
  const position=skin.geometry.getAttribute('position');
  skin.geometry.computeBoundingBox();
  const y=skin.geometry.boundingBox.max.y;
  let front=-Infinity,back=Infinity,side=.073;
  for(let i=0;i<position.count;i++){
    if(position.getY(i)>y-.155){
      front=Math.max(front,position.getZ(i));back=Math.min(back,position.getZ(i));
      side=Math.max(side,Math.abs(position.getX(i)));
    }
  }
  const z=(front+back)/2;
  const radius=Math.min(.094,side*1.06);
  const parts=[];
  function ball(x,y,z,rx,ry,rz){
    const g=new THREE.SphereGeometry(1,10,8);g.scale(rx,ry,rz);g.translate(x,y,z);parts.push(g);
  }
  function strand(points,r){
    const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    parts.push(new THREE.TubeGeometry(curve,10,r,5,false));
  }
  ball(0,y-.021,z-.019,radius,style==='wrap'?.071:.049,(front-back)*.51);
  if(style==='braids'){
    for(let i=0;i<8;i++){
      const x=(i-3.5)*radius*.23,span=1-Math.abs(i-3.5)*.04;
      strand([[x,y-.013,front-.022],[x*.93,y+.023*span,z],[x,y-.018,back-.018],[x*1.18,y-.137,back-.026],[x*1.3,y-.23-Math.abs(i-3.5)*.013,back-.024]],.010);
    }
  }else if(style==='puff'){
    ball(0,y+.042,z-.051,.092,.077,.094);
    for(let i=0;i<20;i++){
      const a=i*2.399,y1=.057+(i%6)*.009;
      ball(.060*Math.cos(a),y+y1,z-.052+.061*Math.sin(a),.029,.024,.028);
    }
  }else if(style==='wrap'){
    ball(.018,y+.041,back+.013,.071,.040,.044);
    for(let i=0;i<4;i++)strand([[-radius*.91,y-.029+i*.007,z],[0,y-.023+i*.009,front*.67+z*.33],[radius*.91,y-.049+i*.008,z]],.0063);
  }else if(style==='cap'){
    ball(0,y-.014,z+.091,radius*.91,.009,.070);
  }else{
    for(let i=0;i<15;i++){
      const a=i*2.4,rad=.057*Math.sqrt((i+1)/15);
      ball(rad*Math.cos(a),y+.014-(i/16)*.012,z-.012+rad*Math.sin(a),.020,.011,.019);
    }
  }
  const merged=mergeGeometries(parts);
  for(const geometry of parts)geometry.dispose();
  const mat=color?new THREE.MeshStandardMaterial({color,roughness:.94}):ink;
  const mesh=new THREE.Mesh(merged,mat);
  original.visible=false;
  fitStreetProp(body,'Head',mesh);
}

export function dressStreetPerson({body},look){
  const cloth=body.getObjectByName('Clothing');
  if(look.top&&cloth?.isMesh){
    dye(cloth,look);
    dyeBaseLayers(body,look.top,look.bottom);
  }
  if(look.apron)apron(body,look.apron);
  if(look.hair)hair(body,look.hair,look.hairColor);
  if(look.accessories?.length)streetAccessories(body,look.accessories);
}
