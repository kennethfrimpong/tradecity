import * as THREE from 'three';
import { actor } from './visit-people.js';
import { dressStreetPerson } from './street-wardrobe.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { roadCar } from './traffic-vehicle.js';
import { trotro } from './street-minibus.js';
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
  london: 'Leake Street, Waterloo',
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
  const local = {
    lagos: {name:'Bisi', model:'ama', line:'The Marina ferry leaves from the landing behind the market. Look for the blue canopy.'},
    london: {name:'Ellis', model:'neighbor', line:'Leake Street runs under the station. The arch on this side is the way in.'},
    'new-york': {name:'Marisol', model:'reader', line:'Most of these brownstones are more than a century old. The stoops are where everybody catches up.'},
  }[id];
  const scene = new THREE.Scene();
  const surface = surfaceMaterials();
  const sky = lagos ? '#a28382' : london ? '#778390' : '#837e92';
  scene.background = new THREE.Color(sky);
  scene.fog = new THREE.FogExp2(sky, lagos ? .014 : .016);
  scene.add(new THREE.HemisphereLight('#c4d7f3', '#b58c76', 1.65));
  const sunset=new THREE.Mesh(new THREE.SphereGeometry(150,24,14),new THREE.ShaderMaterial({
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
  const materials = new Map(), geometries = new Map(), fixedMeshes = [];
  const glass = new THREE.MeshStandardMaterial({ color: '#ffc77e', emissive: '#ffa149', emissiveIntensity: .65, roughness: .38 });
  const darkGlass = new THREE.MeshStandardMaterial({ color: '#283348', metalness: .35, roughness: .26 });
  const waterMaterial = new THREE.MeshStandardMaterial({ color: '#384d61', roughness: .25, metalness: .35 });
  function material(color) {
    if (typeof color !== 'string') return color;
    if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: .83 }));
    return materials.get(color);
  }
  function box(x, y, z, w, h, d, color, parent = scene) {
    const key = [w, h, d].join(',');
    if (!geometries.has(key)) geometries.set(key, new THREE.BoxGeometry(w, h, d));
    const mesh = new THREE.Mesh(geometries.get(key), material(color));
    mesh.position.set(x, y, z);
    mesh.castShadow=h>=.15&&y>.2;
    mesh.receiveShadow=true;
    parent.add(mesh);
    if(parent===scene)fixedMeshes.push(mesh);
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

  box(0, -.225, 7.5, 156, .36, 29, '#64535c');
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
      const h=5.9+i%3*.8;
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
  for (const x of [-17, -5, 8, 20, 32]) lamp(x, .89);

  const people = [];
  const cast = ['customer','neighbor','browser','visitor','reader','ama'];
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)for(const [i, model] of cast.entries()){
    const x = -13 + i * 7.4, z = i % 3 === 0 ? 11.45 : .88;
    const speed = i % 2 ? .88 : -1.05;
    actor(scene, model).then(person => {
      person.group.position.set(x,.2,z);
      person.group.rotation.y = speed > 0 ? -Math.PI / 2 : Math.PI / 2;
      const coat = (lagos?['#a66d48','#3b6c73','#94634c','#626856','#846383','#9b8060']:['#565e67','#687766','#8b5957','#566073','#786850','#685e74'])[i];
      dressStreetPerson(person,{top:coat,bottom:i%2?'#3f4757':'#555056',hair:i%3?'crop':'braids',accessories:i%2?['satchel']:[]});
      people.push({person,x,speed});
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
  const guideX=crossingX+8.1,guideZ=11.4;
  actor(scene,local.model,'Idle',{relaxedStanding:true}).then(guide=>{
    guide.group.position.set(guideX,.2,guideZ);
    guide.group.rotation.y=Math.PI/2;
    dressStreetPerson(guide,{top:lagos?'#857746':london?'#776471':'#8a635a',bottom:'#414753',hair:'braids'});
    local.guide=guide;
  }).catch(error=>console.warn('Could not load the preview host',error));
  let ferry;
  if (lagos) {
    box(0, -.17, -53, 200, .13, 108, waterMaterial);
    box(0, .02, -16.7, 112, .18, 1.2, '#79605a');
    for (let i = 0; i < 12; i++) {
      const x = i * 7 - 35;
      const height = 3 + i * 7 % 13;
      box(x, height / 2, -44 - (i % 4) * 6, 4.7, height, 5, ['#686278','#7c7584','#5d576c'][i % 3]);
      for (let f = 1; f < height - 1; f += 1.9) {
        box(x + 1.1, f, -41.43 - (i % 4) * 6, .45, .42, .035, i % 3 === 0 ? glass : '#a097a2');
      }
    }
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
    actor(scene,'hawker','Serve').then(vendor=>{
      vendor.group.position.set(5.94,.17,-2.15);
      vendor.group.rotation.y=Math.PI;
      local.vendor=vendor;
    }).catch(error=>console.warn('Could not load the Marina vendor',error));
    ferry = new THREE.Group();
    scene.add(ferry);
    box(0, 0, 0, 7.3, .64, 2.6, '#733f43', ferry);
    box(0, .44, 0, 7, .26, 2.56, '#e4be92', ferry);
    box(-.7, .89, 0, 3.4, .78, 2.2, '#e3d3bb', ferry);
    box(-.7, 1, 1.11, 2.99, .41, .08, glass, ferry);
    box(-.7, 1.36, 0, 3.6, .13, 2.3, '#954c43', ferry);
  } else if (london) {
    const brick = '#715049';
    box(0, 7.05, -3.55, 85, 2.55, 7.1, surface.viaduct);
    box(0, 8.44, -.03, 85, .25, .54, '#ae8b72');
    box(0, 6.01, -.016, 85, .18, .33, '#9d7260');
    for (let i = -5; i < 6; i++) {
      const x = i * 7.2;
      box(x + 3.31, 2.94, -3.48, .9, 5.96, 7.2, surface.piers);
      box(x + 3.31, .34, .21, 1.03, .62, .39, '#807572');
      box(x + 3.31, 3.17, .27, .89, .16, .36, stone);
      box(x, 2.65, -3.15, 6.72, 5.34, .13, '#443640');
      const arch = new THREE.Mesh(new THREE.RingGeometry(2.63, 3.22, 22, 1, 0, Math.PI), material('#ac7f6b'));
      arch.position.set(x -.235, 2.83, .16);
      scene.add(arch);
      for (const side of [-1, 1]) box(x - .235 + side * 2.93, 1.4, .15, .59, 2.8, .21, brick);
      for (let j = 0; j < 19; j++) {
        const a = .085 + j * .165;
        const seam = box(x - .235 + Math.cos(a) * 2.938, 2.83 + Math.sin(a) * 2.938, .178, .022, .58, .065, '#674c4e');
        seam.rotation.z = a - Math.PI / 2;
      }
      if (i===1) {
        box(x-.235,.05,-1.21,5.12,.17,4.8,surface.pavement);
        for(const dx of [-1.72,1.72]){
          box(x-.235+dx,1.45,-2.05,1.05,2.8,.14,'#986f7b');
          for(let j=0;j<6;j++)box(x-.235+dx, .68+j*.29,-1.968,.91,.13,.021,['#a86c79','#64877d','#b78b5c'][j%3]).rotation.z=(j%2?.24:-.24);
        }
        continue;
      }
      if (i < -2 || i > 4) continue;
      box(x - .235, 1.6, -1.25, 4.7, 3.14, .16, '#48615f');
      for (const dx of [-1.5, -.51, .48, 1.47]) window(x + dx - .235, 1.57, -1.12, dx !== .48, .79, 1.48);
    }
    sign('WATERLOO', 4.4, 6.73, .27, 5.54, '#30394e', '#f7daae');
    sign('LEAKE STREET',6.96,5.12,-.22,2.9,'#323640');
    sign('RIVERSIDE CAFE', -.24, 3.48, -.94, 2.65, '#9b4141');
    sign('BOOKSTALL', 14.14, 3.49, -.94, 2.54, '#4c5f59');
    for(const x of [-2.23,3.24,16.12,25.12])prop(plant,x,.18,1,1.09,x*.13);
    for(const x of [-11,26,33])prop(shadeTree,x,.2,14.44,5.95,x*.11);
    for(const x of [1.81,11.38]){
      box(x,1.11,1.28,.09,2.24,.09,'#403d44');
      box(x,2.19,1.28,.21,.28,.24,'#45414b');
      box(x,2.2,1.417,.12,.116,.036,glass);
    }
    for (let j = 0; j < 11; j++) {
      const height = 4 + j * 5 % 11;
      box(j * 6 - 16, height / 2, -15 - j % 4 * 2, 5.2, height, 5.5, '#65647a');
    }
  } else {
    for (let i = -3; i < 10; i++) {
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
      if (i > 2) {
        box(x + 1, height + 1.1, -3.1, 2.5, 2.1, 2.5, '#594c56');
        box(x + 1, height + 2.2, -3.1, 2.65, .22, 2.65, '#7e686b');
      }
    }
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

  function groundAt(x,z) {
    if(lagos&&Math.abs(x-11.4)<1.39&&z>-8.83&&z<=1.18)return z<-.6?.26:.18;
    if(london&&Math.abs(x-6.96)<1.44&&z>-2.85&&z<=1.18)return .18;
    if(x < crossingX-14 || x > crossingX+28 || z < 1.17 || z > 12.74)return null;
    if(local.guide&&Math.hypot(x-guideX,z-guideZ)<.39)return null;
    if(z<=1.81)return .18;
    if(z>=10.19)return .2;
    return Math.abs(x-crossingX)<1.11 ? .012 : null;
  }

  function tick(time, dt = 0, walker) {
    const crossingOccupied=walker&&walker.z>1.78&&walker.z<10.22;
    for(const vehicle of vehicles){
      const approach=(crossingX-vehicle.x)*vehicle.dir;
      const braking=crossingOccupied&&approach>=2.4&&approach<5.1;
      if(!braking)vehicle.x+=vehicle.dir*vehicle.speed*dt;
      if(vehicle.x>42)vehicle.x=-38;
      if(vehicle.x<-38)vehicle.x=42;
      vehicle.group.position.set(vehicle.x,.013,vehicle.lane);
      vehicle.lights?.(braking,true);
      if(!braking)for(const wheel of vehicle.wheels)wheel.pivot.rotation.x+=vehicle.speed*dt/wheel.radius;
    }
    if (ferry) {
      ferry.position.set(20 - (time * .74 + 3) % 40, .01 + Math.sin(time * 1.7) * .044, -8.68);
      ferry.rotation.z = Math.sin(time * .9) * .022;
      waterMaterial.roughness = .29 + Math.sin(time * .3) * .07;
    }
    local.guide?.animate(dt,0);
    local.vendor?.animate(dt,0);
    for (const {person,x,speed} of people) {
      person.group.position.x=x+((time*Math.abs(speed))%49)*Math.sign(speed);
      person.animate(dt,Math.abs(speed));
    }
  }
  const groups=new Map();
  for(const mesh of fixedMeshes){
    const key=mesh.geometry.id+':'+mesh.material.id+':'+mesh.castShadow;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(mesh);
  }
  for(const meshes of groups.values()){
    if(meshes.length<4)continue;
    const [first]=meshes;
    const batch=new THREE.InstancedMesh(first.geometry,first.material,meshes.length);
    batch.castShadow=first.castShadow;
    batch.receiveShadow=true;
    meshes.forEach((mesh,index)=>{
      mesh.updateMatrix();
      batch.setMatrixAt(index,mesh.matrix);
      mesh.removeFromParent();
    });
    scene.add(batch);
  }
  tick(0);
  return {
    scene, tick, groundAt, crossingX, hasGuide:()=>Boolean(local.guide), local: {...local, x:guideX, z:guideZ},
    from: lagos ? [-7.2, 3.25, 14.4] : london ? [-7.4, 3.05, 14.7] : [-7.2, 3.1, 15.2],
    toward: lagos ? [9.1, 1.8, -1.1] : london ? [9.4, 2.35, -.7] : [10.1, 2.6, -.3],
  };
}
