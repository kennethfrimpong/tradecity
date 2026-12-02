import * as THREE from 'three';
import { actor } from './visit-people.js';
import { dressStreetPerson } from './street-wardrobe.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { roadCar } from './traffic-vehicle.js';
import { trotro } from './street-minibus.js';
import { towerBridge } from './preview-tower-bridge.js';
import { placePreviewBlocks } from './city-preview-skyline.js';
import { makeCityShowcase } from './city-preview-showcase.js';
import sedan from './assets/streetlife/sedan.glb?url';
import crossover from './assets/streetlife/osu-crossover.glb?url';
import taxi from './assets/streetlife/osu-door-taxi.glb?url';
import palm from './assets/market/palm.glb?url';
import shadeTree from './assets/market/shade-tree.glb?url';
import plant from './assets/market/potted_plant_02.glb?url';
import fruit from './assets/market/bananas.glb?url';
import crate from './assets/market/plastic_crate_02.glb?url';
import asphalt from './assets/visit/asphalt.jpg';
import pavement from './assets/visit/pavement.jpg';

export const streetPreviewNames = {
  lagos: 'CMS Marina',
  london: 'Queen’s Walk, Tower Bridge',
  'new-york': 'Willoughby Avenue, Brooklyn',
};

const brickColors = ['#5c3835', '#70473b', '#916652', '#534044'];
const stone = '#b69c86';
const brass = '#e4ba72';
const loader = new THREE.TextureLoader();
const vehicleLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const previews = new Map();

function modelAsset(url) {
  if(!previews.has(url))previews.set(url,vehicleLoader.loadAsync(url).catch(error=>{
    previews.delete(url);
    throw error;
  }));
  return previews.get(url);
}

function carModel(url) {
  return modelAsset(url).then(({scene})=>{
    const copy=scene.clone(true);
    const materials=new Map();
    copy.traverse(mesh=>{
      if(!mesh.isMesh)return;
      if(!materials.has(mesh.material))materials.set(mesh.material,mesh.material.clone());
      mesh.material=materials.get(mesh.material);
    });
    return copy;
  });
}
let surfaces;

function surfaceMaterials() {
  if(surfaces) return surfaces;
  const textured = (url, color, repeatX, repeatY) => {
    const map = loader.load(url);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(repeatX, repeatY);
    map.anisotropy = 4;
    return new THREE.MeshStandardMaterial({ color, map, roughness: .82 });
  };
  surfaces = {
    asphalt: textured(asphalt, '#aba4af', 28, 3),
    pavement: textured(pavement, '#b5a6a7', 54, 2),
    viaduct: masonry('#846257', 54, 1.8),
    piers: masonry('#795d57', 3, 4),
    limestone:masonry('#b5afa0',2.85,7),
    house: brickColors.map(color => masonry(color, 4, 10)),
  };
  return surfaces;
}

function masonry(color, repeatX, repeatY) {
  const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#b5acab';
  ctx.fillRect(0, 0, 256, 256);
  for(let row=0;row<8;row++){
    for(let col=-1;col<4;col++){
      const brightness = [196, 244, 221, 233, 184][(row * 7 + col + 1) % 5];
      ctx.fillStyle = 'rgb('+brightness+','+(brightness-5)+','+(brightness-7)+')';
      ctx.fillRect(col*64+(row%2)*32, row*32, 62, 29);
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ color, map, roughness: .9 });
}

export function makeStreetPreview(id) {
  const lagos = id === 'lagos';
  const london = id === 'london';
  const crossingX = lagos ? -13 : 0;
  const scene = new THREE.Scene();
  const surface = surfaceMaterials();
  const sky = lagos ? '#a28382' : london ? '#778390' : '#837e92';
  scene.background = new THREE.Color(sky);
  scene.fog = new THREE.FogExp2(sky, london ? .0108 : .012);
  scene.add(new THREE.HemisphereLight('#c4d7f3', '#b58c76', 1.65));
  const sunset=new THREE.Mesh(new THREE.SphereGeometry(194,24,14),new THREE.ShaderMaterial({
    uniforms:{horizon:{value:new THREE.Color(sky)},zenith:{value:new THREE.Color('#253955')}},
    side:THREE.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 p;
      void main(){
        p=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform vec3 horizon,zenith;
      varying vec3 p;
      void main(){
        float height=smoothstep(-.035,.75,normalize(p).y);
        gl_FragColor=vec4(mix(horizon,zenith,height),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  scene.add(sunset);
  const dusk = new THREE.DirectionalLight(lagos ? '#ffd0a1' : '#f5c3a1', 1.88);
  dusk.position.set(-13, 17, 13);
  dusk.castShadow=true;
  Object.assign(dusk.shadow.camera,{left:-40,right:40,bottom:-28,top:28,near:.5,far:63});
  dusk.shadow.mapSize.set(1536,1536);
  dusk.shadow.normalBias=.045;
  dusk.shadow.bias=-.00022;
  scene.add(dusk);
  const materials = new Map(), unitBox = new THREE.BoxGeometry(1,1,1), fixedMeshes = [];
  const glass = new THREE.MeshStandardMaterial({ color: '#ffc77e', emissive: '#ffa149', emissiveIntensity: .65, roughness: .38 });
  const darkGlass = new THREE.MeshStandardMaterial({ color: '#283348', metalness: .35, roughness: .26 });
  const waterMaterial = new THREE.MeshStandardMaterial({ color: '#384d61', roughness: .25, metalness: .35 });
  function material(color) {
    if (typeof color !== 'string') return color;
    if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: .83 }));
    return materials.get(color);
  }
  function box(x, y, z, w, h, d, color, parent = scene) {
    const mesh = new THREE.Mesh(unitBox, material(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(w,h,d);
    mesh.castShadow=h>=.15&&y>.2;
    mesh.receiveShadow=true;
    parent.add(mesh);
    if(parent===scene||parent.userData.staticPreview)fixedMeshes.push(mesh);
    return mesh;
  }
  function prop(url,x,y,z,height,angle=0){
    modelAsset(url).then(({scene:source})=>{
      const model=source.clone(true);
      const bounds=new THREE.Box3().setFromObject(model);
      const center=bounds.getCenter(new THREE.Vector3());
      const pivot=new THREE.Group();
      model.position.set(-center.x,-bounds.min.y,-center.z);
      model.traverse(part=>{
        if(!part.isMesh)return;
        part.castShadow=true;
        part.receiveShadow=true;
      });
      pivot.add(model);
      pivot.scale.setScalar(height/(bounds.max.y-bounds.min.y));
      pivot.position.set(x,y,z);
      pivot.rotation.y=angle;
      scene.add(pivot);
    }).catch(error=>console.warn('Could not load a preview street prop',error));
  }
  function sign(label, x, y, z, width, color, ink = '#ffe5ac') {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 112;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = color; ctx.fillRect(0, 0, 512, 112);
    ctx.strokeStyle = ink; ctx.lineWidth = 3; ctx.strokeRect(8, 8, 496, 96);
    ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `bold 49px ${london||label.includes(' AV')?'sans-serif':'Georgia'}`;
    ctx.fillText(label, 256, 58, 464);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, width * .219), new THREE.MeshBasicMaterial({ map: tex }));
    mesh.position.set(x, y, z);
    scene.add(mesh);
  }
  function window(x, y, z, lit, w = .95, h = 1.35) {
    box(x, y, z, w + .18, h + .18, .14, stone);
    box(x, y, z + .099, w, h, .1, lit ? glass : darkGlass);
    box(x, y, z + .166, .045, h, .046, '#423637');
    box(x, y - .01, z + .166, w, .06, .05, '#423637');
    box(x, y - h / 2 - .07, z + .16, w + .25, .12, .25, stone);
    box(x, y + h / 2 + .07, z + .145, w + .22, .085, .21, stone);
    if(lit){
      box(x-w*.23,y+.146,z+.152,w*.255,h*.73,.012,'#b98060');
      box(x+w*.24,y+.11,z+.157,w*.242,h*.61,.012,'#dfaa7a');
    }
  }
  function lamp(x, z, warm = glass) {
    box(x, 1.98, z, .105, 3.9, .105, '#263137');
    box(x, .21, z, .27, .44, .25, '#293137');
    box(x, 3.96, z, .69, .105, .21, '#293137');
    box(x - .245, 3.84, z, .24, .17, .22, warm);
  }
  function addTraffic(model, options) {
    const entry={group:new THREE.Group(),wheels:[],x:options.x,dir:options.dir,lane:options.lane,speed:options.speed};
    scene.add(entry.group);
    const apply = car => {
      entry.group.add(car.group);
      if(options.roofLight){
        box(0,car.height+.045,-.12,.49,.095,.285,glass,car.group);
        box(0,car.height-.012,-.12,.55,.042,.32,'#594337',car.group);
      }
      entry.wheels=car.wheels??[];
      entry.lights=car.lights;
    };
    if(typeof model==='string')carModel(model)
      .then(car=>apply(roadCar(car,options))).catch(error=>console.warn('Could not load preview traffic',error));
    else apply(model);
    const rotation=options.dir*Math.PI/2;
    entry.group.rotation.y=rotation;
    return entry;
  }

  box(0, -.225, 18, 236, .36, 50, '#64535c');
  const northGround=london?12:lagos?6:28;
  box(0,-.225,-northGround/2,234,.36,northGround,'#64535c');
  const outerBlocks=[];
  for(let i=0;i<21;i++){
    const x=-106+i*10.8;
    const width=7+(i*7)%5;
    outerBlocks.push([x,lagos?20+(i%4)*2:30+(i%3)*4,width,8+(i%3)*2,8+(i*7)%12,i]);
    outerBlocks.push([x,48+(i%3)*6,width+1,10,11+(i*11)%16,i+2]);
    if(!london){
      const z=lagos?-30-(i%4)*8:-19-(i%3)*8;
      outerBlocks.push([x,z,width,8,10+(i*13)%23,i+1]);
      outerBlocks.push([x-2,z-26,width+2,9,13+(i*17)%20,i+2]);
    }
  }
  for(const side of [-1,1]){
    outerBlocks.push([side*56,11.5,7.5,5.7,lagos?7.5:9.4,1]);
    outerBlocks.push([side*68,1.4,8.4,6.1,lagos?11.7:12.9,3]);
    outerBlocks.push([side*51,-7.6,7.2,6.1,lagos?7.8:11.2,4]);
  }
  placePreviewBlocks(id,box,outerBlocks);
  for(const side of [-1,1]){
    const x=side*63;
    box(x,-.046,4.9,16,.13,11.8,surface.asphalt).rotation.y=side*.25;
    box(side*74,-.048,2.75,16,.13,12.4,surface.asphalt).rotation.y=side*.45;
    box(side*85,-.049,-.15,21,.13,12.1,surface.asphalt).rotation.y=side*.71;
    for(const n of [0,1,2,3]){
      box(side*(60+n*5.7),.13,11.85-n*.9,7,.22,2.55,surface.pavement).rotation.y=side*.25;
      lamp(side*(50+n*9.3),11.2-n*.63);
    }
  }
  box(0, -.05, 6, 112, .12, 8.7, surface.asphalt);
  box(0, .055, .25, 112, .25, 3.15, surface.pavement);
  box(0, .06, 12.65, 112, .28, 4.95, surface.pavement);
  box(0,.24,15.31,112,.4,.42,'#665453');
  for(const x of [-21,-13,-5,3,11,19,27,34]){
    for(const dx of [-.68,.68]){
      box(x+dx,.43,13.31,.105,.46,.105,'#4b4a47');
      box(x+dx,.69,13.71,.103,.97,.10,'#4b4a47');
    }
    for(let plank=0;plank<4;plank++){
      box(x,.506,13.31+plank*.12,1.63,.075,.104,'#9a6954');
      box(x,.626+plank*.126,13.69,1.63,.095,.086,'#976955');
    }
    box(x-1.35,.55,13.59,.31,.72,.33,'#4f554d');
  }
  if(!lagos){
    for(let i=-4;i<8;i++){
      const x=i*8.6+.35;
      const h=5.9+(i+6)%3*.8;
      box(x,h/2,20.7,8.15,h,8.5,london?surface.piers:surface.house[(i+4)%4]);
      box(x,h,16.55,8.3,.29,.43,'#987d70');
      for(const dx of [-2.3,0,2.3])for(const y of [1.8,4.02]){
        box(x+dx,y,16.41,1.04,1.36,.14,'#9f8375');
        box(x+dx,y,16.309,.85,1.17,.08,dx<0?glass:darkGlass);
        box(x+dx,y,16.243,.055,1.18,.045,'#554246');
      }
    }
  }
  for(const x of [-5,8,20]){
    const puddle=new THREE.PointLight('#ffbe7d',28,11,2);
    puddle.position.set(x-.24,3.75,.98);
    scene.add(puddle);
  }
  for (let x = -52; x < 54; x += 4) {
    box(x, .02, 6.4, 1.75, .025, .09, lagos ? '#d9c48c' : '#d5c8ac');
    box(x, .185, .17, .027, .012, 3.0, '#8a7871');
    box(x, .204, 11.6, .027, .012, 2.8, '#816d67');
  }
  for (let z = 2.9; z <= 10; z += .78) box(crossingX, .027, z, 2.45, .018, .36, '#bbb5ad');
  for (const x of [-17, -5, lagos?11.9:8, 20, 32]) lamp(x, .89);

  const people = [];
  const cast = ['customer','neighbor','browser','visitor','reader','ama'];
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)for(const [i, model] of cast.entries()){
    const x = -13 + i * 7.4, z = i % 3 === 0 ? 11.45 : (london&&i===3?-5.8:.88);
    const speed = i % 2 ? .88 : -1.05;
    actor(scene, model).then(person => {
      person.group.position.set(x,.2,z);
      person.group.rotation.y = speed > 0 ? -Math.PI / 2 : Math.PI / 2;
      const coat = (lagos?['#a66d48','#3b6c73','#94634c','#626856','#846383','#9b8060']:['#565e67','#687766','#8b5957','#566073','#786850','#685e74'])[i];
      dressStreetPerson(person,{top:coat,bottom:i%2?'#3f4757':'#555056',hair:i%3?'crop':'braids',accessories:i%2?['satchel']:[]});
      people.push({person,x,speed,span:6+(i%3)*1.6});
    }).catch(error=>console.warn('Could not load a city preview pedestrian',error));
  }

  const plateRegion=lagos?'NG':london?'UK':'NY';
  const mainVehicle = lagos ? trotro({color:0xe9aa20, routeName:'CMS  •  MARINA', number:'LSD 318 QK', plateRegion}) : sedan;
  const vehicles=[
    addTraffic(mainVehicle,{x:4.9,dir:1,lane:id==='new-york'?8.52:4.63,speed:3.55,plateRegion,length:4.61,color:london?0x303541:0xe2ab24,
      number:london?'LE24 LKS':'T 3782 C',roofLight:!lagos}),
    addTraffic(london?taxi:crossover,{x:32,dir:-1,lane:id==='new-york'?4.63:8.52,speed:4.1,plateRegion,length:4.54,color:london?0x556259:0x496074,
      number:lagos?'LND 147 GC':london?'LK23 DFP':'KEM 2901'}),
  ];
  let ferry, riverboat;
  if (lagos) {
    box(0, -.17, -53, 200, .13, 108, waterMaterial);
    box(0, .02, -16.7, 112, .18, 1.2, '#79605a');
    box(-25,4.3,-9.4,61,.64,3.6,'#9b8982');
    box(-25,4.8,-8.16,61,.28,.15,'#748094');
    box(-25,4.81,-9.64,61,.19,.36,'#83949e');
    for(const x of [-53,-43,-33,-23,-13,-3,7]){
      box(x,1.89,-9.7,.48,4.27,.49,'#807472');
      box(x,3.85,-9.7,1.18,.42,1.18,'#8b7772');
    }
    box(-28,5.47,-9.5,18,.33,5.2,'#52677d');
    box(-29,5.13,-9.6,19,.17,4.8,'#a29690');
    for(const x of [-34,-29,-24])box(x,4.95,-7.12,1.2,.12,.065,glass);
    sign('MARINA STATION',-28,5.88,-6.69,5.65,'#415f77');
    for (let i = 0; i < 6; i++) {
      if (i === 4) continue;
      const x = i * 5.45 - 10.5;
      const cloth = ['#c66b4b', '#577d70', '#c29253', '#9c4a56', '#5b779a', '#9d6040'][i];
      box(x, .55, -2.35, 4.4, .88, 2.3, '#763e34');
      box(x, 1.02, -2.1, 4.44, .13, 1.66, '#b88761');
      box(x, 1.23, -3.15, 4.1, 2.28, .18, '#70514d');
      for(const dz of [-1.6,.58]) for(const dx of [-2.08,2.08]){
        box(x+dx,1.48,-1.96+dz,.082,2.43,.080,'#5d4940');
        box(x+dx,.87,-1.96+dz,.17,.12,.16,'#805c4e');
      }
      for(let shelf=0;shelf<3;shelf++){
        box(x,1.37+shelf*.255,-2.99,3.83,.056,.49,'#9e7559');
        for(let jar=0;jar<6;jar++)box(x-1.61+jar*.64,1.47+shelf*.255,-2.82,.20,.14,.17,['#a69957','#b17b54','#987d60'][jar%3]);
      }
      prop(crate,x+1.8,.17,-.44,.32,.14*i);
      prop(fruit,x-.55,1.091,-1.32,.19,i*.6);
      for (const side of [-1, 1]) box(x + side * 2.08, 1.55, -1.37, .095, 2.58, .095, '#5c493b');
      for (let j = 0; j < 8; j++) {
        const awning = box(x - 1.96 + j * .56, 2.65, -2.09, .56, .085, 3.5, j % 2 ? cloth : '#daba8e');
        awning.rotation.x = .18;
        box(x - 1.96 + j * .56, 2.25, -.36, .56, .28, .085, j % 2 ? cloth : '#daba8e');
        box(x - 1.83 + j * .53, 1.13, -1.78, .38, .21, .51, ['#a84f3f','#a4954c','#678156'][j % 3]);
      }
      box(x, 2.34, -2.21, .55, .063, .08, glass);
    }
    sign('CMS MARINA', 3.85, 3.62, -1.2, 5.4, '#355357');
    box(11.4,.12,-5.23,3.3,.28,7.7,'#9f8371');
    box(11.4,2.45,-4.2,3.9,.18,5,'#426578').rotation.z=-.07;
    for(const dx of [-1.36,1.36]) for(const z of [-2.38,-5.44])box(11.4+dx,1.28,z,.12,2.4,.12,'#567382');
    sign('FERRY TERMINAL',11.4,2.35,-1.59,3.45,'#36556c');
    for(const z of [-3.2,-4.9,-6.6])box(12.91,.61,z,.089,1.02,.11,'#736569');
    box(12.91,1.09,-4.93,.1,.09,4.58,'#736569');
    for (const [x,h,z] of [[-15,6.5,-4.9],[26,7.4,-4.4],[35,5.74,-2.1]])prop(palm,x,0,z,h,x*.17);
    for(const [x,z] of [[2.72,13.55],[11.8,14.05],[21.38,13.8]])prop(plant,x,.2,z,1.15,x*.416);
    ferry = new THREE.Group();
    scene.add(ferry);
    box(0, 0, 0, 7.3, .64, 2.6, '#733f43', ferry);
    box(0, .44, 0, 7, .26, 2.56, '#e4be92', ferry);
    box(-.7, .89, 0, 3.4, .78, 2.2, '#e3d3bb', ferry);
    box(-.7, 1, 1.11, 2.99, .41, .08, glass, ferry);
    box(-.7, 1.36, 0, 3.6, .13, 2.3, '#954c43', ferry);
  } else if (london) {
    const quay='#8f8580';
    box(10,-.26,-43,250,.14,61,waterMaterial);
    box(8,-.26,-20,246,.14,15,waterMaterial);
    box(0,.02,-7.05,158,.28,10.86,surface.pavement);
    box(0,.03,-12.63,158,.52,.44,quay);
    box(0,.323,-12.66,157,.16,.56,stone);
    for(let x=-77;x<78;x+=2.06){
      box(x,.65,-12.55,.097,.66,.092,'#46515c');
      box(x+.99,.927,-12.55,2.02,.071,.073,'#576370');
    }
    box(19,-.11,-76,216,.35,15,quay);
    box(19,.1,-68.6,216,.24,.33,stone);
    placePreviewBlocks(id,box,Array.from({length:20},(_,i)=>[
      -78+i*10.6,-75-(i%3)*5,8.1+(i%3),9.5,5.8+(i*11)%17,i,
    ]));
    placePreviewBlocks(id,box,Array.from({length:7},(_,i)=>[
      -56+i*7.8,-4.33,7.6,5.72,7.8+(i%3)*1.5,i,
    ]));
    for(const x of [-40,-31,-21,-11,-1,11,22,35,47]){
      lamp(x,-11.24);
      if(x%2!==0)prop(plant,x,.17,-10.78,.93,x*.43);
    }
    const bridge=towerBridge(scene,box,material,surface.limestone);
    const farEnd=bridge.localToWorld(new THREE.Vector3(43,0,0));
    const nearEnd=bridge.localToWorld(new THREE.Vector3(-43,0,0));
    for(const end of [nearEnd,farEnd]){
      box(end.x,1.73,end.z,8.8,3.46,6.4,quay).rotation.y=bridge.rotation.y;
      box(end.x,3.54,end.z,8.9,.23,5.6,surface.asphalt).rotation.y=bridge.rotation.y;
    }
    riverboat=new THREE.Group();
    const hull=new THREE.Shape();
    hull.moveTo(-3.95,-1.03);
    hull.lineTo(2.48,-1.03);
    hull.quadraticCurveTo(3.74,-.86,4.38,0);
    hull.quadraticCurveTo(3.74,.86,2.48,1.03);
    hull.lineTo(-3.95,1.03);
    hull.closePath();
    const boatHull=new THREE.Mesh(new THREE.ExtrudeGeometry(hull,{depth:.57,bevelEnabled:true,bevelSize:.08,bevelThickness:.065,bevelSegments:2}),material('#4b535d'));
    boatHull.rotation.x=-Math.PI/2;
    boatHull.position.y=-.18;
    riverboat.add(boatHull);
    box(-.25,.65,0,5.85,.68,1.89,'#b2b1a3',riverboat);
    box(-.39,1.02,0,6.0,.13,2.05,'#627082',riverboat);
    for(const side of [-1,1])for(let pane=0;pane<7;pane++){
      box(-2.71+pane*.78,.73,side*.951,.62,.37,.035,pane%3===1?darkGlass:glass,riverboat);
    }
    box(2.2,1.14,0,.11,.37,.106,'#819198',riverboat);
    box(2.2,1.36,0,.18,.108,.165,glass,riverboat);
    scene.add(riverboat);
    for(const x of [-13,-5,34,47])prop(shadeTree,x,.17,-4.2,5.4,x*.3);
    for(const x of [-11,28,34])prop(shadeTree,x,.2,14.44,5.95,x*.11);
    sign('QUEEN’S WALK',-8.56,2.43,-2.49,2.87,'#3a4b5b');
    box(-8.56,.95,-2.57,.085,1.91,.085,'#38434c');
    for(const [x,z] of [[4,-6.15],[20,-8.1],[45,-6.8]]){
      box(x,.58,z,1.54,.085,.48,'#70554f');
      box(x,.85,z-.21,1.54,.37,.052,'#82665f');
      for(const dx of [-.6,.6])box(x+dx,.33,z,.09,.49,.45,'#454953');
    }
  } else {
    for (let i = -6; i < 11; i++) {
      const x = i * 5.62 + .65;
      const height = 9.4 + (i + 3) % 3 * 1.3;
      box(x, height / 2, -3.2, 5.55, height, 6.3, surface.house[(i + 3) % 4]);
      box(x, height + .08, -.25, 5.7, .42, .49, stone);
      box(x, height - .235, -.12, 5.66, .14, .35, '#9c8274');
      box(x, height - .42, -.13, 5.63, .14, .29, '#745951');
      for(let corbel=0;corbel<12;corbel++)box(x-2.58+corbel*.468,height-.34,.102,.14,.27,.19,'#8e6d60');
      for(const y of [2.88,5.33,7.59])box(x,y,-.009,5.6,.092,.208,'#99766a');
      box(x+2.45,height*.51,.073,.14,height*.9,.16,'#64504c');
      for (let f = 3.44; f < height - .45; f += 2.24) {
        for (const dx of [-1.66, 0, 1.66]) window(x + dx, f, -.005, Math.abs(Math.floor(x + f + dx)) % 4 === 0, .91, 1.5);
      }
      if (i === 1 || i === 2) {
        box(x, 1.36, .06, 5.42, 2.55, .19, '#435a56');
        for (const dx of [-1.62, 0, 1.62]) window(x + dx, 1.46, .19, true, 1.32, 1.62);
        box(x, 2.8, .65, 5.55, .44, 1.24, '#763b41').rotation.x = .18;
        box(x, 2.59, 1.18, 5.55, .23, .17, '#94494b');
      } else {
        box(x, 1.77, .075, 1.05, 2.38, .2, '#313140');
        box(x,2.23,.194,.72,.66,.024,i%2?glass:darkGlass);
        box(x,1.51,.195,.035,2.11,.034,'#55423f');
        box(x+.23,1.53,.231,.105,.08,.04,'#dca572');
        for(const side of [-1,1])box(x+side*.61,1.76,.12,.17,2.64,.23,stone);
        box(x,3.05,.14,1.46,.2,.36,stone);
        for (let j = 0; j < 5; j++) box(x, .22 + j * .16, 1.07 - j * .19, 1.34, .17, .27, stone);
        for (const side of [-1, 1]) {
          const rail = box(x + side * .67, 1.05, .69, .039, .045, 1.38, '#33323b');
          rail.rotation.x = .59;
          box(x + side * .68, .63, 1.19, .039, .92, .048, '#33323b');
        }
        window(x + 1.76, 1.65, .06, i % 2 === 0);
      }
      if(i%4===2){
        const tank=new THREE.Mesh(new THREE.CylinderGeometry(1.13,1.14,1.97,16),material('#624d46'));
        tank.position.set(x+.72,height+1.39,-3.62);
        scene.add(tank);
        const lid=new THREE.Mesh(new THREE.ConeGeometry(1.22,.49,16),material('#424651'));
        lid.position.set(x+.72,height+2.62,-3.62);
        scene.add(lid);
        for(const dx of [-.7,.7])for(const dz of [-.7,.7])box(x+.72+dx,height+.28,-3.62+dz,.12,.59,.12,'#3f3e43');
      }else if(i>2){
        box(x+1,height+.61,-3.1,2.4,1.18,2.3,'#594c56');
      }
    }
    box(6.37,.055,1.98,4.64,.25,1.57,surface.pavement);
    sign('JUNIPER DELI', 6.36, 3.05, 1.26, 4.3, '#793945');
    sign('CORNER GROCERY', 11.98, 3.05, 1.26, 4.3, '#793945');
    box(10.25, .49, 1.1, .46, .68, .39, '#354f68');
    box(9.7, .36, 1.58, .22, .52, .22, '#ae4644');
    box(9.7, .6, 1.58, .28, .13, .27, '#ae4644');
    box(-1.86,1.46,.57,.09,2.91,.09,'#29353c');
    sign('WILLOUGHBY AV',-1.86,2.86,.64,1.48,'#395b4c','#f4e8b8');
    for(const x of [16.4,23.9,37.1])prop(shadeTree,x,.18,.83,5.14,x*.17);
    for(const [x,z] of [[-13.39,14.74],[3.86,14.48],[18.09,14.5]])prop(shadeTree,x,.2,z,6.17,x*.15);
    for(const x of [1.54,14.89,26.22])prop(plant,x,.18,1.07,.88,x*.14);
  }
  lamp(18, 11.91, brass);

  const showcase=makeCityShowcase(id, scene, box, sign, glass);
  function tick(time, dt = 0) {
    for(const vehicle of vehicles){
      vehicle.x+=vehicle.dir*vehicle.speed*dt;
      if(vehicle.x>89)vehicle.x=-89;
      if(vehicle.x<-89)vehicle.x=89;
      const offset=Math.max(0,Math.abs(vehicle.x)-54);
      vehicle.group.position.set(vehicle.x,.013,vehicle.lane-offset*.18);
      vehicle.group.rotation.y=vehicle.dir*Math.PI/2+Math.sign(vehicle.x)*Math.min(.24,offset*.035);
      vehicle.lights?.(false,true);
      for(const wheel of vehicle.wheels)wheel.pivot.rotation.x+=vehicle.speed*dt/wheel.radius;
    }
    if(riverboat){
      riverboat.position.set(8+Math.sin(time*.018)*55,-.025+Math.sin(time*1.73)*.036,-32.4);
      riverboat.rotation.z=Math.sin(time*1.24)*.017;
      riverboat.rotation.y=Math.cos(time*.018)<0?Math.PI:0;
    }
    if (ferry) {
      ferry.position.set(20 - (time * .74 + 3) % 40, .01 + Math.sin(time * 1.7) * .044, -8.68);
      ferry.rotation.z = Math.sin(time * .9) * .022;
      waterMaterial.roughness = .29 + Math.sin(time * .3) * .07;
    }
    for (const {person,x,speed,span} of people) {
      const walk=(time*Math.abs(speed))%(2*span);
      const direction=walk<span?1:-1;
      person.group.position.x=x+Math.sign(speed)*(walk<span?walk:2*span-walk);
      if(dt>0){
        const facing=-Math.sign(speed)*direction*Math.PI/2;
        const angle=person.group.rotation.y;
        person.group.rotation.y=angle+Math.atan2(Math.sin(facing-angle),Math.cos(facing-angle))*(1-Math.exp(-6*dt));
        person.animate(dt,Math.abs(speed));
      }
    }
    return showcase.frame(time,dt);
  }
  const groups=new Map();
  for(const mesh of fixedMeshes){
    const key=mesh.parent.id+':'+mesh.material.id+':'+mesh.castShadow;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(mesh);
  }
  for(const meshes of groups.values()){
    if(meshes.length<4)continue;
    const [first]=meshes;
    const parent=first.parent;
    const batch=new THREE.InstancedMesh(first.geometry,first.material,meshes.length);
    batch.castShadow=first.castShadow;
    batch.receiveShadow=true;
    meshes.forEach((mesh,index)=>{
      mesh.updateMatrix();
      batch.setMatrixAt(index,mesh.matrix);
      mesh.removeFromParent();
    });
    parent.add(batch);
  }
  tick(0);
  return {
    scene, tick,

  };
}
