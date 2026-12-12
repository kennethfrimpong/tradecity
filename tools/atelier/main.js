import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {labels,notes,make} from './models.js';

const renderer=new T.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(2,devicePixelRatio));document.body.append(renderer.domElement);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(31,1,.02,48),controls=new OrbitControls(camera,renderer.domElement);
scene.background=new T.Color(0xeae7df);
scene.environment=new T.PMREMGenerator(renderer).fromScene(new RoomEnvironment(),.04).texture;
scene.environmentIntensity=.65;
const key=new T.DirectionalLight(0xffeddb,2.36);key.position.set(-3,6,4);key.castShadow=true;
key.shadow.mapSize.set(1536,1536);Object.assign(key.shadow.camera,{left:-2.6,right:2.6,top:2.6,bottom:-2.6,near:1,far:15});key.shadow.normalBias=.009;key.shadow.bias=-.00015;
const rim=new T.DirectionalLight(0xffffff,2.4);rim.position.set(1,4,-4);
const floor=new T.Mesh(new T.PlaneGeometry(100,100),new T.ShadowMaterial({opacity:.219}));
floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor,key,rim);
controls.enableDamping=true;controls.enablePan=false;controls.maxPolarAngle=1.54;controls.minDistance=1.1;controls.maxDistance=13;
const models=[],nav=document.querySelector('nav'),spin=document.querySelector('#spin');
let id=0,selected;
function resize(){
  renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
}
function pick(i){
  id=(i+12)%12;
  if(selected)scene.remove(selected.mount);
  selected=models[id]??=make(id);scene.add(selected.mount);
  selected.mount.rotation.y=id<8?.37:id===11?-.3:-.654;
  const h=selected.height,dist=Math.max(6.43,(id<8?3.8:6.4)/camera.aspect);
  controls.maxDistance=Math.max(13,dist+2);
  controls.target.set(0,h*.47,0);camera.position.set(0,h*.47+dist*(id<8?.104:.226),dist);
  controls.update();
  document.querySelector('strong').textContent=labels[id];
  document.querySelector('p').textContent=notes[id];
  document.querySelector('#index').textContent='Form studies   /   '+String(id+1).padStart(2,'0')+' of 12';
  [...nav.children].forEach((el,j)=>el.setAttribute('aria-pressed',String(j===id)));
}
labels.forEach((label,i)=>{const b=document.createElement('button');b.textContent=label;b.onclick=()=>pick(i);nav.append(b);});
spin.onclick=()=>spin.setAttribute('aria-pressed',String(controls.autoRotate=!controls.autoRotate));
window.addEventListener('keydown',e=>{if(e.key==='ArrowRight')pick(id+1);if(e.key==='ArrowLeft')pick(id-1);});
window.addEventListener('resize',()=>{resize();pick(id);});resize();pick(0);window.pick=pick;
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
renderer.setAnimationLoop(t=>{if(!reduced.matches)selected.tick?.(t/1000);controls.update();renderer.render(scene,camera);});
