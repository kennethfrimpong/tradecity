import * as THREE from 'three';

const accessories=new Map();
function canvas(size) {
  return Object.assign(document.createElement('canvas'),{width:size,height:size});
}
function faceTexture(name,dog){
  const sheet=canvas(256), context=sheet.getContext('2d');
  const shade=context.createLinearGradient(21,12,235,245);
  for(const [stop,tone] of [[0,'#f3cd7a'],[.40,dog?'#b99a59':'#b78166'],[.69,dog?'#e6bb69':'#deaa85'],[1,'#8c602e']])shade.addColorStop(stop,tone);
  context.fillStyle=shade;context.fillRect(0,0,256,256);
  for(let y=0;y<256;y+=3){context.fillStyle=y%6?'#3c2d1522':'#fae5b82a';context.fillRect(0,y,256,1);}
  context.strokeStyle='#654426';context.lineWidth=2;
  for(const radius of [100,106]) {
    context.beginPath();context.arc(128,128,radius,0,Math.PI*2);context.stroke();
  }
  context.textAlign='center';context.textBaseline='middle';
  context.fillStyle='#4c3020';context.font='700 47px Georgia';context.fillText(name,128,128);
  context.fillStyle='#53432e';
  for(const y of [68,187]){
    context.beginPath();context.moveTo(128,y-7);context.lineTo(136,y);context.lineTo(128,y+7);context.lineTo(120,y);context.fill();
    for(const x of [107,149]){context.beginPath();context.arc(x,y,1.8,0,Math.PI*2);context.fill();}
  }
  const map=new THREE.CanvasTexture(sheet);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
  return map;
}
function bandTexture(dog) {
  const sheet=canvas(512),ctx=sheet.getContext('2d');
  ctx.fillStyle=dog?'#21574d':'#593349';ctx.fillRect(0,0,512,512);
  for(let i=0;i<512;i+=4){
    ctx.fillStyle=i%8?'#130c142f':'#e0bc8d2b';
    ctx.fillRect(i,0,1,512);ctx.fillRect(0,i,512,1);
  }
  for(const y of [54,454]){
    ctx.fillStyle='#181a222d';ctx.fillRect(0,y-9,512,16);
    ctx.fillStyle=dog?'#c9a571':'#dfb49b';
    for(let x=1;x<512;x+=31){
      ctx.fillRect(x,y,17,5);
      ctx.fillRect(x+2,y+5,13,1);
    }
  }
  const map=new THREE.CanvasTexture(sheet);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
  map.repeat.x=2;map.wrapS=THREE.RepeatWrapping;
  return map;
}
function surfaces(dog){
  if(accessories.has(dog))return accessories.get(dog);
  const metal=new THREE.MeshStandardMaterial({color:dog?'#b89550':'#bd856c',metalness:.68,roughness:.34});
  const cloth=new THREE.MeshStandardMaterial({map:bandTexture(dog),roughness:.77,side:THREE.DoubleSide});
  const engraving=new THREE.MeshStandardMaterial({map:faceTexture(dog?'KOKO':'MISO',dog),metalness:.29,roughness:.39});
  const hardware={metal,cloth,engraving};
  accessories.set(dog,hardware);
  return hardware;
}

// Fit each eye separately in bind space so its blink/face weights survive.
function fitEyes(mesh, scale) {
  const geometry=mesh.geometry.clone(), position=geometry.attributes.position;
  const centres=[new THREE.Box3(),new THREE.Box3()], point=new THREE.Vector3();
  for(let i=0;i<position.count;i++){
    point.fromBufferAttribute(position,i);
    centres[Number(point.x>0)].expandByPoint(point);
  }
  const pivots=centres.map(box=>box.getCenter(new THREE.Vector3()));
  for(let i=0;i<position.count;i++){
    point.fromBufferAttribute(position,i);
    const pivot=pivots[Number(point.x>0)];
    point.sub(pivot).multiplyScalar(scale).add(pivot);
    point.x-=Math.sign(pivot.x)*Math.abs(pivot.x)*.055;
    position.setXYZ(i,point.x,point.y,point.z);
  }
  mesh.geometry=geometry;
  return geometry;
}

export function dressBoutiquePet(group,id){
  const dog=id==='koko-beagle', cat=id==='miso-calico';
  const {metal,cloth,engraving}=dog||cat?surfaces(dog):{};
  const neck=group.getObjectByName('Neck2');
  const materials=new Set(), geometries=[];
  group.traverse(node=>{
    if(!node.isMesh)return;
    node.castShadow=true;node.frustumCulled=false;
    const original=node.material;
    if(original.name.startsWith('Eye_')){
      geometries.push(fitEyes(node,cat?.72:dog?.95:id==='lop-eared-rabbit'?.61:.68));
      const eye=original.clone();eye.roughness=.23;
      node.material=eye;materials.add(eye);
    }
    if(original.name==='Fur'){
      const fur=original.clone();
      fur.normalScale.multiplyScalar(.38);
      fur.color.multiplyScalar(.94);
      if(fur.map)fur.map.anisotropy=4;
      fur.roughness=.88;node.material=fur;materials.add(fur);
    }
    if(original.name==='Whisker'){
      const whisker=original.clone();whisker.color.set('#b2a59a');
      whisker.transparent=true;whisker.opacity=.58;whisker.depthWrite=false;
      node.material=whisker;materials.add(whisker);
    }
    if(dog&&original.name==='Collar_Blue'){
      const collar=cloth.clone();
      collar.normalMap=original.normalMap;
      collar.normalScale.set(.64,.64);
      node.material=collar;materials.add(collar);
    }
    if(dog&&original.name==='Steel')node.material=metal;
    if(dog&&original.name==='Brass')node.visible=false;
  });
  if (!dog && !cat) return { tick(){}, dispose(){for(const mat of materials)mat.dispose();for(const geo of geometries)geo.dispose();} };
  const fitted=new THREE.Group();
  if(!dog){
    const band=new THREE.Mesh(new THREE.CylinderGeometry(.033,.037,.019,56,1,true),cloth);
    band.rotation.x=Math.PI/2-.46;band.position.set(0,-.005,-.005);fitted.add(band);
    for(const y of [-.012,.006]){
      const seam=new THREE.Mesh(new THREE.TorusGeometry(.035,.00115,8,48),metal);
      seam.rotation.x=-.46;seam.position.set(0,y,-.005+y*.31);fitted.add(seam);
    }
  }
  const radius=dog?.018:.013, pendant=new THREE.Group();
  const loop=new THREE.Mesh(new THREE.TorusGeometry(radius*.47,radius*.09,10,24),metal);
  loop.position.y=radius*1.26;
  const rim=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,.004,48),metal);
  rim.rotation.x=Math.PI/2;
  const inlay=new THREE.Mesh(new THREE.CircleGeometry(radius*.92,48),engraving);
  inlay.position.z=.0024;
  pendant.position.set(0,dog?-.072:-.039,dog?.044:.031);
  pendant.add(loop,rim,inlay);fitted.add(pendant);neck?.add(fitted);
  return {
    tick(time,speed){
      pendant.rotation.x=.10+Math.sin(time*(speed>.10?11:3))*Math.min(.30,.034+speed*.12);
      pendant.rotation.z=Math.sin(time*(speed>.10?7:1.45))*Math.min(.21,.02+speed*.066);
    },
    dispose(){
      fitted.traverse(node=>node.geometry?.dispose());
      for(const material of materials)material.dispose();
      for(const geo of geometries)geo.dispose();
    },
  };
}
