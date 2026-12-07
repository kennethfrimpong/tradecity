import * as THREE from 'three';
import '@fontsource-variable/manrope';
import '@fontsource-variable/fraunces';
import { cityPets, createCityPet } from './city-pet-models.js';
import { wardrobe, wardrobeLooks } from './city-pet-wardrobe.js';
import { PET_FLOOR } from './city-pet-motion.js';
import { createStudioRide } from './city-pet-rides.js';
import { petOutfits, playablePets } from './pet-avatar.js';
import { characterPortrait } from './character-portraits.js';
import './city-pet-preview.css';

const wardrobePictures=import.meta.glob('./assets/pet-wardrobe-thumbs/*.webp',{eager:true,query:'?url',import:'default'});

const byId = id => document.getElementById(id);
const stage=byId('pet-stage'), canvas=byId('pet-model'), line=byId('pet-line');
const modeButtons=['idle','walk','run','talk','call','wave','drive'].map(byId);
const angleSelect=byId('angle'), wardrobeToggle=byId('wardrobe-toggle'), wardrobePanel=byId('wardrobe');
const cameraAngles={front:0,side:Math.PI/2,rear:Math.PI,quarter:Math.PI/4};
const wardrobeKey='tradecity-studio-wardrobe-v1';
const calls=[
  'I’m by the park gate. I’ll save you a seat.',
  'Meet me at the Mancala table. I’m next up.',
  'Where are you? I nearly ordered without you.',
  'I just left the shops. I’ll meet you by the fountain.',
];
const wardrobeSections=[{id:'looks',label:'Looks',items:wardrobeLooks},...wardrobe];
const direction=byId('movement'), hint=byId('movement-hint'), rideSelect=byId('ride-select');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let renderer;
try {
  renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});
} catch {
  byId('pet-fallback').hidden=false;
  for(const button of [...modeButtons,byId('lineup'),byId('detail'),byId('portrait'),angleSelect,wardrobeToggle,rideSelect])button.disabled=true;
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
  ground.rotation.x=-Math.PI/2; ground.position.y=PET_FLOOR;ground.receiveShadow=true;scene.add(ground);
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
  const initial=2;
  const models=Array(cityPets.length).fill(null);
  const requests=new Map();
  let viewRequest=0;
  const cartesian=new THREE.Vector3(), keys=new Set();
  const walkKeys={w:[0,-1],a:[-1,0],s:[0,1],d:[1,0],arrowup:[0,-1],arrowleft:[-1,0],arrowdown:[0,1],arrowright:[1,0]};
  const locomotion=new THREE.Vector2();
  const clock=new THREE.Clock();
  // Development only: lets an automated check zoom the studio camera for close inspection.
  if(import.meta.env.DEV)window.__petStudio={camera,scene,renderer};
  let selected=initial, comparison=false, closeUp=false, cameraView='orbit', mode='idle', yaw=.18, pitch=.17;
  let drag=null, elapsed=0, phase=0, speed=0, run=0, sprint=false, wardrobeOpen=false;
  let talkStart=-20, waveStart=-20, nextLine=0, walkPhase=0, category=0, coastMode=null;
  let stored;
  try{stored=JSON.parse(localStorage.getItem(wardrobeKey));}catch{}
  const outfits=cityPets.map((pet,index)=>{
    const selection={};
    // Saved studio choices win; otherwise each pet starts in the outfit it wears on the street.
    const chosen=stored?.[index]??petOutfits[pet.name]?.outfit;
    for(const {id,items} of wardrobe){
      const item=items.find(item=>item.id===chosen?.[id]);
      if(item)selection[id]=item.id;
    }
    return selection;
  });
  const vehicleCache=new Map();
  let activeRide=null,manualRide=false;
  const autoMoving=value=>value==='walk'||value==='run';
  const moving=()=>Boolean(activeRide)||autoMoving(mode)||mode==='drive'||coastMode!==null;
  const profile=()=>cameraView==='side';
  const diffAngle=(to,from)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
  const approach=(from,to,step)=>from+THREE.MathUtils.clamp(to-from,-step,step);
  const actors=byId('roster');
  const choices=cityPets.map((pet,index)=>{
    const actor=document.createElement('button');
    actor.type='button';actor.style.setProperty('--pet-color',pet.color);
    actor.setAttribute('aria-pressed','false');
    const thumb=document.createElement('span');
    thumb.className='pet-thumb';thumb.setAttribute('aria-hidden','true');
    // The home page's portrait shows until this pet's model loads and is photographed in its outfit.
    // Animal looks follow the 12 human looks in player-looks.js.
    const still=characterPortrait(12+playablePets.indexOf(pet.name));
    if(playablePets.includes(pet.name)&&still){
      const image=document.createElement('img');
      image.alt='';image.width=80;image.height=80;image.decoding='async';image.src=still;image.className='is-still';
      thumb.append(image);
    }
    const text=document.createElement('span'), name=document.createElement('strong'), breed=document.createElement('small');
    name.textContent=pet.name;breed.textContent=pet.breed;text.append(name,breed);
    actor.append(thumb,text);actor.onclick=()=>choose(index);
    actors.append(actor);
    return actor;
  });
  async function load(index){
    if(models[index])return models[index];
    if(!requests.has(index)){
      const choice=choices[index];
      choice.setAttribute('aria-busy','true');
      const request=createCityPet(cityPets[index]).then(model=>{
        model.wardrobe?.set(outfits[index]);
        models[index]=model;
        const image=document.createElement('img');
        image.alt='';image.width=80;image.height=80;image.src=portrait(index);
        choice.firstElementChild.replaceChildren(image);
        resize();
        return model;
      }).finally(()=>{
        requests.delete(index);
        choice.removeAttribute('aria-busy');
      });
      requests.set(index,request);
    }
    return requests.get(index);
  }
  async function choose(index){
    const current=++viewRequest;
    if(!models[index]){
      status.hidden=false;status.textContent='Loading '+cityPets[index].name+'…';
      try{await load(index);}
      catch(error){
        if(current===viewRequest)status.textContent=cityPets[index].name+' could not load. Select the character to try again.';
        console.error(error);return;
      }
      if(current!==viewRequest)return;
    }
    status.hidden=true;
    select(index);
  }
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
    angleSelect.value=cameraView;
    wardrobeToggle.disabled=comparison||!models[selected].wardrobe;
    rideSelect.disabled=comparison;
    angleSelect.disabled=false;
    byId('portrait').disabled=byId('detail').disabled=byId('lineup').disabled=false;
    byId('sprint').setAttribute('aria-pressed',String(sprint));
    wardrobePanel.hidden=wardrobeToggle.disabled||!wardrobeOpen;
    wardrobeToggle.setAttribute('aria-expanded',String(!wardrobePanel.hidden));
    modeButtons.forEach(button=>{
      button.disabled=comparison;
      button.setAttribute('aria-pressed',String(!comparison&&(activeRide?button.id==='drive'&&manualRide:button.id===mode)));
    });
    byId('drive').textContent=activeRide&&manualRide?'Auto ride':'Take control';
    direction.hidden=hint.hidden=activeRide?!manualRide:mode!=='drive';
    byId('call').hidden=!models[selected].phone&&!comparison;
    byId('sprint').hidden=Boolean(activeRide);
    hint.textContent=activeRide?'W or ↑ to go, S or ↓ to brake. Steer with A/D or the arrows.':
      'Arrow keys or WASD to walk. Hold Shift to run.';
    direction.setAttribute('aria-label',activeRide?'Ride controls':'Walk controls');
    for(const [key,walk,ride] of [['arrowleft','Walk left','Steer left'],['arrowup','Walk forward','Accelerate'],
      ['arrowdown','Walk backward','Brake'],['arrowright','Walk right','Steer right']]){
      direction.querySelector('[data-key="'+key+'"]').setAttribute('aria-label',activeRide?ride:walk);
    }
  }
  function sceneView() {
    const available=models.filter(Boolean);
    let slot=0;
    models.forEach((model,index)=>{
      if(!model)return;
      const {group}=model;
      if(comparison||index===selected)scene.add(group);
      else scene.remove(group);
      const center=(available.length-1)/2;
      group.position.set(comparison?(slot-center)*(profile()?.90:.69):0,0,0);
      group.rotation.z=0;
      group.rotation.y=comparison?(cameraView==='orbit'?(center-slot)*.11:-cameraAngles[cameraView]):0;
      slot++;
    });
    setButtons();
    resize();
  }
  function select(index) {
    removeRide();
    selected=index;comparison=false;closeUp=false;cameraView='orbit';mode='idle';yaw=.18;pitch=.17;nextLine=0;line.hidden=true;
    window.speechSynthesis?.cancel();
    speed=run=phase=0;sprint=false;coastMode=null;keys.clear();
    const name=document.createElement('strong');
    name.textContent=cityPets[index].name;
    byId('selected-pet').replaceChildren(name,cityPets[index].breed);
    choices.forEach((choice,i)=>choice.setAttribute('aria-pressed',String(i===index)));
    updateWardrobe();
    sceneView();
  }
  async function compare() {
    const current=++viewRequest;
    status.hidden=true;
    removeRide();
    comparison=true;closeUp=false;cameraView='orbit';mode='idle';yaw=.04;pitch=.145;line.hidden=true;speed=run=phase=0;coastMode=null;keys.clear();
    window.speechSynthesis?.cancel();
    byId('selected-pet').textContent='Character lineup';
    choices.forEach(choice=>choice.setAttribute('aria-pressed','false'));
    sceneView();
    for(const [index,pet] of cityPets.entries()){
      if(current!==viewRequest||!comparison)return;
      if(models[index])continue;
      status.textContent='Adding '+pet.name+' to the lineup…';
      status.hidden=false;
      try{await load(index);}
      catch(error){console.error(error);}
      if(current===viewRequest&&comparison)sceneView();
    }
    if(current===viewRequest)status.hidden=true;
  }
  function removeRide() {
    if(!activeRide)return;
    scene.remove(activeRide.group);
    models[selected].group.rotation.z=0;
    activeRide=null;manualRide=false;rideSelect.value='';
    keys.clear();
  }
  rideSelect.onchange=()=>{
    const type=rideSelect.value;
    removeRide();
    setMode('idle');
    if(!type)return;
    const key=selected+':'+type;
    if(!vehicleCache.has(key))vehicleCache.set(key,createStudioRide(type,models[selected].riderFit));
    activeRide=vehicleCache.get(key);
    coastMode=null;speed=run=phase=0;
    activeRide.reset();scene.add(activeRide.group);
    rideSelect.value=type;closeUp=false;mode='ride';cameraView='quarter';pitch=.18;
    setButtons();resize();
  };
  function setMode(next) {
    if(activeRide&&next==='drive'){
      manualRide=!manualRide;keys.clear();
      if(!manualRide)activeRide.reset();
      setButtons();return;
    }
    removeRide();
    const continuing=autoMoving(next)&&(autoMoving(mode)||autoMoving(coastMode));
    const stopping=next==='idle'&&moving()&&speed>.02;
    if(stopping){
      coastMode??=mode;
    }else{
      coastMode=null;
      if(!continuing){
        models[selected].group.position.set(0,0,0);
        speed=run=phase=0;walkPhase=0;
        models[selected].pose();
      }
    }
    mode=next;keys.clear();sprint=false;
    window.speechSynthesis?.cancel();
    if(next==='talk'||next==='call'){
      const variants=cityPets[selected].lines;
      line.textContent=next==='call'?(calls[selected]??variants[0]):variants[nextLine++%variants.length];
      talkStart=elapsed;line.hidden=false;
      const voice=window.speechSynthesis?.getVoices().find(item=>item.localService&&/^en[-_]/i.test(item.lang));
      if(voice){
        const speech=new SpeechSynthesisUtterance(line.textContent);
        speech.voice=voice;speech.rate=[1.02,.96,.91,1.07][selected%4];speech.pitch=[1.11,1.04,.88,.96][selected%4];
        window.speechSynthesis.speak(speech);
      }
    }else line.hidden=true;
    if(next==='wave')waveStart=elapsed;
    if(moving()||next==='wave')closeUp=false;
    if(next==='drive') { yaw=0;pitch=.24; }
    if(next==='idle'&&!stopping)models[selected].group.rotation.y=0;
    setButtons();resize();
  }
  function resize(){
    const {width,height}=stage.getBoundingClientRect();
    if(!width||!height)return;
    renderer.setSize(Math.round(width),Math.round(height),false);
    const aspect=width/height;
    const comparisonWidth=(models.filter(Boolean).length-1)*(profile()?.90:.69)+1.0;
    const vertical=Math.max(comparison?1.70:moving()?1.83:closeUp?.67:1.63,
      (comparison?comparisonWidth:activeRide?1.50:moving()?1.12:closeUp?.58:.93)/aspect);
    Object.assign(camera,{left:-vertical*aspect/2,right:vertical*aspect/2,top:vertical/2,bottom:-vertical/2});
    camera.updateProjectionMatrix();
  }
  byId('portrait').onclick=()=>choose(selected);
  byId('detail').onclick=()=>{
    if(comparison){viewRequest++;status.hidden=true;select(selected);}
    if(moving())setMode('idle');
    closeUp=true;cameraView='orbit';yaw=.10;pitch=.05;setButtons();resize();
  };
  byId('lineup').onclick=compare;
  angleSelect.onchange=()=>{
    cameraView=angleSelect.value;
    pitch=closeUp?.05:cameraView==='side'?.060:cameraView==='quarter'?.19:.12;
    if(comparison)sceneView();
    else setButtons();
  };
  wardrobeToggle.onclick=()=>{
    wardrobeOpen=!wardrobeOpen;
    setButtons();
  };
  const tabs=wardrobeSections.map(({label},index)=>{
    const button=document.createElement('button');
    button.type='button';button.textContent=label;
    button.onclick=()=>{category=index;updateWardrobe();};
    byId('wardrobe-tabs').append(button);
    return button;
  });
  // Keep each character's outfit as they move between poses, cameras and the lineup.
  function updateWardrobe(){
    const {id,items}=wardrobeSections[category];
    const selection=outfits[selected];
    const preset=id==='looks';
    const choices=preset?items:[{id:'none',label:'None'},...items];
    const active=item=>preset?wardrobe.every(({id:slot})=>selection[slot]===item.outfit[slot]):(selection[id]||'none')===item.id;
    const container=byId('wardrobe-items');
    container.classList.toggle('wardrobe-presets',preset);
    tabs.forEach((tab,index)=>tab.setAttribute('aria-pressed',String(index===category)));
    const buttons=choices.map(item=>{
      const button=document.createElement('button'),name=document.createElement('span');
      button.type='button';name.textContent=item.label;
      if(item.color){
        const swatch=document.createElement('span');
        swatch.className='wardrobe-swatch';swatch.setAttribute('aria-hidden','true');
        swatch.style.setProperty('--item-color',item.color);
        swatch.style.setProperty('--item-accent',item.accent);
        // A picture of the piece being worn; its colours show until the picture loads.
        const picture=wardrobePictures[`./assets/pet-wardrobe-thumbs/${id}-${item.id}.webp`];
        if(picture){
          const photo=document.createElement('img');
          photo.src=picture;photo.alt='';photo.decoding='async';
          swatch.append(photo);swatch.classList.add('has-picture');
        }
        button.append(swatch);
      }
      button.append(name);
      button.onclick=()=>{
        if(preset){
          for(const {id:slot} of wardrobe)delete selection[slot];
          Object.assign(selection,item.outfit);
        }else if(item.id==='none')delete selection[id];
        else selection[id]=item.id;
        models[selected].wardrobe.set(selection);
        try{localStorage.setItem(wardrobeKey,JSON.stringify(outfits));}catch{}
        refreshSelection();
      };
      return button;
    });
    function refreshSelection() {
      buttons.forEach((button,index)=>button.setAttribute('aria-pressed',String(active(choices[index]))));
    }
    refreshSelection();
    container.replaceChildren(...buttons);
  }
  byId('sprint').onclick=()=>{sprint=!sprint;setButtons();};
  for(const button of modeButtons)button.onclick=()=>setMode(button.id);
  canvas.addEventListener('pointerdown',event=>{
    canvas.setPointerCapture(event.pointerId);drag={id:event.pointerId,x:event.clientX,y:event.clientY};
  });
  canvas.addEventListener('pointermove',event=>{
    if(drag?.id!==event.pointerId)return;
    if(cameraView!=='orbit'){
      yaw=comparison?0:cameraAngles[cameraView]+models[selected].group.rotation.y;
      cameraView='orbit';
      if(comparison)sceneView();
      else angleSelect.value='orbit';
    }
    yaw-=(event.clientX-drag.x)*.012;
    pitch=THREE.MathUtils.clamp(pitch+(event.clientY-drag.y)*.007,-.14,.65);
    drag.x=event.clientX;drag.y=event.clientY;
  });
  canvas.addEventListener('lostpointercapture',()=>{drag=null;});
  for(const button of direction.querySelectorAll('[data-key]')){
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
    if((mode!=='drive'&&!(activeRide&&manualRide))||(!walkKeys[key]&&key!=='shift')||event.altKey||event.ctrlKey||event.metaKey||
      /INPUT|SELECT|TEXTAREA/.test(event.target.tagName))return;
    event.preventDefault();keys.add(key);
  });
  window.addEventListener('keyup',event=>keys.delete(event.key.toLowerCase()));
  window.addEventListener('blur',()=>keys.clear());
  window.addEventListener('pagehide',()=>window.speechSynthesis?.cancel());
  const actions=[...modeButtons,rideSelect,angleSelect,wardrobeToggle,byId('detail'),byId('portrait'),byId('lineup')];
  for(const button of actions)button.disabled=true;
  new ResizeObserver(resize).observe(stage);
  await choose(initial);
  renderer.setAnimationLoop(()=>{
    const dt=Math.min(clock.getDelta(),.060);elapsed+=dt;
    const model=models[selected];
    if(!model)return;
    const character=model.group;
    const oldHeading=character.rotation.y;
    locomotion.set(0,0);
    if(mode==='drive')for(const key of keys){
      const input=walkKeys[key];
      if(input){locomotion.x+=input[0];locomotion.y+=input[1];}
    }
    const held=locomotion.lengthSq()>0;
    const wantsRun=mode==='run'||(mode==='drive'&&(sprint||keys.has('shift'))&&(held||speed>.15));
    run=approach(run,Number(wantsRun),dt*2.6);
    const pace=model.pace(run);
    let target=autoMoving(mode)?pace.speed:0;
    if(held){
      const facing=Math.atan2(locomotion.x,locomotion.y);
      const turn=diffAngle(facing,oldHeading);
      character.rotation.y=oldHeading+approach(0,turn,dt*(9-run*2.9));
      target=pace.speed*Math.max(.08,1-Math.abs(turn)*.62);
    }
    speed=approach(speed,target,dt*(target>speed?2.9:4.1));
    let travelled=0;
    if(autoMoving(mode)||autoMoving(coastMode)){
      const radiusX=.98, radiusZ=.78;
      const tangent=Math.hypot(Math.sin(walkPhase)*radiusX,Math.cos(walkPhase)*radiusZ);
      travelled=speed*dt;
      walkPhase+=travelled/tangent;
      character.position.set((1-Math.cos(walkPhase))*radiusX,0,Math.sin(walkPhase)*radiusZ);
      character.rotation.y=Math.atan2(Math.sin(walkPhase)*radiusX,Math.cos(walkPhase)*radiusZ);
    }
    if(mode==='drive'||coastMode==='drive'){
      const heading=character.rotation.y,step=speed*dt;
      const nextX=THREE.MathUtils.clamp(character.position.x+Math.sin(heading)*step,-1.05,1.05);
      const nextZ=THREE.MathUtils.clamp(character.position.z+Math.cos(heading)*step,-.86,.80);
      travelled=Math.hypot(nextX-character.position.x,nextZ-character.position.z);
      character.position.set(nextX,0,nextZ);
    }
    if(coastMode&&speed===0){
      coastMode=null;resize();
    }
    let ride=null;
    if(activeRide){
      ride=activeRide.tick(dt,{manual:manualRide,left:keys.has('a')||keys.has('arrowleft'),
        right:keys.has('d')||keys.has('arrowright'),forward:keys.has('w')||keys.has('arrowup'),
        brake:keys.has('s')||keys.has('arrowdown')});
      character.position.copy(activeRide.group.position);
      character.rotation.set(0,activeRide.group.rotation.y,ride.lean,'YXZ');
    }
    const actualSpeed=dt>0?travelled/dt:0;
    const gait=Math.min(1,actualSpeed/pace.speed);
    const turnRate=dt>0?diffAngle(character.rotation.y,oldHeading)/dt:0;
    phase+=dt*pace.cadence*gait;
    const onCall=mode==='call';
    const talking=(mode==='talk'||onCall)&&elapsed-talkStart<(onCall?5.8:4.8);
    if(!talking)line.hidden=true;
    const phrase=elapsed-talkStart;
    const call=onCall?THREE.MathUtils.smoothstep(phrase,0,.5)*(1-THREE.MathUtils.smoothstep(phrase,5.1,5.8)):0;
    const lips=talking?Math.max(0,Math.sin(phrase*19)+.27*Math.sin(phrase*31))*(.54+.25*Math.sin(phrase*6.7)):0;
    const waving=mode==='wave'&&elapsed-waveStart<3.1;
    const wave=elapsed-waveStart;
    models.forEach((model,index)=>{
      if(!model||(!comparison&&index!==selected))return;
      const gesture=index!==selected?0:waving?Math.min(1,wave*3,(3.1-wave)*3)*.81:
        talking&&!onCall?Math.max(0,Math.sin(phrase*1.6))*.39:0;
      const player=index===selected;
      model.pose({time:reduced.matches&&!gait&&!talking&&!waving?0:elapsed+index*.8,dt,phase,
        gait:player?gait:0,run:player?run:0,speed:player?actualSpeed:0,turnRate:player?turnRate:0,pace,
        talk:player?lips:0,call:player?call:0,ride:player?ride:null,gesture,wave:waving?Math.sin(wave*8.1)*gesture:0});
    });
    const travel=moving();
    look.set(comparison?0:character.position.x,comparison?.735:activeRide?.62:closeUp?model.headHeight+.035:travel?model.headHeight*.61:model.headHeight*.62,
      comparison?.07:character.position.z+(closeUp?model.headDepth:0));
    const heading=cameraView==='orbit'?yaw:comparison?0:cameraAngles[cameraView]+character.rotation.y;
    cartesian.set(Math.sin(heading)*8.5,Math.sin(pitch)*8.5,Math.cos(heading)*8.5);
    camera.position.copy(look).add(cartesian);camera.lookAt(look);renderer.render(scene,camera);
  });
}
