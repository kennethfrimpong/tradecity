import * as THREE from 'three';
import { geometryGrid, mesh, tube } from './city-pet-tailoring.js';
import { fitShowHair, fitMakeup } from './city-pet-styles.js';
import { bindingMaterial, bodyFacts, conformSurface, createSkirt, limbClearance, pipeEdges, skinnedGarment } from './city-pet-garments.js';

const TAU=2*Math.PI;
const {clamp,lerp,smoothstep}=THREE.MathUtils;
const v=(x,y,z)=>new THREE.Vector3(x,y,z);

export const wardrobe=[
  {id:'dress',label:'Dresses',items:[
    {id:'gingham',label:'Rose gingham',color:'#ffe7d4',accent:'#982c46'},
    {id:'windowpane',label:'Midnight plaid',color:'#142e50',accent:'#d7aa60'},
    {id:'oxblood',label:'Oxblood jacquard',color:'#903b48',accent:'#e5bb7e'},
    {id:'indigo',label:'Indigo day dress',color:'#365672',accent:'#ebddbb'},
    {id:'floral',label:'Floral collar dress',color:'#d9c9ad',accent:'#945e48'},
    {id:'champagne',label:'Champagne sequins',color:'#9d7038',accent:'#efc077'},
    {id:'rose',label:'Rose dance dress',color:'#d15b74',accent:'#f2b5bc'},
    {id:'robe',label:'Ivory salon robe',color:'#ddd8cf',accent:'#f4ece0'},
    {id:'lilac',label:'Lilac knit dress',color:'#9378ab',accent:'#d4bfdc'},
    {id:'cobalt',label:'Cobalt evening dress',color:'#16518c',accent:'#8ab5e0'},
    {id:'midnight',label:'Midnight evening dress',color:'#3f233c',accent:'#e2acc6'},
  ]},
  {id:'head',label:'Hats & wigs',items:[
    {id:'cap',label:'Canvas cap',color:'#c28b53',accent:'#f7e3b9'},
    {id:'locs',label:'Short locs',color:'#302222',accent:'#8e5741'},
    {id:'bow-bob',label:'Bow bob',color:'#211b24',accent:'#efafc3'},
    {id:'honey',label:'Honey-blonde side part',color:'#9d723e',accent:'#ead3a0'},
    {id:'ink-bob',label:'Ink bob',color:'#21191e',accent:'#645159'},
    {id:'blowout',label:'Champagne blowout',color:'#b69869',accent:'#f2d8aa'},
    {id:'tousled',label:'Tousled black layers',color:'#211b27',accent:'#65546e'},
    {id:'blue-curls',label:'Cobalt curls & tiara',color:'#17447c',accent:'#8cb4e8'},
    {id:'dark-curls',label:'Midnight curls & tiara',color:'#2b1c2e',accent:'#e5a8c2'},
  ]},
  {id:'scarf',label:'Bandanas',items:[
    {id:'jade',label:'Jade bandana',color:'#28584f',accent:'#dcb753'},
    {id:'brick',label:'Terracotta bandana',color:'#9a4c36',accent:'#f4d19b'},
  ]},
  {id:'chain',label:'Chains',items:[
    {id:'brass',label:'Brass medallion',color:'#b98c4a',accent:'#fbe0a0'},
    {id:'silver',label:'Silver curb chain',color:'#72808b',accent:'#e0e6e9'},
    {id:'sapphire',label:'Sapphire drop',color:'#245fa5',accent:'#bcdbff'},
    {id:'rose-gem',label:'Rose crystal drop',color:'#aa4777',accent:'#f6c7d9'},
  ]},
  {id:'face',label:'Makeup',items:[
    {id:'rose-gloss',label:'Berry gloss & lashes',color:'#a73250',accent:'#f5a4ac'},
    {id:'soft-glam',label:'Soft gloss & lashes',color:'#b06a65',accent:'#e8afa0'},
  ]},
];

export const wardrobeLooks=[
  {id:'rose-bow',label:'Rose Bow',color:'#d9c9ad',accent:'#efafc3',outfit:{dress:'floral',head:'bow-bob'}},
  {id:'golden-hour',label:'Golden Hour',color:'#b8873e',accent:'#ffe3b2',outfit:{dress:'champagne',head:'honey',face:'soft-glam'}},
  {id:'ink',label:'Ink & Rose',color:'#d15b74',accent:'#ad8590',outfit:{dress:'rose',head:'ink-bob'}},
  {id:'salon',label:'Salon Day',color:'#eee5d9',accent:'#c73557',outfit:{dress:'robe',head:'blowout',face:'rose-gloss'}},
  {id:'lilac-static',label:'Lilac Layers',color:'#9378ab',accent:'#d4bfdc',outfit:{dress:'lilac',head:'tousled',face:'soft-glam'}},
  {id:'cobalt-crown',label:'Cobalt Crown',color:'#17447c',accent:'#8cb4e8',outfit:{dress:'cobalt',head:'blue-curls',face:'rose-gloss',chain:'sapphire'}},
  {id:'midnight-crown',label:'Midnight Crown',color:'#452641',accent:'#e5a8c2',outfit:{dress:'midnight',head:'dark-curls',face:'rose-gloss',chain:'rose-gem'}},
];

const cloths=new Map();

function textilePattern(ctx,item) {
  const {id,accent}=item;
  if(id==='gingham'||id==='windowpane'){
    const rose=id==='gingham';
    for(let i=0;i<256;i+=64){
      ctx.fillStyle=rose?'#bc183e92':'#3e719b80';
      ctx.fillRect(i,0,32,256);ctx.fillRect(0,i,256,32);
      ctx.fillStyle=rose?'#85153280':'#e8b564bf';
      ctx.fillRect(i+15,0,2,256);ctx.fillRect(0,i+15,256,2);
      ctx.fillStyle='#ffe9cb99';
      ctx.fillRect(i+20,0,1,256);ctx.fillRect(0,i+20,256,1);
    }
    return;
  }
  if(id==='floral'){
    for(let row=-1;row<6;row++)for(let col=-1;col<6;col++){
      const x=col*57+(row%2)*25,y=row*49;
      ctx.strokeStyle='#687258';ctx.lineWidth=1.4;
      ctx.beginPath();ctx.moveTo(x-5,y+14);ctx.quadraticCurveTo(x+5,y+5,x,y);ctx.stroke();
      ctx.fillStyle=(row+col)%2?'#655f47':'#7a815e';
      for(const side of [-1,1]){
        ctx.beginPath();ctx.ellipse(x+side*7,y+side*2+6,6,2.3,side*.69,0,TAU);ctx.fill();
      }
      ctx.fillStyle=(row+col)%3?'#a97660':'#b5894f';
      for(let i=0;i<6;i++){
        const a=i*TAU/6;
        ctx.beginPath();ctx.ellipse(x+Math.cos(a)*4,y+Math.sin(a)*4,3.4,2.0,a,0,TAU);ctx.fill();
      }
      ctx.fillStyle=accent;ctx.fillRect(x-1,y-1,2,2);
    }
    return;
  }
  if(id==='champagne'){
    for(let y=0;y<256;y+=12)for(let x=0;x<256;x+=12){
      const offset=(y/12%2)*6,cx=x+offset;
      ctx.fillStyle=(x+y)%5?'#4a2f1a':'#673d24';
      ctx.beginPath();ctx.arc(cx,y+1,5.5,0,TAU);ctx.fill();
      const sheen=ctx.createRadialGradient(cx-2,y-2,.8,cx,y,5.5);
      sheen.addColorStop(0,(x+y)%4?'#ffe3a2':'#fff8dd');
      sheen.addColorStop(.56,accent);sheen.addColorStop(1,'#744324');
      ctx.fillStyle=sheen;ctx.beginPath();ctx.arc(cx,y,5,0,TAU);ctx.fill();
      ctx.fillStyle='#674b2d';ctx.fillRect(cx-.7,y-.7,1.4,1.4);
    }
    return;
  }
  if(id==='lilac'||id==='robe'){
    const step=id==='lilac'?8:5;
    for(let x=0;x<256;x+=step){
      ctx.fillStyle=id==='robe'?'#faf8f260':'#e6d3ee4a';ctx.fillRect(x,0,step*.30,256);
      ctx.fillStyle=id==='robe'?'#aaa49b45':'#3d2f5935';ctx.fillRect(x+step*.55,0,step*.25,256);
    }
    return;
  }
  if(id==='cap'||id==='rose')return;
  for(let row=-1;row<8;row++)for(let col=-1;col<8;col++){
    const x=col*36+(row%2)*18,y=row*36;
    ctx.strokeStyle=accent;ctx.lineWidth=id==='oxblood'?1.6:.8;
    ctx.beginPath();ctx.moveTo(x,y-9);ctx.lineTo(x+7,y);ctx.lineTo(x,y+9);ctx.lineTo(x-7,y);ctx.closePath();ctx.stroke();
    ctx.fillStyle=accent;ctx.fillRect(x-1.3,y-1.3,2.6,2.6);
    ctx.fillRect(x-2,y+13,4,1);
  }
}

function woven(item) {
  const {id,color,accent}=item;
  if(cloths.has(id))return cloths.get(id);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle=color;ctx.fillRect(0,0,256,256);
  textilePattern(ctx,item);
  for(let i=0;i<256;i+=2){
    ctx.fillStyle=i%6?'#1b151421':'#fff0d925';
    ctx.fillRect(i,0,1,256);ctx.fillRect(0,i,256,1);
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  const gloss=id==='champagne';
  const cloth=new THREE.MeshPhysicalMaterial({map,roughness:gloss?.32:.84,metalness:gloss?.55:.01,
    sheen:gloss?.12:.28,sheenColor:new THREE.Color(color),clearcoat:gloss?.31:0,side:THREE.DoubleSide});
  const trim=new THREE.MeshStandardMaterial({color:id==='floral'?'#ebdfcc':accent,roughness:.73,side:THREE.DoubleSide});
  const reverse=new THREE.MeshStandardMaterial({color,roughness:.89});
  const textile={cloth,trim,reverse};cloths.set(id,textile);
  return textile;
}

// Hem and flare are shares of the pelvis-to-head span (negative is below the pelvis). Every
// dress stays at or below the knee; the evening dresses fall to mid-calf.
const dressCuts={
  oxblood:{hem:-.42,flare:.030},indigo:{hem:-.40,flare:.026},floral:{hem:-.42,flare:.052},
  champagne:{hem:-.44,flare:.022},rose:{hem:-.37,flare:.05},robe:{hem:-.47,flare:.034,vee:.12},
  lilac:{hem:-.40,flare:.018},cobalt:{hem:-.47,flare:.042},midnight:{hem:-.47,flare:.038},
};

// Two-piece sets follow the same bone weights as the original Chihuahua.
// Keep the sleeves above the elbow and the shorts above the knee when seated.
function fitDaywear(group,fit,item) {
  const {body,frame,shoulder,fullIndex}=fit;
  const rose=item.id==='gingham';
  const upper=f=>Math.min(shoulder+.116-.067*f.front-f.level,f.level-.055,
    Math.max((.49-f.arm)*.32,f.level-shoulder+.22),(.3-f.head)*.24);
  const lower=f=>Math.min(.09-f.level,f.level+.32,(.28-f.tail)*.32,(.38-f.arm)*.32);
  const textile=woven(item);
  const shorts=new THREE.MeshStandardMaterial({color:rose?'#8b2544':'#b18a5d',roughness:.92,side:THREE.DoubleSide});
  for(const [region,material,offset] of [[upper,textile.cloth,.011],[lower,shorts,.009]]){
    const geometry=conformSurface(body,fit.facts(),region,{offset,fullIndex,
      centerX:frame.centerX,centerZ:frame.centerZ,uvScale:[2.8,3.3]});
    group.add(skinnedGarment(geometry,bindingMaterial(material,item.accent,.018),body));
  }
  return {region:f=>Math.max(upper(f),lower(f))};
}

function fitDress(group,fit,item) {
  if(item.id==='gingham'||item.id==='windowpane')return fitDaywear(group,fit,item);
  const textile=woven(item),{body,cat,frame,shoulder}=fit;
  const facts=fit.facts();
  const cut=dressCuts[item.id]??{hem:-.42,flare:.03};
  const waist=.08,offset=cat?.012:.010,span=frame.headY-frame.pelvisY;
  const back=shoulder+.10,front=shoulder+.035;
  // Armholes and the tail opening are cut by distance from the bones, so their edges are smooth.
  // Round armholes around each shoulder joint; below them the arm hangs outside the cloth.
  const openings=[8,11].map(bone=>limbClearance(body,bone,bone,1.0,cat?.74:.68,[.42,.45]));
  // The bodice: above the waist, under a scooped neckline, clear of arms, tail and head.
  const shape=f=>{
    const vee=cut.vee?cut.vee*(1-smoothstep(Math.abs(f.x-frame.centerX),.004,.07))*f.front:0;
    const neckline=lerp(back,front,f.front*f.front)-vee;
    let clear=Infinity;
    for(const opening of openings)clear=Math.min(clear,opening(f)/span);
    return Math.min(neckline-f.level,f.level-(waist-.07),clear);
  };
  const region=f=>Math.min(shape(f),(.85-f.arm)*.12,(.5-f.leg)*.12,(.3-f.tail)*.12,(.5-f.head-f.ear)*.12);
  const accent=item.id==='floral'?'#ebdfcc':item.accent;
  const bodice=conformSurface(body,facts,region,{offset,centerX:frame.centerX,centerZ:frame.centerZ,fullIndex:fit.fullIndex,binding:shape});
  group.add(skinnedGarment(bodice,textile.cloth,body));
  // A cord of the accent colour finishes the neckline, armholes and waist.
  group.add(pipeEdges(bodice,body,new THREE.MeshStandardMaterial({color:accent,roughness:.62})));
  const skirt=createSkirt(body,facts,{...frame,waist,hem:cut.hem,offset,flare:cut.flare,
    material:bindingMaterial(textile.cloth,accent,.03)});
  group.add(skirt.mesh);
  return {region,skirt};
}

function fitBandana(group,fit,item,dress) {
  const {cat,neckPoint,neckCentre}=fit,textile=woven(item);
  // The band: a smooth ring of cloth riding on the neck, lower at the front where it meets the bib
  // and higher behind, lifted clear of the fur so no tufts poke through and its edges stay even.
  const lift=.011+(dress?.005:0),width=.034;
  const bandY=(angle,t)=>neckCentre.y+.008-Math.cos(angle)*.034+(t-.5)*width;
  const band=(u,t)=>{
    const angle=u*TAU-Math.PI;
    return neckPoint(angle,bandY(angle,t),lift+Math.sin(t*Math.PI)*.003).toArray();
  };
  group.add(mesh(geometryGrid(4,72,band,6,1),textile.cloth));
  for(const t of [0,1])
    group.add(tube(Array.from({length:48},(_,i)=>new THREE.Vector3(...band(i/48,t))),.0026,textile.trim,true,96));
  // The bib hangs from the band at the front.
  const bib=(u,t)=>{
    const wide=(1-t)*.96+.04,angle=(u-.5)*1.47*wide;
    const y=neckCentre.y-.043-t*(cat?.153:.130);
    return neckPoint(angle,y,.012+(dress?.012:0)+Math.sin(t*Math.PI)*.006);
  };
  group.add(mesh(geometryGrid(16,28,bib),textile.cloth));
  const binding=[...Array.from({length:13},(_,i)=>bib(0,i/13)),...Array.from({length:14},(_,i)=>bib(1,1-i/13))];
  group.add(tube(binding,.0029,textile.trim,false,36));
  // A small square knot at the back, lying flat on the band, with two short ends hanging below it.
  const back=Math.PI,knotY=bandY(back,.5);
  const knot=mesh(new THREE.SphereGeometry(1,16,10),textile.reverse);
  knot.scale.set(.015,.011,.007);
  knot.position.copy(neckPoint(back,knotY,lift+.004));
  knot.lookAt(neckPoint(back,knotY,lift+.05));
  group.add(knot);
  // The ends are flat ribbons, cut on the slant and a little narrower at the tip.
  for(const side of [-1,1]){
    const end=(u,t)=>{
      const angle=back+side*(.07+t*.15),across=(u-.5)*lerp(.016,.011,t);
      const p=neckPoint(angle,knotY-.004-t*.042+across*side*.5,lift+.003+t*.003);
      return p.add(v(Math.cos(angle)*across,0,-Math.sin(angle)*across));
    };
    group.add(mesh(geometryGrid(5,1,(u,t)=>end(u,t)),textile.cloth));
  }
}

function fitChain(group,fit,item,scarf,dress) {
  const {neckCentre,cat,neckPoint}=fit;
  const metal=new THREE.MeshStandardMaterial({color:item.accent,metalness:.70,roughness:.34});
  const inset=new THREE.MeshStandardMaterial({color:item.color,metalness:.60,roughness:.42});
  const crowned=item.id==='sapphire'||item.id==='rose-gem';
  const lowest=neckCentre.y-(scarf?.190:.135);
  const chainPoint=angle=>{
    const drop=Math.pow((1+Math.cos(angle))*.5,2.5);
    const y=lerp(neckCentre.y+.010,lowest,drop);
    return neckPoint(angle,y,.009+drop*(scarf?.030:dress?.014:.008));
  };
  const curve=new THREE.CatmullRomCurve3(Array.from({length:96},(_,i)=>chainPoint(i*TAU/96)),true);
  const tangent=new THREE.Vector3(),xAxis=new THREE.Vector3(1,0,0);
  const tightness=cat?55:49;
  const chain=new THREE.InstancedMesh(new THREE.TorusGeometry(.0071,.0019,7,14),metal,tightness);
  const link=new THREE.Object3D();
  link.scale.x=1.32;
  for(let i=0;i<tightness;i++){
    const t=i/tightness;

    curve.getPointAt(t,link.position);
    curve.getTangentAt(t,tangent);
    link.quaternion.setFromUnitVectors(xAxis,tangent);
    link.rotateX(i%2?1.10:.26);
    link.updateMatrix();
    chain.setMatrixAt(i,link.matrix);
  }

  group.add(chain);
  if(item.id==='silver')return null;
  const pendant=new THREE.Group();
  pendant.position.copy(neckPoint(0,lowest-.016,.014+(scarf?.032:dress?.018:.010)));
  const radius=crowned?.018:.021;
  const plate=mesh(new THREE.CylinderGeometry(radius,radius,.005,32),metal);plate.rotation.x=Math.PI/2;
  const disc=mesh(new THREE.CircleGeometry(radius*.86,28),inset);disc.position.z=.0031;
  const ring=mesh(new THREE.TorusGeometry(radius*.86,.0012,6,28),metal);ring.position.z=.0041;
  const jewel=mesh(new THREE.OctahedronGeometry(crowned?.013:.008),crowned?
    new THREE.MeshPhysicalMaterial({color:item.color,metalness:.27,roughness:.18,clearcoat:.75}):metal);
  jewel.scale.set(crowned?.73:1,crowned?1.38:1,crowned?.60:.34);jewel.position.z=crowned?.009:.0048;
  pendant.add(plate,disc,ring,jewel);
  group.add(pendant);
  return pendant;
}

// The cap's crown is cut from the skull itself, with openings for the ears, so it sits on the head
// at every angle. The bill follows the brow and the button marks the top of the head.
function fitCap(group,fit,item) {
  const textile=woven(item),facts=fit.facts();
  const skull=facts.filter(f=>f.head>.8&&f.ear<.1);
  const top=Math.max(...skull.map(f=>f.y));
  const upper=skull.filter(f=>f.y>top-.075);
  const mid=(key)=>.5*(Math.max(...upper.map(f=>f[key]))+Math.min(...upper.map(f=>f[key])));
  const hat=new THREE.Group();
  hat.position.set(mid('x'),top-.045,mid('z'));
  hat.rotation.y=fit.cat?.34:0;
  group.add(hat);
  // Soft crown tucked between the ears, a lined visor and contrast piping.
  const width=fit.cat?.126:.114,depth=fit.cat?.14:.122;
  const shell=mesh(new THREE.SphereGeometry(1,32,14,0,TAU,0,Math.PI/2),textile.cloth);
  shell.scale.set(width,.091,depth);hat.add(shell);
  const rim=Array.from({length:48},(_,i)=>v(width*Math.sin(i*TAU/48),.001,depth*Math.cos(i*TAU/48)));
  hat.add(tube(rim,.004,textile.trim,true,48));
  const bill=(u,t)=>{
    const a=(u-.5)*2.6;
    return v(width*Math.sin(a)*(1+t*.09),-.016*Math.sin(a)**2-.012*t,
      depth*Math.cos(a)+.087*t*Math.cos(a));
  };
  hat.add(mesh(geometryGrid(6,30,bill),textile.cloth));
  hat.add(mesh(geometryGrid(6,30,(u,t)=>bill(1-u,t).add(v(0,-.004,0))),textile.reverse));
  hat.add(tube(Array.from({length:22},(_,i)=>bill(i/21,1)),.003,textile.trim));
  const pin=mesh(new THREE.SphereGeometry(.009,14,8),textile.trim);
  pin.scale.y=.55;pin.position.y=.092;hat.add(pin);
}

function fitHair(group,fit) {
  const {cat,crown}=fit;
  const shades=['#2d221f','#48302a','#382822','#322321','#604035'].map(color=>
    new THREE.MeshStandardMaterial({color,roughness:.94}));
  const base=mesh(new THREE.SphereGeometry(1,24,14),shades[0]);
  base.scale.set(cat?.096:.096,.041,cat?.099:.103);base.position.copy(crown);
  group.add(base);
  for(let i=0;i<22;i++){
    const a=i*2.39996, radial=Math.sqrt((i+.5)/22);
    const x=Math.cos(a)*radial*(cat?.088:.086), z=Math.sin(a)*radial*.083;
    const length=.06+.023*(1+Math.sin(i*5.12))*.5;
    const height=.044-.032*radial**2;
    const rope=Array.from({length:10},(_,j)=>{
      const t=j/9;
      return v(crown.x+x+t*.017+Math.sin(t*TAU+i)*.007*t,crown.y+height+Math.sin(t*Math.PI)*.018-t*length*.48,
        crown.z+z+length*(.28+t*.52)*Math.sin(a+.5)*t);
    });
    group.add(tube(rope,.013+Math.sin(i*1.37)*.0016,shades[i%shades.length],false,14));
    for(let twist=0;twist<2;twist++){
      const coil=Array.from({length:11},(_,j)=>rope[Math.min(j,9)].clone()
        .add(v(Math.sin(j*1.64+twist*Math.PI)*.0075,Math.cos(j*1.64+twist*Math.PI)*.0075,.003)));
      group.add(tube(coil,.0014,shades[(i+twist+1)%shades.length],false,16));
    }
  }
}

// Hides skin (and fur strands) under a garment so nothing pokes through the cloth.
function coveredSurface(mesh,frame,threshold){
  const geometry=mesh.geometry, original=geometry.index;
  const positions=geometry.getAttribute('position');
  const cache=new WeakMap();
  let facts=null;
  return region=>{
    if(!region){geometry.setIndex(original);return;}
    if(!cache.has(region)){
      facts??=bodyFacts(mesh,frame);
      const masked=new Uint8Array(positions.count), formed=[];
      for(let i=0;i<masked.length;i++)masked[i]=region(facts[i])>threshold;
      const length=original?.count??positions.count;
      for(let i=0;i<length;i+=3){
        const a=original?original.getX(i):i,b=original?original.getX(i+1):i+1,c=original?original.getX(i+2):i+2;
        if(!masked[a]||!masked[b]||!masked[c])formed.push(a,b,c);
      }
      cache.set(region,new THREE.BufferAttribute(new Uint32Array(formed),1));
    }
    geometry.setIndex(cache.get(region));
  };
}

function neckFitting(body,center,cat) {
  const geometry=body.geometry.clone();
  for(const name of Object.keys(geometry.attributes))if(name!=='position')geometry.deleteAttribute(name);
  geometry.morphAttributes={};
  const surface=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
  const ray=new THREE.Raycaster(), origin=new THREE.Vector3(), direction=new THREE.Vector3();
  const cache=new Map();
  return (angle,y,offset)=>{
    const key=Math.round(angle*315)+':'+Math.round(y*900);
    if(!cache.has(key)){
      direction.set(Math.sin(angle),0,Math.cos(angle));
      origin.set(center.x,y,center.z);
      ray.set(origin,direction);
      const hit=ray.intersectObject(surface,false).find(point=>point.distance>.015);
      const depth=hit?clamp(hit.distance,.035,cat?.216:.181):cat?.105:.09;
      cache.set(key,v(origin.x+direction.x*depth,y,origin.z+direction.z*depth));
    }
    return cache.get(key).clone().add(v(Math.sin(angle)*offset,0,Math.cos(angle)*offset));
  };
}

// The middle of the neck at the collar's height, measured from the skin so collars wrap evenly.
function neckMiddle(body,guess) {
  const P=body.geometry.getAttribute('position'),J=body.geometry.getAttribute('skinIndex');
  let x=0,z=0,n=0;
  for(let i=0;i<P.count;i++){
    if(Math.abs(P.getY(i)-guess.y)>.008)continue;
    const bone=J.getX(i);
    if(bone>3)continue;
    x+=P.getX(i);z+=P.getZ(i);n++;
  }
  return n>20?v(x/n,guess.y,z/n):guess;
}

function torsoCentre(body,y) {
  const P=body.geometry.getAttribute('position'),J=body.geometry.getAttribute('skinIndex'),W=body.geometry.getAttribute('skinWeight');
  let x=0,z=0,n=0;
  for(let i=0;i<P.count;i++){
    if(Math.abs(P.getY(i)-y)>.03)continue;
    let torso=0;
    for(const lane of ['X','Y','Z','W'])if(J['get'+lane](i)<=2)torso+=W['get'+lane](i);
    if(torso<.8)continue;
    x+=P.getX(i);z+=P.getZ(i);n++;
  }
  return n?{centerX:x/n,centerZ:z/n}:{centerX:0,centerZ:0};
}

export function createPetWardrobe({body,root,spine,neck,head,thighs,groom,cat,gloss}) {

  const crown=cat?v(.025,1.387,.070):v(0,1.186,-.006);
  // The body's own measurements, taken in its standing bind pose.
  const bones=body.skeleton.bones,matrix=new THREE.Matrix4();
  const bindY=bone=>v(0,0,0).setFromMatrixPosition(matrix.copy(body.skeleton.boneInverses[bones.indexOf(bone)]).invert())
    .applyMatrix4(body.bindMatrixInverse).y;
  const pelvisY=bindY(root),headY=bindY(head);
  const frame={pelvisY,headY,...torsoCentre(body,pelvisY+(headY-pelvisY)*.02)};
  const neckCentre=neckMiddle(body,cat?v(.015,headY-.165,.009):v(0,headY-.143,-.049));
  let facts=null;
  const fit={body,cat,crown,neckCentre,neckPoint:neckFitting(body,neckCentre,cat),frame,fullIndex:body.geometry.index,
    shoulder:(bindY(bones[8])-pelvisY)/(headY-pelvisY),facts:()=>facts??=bodyFacts(body,frame)};
  // Long-legged playable rigs sit higher than the original studio heads.
  // Anchor accessories to each fitted skull, excluding the ear tips.
  let skull=-Infinity;
  for(const f of fit.facts())if(f.head>.8&&f.ear<.1)skull=Math.max(skull,f.y);
  fit.headRise=Number.isFinite(skull)?skull-(cat?1.413:1.279):0;
  crown.y=skull+.023;
  crown.z=cat?.046:-.009;
  const layers={dress:new THREE.Group(),head:new THREE.Group(),scarf:new THREE.Group(),chain:new THREE.Group(),face:new THREE.Group()};
  const inverse=new THREE.Matrix4();
  for(const [part,bone] of [[layers.head,head],[layers.scarf,neck],[layers.chain,neck],[layers.face,head]]){
    part.matrix.copy(inverse.copy(bone.matrixWorld).invert());
    part.matrixAutoUpdate=false;
    bone.add(part);
  }
  body.parent.add(layers.dress);
  // Skinned pieces (cut from the body) live beside the body, not under a bone.
  const worn=Object.fromEntries(Object.keys(layers).map(id=>[id,new THREE.Group()]));
  for(const group of Object.values(worn))body.parent.add(group);
  const slots=new Map();
  let pendant=null,hair=null,makeup=null,skirt=null,current={};
  const visibleSkin=[coveredSurface(body,frame,.018),groom&&coveredSurface(groom,frame,-.006)].filter(Boolean);
  return {
    get earCover(){return hair?.earCover??0;},
    get dressed(){return Boolean(current.dress);},
    set(selection){
      for(const {id,items} of wardrobe){
        const selected=items.find(item=>item.id===selection[id]);
        const extended=id==='chain'&&Boolean(selection.scarf);
        const overDress=(id==='chain'||id==='scarf')&&Boolean(selection.dress);
        const key=selected?selected.id+(extended?'-wide':'')+(overDress?'-dress':''):'';
        if(current[id]===key)continue;
        current[id]=key;layers[id].clear();worn[id].clear();
        if(id==='chain')pendant=null;
        if(id==='dress'){skirt=null;if(!selected)for(const apply of visibleSkin)apply(null);}
        if(id==='head')hair=null;
        if(id==='face'){
          makeup=null;
          gloss(selected?.id);
        }
        if(!selected)continue;
        if(!slots.has(key)){
          const fitted=new THREE.Group(),skinned=new THREE.Group();
          let charm=null,style=null,coverage=null,cloth=null;
          if(id==='dress')({region:coverage,skirt:cloth}=fitDress(fitted,fit,selected));
          if(id==='head'){
            if(selected.id==='cap')fitCap(fitted,fit,selected);
            else if(selected.id==='locs')fitHair(fitted,fit);
            else style=fitShowHair(fitted,fit,selected.id);
          }
          if(id==='scarf')fitBandana(fitted,fit,selected,overDress,skinned);
          if(id==='chain')charm=fitChain(fitted,fit,selected,extended,overDress);
          if(id==='face'){style=fitMakeup(fitted,fit,selected.id);fitted.position.y=fit.headRise;}
          slots.set(key,{fitted,skinned,charm,style,coverage,cloth});
        }
        const {fitted,skinned,charm,style,coverage,cloth}=slots.get(key);
        if(cloth){skirt=cloth;cloth.reset();}
        layers[id].add(fitted);worn[id].add(skinned);
        if(coverage)for(const apply of visibleSkin)apply(coverage);
        if(charm)pendant=charm;
        if(id==='head')hair=style;
        if(id==='face')makeup=style;
      }
    },
    tick(time,phase,gait,run,blink){
      skirt?.update(time);
      hair?.tick(time,phase,gait,run);
      makeup?.tick(blink);
      if(!pendant)return;
      pendant.rotation.x=Math.sin(phase*TAU*2+.58)*gait*lerp(.105,.225,run)+Math.sin(time*2)*.023;
      pendant.rotation.z=Math.sin(phase*TAU)*gait*.14;
    },
  };
}
