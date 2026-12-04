import * as THREE from 'three';
import '@fontsource-variable/manrope';
import '@fontsource-variable/fraunces';
import { cityPets, createCityPet, petStrideRate } from './city-pet-models.js';
import './city-pet-preview.css';

const byId = id => document.getElementById(id);
const stage=byId('pet-stage'), canvas=byId('pet-model'), line=byId('pet-line');
const modeButtons=['idle','walk','talk','wave','drive'].map(byId);
const direction=byId('movement'), hint=byId('movement-hint');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let renderer;
try {
  renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});
} catch {
  byId('pet-fallback').hidden=false;
  for(const button of [...modeButtons,byId('lineup'),byId('detail'),byId('portrait'),byId('profile')])button.disabled=true;
}
if(renderer)startStudio().catch(error=>{
  console.error(error);
  byId('pet-fallback').textContent='The character models could not load. Refresh to try again.';
  byId('pet-fallback').hidden=false;
});

async function startStudio() {
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFShadowMap;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.08;
  const scene=new THREE.Scene(),studioBackdrop=new THREE.Color(0xb7a78e);
  scene.background=studioBackdrop;
  const camera=new THREE.OrthographicCamera(-2,2,1.5,-1.5,.1,40);
  const look=new THREE.Vector3(0,.68,0);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshStandardMaterial({color:0x8e8272,roughness:.88}));
  ground.rotation.x=-Math.PI/2; ground.position.y=-.01;ground.receiveShadow=true;scene.add(ground);
  scene.add(new THREE.HemisphereLight(0xfff8ee,0x86786b,1.65));
  const key=new THREE.DirectionalLight(0xfbead4,2.8);
  key.position.set(-3.2,4.4,4.6);key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-4,right:4,top:3,bottom:-3,near:.1,far:14});
  key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.003;key.shadow.radius=3;scene.add(key);
  const rim=new THREE.DirectionalLight(0xffe6c9,1.8);
  rim.position.set(4,3,-4);scene.add(rim);
  const fill=new THREE.DirectionalLight(0xe4e9ff,.65);
  fill.position.set(3,1.5,3);scene.add(fill);
  const status=byId('pet-fallback');
  status.textContent='Loading the characters…';
  status.hidden=false;
  const models=await Promise.all(cityPets.map(createCityPet));
  status.hidden=true;
  const cartesian=new THREE.Vector3(), keys=new Set();
  const walkKeys={w:[0,-1],a:[-1,0],s:[0,1],d:[1,0],arrowup:[0,-1],arrowleft:[-1,0],arrowdown:[0,1],arrowright:[1,0]};
  const locomotion=new THREE.Vector2(), directionHeld=new THREE.Vector2();
  const clock=new THREE.Clock();
  let selected=0, comparison=false, closeUp=false, profile=false, mode='idle', yaw=.18, pitch=.17;
  let drag=null, elapsed=0, stride=0, gait=0;
  let talkStart=-20, waveStart=-20, nextLine=0, walkPhase=-.89;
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
    const frame=new THREE.OrthographicCamera(-.25,.25,.25,-.25,.1,30);
    const y=models[index].headHeight+.042;
    frame.position.set(.62,y+.25,5);frame.lookAt(0,y,models[index].headDepth);
    renderer.setSize(128,128,false);scene.background=new THREE.Color(cityPets[index].color);
    scene.add(models[index].group);renderer.render(scene,frame);
    const url=canvas.toDataURL('image/webp',.83);
    scene.remove(models[index].group);scene.background=studioBackdrop;
    return url;
  }
  function setButtons() {
    byId('portrait').setAttribute('aria-pressed',String(!comparison&&!closeUp));
    byId('detail').setAttribute('aria-pressed',String(closeUp));
    byId('lineup').setAttribute('aria-pressed',String(comparison));
    byId('profile').setAttribute('aria-pressed',String(profile));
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
      const center=(models.length-1)/2;
      group.position.set(comparison?(index-center)*(profile?.90:.69):0,0,0);
      group.rotation.y=comparison?(profile?Math.PI/2:(center-index)*.11):0;
    });
    setButtons();
    resize();
  }
  function select(index) {
    selected=index;comparison=false;closeUp=false;profile=false;mode='idle';yaw=.18;pitch=.17;nextLine=0;line.hidden=true;
    window.speechSynthesis?.cancel();
    gait=0;directionHeld.set(0,0);keys.clear();
    const name=document.createElement('strong');
    name.textContent=cityPets[index].name;
    byId('selected-pet').replaceChildren(name,cityPets[index].breed);
    choices.forEach((choice,i)=>choice.setAttribute('aria-pressed',String(i===index)));
    sceneView();
  }
  function compare() {
    comparison=true;closeUp=false;profile=false;mode='idle';yaw=.04;pitch=.145;line.hidden=true;gait=0;keys.clear();
    window.speechSynthesis?.cancel();
    byId('selected-pet').textContent='Coat variations';
    choices.forEach(choice=>choice.setAttribute('aria-pressed','false'));
    sceneView();
  }
  function setMode(next) {
    if((mode==='drive'||mode==='walk')&&next!==mode)models[selected].group.position.set(0,0,0);
    mode=next;keys.clear();directionHeld.set(0,0);
    if(profile&&(next==='walk'||next==='drive')){
      profile=false;yaw=.18;pitch=.17;
    }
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
    if(next==='wave')waveStart=elapsed;
    if(next==='walk')walkPhase=-.89;
    if(next==='drive'||next==='walk'||next==='wave')closeUp=false;
    if(next==='drive') { yaw=0;pitch=.24; }
    if(next==='idle')models[selected].group.rotation.y=0;
    setButtons();resize();
  }
  function resize(){
    const {width,height}=stage.getBoundingClientRect();
    if(!width||!height)return;
    renderer.setSize(Math.round(width),Math.round(height),false);
    const aspect=width/height;
    const moving=mode==='walk'||mode==='drive';
    const vertical=Math.max(comparison?1.61:moving?1.86:closeUp?.67:1.63,
      (comparison?(profile?3.72:2.84):moving?2.25:closeUp?.52:.93)/aspect);
    Object.assign(camera,{left:-vertical*aspect/2,right:vertical*aspect/2,top:vertical/2,bottom:-vertical/2});
    camera.updateProjectionMatrix();
  }
  byId('portrait').onclick=()=>select(selected);
  byId('detail').onclick=()=>{
    if(comparison)select(selected);
    if(mode==='drive'||mode==='walk')setMode('idle');
    closeUp=true;profile=false;yaw=.10;pitch=.05;setButtons();resize();
  };
  byId('lineup').onclick=compare;
  byId('profile').onclick=()=>{
    if(mode==='walk'||mode==='drive')setMode('idle');
    profile=!profile;
    yaw=comparison?0:profile?Math.PI/2:.18;
    pitch=profile?.055:closeUp?.05:.17;
    if(comparison)sceneView();
    else setButtons();
  };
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
    const model=models[selected],character=model.group;
    locomotion.set(0,0);
    if(mode==='drive')for(const key of keys){
      const [x,z]=walkKeys[key];
      locomotion.x+=x;locomotion.y+=z;
    }
    if(locomotion.lengthSq())directionHeld.copy(locomotion.normalize());
    gait=THREE.MathUtils.damp(gait,mode==='walk'||locomotion.lengthSq()?1:0,11,dt);
    const step=dt*model.walkSpeed*gait;
    if(mode==='walk'){
      const tangent=Math.hypot(Math.cos(walkPhase)*.65,Math.sin(walkPhase)*.46);
      walkPhase+=step/tangent;
      character.position.set(Math.sin(walkPhase)*.65,0,(Math.cos(walkPhase)-1)*.46+.30);
      character.rotation.y=Math.atan2(Math.cos(walkPhase)*.65,-Math.sin(walkPhase)*.46);
    }
    let motionGait=gait;
    if(mode==='drive'&&directionHeld.lengthSq()){
      const {x,y}=directionHeld;
      const nextX=THREE.MathUtils.clamp(character.position.x+x*step,-.95,.95);
      const nextZ=THREE.MathUtils.clamp(character.position.z+y*step,-.82,.71);
      const moved=Math.hypot(nextX-character.position.x,nextZ-character.position.z);
      motionGait*=step>0?Math.min(1,moved/step):0;
      character.position.set(nextX,0,nextZ);
      const target=Math.atan2(x,y), turn=target-character.rotation.y;
      character.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*12);
    }
    if(motionGait>.015)stride+=dt*petStrideRate;
    const talking=mode==='talk'&&elapsed-talkStart<4.8;
    if(!talking)line.hidden=true;
    const phrase=elapsed-talkStart;
    const lips=talking?Math.max(0,Math.sin(phrase*19)+.27*Math.sin(phrase*31))*(.54+.25*Math.sin(phrase*6.7)):0;
    const waving=mode==='wave'&&elapsed-waveStart<3.1;
    const wave=elapsed-waveStart;
    models.forEach((model,index)=>{
      if(!comparison&&index!==selected)return;
      const gesture=index!==selected?0:waving?Math.min(1,wave*3,(3.1-wave)*3)*.81:
        talking?Math.max(0,Math.sin(phrase*1.6))*.39:0;
      model.pose({time:reduced.matches&&!motionGait&&!talking&&!waving?0:elapsed+index*.8,stride,gait:index===selected?motionGait:0,
        talk:index===selected?lips:0,gesture,wave:waving?Math.sin(wave*8.1)*gesture:0});
    });
    const moving=mode==='walk'||mode==='drive';
    look.set(moving?character.position.x*.28:0,comparison?.70:closeUp?model.headHeight+.035:moving?.68:model.headHeight*.62,
      closeUp?model.headDepth:.07);
    cartesian.set(Math.sin(yaw)*8.5,Math.sin(pitch)*8.5,Math.cos(yaw)*8.5);
    camera.position.copy(look).add(cartesian);camera.lookAt(look);renderer.render(scene,camera);
  });
}
