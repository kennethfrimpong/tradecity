import * as THREE from 'three';
import { makeStreetPreview } from './city-street-previews.js';
import { makeCityModel } from './home-diorama.js';

const { clamp, damp } = THREE.MathUtils;
const v = (x,y,z) => new THREE.Vector3(x,y,z);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const mapSpots = {
  market:[25,0,30], arcade:[.6,0,16], 'palm-court':[25,0,52], garden:[28,0,79],
  'east-junction':[59,0,47], 'accra-park':[59,0,124],
  'lantern-row':[68,0,83],
};
const streetShots = {
  market:{ from:[22.2,2.68,26.4], to:[25.5,1.2,35.8] },
  arcade:{ from:[5.4,3.05,12.5], to:[-3.6,1.2,22.6] },
  'palm-court':{ from:[25.2,2.45,47.3], to:[26.3,1.34,60.1] },
  garden:{ from:[31.1,2.22,80.14], to:[45.2,1.48,80.05] },
  'accra-park':{ from:[52.8,2.6,117.4], to:[64.6,1.24,124.7] },
  'east-junction':{ from:[49.7,2.93,14.6], to:[66.7,4.38,5.3] },
  'lantern-row':{ from:[76.6,2.76,82.0], to:[55.8,1.52,83.2] },
};
const marketDispatchShot = { from:[24.6,2.48,27.5], to:[24.7,1.35,35.3] };
// The lobby homepage: your own character where "Play now" drops you. Visitors in Ghana stand on the
// kerb outside Waakye Wura, about to cross into the mall (the 'arcade' arrival in cities.js); everyone
// else at the top of the Games Terrace, looking down the row of tables ('games-terrace').
const lobbyShots = {
  arcade:{ from:[.66,2.02,1.7], to:[.02,1.5,21], spot:[.22,0,5.6], facing:Math.PI+.02 },
  'games-terrace':{ from:[66.8,2.02,120.74], to:[47.5,1.5,120.1], spot:[62.9,0,120.3], facing:Math.PI/2 },
};
export function createHomeScene(canvas, onPins, onReady, onPreviewCue, onSpeakerPosition) {
  let renderer;
  try { renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power',preserveDrawingBuffer:false}); }
  catch { onReady('fallback'); return { update(){}, zoom(){}, rotate(){}, pan(){}, reset(){} }; }
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.12;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFShadowMap;
  const camera=new THREE.PerspectiveCamera(43,1,.08,245);
  const target=v(0,0,0), eye=v(0,0,0), focus=v(0,0,0), projected=v(0,0,0);
  const models=new Map(), streetPreviews=new Map();
  const worldScene=new THREE.Scene();
  const mapGround=new THREE.Mesh(new THREE.PlaneGeometry(420,420),new THREE.MeshStandardMaterial({color:'#877b64',roughness:1}));
  mapGround.rotation.x=-Math.PI/2;
  mapGround.position.set(0,-.31,25);
  mapGround.receiveShadow=true;
  mapGround.visible=false;
  worldScene.add(mapGround);
  const nightFill=new THREE.HemisphereLight('#aac5e8','#866852',0);
  const windowLight=new THREE.PointLight('#ffc685',0,12,1.85);
  let world, physics, worldLoading, worldFailed=false, view, ready=null;
  let zoom=1, angle=0, tilt=0;
  let panX=0,panZ=0;
  let lastFrame=0, physicsTime=0, clock=0, lastView='', visible=true, timer=0;
  let width=0,height=0;
  const streetGuest={x:24,y:0,z:26,facing:0};
  let previewClock=0, previewNext, lastCue='', lastShot;
  let guest=null, guestLook, guestLoading=false;
  const lobbyShot=()=>lobbyShots[view?.hero]??lobbyShots.arcade;
  function dressGuest(look){
    if(guestLoading||guestLook===look)return;
    guestLoading=true;
    import('./player-looks.js').then(({createDressedPlayer})=>createDressedPlayer(worldScene,look)).then(avatar=>{
      guest?.dispose();
      guest=avatar;guestLook=look;
      guest.group.position.set(...lobbyShot().spot);
      guest.group.rotation.y=-lobbyShot().facing;
    }).catch(()=>{guestLook=look;}).finally(()=>{guestLoading=false;});
  }

  function resize(){
    const rect=canvas.getBoundingClientRect();
    width=rect.width;height=rect.height;
    if(width<=1||height<=1)return;
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,width<600?1.15:1.55));
    renderer.setSize(width,height,false);
    camera.aspect=width/height;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;}).observe(canvas);
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();onReady('fallback');});
  canvas.addEventListener('webglcontextrestored',()=>{ready=null;});
  function loadWorld(){
    if(worldLoading || worldFailed) return;
    worldLoading=(async()=>{
      const [{buildVisitWorld},{createVisitPhysics}]=await Promise.all([import('./visit-world.js'),import('./visit-physics.js')]);
      const next=await buildVisitWorld(worldScene,Math.min(4,renderer.capabilities.getMaxAnisotropy()));
      worldScene.add(nightFill,windowLight);
      next.setQuality({shadows:true,shadowSize:1536,lights:2,reach:30,crowd:49});
      const simulation=await createVisitPhysics(next.obstacles,next.slabs,next.slopes);
      await next.start(simulation,streetGuest);
      simulation.step();
      next.player.group.visible=false;
      worldScene.fog.density=.009;
      world=next;physics=simulation;
      world.setHour(hour());
    })().catch(()=>{
      worldFailed=true;
      if(view?.city==='tradecity') notify('fallback');
    });
  }

  function notify(value){
    if(value===ready)return;
    ready=value;onReady(value);
  }
  const hour = () => view?.night?(view.originalNight?18.95:18.74):view?.sundown?17.22:14.2;
  const variant = () => view.city!=='tradecity'
    ? view.live ? (view.hasPreview ? 'city-street' : 'still') : 'model'
    : view.mode;
  function previewFor(id) {
    if(!streetPreviews.has(id))streetPreviews.set(id,makeStreetPreview(id));
    return streetPreviews.get(id);
  }

  function transform(time,dt){
    const mode=variant(), mobile=width<height*.95;
    if(mode==='city-street'){
      const preview=previewFor(view.city);
      const motion=view.paused||view.dialogOpen()?0:dt;
      previewClock+=motion;
      const {from,toward,shot,cue,nextAt,speaker}=preview.tick(previewClock,motion);
      previewNext=nextAt;
      if(lastCue!==cue?.id||lastShot!==shot){
        lastCue=cue?.id;
        lastShot=shot;
        onPreviewCue(cue,shot);
      }
      const drift=reducedMotion.matches?0:Math.sin(previewClock*.30)*.25;
      eye.set(...from);
      eye.x+=drift;
      target.set(...toward);
      const portraitBridge=mobile&&view.city==='london'&&shot===0;
      if(portraitBridge)target.x+=3.1;
      if(mobile&&shot!==0)target.y-=.24;
      return {scene:preview.scene,fov:portraitBridge?73:mobile?67:52,mode,shot,speaker};
    }
    if(mode==='model'){
      const id=view.city;
      if(!models.has(id))models.set(id,makeCityModel(id));
      const model=models.get(id);
      model.tick(time);
      target.set(view.mode==='model'?0:1.5,0,0);
      const sweep=.64+angle;
      const range=(mobile?60:47)/zoom;
      eye.set(range*Math.sin(sweep), range*(.76+tilt),range*Math.cos(sweep));
      return {scene:model.scene,fov:mobile?48:42,mode};
    }
    if(mode==='lobby'){
      const sway=reducedMotion.matches?0:Math.sin(clock*.32);
      const shot=lobbyShot();
      eye.set(shot.from[0]+sway*.28,shot.from[1]+sway*.04,shot.from[2]);
      target.set(...shot.to);
      // On a narrow tile look a little lower, so the character stands clear of the caption.
      if(width<620)target.y-=3.2;
      return {scene:worldScene,fov:mobile?58:width<620?54:48,mode};
    }
    if(mode==='map'){
      const spot=mapSpots[view.stop] ?? mapSpots.market;
      const centerX=view.centered?spot[0]-1:mobile||view.night?24:21;
      const centerZ=view.centered?spot[2]+1:view.night?49:36;
      target.set(centerX+panX,0,centerZ+panZ);
      const sweep=1.14+angle;
      const range=(mobile?34:42)/zoom*(view.centered?.74:1);
      eye.set(target.x+range*Math.sin(sweep),range*(.91+tilt),target.z+range*Math.cos(sweep));
      return {scene:worldScene,fov:mobile?50:40,mode};
    }
    const shot=view.concept==='dispatch'&&view.stop==='market'?marketDispatchShot:streetShots[view.stop]??streetShots.market;
    const [x,y,z]=shot.from;
    const travel=reducedMotion.matches?0:view.originalNight?Math.sin(clock*.38)*.44:Math.sin(clock*.28)*(view.night?.19:.36);
    target.set(...shot.to);
    target.x+=angle*3;
    eye.set(x+travel+angle*1.35,y+tilt*3,z+travel*.18);
    return {scene:worldScene,fov:(mobile?64:52)/zoom,mode};
  }

  const points=Object.entries(mapSpots).map(([id,point])=>[id,v(point[0],2.1,point[2])]);
  function sendPins(mode){
    if(mode!=='map')return;
    onPins(points.map(([id, point])=>{
      projected.copy(point).project(camera);
      const x=(projected.x+1)/2*width, y=(1-projected.y)/2*height;
      return {id,x,y,visible:projected.z<1&&x>26&&x<width-26&&y>38&&y<height-35};
    }));
  }

  function loop(timestamp){
    timer=requestAnimationFrame(loop);
    if(!view || !visible || document.hidden || width<=1 || timestamp-lastFrame<31)return;
    const dt=Math.min(.08,(timestamp-lastFrame)/1000);
    lastFrame=timestamp;
    const mode=variant();
    if(mode==='still')return;
    if((mode==='map'||mode==='street'||mode==='lobby')&&!world){
      if(!worldFailed)notify('loading');
      return;
    }
    if(!reducedMotion.matches)clock+=dt;
    const frame=transform(clock,dt);
    const key=frame.mode+'-'+view.city+(view.live&&mode==='street'?'-'+view.stop:'')+(frame.shot??'');
    if(lastView!==key||reducedMotion.matches){
      camera.position.copy(eye);
      focus.copy(target);
      camera.fov=frame.fov;
    }else{
      const follow=1-Math.exp(-dt*5.8);
      camera.position.lerp(eye,follow);
      focus.lerp(target,follow);
      camera.fov=damp(camera.fov,frame.fov,7,dt);
    }
    lastView=key;
    camera.lookAt(focus);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    if(frame.scene===worldScene){
      mapGround.visible=mode==='map';
      if(!reducedMotion.matches){
        physicsTime+=dt;
        while(physicsTime>=1/60){
          world.tick(1/60,streetGuest);
          physics.step();
          physicsTime-=1/60;
        }
      }
      if(mode==='lobby')dressGuest(view.look?.()??0);
      if(guest){
        guest.group.visible=mode==='lobby';
        if(mode==='lobby')guest.animate(dt,0,0,0,0,false,0);
      }
      const [x,,z]=mode==='lobby'?lobbyShot().spot:mapSpots[view.stop]??mapSpots.market;
      world.trackLight(x,z,0);
      nightFill.intensity=view.night&&!view.originalNight?(mode==='map'?.58:.29):0;
      windowLight.intensity=view.night&&!view.originalNight&&mode==='street'?17:0;
      windowLight.position.set(x+1.7,2.65,z+.9);
    }
    renderer.render(frame.scene,camera);
    if(mode==='city-street'){
      const head=frame.speaker;
      if(head){
        head.getWorldPosition(projected);
        projected.y+=.30;
        projected.project(camera);
        const x=(projected.x+1)*width/2, y=(1-projected.y)*height/2;
        onSpeakerPosition(projected.z>-1&&projected.z<1&&x>=0&&x<=width&&y>=0&&y<=height?{x,y,width}:null);
      }else onSpeakerPosition(null);
    }
    sendPins(mode);
    notify('ready');
  }

  function reset(){
    zoom=1;angle=0;tilt=0;panX=panZ=0;
  }
  function update(next){
    const previousMode=view?variant():'';
    const cityChanged=next.city!==view?.city;
    const stopChanged=next.stop!==view?.stop;
    const nightChanged=next.night!==view?.night||next.sundown!==view?.sundown||next.originalNight!==view?.originalNight;
    view=next;
    if(previousMode!==variant()||cityChanged){
      previewClock=0;
      previewNext=undefined;
      lastCue='';
      lastShot=undefined;
      reset();
      onPreviewCue(null);
    }
    if(stopChanged)panX=panZ=0;
    if(variant()==='still')notify('still');
    if(variant()==='street'||variant()==='map'||variant()==='lobby'){
      if(!world)notify(worldFailed?'fallback':'loading');
      loadWorld();
      const [x,,z]=mapSpots[view.stop]??mapSpots.market;
      // In the lobby the hidden guest stands where your character does, so passers-by walk around it.
      if(variant()==='lobby'){streetGuest.x=lobbyShot().spot[0];streetGuest.z=lobbyShot().spot[2];}
      else{streetGuest.x=x-10;streetGuest.z=z+11;}
      if(nightChanged&&world)world.setHour(hour());
    }
  }
  function pan(dx,dy){
    if(variant()!=='map')return;
    const direction=1.14+angle, unit=.10/zoom;
    panX=clamp(panX+(-dx*Math.cos(direction)+dy*Math.sin(direction))*unit,-48,48);
    panZ=clamp(panZ+(dx*Math.sin(direction)+dy*Math.cos(direction))*unit,-62,62);
  }
  function rotate(dx,dy){
    const mode=variant();
    angle=clamp(angle+dx*(mode==='street'?.004:.008),mode==='street'?-.65:-2.6,mode==='street'?.65:2.6);
    tilt=clamp(tilt+dy*.004,mode==='street'?-.24:-.48,.7);
  }
  function magnify(amount){zoom=clamp(zoom*amount,.76,1.82);}
  timer=requestAnimationFrame(loop);
  window.addEventListener('pagehide',event=>{if(!event.persisted)cancelAnimationFrame(timer);});
  function nextPreviewScene(){
    if(variant()==='city-street'&&Number.isFinite(previewNext))previewClock=previewNext+.04;
  }
  return {update,rotate,pan,zoom:magnify,reset,nextPreviewScene};
}
