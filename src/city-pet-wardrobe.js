import * as THREE from 'three';
import { geometryGrid, mesh, tube } from './city-pet-tailoring.js';
import { fitShowHair, fitMakeup } from './city-pet-styles.js';

const TAU=2*Math.PI;
const {clamp,lerp,smoothstep}=THREE.MathUtils;
const v=(x,y,z)=>new THREE.Vector3(x,y,z);

export const wardrobe=[
  {id:'dress',label:'Dresses',items:[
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

function fitDress(group,fit,item) {
  const textile=woven(item), {body,cat}=fit;
  // The back hem lifts around the tail and the armholes dip at the sides.
  const cut=cat?[
    [.445,.233,.285,-.174],[.51,.217,.258,-.168],[.61,.206,.241,-.181],
    [.71,.191,.225,-.190],[.80,.179,.201,-.186],[.88,.160,.182,-.163],
    [.96,.156,.167,-.151],[1.015,.127,.154,-.144],[1.049,.105,.112,-.123],
  ]:[
    [.305,.182,.170,-.143],[.366,.169,.163,-.150],[.45,.151,.156,-.158],[.54,.142,.146,-.159],
    [.64,.131,.132,-.157],[.72,.129,.134,-.155],[.80,.124,.124,-.160],[.86,.100,.096,-.155],
    [.885,.079,.063,-.151],
  ];
  const outline=(u,t)=>{
    const index=clamp(Math.floor(t*(cut.length-1)),0,cut.length-2);
    const f=t*(cut.length-1)-index;
    const [y,width,front,back]=cut[index].map((value,i)=>lerp(value,cut[index+1][i],f));
    const theta=u*TAU, sine=Math.sin(theta), cosine=Math.cos(theta);
    const fade=1-smoothstep(t,.07,.55);
    const pleat=Math.sin(theta*13)*fade*.009;
    const tail=fade*smoothstep(-cosine,.60,.97)*(cat?.29:.24);
    const armhole=Math.pow(t,2.45)*smoothstep(Math.abs(sine),.47,.99)*(cat?.140:.106);
    const lowCut=(item.id==='rose'?.022:0)*smoothstep(t,.68,1)*Math.max(0,cosine);
    const extraFlare=(item.id==='floral'?.018:item.id==='robe'?.013:0)*fade;
    const point=v(sine*(width+pleat+extraFlare),y+tail-armhole-lowCut+fit.dressOffset,
      (front+back)*.5+cosine*((front-back)*.5+pleat+extraFlare));
    if(t>.18)fit.followSurface(point,theta,t);
    return point;
  };
  function covered(x,y,z,bodyWeight,tailWeight){
    if(bodyWeight<.78||tailWeight>.12||y<(cat?.43:.31)||y>(cat?1.04:.89))return false;
    const theta=Math.atan2(x,z-(cat?.018:-.022));
    const u=theta/TAU;
    const hem=outline(u,0), collar=outline(u,1);
    if(y<hem.y+.048||y>collar.y-.060)return false;
    return Math.abs(x)<(cat?.232:.184);
  }
  function skinned(geometry,material){
    const position=geometry.getAttribute('position'), ids=[], weights=[];
    const point=new THREE.Vector3();
    for(let i=0;i<position.count;i++){
      point.fromBufferAttribute(position,i);
      const joints=fit.skinWeights(point);
      for(const [index,weight] of joints){ids.push(index);weights.push(weight);}
    }
    geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(ids,4));
    geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
    const fabric=new THREE.SkinnedMesh(geometry,material);
    fabric.bind(body.skeleton,body.bindMatrix);
    fabric.castShadow=true;fabric.frustumCulled=false;group.add(fabric);
  }
  skinned(geometryGrid(36,64,outline,2,1.6),textile.cloth);
  const raised=(u,t)=>{
    const point=outline(u,t);
    point.x*=1.018;point.z+=Math.cos(u*TAU)*.004;return point;
  };
  for(const [edge,width,material] of [[.014,.028,textile.trim],[.956,.024,textile.trim],
    [.48,item.id==='robe'?.077:.033,textile.reverse]]){
    skinned(geometryGrid(2,64,(u,t)=>raised(u,edge+t*width)),material);
  }
  if(item.id==='floral'||item.id==='robe'){
    for(const side of [-1,1]){
      const panel=geometryGrid(11,18,(u,t)=>{
        const angle=side*lerp(.138,.356,u),point=raised(angle,.88+t*.106);
        const arch=Math.pow(Math.sin(u*Math.PI),1.25)*t;
        point.x+=side*arch*(cat?.054:.036);
        point.y+=arch*(cat?.072:.061);
        point.z+=Math.cos(u*Math.PI)*t*.009;
        return point;
      },1.5,.65);
      skinned(panel,textile.cloth);
    }
  }
  if(item.id==='floral'){
    for(const side of [-1,1]){
      const collar=geometryGrid(8,26,(u,t)=>{
        const across=side*(.014+u*.198);
        return raised(across,1-t*(.15*Math.sin(Math.PI*u)**.8+.037));
      });
      skinned(collar,textile.trim);
    }
  }
  if(item.id==='robe'){
    for(const side of [-1,1]){
      const lapel=geometryGrid(16,8,(u,t)=>raised(
        side*(.12-t*(side<0?.12:.151)+(u-.5)*(.075-.035*t)),1-t*(side<0?.37:.48)));
      skinned(lapel,textile.trim);
    }
  }
  return covered;
}

function fitBandana(group,fit,item,dress) {
  const {cat,neckPoint,neckCentre}=fit,textile=woven(item);
  const collar=(u,t)=>{
    const angle=TAU*u, facing=Math.cos(angle);
    const y=neckCentre.y+(.47-t)*.037-facing*.026;
    return neckPoint(angle,y,.008+(dress?.004:0));
  };
  group.add(mesh(geometryGrid(7,64,collar,1.3,1),textile.cloth));
  const bib=(u,t)=>{
    const wide=(1-t)*.96+.04,angle=(u-.5)*1.47*wide;
    const y=neckCentre.y-.043-t*(cat?.153:.130);
    return neckPoint(angle,y,.014+(dress?.027:0)+Math.sin(t*Math.PI)*.007);
  };
  group.add(mesh(geometryGrid(16,28,bib),textile.cloth));
  const binding=[...Array.from({length:13},(_,i)=>bib(0,i/13)),...Array.from({length:14},(_,i)=>bib(1,1-i/13))];
  group.add(tube(binding,.0029,textile.trim,false,36));
  const tie=mesh(new THREE.SphereGeometry(1,16,10),textile.reverse);
  tie.scale.set(.027,.018,.020);
  tie.position.copy(neckPoint(Math.PI,neckCentre.y+.019,.016));
  group.add(tie);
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
    return neckPoint(angle,y,.009+drop*(scarf?.051:dress?.034:.008));
  };
  const curve=new THREE.CatmullRomCurve3(Array.from({length:96},(_,i)=>chainPoint(i*TAU/96)),true);
  const tangent=new THREE.Vector3(),xAxis=new THREE.Vector3(1,0,0);
  const tightness=cat?55:49;
  for(let i=0;i<tightness;i++){
    const t=i/tightness;
    const link=mesh(new THREE.TorusGeometry(.0071,.0019,7,14),metal);
    link.scale.x=1.32;
    curve.getPointAt(t,link.position);
    curve.getTangentAt(t,tangent);
    link.quaternion.setFromUnitVectors(xAxis,tangent);
    link.rotateX(i%2?1.10:.26);
    group.add(link);
  }
  if(item.id==='silver')return null;
  const pendant=new THREE.Group();
  pendant.position.copy(neckPoint(0,lowest-.016,.014+(scarf?.053:dress?.040:.010)));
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

function fitCap(group,fit,item) {
  const textile=woven(item),{cat,crown}=fit;
  const width=cat?.102:.103,depth=cat?.081:.078,height=cat?.057:.061;
  const crownCurve=(u,t)=>{
    const a=u*TAU,b=t*Math.PI/2,radial=Math.cos(b);
    return v(crown.x+Math.sin(a)*width*radial,crown.y+height*Math.sin(b),crown.z+Math.cos(a)*depth*radial);
  };
  group.add(mesh(geometryGrid(14,42,crownCurve),textile.cloth));
  for(let seam=0;seam<6;seam++)group.add(tube(Array.from({length:10},(_,i)=>crownCurve(seam/6,i/10).add(v(0,.001,0))),.0016,textile.trim,false,12));
  const bill=(u,t)=>{
    const s=2*u-1,x=s*width*.93;
    return v(crown.x+x,crown.y-.008-t*.018+Math.abs(s)*.012,
      crown.z+depth*.38+Math.sqrt(Math.max(0,1-s*s))*(.030+t*.096));
  };
  group.add(mesh(geometryGrid(4,30,bill),textile.cloth));
  group.add(mesh(geometryGrid(4,30,(u,t)=>bill(1-u,t).add(v(0,-.004,0))),textile.cloth));
  group.add(tube(Array.from({length:22},(_,i)=>bill(i/21,1)),.003,textile.trim));
  const pin=mesh(new THREE.SphereGeometry(.007,14,8),textile.reverse);
  pin.scale.y=.45;pin.position.copy(crown).y+=height;
  group.add(pin);
}

function fitHair(group,fit) {
  const {cat,crown}=fit;
  const shades=['#2d221f','#48302a','#382822','#322321','#604035'].map(color=>
    new THREE.MeshStandardMaterial({color,roughness:.94}));
  const base=mesh(new THREE.SphereGeometry(1,24,14),shades[0]);
  base.scale.set(cat?.089:.090,.045,cat?.081:.092);base.position.copy(crown);
  group.add(base);
  for(let i=0;i<22;i++){
    const a=i*2.39996, radial=Math.sqrt((i+.5)/22);
    const x=Math.cos(a)*radial*(cat?.088:.086), z=Math.sin(a)*radial*.083;
    const length=.033+.020*(1+Math.sin(i*5.12))*.5;
    const height=.044-.032*radial**2;
    const rope=Array.from({length:10},(_,j)=>{
      const t=j/9;
      return v(crown.x+x+t*.017+Math.sin(t*TAU+i)*.007*t,crown.y+height+Math.sin(t*Math.PI)*.018-t*length*.48,
        crown.z+z+length*(.45+t)*Math.sin(a+.5)*t);
    });
    group.add(tube(rope,.0086+Math.sin(i*1.37)*.0016,shades[i%shades.length],false,14));
    for(let twist=0;twist<2;twist++){
      const coil=Array.from({length:11},(_,j)=>rope[Math.min(j,9)].clone()
        .add(v(Math.sin(j*1.64+twist*Math.PI)*.0075,Math.cos(j*1.64+twist*Math.PI)*.0075,.003)));
      group.add(tube(coil,.0014,shades[(i+twist+1)%shades.length],false,16));
    }
  }
}

function measurePetFit(body,root,spine,neck,thighs,cat) {
  const geometry=body.geometry;
  const positions=geometry.getAttribute('position');
  const indices=geometry.getAttribute('skinIndex'), weights=geometry.getAttribute('skinWeight');
  const skeleton=body.skeleton.bones;
  const pelvis=skeleton.indexOf(root), chest=skeleton.indexOf(spine), throat=skeleton.indexOf(neck);
  const [leftThigh,rightThigh]=thighs.map(bone=>skeleton.indexOf(bone));
  // Keep the torso and shoulder samples. Excluding the free paws and tail keeps the cut close to the body.
  const bins=new Map();
  for(let i=0;i<positions.count;i++){
    const y=positions.getY(i);
    if(y<(cat?.39:.28)||y>(cat?1.11:.94))continue;
    const entries=[[indices.getX(i),weights.getX(i)],[indices.getY(i),weights.getY(i)],
      [indices.getZ(i),weights.getZ(i)],[indices.getW(i),weights.getW(i)]];
    const torso=entries.reduce((total,[bone,weight])=>total+([pelvis,chest,throat].includes(bone)?weight:0),0);
    if(torso<.39)continue;
    const key=Math.round(y*40);
    if(!bins.has(key))bins.set(key,[]);
    bins.get(key).push({x:positions.getX(i),y,z:positions.getZ(i),entries,torso});
  }
  const neighbors=new Map();
  function neighborhood(y) {
    const key=Math.round(y*40);
    if(!neighbors.has(key))neighbors.set(key,[bins.get(key-1),bins.get(key),bins.get(key+1)].filter(Boolean).flat());
    return neighbors.get(key);
  }
  return {
    followSurface(point,angle,height){
      const dx=Math.sin(angle),dz=Math.cos(angle), centerZ=cat?.018:-.022;
      const original=point.x*dx+(point.z-centerZ)*dz;
      let fitted=original;
      for(const sample of neighborhood(point.y)){
        const tangent=sample.x*dz-(sample.z-centerZ)*dx;
        const radius=sample.x*dx+(sample.z-centerZ)*dz;
        const relevance=(1-smoothstep(Math.abs(tangent),.013,.043))*
          (1-smoothstep(Math.abs(sample.y-point.y),.009,.033));
        const allowance=clamp(radius+.009-original,0,.039)*relevance;
        fitted=Math.max(fitted,original+allowance);
      }
      const allowance=(fitted-original)*smoothstep(height,.27,.58);
      point.x+=dx*allowance;point.z+=dz*allowance;
    },
    skinWeights(point){
      let best=null, distance=Infinity;
      for(const sample of neighborhood(point.y)){
        const delta=(sample.x-point.x)**2+2.5*(sample.y-point.y)**2+(sample.z-point.z)**2;
        if(delta<distance){best=sample;distance=delta;}
      }
      const upper=smoothstep(point.y,cat?.63:.49,cat?.93:.79);
      const pull=best?.torso??0;
      const follow=(point.y>(cat?.62:.49)? .50:.21)*pull;
      const result=new Map([[pelvis,(1-upper)*(1-follow)],[chest,upper*(1-follow)]]);
      if(best)for(const [bone,weight] of best.entries){
        // Let the hips carry most of the hem. Shoulders and neck still move with their cloth edges.
        const joint=([pelvis,chest,throat].includes(bone)||point.y>(cat?.88:.75))?bone:pelvis;
        result.set(joint,(result.get(joint)||0)+weight*follow);
      }
      const stretch=(1-smoothstep(point.y,cat?.460:.338,cat?.65:.531))*smoothstep(point.z,-.085,.17)*.28;
      const split=smoothstep(point.x,-.135,.135),hipWeight=result.get(pelvis)||0;
      result.set(pelvis,hipWeight*(1-stretch));
      result.set(leftThigh,(result.get(leftThigh)||0)+hipWeight*stretch*(1-split));
      result.set(rightThigh,(result.get(rightThigh)||0)+hipWeight*stretch*split);
      const ranked=[...result].sort((a,b)=>b[1]-a[1]).slice(0,4);
      const total=ranked.reduce((sum,[,weight])=>sum+weight,0)||1;
      while(ranked.length<4)ranked.push([pelvis,0]);
      return ranked.map(([bone,weight])=>[bone,weight/total]);
    },
  };
}

function coveredSurface(mesh,body,thighs){
  const geometry=mesh.geometry, original=geometry.index;
  const positions=geometry.getAttribute('position');
  const joint=geometry.getAttribute('skinIndex'), weights=geometry.getAttribute('skinWeight');
  const bones=body.skeleton.bones;
  const tail=7, torso=new Set([0,1,2,...thighs.map(bone=>bones.indexOf(bone))]);
  const cache=new WeakMap();
  return coverage=>{
    if(!coverage){geometry.setIndex(original);return;}
    if(!cache.has(coverage)){
      const masked=new Uint8Array(positions.count), formed=[];
      const read=['X','Y','Z','W'];
      for(let i=0;i<masked.length;i++){
        let core=0,tailWeight=0;
        for(const c of read){
          const bone=joint['get'+c](i), weight=weights['get'+c](i);
          if(torso.has(bone))core+=weight;
          if(bone===tail)tailWeight+=weight;
        }
        masked[i]=coverage(positions.getX(i),positions.getY(i),positions.getZ(i),core,tailWeight);
      }
      const length=original?.count??positions.count;
      for(let i=0;i<length;i+=3){
        const a=original?original.getX(i):i,b=original?original.getX(i+1):i+1,c=original?original.getX(i+2):i+2;
        if(!masked[a]||!masked[b]||!masked[c])formed.push(a,b,c);
      }
      cache.set(coverage,new THREE.BufferAttribute(new Uint32Array(formed),1));
    }
    geometry.setIndex(cache.get(coverage));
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
      const hit=ray.intersectObject(surface,false).find(point=>point.distance>.042);
      const depth=hit?clamp(hit.distance,.064,cat?.216:.181):cat?.125:.111;
      cache.set(key,v(origin.x+direction.x*depth,y,origin.z+direction.z*depth));
    }
    return cache.get(key).clone().add(v(Math.sin(angle)*offset,0,Math.cos(angle)*offset));
  };
}

export function createPetWardrobe({body,root,spine,neck,head,thighs,groom,cat,gloss}) {
  const neckCentre=cat?v(.015,1.078,.009):v(0,.912,-.049);
  const crown=cat?v(.025,1.387,.070):v(0,1.186,-.006);
  const fit={body,cat,crown,neckCentre,neckPoint:neckFitting(body,neckCentre,cat),dressOffset:cat?-.021:-.010};
  let dressFit;
  const layers={dress:new THREE.Group(),head:new THREE.Group(),scarf:new THREE.Group(),chain:new THREE.Group(),face:new THREE.Group()};
  const inverse=new THREE.Matrix4();
  for(const [part,bone] of [[layers.head,head],[layers.scarf,neck],[layers.chain,neck],[layers.face,head]]){
    part.matrix.copy(inverse.copy(bone.matrixWorld).invert());
    part.matrixAutoUpdate=false;
    bone.add(part);
  }
  body.parent.add(layers.dress);
  const slots=new Map();
  let pendant=null,hair=null,makeup=null,current={};
  const visibleSkin=[body,groom].filter(Boolean).map(part=>coveredSurface(part,body,thighs));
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
        current[id]=key;layers[id].clear();
        if(id==='chain')pendant=null;
        if(id==='dress'&&!selected)for(const apply of visibleSkin)apply(null);
        if(id==='head')hair=null;
        if(id==='face'){
          makeup=null;
          gloss(selected?.id);
        }
        if(!selected)continue;
        if(!slots.has(key)){
          const fitted=new THREE.Group();
          let charm=null,style=null,coverage=null;
          if(id==='dress'){
            dressFit??={...fit,...measurePetFit(body,root,spine,neck,thighs,cat)};
            coverage=fitDress(fitted,dressFit,selected);
          }
          if(id==='head'){
            if(selected.id==='cap')fitCap(fitted,fit,selected);
            else if(selected.id==='locs')fitHair(fitted,fit);
            else style=fitShowHair(fitted,fit,selected.id);
          }
          if(id==='scarf')fitBandana(fitted,fit,selected,overDress);
          if(id==='chain')charm=fitChain(fitted,fit,selected,extended,overDress);
          if(id==='face')style=fitMakeup(fitted,fit,selected.id);
          slots.set(key,{fitted,charm,style,coverage});
        }
        const {fitted,charm,style,coverage}=slots.get(key);
        layers[id].add(fitted);
        if(coverage)for(const apply of visibleSkin)apply(coverage);
        if(charm)pendant=charm;
        if(id==='head')hair=style;
        if(id==='face')makeup=style;
      }
    },
    tick(time,phase,gait,run,blink){
      hair?.tick(time,phase,gait,run);
      makeup?.tick(blink);
      if(!pendant)return;
      pendant.rotation.x=Math.sin(phase*TAU*2+.58)*gait*lerp(.105,.225,run)+Math.sin(time*2)*.023;
      pendant.rotation.z=Math.sin(phase*TAU)*gait*.14;
    },
  };
}
