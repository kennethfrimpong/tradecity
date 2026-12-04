import * as THREE from 'three';

const TAU=2*Math.PI;
const {clamp,lerp,smoothstep}=THREE.MathUtils;
const v=(x,y,z)=>new THREE.Vector3(x,y,z);

export const wardrobe=[
  {id:'dress',label:'Dresses',items:[
    {id:'oxblood',label:'Oxblood jacquard',color:'#903b48',accent:'#e5bb7e'},
    {id:'indigo',label:'Indigo day dress',color:'#365672',accent:'#ebddbb'},
  ]},
  {id:'head',label:'Hats & wigs',items:[
    {id:'cap',label:'Canvas cap',color:'#c28b53',accent:'#f7e3b9'},
    {id:'locs',label:'Short locs',color:'#302222',accent:'#8e5741'},
  ]},
  {id:'scarf',label:'Bandanas',items:[
    {id:'jade',label:'Jade bandana',color:'#28584f',accent:'#dcb753'},
    {id:'brick',label:'Terracotta bandana',color:'#9a4c36',accent:'#f4d19b'},
  ]},
  {id:'chain',label:'Chains',items:[
    {id:'brass',label:'Brass medallion',color:'#b98c4a',accent:'#fbe0a0'},
    {id:'silver',label:'Silver curb chain',color:'#72808b',accent:'#e0e6e9'},
  ]},
];

const cloths=new Map();

function woven({id,color,accent}) {
  if(cloths.has(id))return cloths.get(id);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle=color;ctx.fillRect(0,0,256,256);
  if(id!=='cap'){
    for(let row=-1;row<8;row++)for(let col=-1;col<8;col++){
      const x=col*36+(row%2)*18,y=row*36;
      ctx.strokeStyle=accent;ctx.lineWidth=id==='oxblood'?1.6:1;
      ctx.beginPath();ctx.moveTo(x,y-9);ctx.lineTo(x+7,y);ctx.lineTo(x,y+9);ctx.lineTo(x-7,y);ctx.closePath();ctx.stroke();
      ctx.fillStyle=accent;ctx.fillRect(x-1.3,y-1.3,2.6,2.6);
      ctx.fillRect(x-2,y+13,4,1);
    }
  }
  for(let i=0;i<256;i+=2){
    ctx.fillStyle=i%6?'#1b151421':'#fff0d925';
    ctx.fillRect(i,0,1,256);ctx.fillRect(0,i,256,1);
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  const cloth=new THREE.MeshStandardMaterial({map,roughness:.87,side:THREE.DoubleSide});
  const trim=new THREE.MeshStandardMaterial({color:accent,roughness:.73});
  const reverse=new THREE.MeshStandardMaterial({color,roughness:.89});
  const textile={cloth,trim,reverse};cloths.set(id,textile);
  return textile;
}

function geometryGrid(rows,cols,sample,repeatX=1,repeatY=1) {
  const positions=[],uv=[],indices=[];
  for(let row=0;row<=rows;row++)for(let column=0;column<=cols;column++){
    const u=column/cols,t=row/rows;
    positions.push(...sample(u,t));uv.push(u*repeatX,t*repeatY);
    if(row&&column){
      const corner=row*(cols+1)+column;
      indices.push(corner-cols-2,corner-cols-1,corner,corner-cols-2,corner,corner-1);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  return geo;
}

function mesh(geometry,material) {
  const part=new THREE.Mesh(geometry,material);
  part.castShadow=true;
  return part;
}

function tube(points,radius,material,closed=false,segments=40) {
  return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points,closed),segments,radius,6,closed),material);
}

function fitDress(group,fit,item) {
  const textile=woven(item), {body,cat,spine,root}=fit;
  // The back hem lifts around the tail and the armholes dip at the sides.
  const cut=cat?[
    [.445,.233,.285,-.174],[.51,.217,.258,-.168],[.61,.192,.235,-.158],
    [.71,.170,.224,-.160],[.80,.155,.197,-.168],[.88,.151,.178,-.161],
    [.96,.156,.167,-.151],[1.015,.127,.154,-.144],[1.049,.105,.112,-.123],
  ]:[
    [.305,.177,.105,-.118],[.366,.163,.110,-.125],[.45,.132,.120,-.132],
    [.54,.122,.117,-.135],[.64,.115,.109,-.137],[.72,.119,.116,-.141],
    [.80,.122,.112,-.147],[.86,.097,.087,-.154],[.885,.077,.058,-.157],
  ];
  const outline=(u,t)=>{
    const index=clamp(Math.floor(t*(cut.length-1)),0,cut.length-2);
    const f=t*(cut.length-1)-index;
    const [y,width,front,back]=cut[index].map((value,i)=>lerp(value,cut[index+1][i],f));
    const theta=u*TAU, sine=Math.sin(theta), cosine=Math.cos(theta);
    const fade=1-smoothstep(t,.07,.55);
    const pleat=Math.sin(theta*13)*fade*.009;
    const tail=fade*smoothstep(-cosine,.60,.97)*(cat?.29:.24);
    const armhole=smoothstep(t,.72,1)*smoothstep(Math.abs(sine),.61,.97)*(cat?.13:.095);
    return v(sine*(width+pleat),y+tail-armhole+fit.dressOffset,
      (front+back)*.5+cosine*((front-back)*.5+pleat));
  };
  function skinned(geometry,material){
    const position=geometry.getAttribute('position'), ids=[], weights=[];
    const bindSpine=body.skeleton.bones.indexOf(spine),bindRoot=body.skeleton.bones.indexOf(root);
    for(let i=0;i<position.count;i++){
      const chest=smoothstep(position.getY(i),cat?.62:.49,cat?.89:.74);
      ids.push(bindRoot,bindSpine,0,0);weights.push(1-chest,chest,0,0);
    }
    geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(ids,4));
    geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
    const fabric=new THREE.SkinnedMesh(geometry,material);
    fabric.bind(body.skeleton,body.bindMatrix);
    fabric.castShadow=true;fabric.frustumCulled=false;group.add(fabric);
  }
  skinned(geometryGrid(36,64,outline,2,1.6),textile.cloth);
  for(const [edge,width,material] of [[.014,.028,textile.trim],[.947,.028,textile.trim],[.46,.042,textile.reverse]]){
    skinned(geometryGrid(2,64,(u,t)=>{
      const point=outline(u,edge+t*width);
      point.x*=1.014;point.z*=1.014;return point;
    }),material);
  }
}

function fitBandana(group,fit,item) {
  const {cat,neckCentre}=fit,textile=woven(item);
  const width=cat?.128:.110,depth=cat?.140:.141;
  const circle=(u,t)=>{
    const a=TAU*u;
    return v(neckCentre.x+Math.sin(a)*width,neckCentre.y+(.47-t)*.045-Math.cos(a)*.025,neckCentre.z+Math.cos(a)*depth);
  };
  group.add(mesh(geometryGrid(6,48,circle,1.5,1),textile.cloth));
  const bib=(u,t)=>{
    const wide=(1-t)*.95+.05,a=(u-.5)*1.8*wide;
    return v(neckCentre.x+Math.sin(a)*width*1.01,neckCentre.y-.028-t*(cat?.152:.139),
      neckCentre.z+depth*Math.cos(a)+t*(cat?.078:.062)+Math.sin(a*8)*Math.sin(t*Math.PI)*.006);
  };
  group.add(mesh(geometryGrid(16,22,bib),textile.cloth));
  const border=[...Array.from({length:12},(_,i)=>bib(0,i/12)),...Array.from({length:13},(_,i)=>bib(1,1-i/12))];
  group.add(tube(border,.0038,textile.trim,false,36));
  const knot=new THREE.SphereGeometry(1,16,10);knot.scale(width*.30,.023,.024);
  const tie=mesh(knot,textile.reverse);
  tie.position.set(0,neckCentre.y+.012,neckCentre.z-depth-.007);
  group.add(tie);
}

function fitChain(group,fit,item,scarf) {
  const {cat,neckCentre}=fit;
  const metal=new THREE.MeshStandardMaterial({color:item.accent,metalness:.70,roughness:.34});
  const inset=new THREE.MeshStandardMaterial({color:item.color,metalness:.60,roughness:.42});
  const width=cat?.126:.104,front=(cat?.151:.149)+(scarf?.054:.025),back=cat?.152:.122;
  for(let i=0;i<42;i++){
    const a=i*TAU/42;
    const link=mesh(new THREE.TorusGeometry(.009,.0024,7,14),metal);
    link.scale.set(.83,1.32,1);
    const drop=Math.pow((1+Math.cos(a))*.5,3);
    const facing=Math.cos(a);
    link.position.set(neckCentre.x+Math.sin(a)*width,neckCentre.y+.007-drop*(scarf?.179:.142),
      neckCentre.z+facing*(facing>0?lerp(.126,front,drop):back));
    link.rotation.set(a*.20, a+(i%2?.88:.22), Math.sin(a)*.72);
    group.add(link);
  }
  if(item.id==='silver')return null;
  const pendant=new THREE.Group();
  pendant.position.set(neckCentre.x,neckCentre.y-(scarf?.189:.152),neckCentre.z+front+.012);
  const plate=mesh(new THREE.CylinderGeometry(.024,.024,.006,32),metal);plate.rotation.x=Math.PI/2;
  const disc=mesh(new THREE.CircleGeometry(.020,28),inset);disc.position.z=.0038;
  const ring=mesh(new THREE.TorusGeometry(.020,.0014,6,28),metal);ring.position.z=.0048;
  const jewel=mesh(new THREE.OctahedronGeometry(.010),metal);jewel.scale.z=.34;jewel.position.z=.0048;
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
    return v(crown.x+x,crown.y-.010-t*.019+Math.abs(s)*.011,
      crown.z+depth*.58+Math.sqrt(Math.max(0,1-s*s))*(.045+t*.075));
  };
  group.add(mesh(geometryGrid(4,30,bill),textile.reverse));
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

export function createPetWardrobe({body,root,spine,neck,head,cat}) {
  const neckCentre=cat?v(.015,1.073,.015):v(0,.891,-.037);
  const crown=cat?v(.025,1.387,.070):v(0,1.186,-.006);
  const fit={body,root,spine,cat,crown,neckCentre,dressOffset:cat?-.021:-.010};
  const layers={dress:new THREE.Group(),head:new THREE.Group(),scarf:new THREE.Group(),chain:new THREE.Group()};
  const inverse=new THREE.Matrix4();
  for(const [part,bone] of [[layers.head,head],[layers.scarf,neck],[layers.chain,neck]]){
    part.matrix.copy(inverse.copy(bone.matrixWorld).invert());
    part.matrixAutoUpdate=false;
    bone.add(part);
  }
  body.parent.add(layers.dress);
  const slots=new Map();
  let pendant=null,current={};
  return {
    set(selection){
      for(const {id,items} of wardrobe){
        const selected=items.find(item=>item.id===selection[id]);
        const extended=id==='chain'&&Boolean(selection.scarf);
        const key=selected?selected.id+(extended?'-wide':''):'';
        if(current[id]===key)continue;
        current[id]=key;layers[id].clear();
        if(id==='chain')pendant=null;
        if(!selected)continue;
        if(!slots.has(key)){
          const fitted=new THREE.Group();
          let charm=null;
          if(id==='dress')fitDress(fitted,fit,selected);
          if(id==='head'){
            if(selected.id==='cap')fitCap(fitted,fit,selected);
            else fitHair(fitted,fit);
          }
          if(id==='scarf')fitBandana(fitted,fit,selected);
          if(id==='chain')charm=fitChain(fitted,fit,selected,extended);
          slots.set(key,{fitted,charm});
        }
        const {fitted,charm}=slots.get(key);
        layers[id].add(fitted);
        if(charm)pendant=charm;
      }
    },
    tick(time,phase,gait,run){
      if(!pendant)return;
      pendant.rotation.x=Math.sin(phase*TAU*2+.58)*gait*lerp(.105,.225,run)+Math.sin(time*2)*.023;
      pendant.rotation.z=Math.sin(phase*TAU)*gait*.14;
    },
  };
}
