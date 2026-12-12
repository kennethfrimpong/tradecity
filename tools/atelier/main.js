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
key.shadow.mapSize.set(1536,1536);Object.assign(key.shadow.camera,{left:-4.8,right:4.8,top:4.8,bottom:-4.8,near:.2,far:20});key.shadow.normalBias=.009;key.shadow.bias=-.00015;
const rim=new T.DirectionalLight(0xffffff,2.4);rim.position.set(1,4,-4);
const floor=new T.Mesh(new T.PlaneGeometry(100,100),new T.ShadowMaterial({opacity:.219}));
floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor,key,rim);
controls.enableDamping=true;controls.enablePan=false;controls.maxPolarAngle=1.54;controls.minDistance=1.1;controls.maxDistance=13;
const models=[],nav=document.querySelector('nav'),spin=document.querySelector('#spin');
const reference=make(4),scaleButton=document.querySelector('#scale');
reference.mount.position.set(-3.45,0,.1);
reference.mount.visible=false;
scene.add(reference.mount);
scaleButton.onclick=()=>{
  reference.mount.visible=!reference.mount.visible;
  scaleButton.setAttribute('aria-pressed',String(reference.mount.visible));
};
const portrait=new URLSearchParams(location.search).has('portrait');
if(portrait){
  scene.background.set(0x201e29);scene.environmentIntensity=.72;
  key.intensity=1.82;rim.color.set(0xffb78b);rim.intensity=3.3;
  document.querySelector('header').hidden=document.querySelector('footer').hidden=true;
  document.querySelector('header').style.display=document.querySelector('footer').style.display='none';
}
let id=0,selected;
const motion=document.querySelector('#motion');
motion.onclick=()=>motion.setAttribute('aria-pressed',String(motion.getAttribute('aria-pressed')!=='true'));
function resize(){
  const width=document.documentElement.clientWidth,height=innerHeight;
  renderer.setSize(width,height);camera.aspect=width/height;camera.updateProjectionMatrix();
}
function pick(i){
  id=(i+labels.length)%labels.length;
  scaleButton.hidden=id<12;reference.mount.visible=id>=12&&scaleButton.getAttribute('aria-pressed')==='true';
  motion.hidden=id<3||id>=8&&id<12;
  motion.textContent=id>=12?'Use power':'Walk';
  motion.setAttribute('aria-pressed','false');
  if(selected)scene.remove(selected.mount);
  selected=models[id]??=make(id);scene.add(selected.mount);
  selected.mount.rotation.y=id>=12?.38:id<8?.24:id===11?-.3:-.654;
  const h=selected.height,dist=id>=12?Math.max(12.8,14.8/camera.aspect):Math.max(6.43,(id<8?3.8:6.4)/camera.aspect);
  controls.maxDistance=Math.max(13,dist+2);
  controls.target.set(0,h*.47,0);camera.position.set(0,h*.47+dist*(id<8?.104:.226),dist);
  if(portrait){
    selected.mount.rotation.y=id===12?-.132:.31;
    controls.target.set(0,id===13?1.32:1.57,0);camera.position.set(0,3.08,id===14?9.52:10.68);
  }
  controls.update();
  document.querySelector('strong').textContent=labels[id];
  document.querySelector('p').textContent=notes[id];
  document.querySelector('#index').textContent='TradeCity   /   '+String(id+1).padStart(2,'0')+' of '+labels.length;
  [...nav.children].forEach((el,j)=>el.setAttribute('aria-pressed',String(j===id)));
  nav.children[id].scrollIntoView({block:'nearest',inline:'center'});
  return selected.ready?.then(()=>true)??true;
}
labels.forEach((label,i)=>{const b=document.createElement('button');b.textContent=label;b.onclick=()=>pick(i);nav.append(b);});
spin.onclick=()=>spin.setAttribute('aria-pressed',String(controls.autoRotate=!controls.autoRotate));
window.addEventListener('keydown',e=>{if(e.key==='ArrowRight')pick(id+1);if(e.key==='ArrowLeft')pick(id-1);});
window.addEventListener('resize',()=>{resize();pick(id);});resize();pick(12);window.pick=pick;
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
renderer.setAnimationLoop(t=>{const active=motion.getAttribute('aria-pressed')==='true';
  if(reference.mount.visible)reference.tick(t/1000,false);
  if(!reduced.matches||active)selected.tick?.(t/1000,active);controls.update();renderer.render(scene,camera);});
