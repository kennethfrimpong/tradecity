import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { geometryGrid, mesh, tube } from './city-pet-tailoring.js';

const TAU=Math.PI*2;
const {lerp,smoothstep}=THREE.MathUtils;
const v=(x,y,z)=>new THREE.Vector3(x,y,z);
const schemes={
  'bow-bob': {shape:'bob',base:'#161119',streak:'#59434f',bow:true},
  'ink-bob': {shape:'bob',base:'#241719',streak:'#68504b'},
  honey: {shape:'long',base:'#87603a',streak:'#e2be83',metal:'#edbb76'},
  blowout: {shape:'blown',base:'#9e7c52',streak:'#f0d2a2'},
  tousled: {shape:'messy',base:'#19121d',streak:'#635269'},
  'blue-curls': {shape:'curls',base:'#0b2455',streak:'#3774c5',gem:'#347edb'},
  'dark-curls': {shape:'curls',base:'#1c1225',streak:'#654762',gem:'#e997b8'},
};
const paints=new Map();
const hash=n=>.5+.5*Math.sin(n*127.1+57.3)*Math.cos(n*71.25);
const satin=(color,roughness=.5,metalness=0)=>new THREE.MeshPhysicalMaterial({color,roughness,metalness,side:THREE.DoubleSide,
  clearcoat:metalness?.13:.22,clearcoatRoughness:.55});

function fiberTexture(item) {
  if(paints.has(item))return paints.get(item);
  const sheet=document.createElement('canvas');sheet.width=1024;sheet.height=256;
  const ctx=sheet.getContext('2d');
  ctx.fillStyle=item.base;ctx.fillRect(0,0,1024,256);
  for(let i=0;i<1024;i++){
    ctx.globalAlpha=.04+.47*hash(i*.29)+.17*hash(i*1.7);
    ctx.fillStyle=i%7===0?'#06050a':item.streak;
    const drift=(hash(i*.4)-.5)*5;
    ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i+drift,256);ctx.lineWidth=i%6===0?1.6:1;ctx.strokeStyle=ctx.fillStyle;ctx.stroke();
  }
  ctx.globalAlpha=.16;
  const sheen=ctx.createLinearGradient(0,0,0,256);
  sheen.addColorStop(0,item.base);sheen.addColorStop(.3,item.streak);sheen.addColorStop(.57,item.base);
  sheen.addColorStop(.76,item.streak);sheen.addColorStop(1,item.base);
  ctx.fillStyle=sheen;ctx.fillRect(0,0,1024,256);
  const map=new THREE.CanvasTexture(sheet);
  map.colorSpace=THREE.SRGBColorSpace;map.wrapS=THREE.RepeatWrapping;map.anisotropy=8;
  paints.set(item,map);
  return map;
}

function fiberMaterial(style,amount) {
  const drape={value:0}, lift={value:0};
  const material=new THREE.MeshPhysicalMaterial({map:fiberTexture(style),roughness:.49,side:THREE.DoubleSide,
    clearcoat:.23,clearcoatRoughness:.42,sheen:.32,sheenColor:new THREE.Color(style.streak),sheenRoughness:.69});
  material.customProgramCacheKey=()=> 'studio-wig-drape';
  material.onBeforeCompile=shader=>{
    shader.uniforms.hairDrape=drape;
    shader.uniforms.hairLift=lift;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform float hairDrape;\nuniform float hairLift;')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        float looseEnd = smoothstep(.29,1.,uv.y);
        transformed.x += looseEnd * hairDrape * (.69 + .31 * sin(position.x * 14.));
        transformed.y += looseEnd * hairLift;
        transformed.z -= looseEnd * abs(hairDrape) * (.22 + .26 * sin(uv.x * 50.));
      `);
  };
  return {material,tick(time,phase,gait,run){
    drape.value=amount*(Math.sin(time*2.35)*.30+gait*Math.sin(phase*TAU+.23)*(.57+run*.18));
    lift.value=amount*gait*Math.sin(phase*TAU*2+.4)*.23;
  }};
}

function addBow(group,point,scale) {
  const fabric=satin('#e997b0',.63), hem=satin('#b64770',.67);
  const cut=(u,t,side)=>{
    const spread=.020+Math.sin(t*1.39)*.081;
    const y=(u-.5)*(.033+t*.071);
    return point.clone().add(v(side*spread*scale,(y+t*.011)*scale,
      (.009+Math.sin(u*Math.PI)*Math.sin(Math.PI*t)*.029+Math.sin(u*3*Math.PI)*.010*(1-t))*scale));
  };
  for(const side of [-1,1]){
    group.add(mesh(geometryGrid(18,16,(u,t)=>cut(u,t,side)),fabric));
    const edge=Array.from({length:16},(_,i)=>cut(i/15,1,side));
    group.add(tube(edge,.00155*scale,hem,false,18));
  }
  const knot=mesh(new THREE.SphereGeometry(1,22,14),fabric);
  knot.position.copy(point).z+=.018*scale;
  knot.scale.set(.020*scale,.025*scale,.017*scale);group.add(knot);
}

function addTiara(group,y,z,color) {
  const metal=satin('#d4b3aa',.30,.72);
  const crystal=satin(color,.24,.38);
  const rail=t=>v((t-.5)*.231,y+Math.sin(Math.PI*t)*.019,z-.087*Math.pow(2*t-1,2));
  group.add(tube(Array.from({length:23},(_,i)=>rail(i/22)),.006,metal));
  group.add(tube(Array.from({length:23},(_,i)=>rail(i/22).add(v(0,-.011,0))),.003,metal));
  for(let i=-3;i<=3;i++){
    const rise=.012+(.029-.005*Math.abs(i))*Math.cos(i*.27);
    const start=rail(.5+i*.107), arc=Array.from({length:12},(_,j)=>{
      const t=j/11;
      return start.clone().add(v((t-.5)*.038,Math.sin(Math.PI*t)*rise,.001+.003*Math.sin(Math.PI*t)));
    });
    group.add(tube(arc,.0031,metal,false,16));
    const jewel=mesh(new THREE.OctahedronGeometry(i===0?.015:.008,0),crystal);
    jewel.position.copy(start).add(v(0,rise*.58,.009));jewel.scale.set(.78,1.24,.49);
    group.add(jewel);
  }
}

export function fitShowHair(group,fit,id) {
  const style=schemes[id], {cat}=fit;
  if(!style)return null;
  const {shape}=style, blunt=shape==='bob', blown=shape==='blown', ragged=shape==='messy', curls=shape==='curls';
  const long=!blunt;
  const hair=new THREE.Group();
  hair.position.set(cat?.048:0,cat?1.429:1.295,cat?.025:-.045);
  hair.rotation.y=cat?.385:0;group.add(hair);
  const {material,tick}=fiberMaterial(style,blunt?.006:blown?.066:ragged?.052:curls?.011:.023);
  const width=cat?.188:.183, front=cat?.181:.158, back=cat?.183:.159;
  const outline=(u,t)=>{
    const azimuth=(u-.5)*TAU;
    const abs=Math.abs(azimuth), face=smoothstep(abs,.44,1.10), rear=smoothstep(abs,1.28,2.5);
    const angle=azimuth+(long?t*t*(blown?.38*face:.10):.025*Math.sin(t*3));
    const fringe=(cat?.119:.145)+Math.cos(azimuth*17)*.002+.0024*Math.sin(azimuth*38);
    const side=cat?.278:.287;
    const hem=blunt?lerp(fringe,side,face):lerp(fringe-.019,side+(shape==='long'?.170:curls?.123:.096),face);
    const fall=hem*(.99+.035*Math.sin(azimuth*5)+rear*.04);
    const loose=smoothstep(t,.53,1);
    const radius=Math.pow(Math.sin(t*Math.PI/2),.69)*(1+(ragged?.041:curls?.045:.018)*Math.sin(azimuth*(curls?22:41)+t*6));
    const bent=blunt?-loose*.052:ragged?loose*.25:blown?loose*.31:loose*.13;
    // A continuous, fuller layer under the curls clears the ears and nape during head turns.
    const clearance=(cat?(curls?.067:.037):(curls?.033:.013))*face*smoothstep(t,.13,.64);
    const capX=Math.sin(angle)*(width+clearance)*radius*(1+bent*face);
    const depth=Math.cos(angle)*((Math.cos(angle)>0?front:back)+clearance)*radius;
    return v(capX+(blown?.124*loose**1.6*face:0),-fall*Math.pow(t,1.43)+.010*Math.sin(t*Math.PI)*Math.cos(azimuth),
      depth-loose*rear*(blown?.080:.022));
  };
  const pieces=[geometryGrid(24,100,outline)];
  if(long){
    const count=curls?30:ragged?35:28;
    for(let i=0;i<count;i++){
      const angle=lerp(.93,TAU-.93,(i+.5)/count);
      const u=((angle+Math.PI)%TAU)/TAU;
      const start=.26+hash(i)*.19, end=.91+hash(i+.24)*.19;
      const widthOffset=(curls?.013:.008)*(.66+hash(i+2));
      const strip=geometryGrid(curls?28:20,curls?7:5,(a,t)=>{
        const along=lerp(start,end,t);
        const sweep=(ragged?.033:blown?.016:.009)*Math.sin(t*TAU+i*.77)*t;
        const across=curls?.0025:widthOffset;
        const point=outline(u+sweep+(a-.5)*across,Math.min(1,along));
        const shell=.005+Math.sin(a*Math.PI)*(.003+widthOffset*.38);
        if(curls){
          const curl=t*TAU*2.40+i*.71,thickness=(.0065+.003*hash(i))*(1-.82*smoothstep(t,.82,1));
          const ring=.020*smoothstep(t,0,.26);
          point.x+=Math.sin(angle)*(.014+ring*Math.cos(curl))+Math.cos(a*TAU)*thickness;
          point.z+=Math.cos(angle)*(.014+ring*Math.cos(curl))+Math.sin(a*TAU)*thickness+Math.sin(curl)*ring*.68;
        }else{
          point.x+=Math.sin(angle)*shell;point.z+=Math.cos(angle)*shell;
        }
        point.y-=(ragged?.043:.031)*t*hash(i+.15);
        if(shape==='long')point.y-=.093*t*Math.pow((1+Math.sin(angle))*.5,4);
        return point;
      });
      pieces.push(strip);
    }
  }
  const styleMesh=mesh(mergeGeometries(pieces),material);
  hair.add(styleMesh);
  for(const piece of pieces)piece.dispose();
  if(style.bow)addBow(hair,v(-.088,-.066,.158),.81);
  if(style.gem){
    addTiara(hair,-.073,.156,style.gem);
    if(shape==='curls'&&id==='dark-curls'){
      addBow(hair,v(-.148,-.107,.099),.51);
      addBow(hair,v(.142,-.113,.104),.45);
    }
  }
  if(style.metal){
    const metal=satin(style.metal,.30,.65),stone=satin('#ffeacd',.24,.33);
    for(const side of [-1,1]){
      const earring=new THREE.Group();
      earring.position.set(side*.142,-.217,.092);
      earring.rotation.z=side*.12;
      earring.add(tube([v(0,.015,0),v(.004,.008,.008),v(0,-.008,.009)],.0028,metal));
      for(let i=0;i<3;i++){
        const drop=mesh(new THREE.OctahedronGeometry(.008-i*.0014,0),stone);
        drop.position.set(0,-.008-i*.013,.009);drop.scale.set(.68,1.28,.58);
        earring.add(drop);
      }
      hair.add(earring);
    }
  }
  return {tick,earCover:blunt||curls?1:shape==='long'?.90:0};
}

export function fitMakeup(group,{cat},id) {
  const dark=satin(cat?'#211619':'#291728',.89), tickParts=[];
  const eyes=cat?[[.035,1.290,.187],[.143,1.289,.150]]:[[-.078,1.085,.101],[.074,1.085,.102]];
  for(const [index,[x,y,z]] of eyes.entries()){
    const side=index===0?-1:1;
    const lashes=new THREE.Group();
    lashes.position.set(x,y,z+.002);group.add(lashes);tickParts.push(lashes);
    for(let i=0;i<12;i++){
      const t=i/11,w=(t-.5)*(cat?.041:.052);
      const depth=cat?(index===0?.35:-.75)*w:-Math.abs(w)*.31;
      const rise=.003+Math.sin(t*Math.PI)*.009;
      const flared=.011+.016*(.80+.18*Math.sin(t*2.5))*Math.pow(index===0?1-t:t,.7);
      lashes.add(tube([v(w,rise,depth),v(w+side*flared*.2,rise+flared*.55,depth+.007),
        v(w+side*flared*.53,rise+flared,depth+.015)],id==='rose-gloss'?.00155:.0012,dark,false,6));
    }
  }
  return {tick(blink){for(const part of tickParts)part.rotation.x=blink*.70;}};
}

export function petGloss(material,cat,hasCoat) {
  const gloss={value:0}, tint={value:new THREE.Color('#96354e')};
  const original=material.onBeforeCompile, previousKey=material.customProgramCacheKey.bind(material);
  const key=hasCoat?previousKey():'tabby';
  material.customProgramCacheKey=()=>key+(cat?'-cat-gloss':'-dog-gloss');
  material.onBeforeCompile=(shader,renderer)=>{
    original.call(material,shader,renderer);
    shader.uniforms.glossStrength=gloss;shader.uniforms.glossColor=tint;
    if(!hasCoat)shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nattribute vec3 petRest;\nvarying vec3 vPetRest;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvPetRest = petRest;');
    const coordinates=hasCoat?'':'varying vec3 vPetRest;';
    const mask=cat?`
      float acrossMouth=(vPetRest.x-.075)*.76-(vPetRest.z-.248)*.56;
      float lipEdge=abs(vPetRest.y-.290+.10*abs(acrossMouth));
      float lipStroke=(1.-smoothstep(.021,.043,abs(acrossMouth)))
        * (1.-smoothstep(.0025,.0085,lipEdge))*smoothstep(.217,.239,vPetRest.z);
    `:`
      float acrossMouth=abs(vPetRest.x);
      float lipEdge=abs(vPetRest.y-.236+.05*acrossMouth);
      float lipStroke=(1.-smoothstep(.086,.135,acrossMouth))
        * (1.-smoothstep(.009,.027,lipEdge))*smoothstep(.769,.823,vPetRest.z);
    `;
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>\n${coordinates}\nuniform float glossStrength;\nuniform vec3 glossColor;`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      ${mask}
      float lipTint=lipStroke*glossStrength;
      diffuseColor.rgb=mix(diffuseColor.rgb,glossColor*(.59+.37*length(diffuseColor.rgb)),lipTint);
      roughnessFactor=mix(roughnessFactor,.31,lipTint);
    `);
  };
  return id=>{
    gloss.value=id==='rose-gloss'?.92:id==='soft-glam'?.45:0;
    tint.value.set(id==='rose-gloss'?'#a32c54':'#a66862');
  };
}

export function fitStudioPhone({cat}) {
  const group=new THREE.Group();
  const caseColor=satin(cat?'#682e46':'#344e67',.37,.31),edge=satin('#977c84',.31,.72);
  const glass=satin('#14151c',.22,.19),lenses=satin('#141c28',.18,.28);
  const shell=new THREE.Shape();
  const x=.033,y=.066,r=.007;
  shell.moveTo(-x+r,-y);shell.lineTo(x-r,-y);shell.quadraticCurveTo(x,-y,x,-y+r);
  shell.lineTo(x,y-r);shell.quadraticCurveTo(x,y,x-r,y);
  shell.lineTo(-x+r,y);shell.quadraticCurveTo(-x,y,-x,y-r);
  shell.lineTo(-x,-y+r);shell.quadraticCurveTo(-x,-y,-x+r,-y);
  const chassis=mesh(new THREE.ExtrudeGeometry(shell,{depth:.008,bevelEnabled:true,bevelThickness:.0014,bevelSize:.0014,bevelSegments:2,curveSegments:8}),edge);
  const rear=mesh(new THREE.ShapeGeometry(shell,12),caseColor);rear.position.z=.010;
  const screen=mesh(new THREE.ShapeGeometry(shell,10),glass);
  screen.scale.set(.93,.95,1);screen.position.z=-.002;
  group.add(chassis,rear,screen);
  for(const [dx,dy] of [[-.017,.048],[.002,.042],[-.016,.026]]){
    const rim=mesh(new THREE.TorusGeometry(.006,.0017,8,24),edge);
    const lens=mesh(new THREE.SphereGeometry(.0056,14,10),lenses);
    rim.position.set(dx,dy,.012);lens.position.copy(rim.position);lens.scale.z=.38;
    group.add(rim,lens);
  }
  group.position.set(cat?.185:.146,cat?1.210:1.003,cat?.163:.144);
  group.rotation.set(-.18,-.37,-.235);
  const grip=new THREE.Object3D();
  grip.position.set(.024,-.056,.008);group.add(grip);
  group.visible=false;
  return {group,grip};
}
