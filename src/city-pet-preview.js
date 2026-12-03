import * as THREE from 'three';
import '@fontsource-variable/manrope';
import '@fontsource-variable/fraunces';
import { cityPets, createCityPet } from './city-pet-models.js';
import './city-pet-preview.css';

const byId = id => document.getElementById(id);
const stage=byId('pet-stage'), canvas=byId('pet-model'), line=byId('pet-line');
const modeButtons=['idle','walk','talk','drive'].map(byId);
const direction=byId('movement'), hint=byId('movement-hint');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let renderer;
try {
  renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});
} catch {
  byId('pet-fallback').hidden=false;
  for(const button of [...modeButtons,byId('lineup'),byId('portrait'),byId('reset')])button.disabled=true;
}
if(renderer)startStudio();

function startStudio() {
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFShadowMap;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.38;
  const scene=new THREE.Scene();
  const camera=new THREE.OrthographicCamera(-2,2,1.5,-1.5,.1,40);
  const look=new THREE.Vector3(0,1.07,0);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshStandardMaterial({color:0x67725f,roughness:1}));
  ground.rotation.x=-Math.PI/2; ground.position.y=-.01;ground.receiveShadow=true;scene.add(ground);
  const grid=new THREE.GridHelper(100,100,0x8e957c,0x828c78);
  grid.material.transparent=true;grid.material.opacity=.31;grid.position.y=-.001;scene.add(grid);
  scene.add(new THREE.HemisphereLight(0xf5ebd9,0x484840,2.15));
  const key=new THREE.DirectionalLight(0xffdbc0,2.75);
  key.position.set(3.5,6,4);key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-5,right:5,top:5,bottom:-5,near:.1,far:18});
  key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.025;scene.add(key);
  const rim=new THREE.DirectionalLight(0xb2d6cb,1.65);
  rim.position.set(-4,3,-4);scene.add(rim);
  const fill=new THREE.DirectionalLight(0xd2deff,.72);
  fill.position.set(-3,2,3);scene.add(fill);
  const models=cityPets.map(createCityPet);
  const cartesian=new THREE.Vector3(), keys=new Set();
  const walkKeys={w:[0,-1],a:[-1,0],s:[0,1],d:[1,0],arrowup:[0,-1],arrowleft:[-1,0],arrowdown:[0,1],arrowright:[1,0]};
  const locomotion=new THREE.Vector2();
  const clock=new THREE.Clock();
  let selected=0, comparison=false, mode='idle', yaw=.18, pitch=.14, drag=null, elapsed=0, stride=0, gait=0;
  let talkStart=-20, nextLine=0;
  const actors=byId('roster');
  const choices=cityPets.map((pet,index)=>{
    const actor=document.createElement('button');
    actor.type='button';actor.style.setProperty('--pet-color',pet.color);
    actor.setAttribute('aria-pressed','false');
    const img=document.createElement('img');img.alt='';
    img.width=80;img.height=80;img.src=portrait(index);
    const text=document.createElement('span'), name=document.createElement('strong'), breed=document.createElement('small');
    name.textContent=pet.name;breed.textContent=pet.breed;text.append(name,breed);
    actor.append(img,text);actor.onclick=()=>select(index);
    actors.append(actor);
    return actor;
  });
  function portrait(index) {
    const frame=new THREE.OrthographicCamera(-.43,.43,.43,-.43,.1,30);
    frame.position.set(.9,2.1,5);frame.lookAt(0,1.71,0);
    renderer.setSize(128,128,false);scene.background=new THREE.Color(cityPets[index].color);
    scene.add(models[index].group);renderer.render(scene,frame);
    const url=canvas.toDataURL('image/webp',.83);
    scene.remove(models[index].group);scene.background=null;
    return url;
  }
  function setButtons() {
    byId('portrait').setAttribute('aria-pressed',String(!comparison));
    byId('lineup').setAttribute('aria-pressed',String(comparison));
    modeButtons.forEach(button=>{
      button.disabled=comparison;
      button.setAttribute('aria-pressed',String(!comparison&&button.id===mode));
    });
    direction.hidden=hint.hidden=mode!=='drive';
  }
  function sceneView() {
    models.forEach(({group},index)=>{
      if(comparison||index===selected)scene.add(group);
      else scene.remove(group);
      group.position.set(comparison?(index-1.5)*.94:0,0,0);
      group.rotation.y=comparison?(1.5-index)*.09:0;
    });
    setButtons();
    resize();
  }
  function select(index) {
    selected=index;comparison=false;mode='idle';yaw=.18;pitch=.14;nextLine=0;line.hidden=true;
    window.speechSynthesis?.cancel();
    gait=0;locomotion.set(0,0);keys.clear();
    const name=document.createElement('strong');
    name.textContent=cityPets[index].name;
    byId('selected-pet').replaceChildren(name,cityPets[index].breed+' · '+cityPets[index].style);
    choices.forEach((choice,i)=>choice.setAttribute('aria-pressed',String(i===index)));
    sceneView();
  }
  function compare() {
    comparison=true;mode='idle';yaw=.09;pitch=.14;line.hidden=true;keys.clear();
    window.speechSynthesis?.cancel();
    byId('selected-pet').textContent='Four street characters';
    choices.forEach(choice=>choice.setAttribute('aria-pressed','false'));
    sceneView();
  }
  function setMode(next) {
    if(mode==='drive'&&next!=='drive')models[selected].group.position.set(0,0,0);
    mode=next;keys.clear();
    window.speechSynthesis?.cancel();
    if(next==='talk'){
      const variants=cityPets[selected].lines;
      line.textContent=variants[nextLine++%variants.length];
      talkStart=elapsed;line.hidden=false;
      const voice=window.speechSynthesis?.getVoices().find(item=>item.localService&&/^en[-_]/i.test(item.lang));
      if(voice){
        const speech=new SpeechSynthesisUtterance(line.textContent);
        speech.voice=voice;speech.rate=[1.02,.96,.91,1.07][selected];speech.pitch=[1.11,1.04,.88,.96][selected];
        window.speechSynthesis.speak(speech);
      }
    }else line.hidden=true;
    if(next==='drive') { yaw=0;pitch=.22; }
    if(next==='idle')models[selected].group.rotation.y=0;
    setButtons();resize();
  }
  function resize(){
    const {width,height}=stage.getBoundingClientRect();
    if(!width||!height)return;
    renderer.setSize(Math.round(width),Math.round(height),false);
    const aspect=width/height;
    const vertical=Math.max(mode==='drive'?4.15:2.5,(comparison?4.15:mode==='drive'?3.6:1.8)/aspect);
    Object.assign(camera,{left:-vertical*aspect/2,right:vertical*aspect/2,top:vertical/2,bottom:-vertical/2});
    camera.updateProjectionMatrix();
  }
  byId('portrait').onclick=()=>select(selected);
  byId('lineup').onclick=compare;
  byId('reset').onclick=()=>{yaw=comparison?.09:mode==='drive'?0:.18;pitch=mode==='drive'?.22:.14;};
  for(const button of modeButtons)button.onclick=()=>setMode(button.id);
  canvas.addEventListener('pointerdown',event=>{
    canvas.setPointerCapture(event.pointerId);drag={id:event.pointerId,x:event.clientX,y:event.clientY};
  });
  canvas.addEventListener('pointermove',event=>{
    if(drag?.id!==event.pointerId)return;
    yaw-=(event.clientX-drag.x)*.012;
    pitch=THREE.MathUtils.clamp(pitch+(event.clientY-drag.y)*.007,-.14,.65);
    drag.x=event.clientX;drag.y=event.clientY;
  });
  canvas.addEventListener('lostpointercapture',()=>{drag=null;});
  for(const button of direction.querySelectorAll('button')){
    const key=button.dataset.key;
    button.addEventListener('pointerdown',event=>{button.setPointerCapture(event.pointerId);keys.add(key);});
    for(const release of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(release,()=>keys.delete(key));
    button.addEventListener('click',event=>{
      if(event.detail!==0)return;
      keys.add(key);setTimeout(()=>keys.delete(key),180);
    });
  }
  window.addEventListener('keydown',event=>{
    const key=event.key.toLowerCase();
    if(mode!=='drive'||!walkKeys[key]||event.altKey||event.ctrlKey||event.metaKey)return;
    event.preventDefault();keys.add(key);
  });
  window.addEventListener('keyup',event=>keys.delete(event.key.toLowerCase()));
  window.addEventListener('blur',()=>keys.clear());
  window.addEventListener('pagehide',()=>window.speechSynthesis?.cancel());
  new ResizeObserver(resize).observe(stage);
  select(0);
  renderer.setAnimationLoop(()=>{
    const dt=Math.min(clock.getDelta(),.05);elapsed+=dt;
    const character=models[selected].group;
    let throttle=mode==='walk'?1:0;
    if(mode==='drive'){
      locomotion.set(0,0);
      for(const key of keys){
        const [x,z]=walkKeys[key];
        locomotion.x+=x;locomotion.y+=z;
      }
      if(locomotion.lengthSq()){
        const {x,y}=locomotion.normalize();
        throttle=1;
        character.position.x=THREE.MathUtils.clamp(character.position.x+x*dt*1.68,-1.55,1.55);
        character.position.z=THREE.MathUtils.clamp(character.position.z+y*dt*1.68,-1.15,.95);
        const target=Math.atan2(x,y), turn=target-character.rotation.y;
        character.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*12);
      }
    }
    gait=THREE.MathUtils.damp(gait,throttle,12,dt);
    stride+=dt*7.8*gait;
    const talking=mode==='talk'&&elapsed-talkStart<4.8;
    if(!talking)line.hidden=true;
    const lips=talking?Math.max(0,Math.sin((elapsed-talkStart)*25))*(.65+.35*Math.sin(elapsed*9)):0;
    models.forEach((model,index)=>{
      if(!comparison&&index!==selected)return;
      model.pose({ time:reduced.matches&&!gait&&!talking?0:elapsed+index*.8,stride,gait:index===selected?gait:0,
        talk:index===selected?lips:0,gesture:index===selected&&talking?Math.max(0,Math.sin((elapsed-talkStart)*1.25))*.57:0 });
    });
    look.set(mode==='drive'?character.position.x*.35:0,mode==='drive'?.88:1.04,0);
    cartesian.set(Math.sin(yaw)*8.5,Math.sin(pitch)*8.5,Math.cos(yaw)*8.5);
    camera.position.copy(look).add(cartesian);camera.lookAt(look);renderer.render(scene,camera);
  });
}
