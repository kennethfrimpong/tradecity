import * as THREE from 'three';
import { makeCityModel } from './home-diorama.js';

const { clamp, damp, degToRad } = THREE.MathUtils;
const terrain = new URL('./assets/cities/world-terrain.webp',import.meta.url).href;
const v = (x,y,z) => new THREE.Vector3(x,y,z);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const mapSpots = {
  market:[25,0,30], arcade:[.6,0,16], 'palm-court':[25,0,52], garden:[28,0,79],
};
const streetShots = {
  market:{ from:[22.2,2.68,26.4], to:[25.5,1.2,35.8] },
  arcade:{ from:[5.4,3.05,12.5], to:[-3.6,1.2,22.6] },
  'palm-court':{ from:[22.8,2.35,47.5], to:[27.7,1.45,60.1] },
  garden:{ from:[31.8,3.60,68.4], to:[37.4,1.25,81.4] },
};
const robinsonX=[1,.9986,.9954,.99,.9822,.973,.96,.9427,.9216,.8962,.8679,.835,.7986,.7597,.7186,.6732,.6213,.5722,.5322];
const robinsonY=[0,.062,.124,.186,.248,.31,.372,.434,.4958,.5571,.6176,.6769,.7346,.793,.8435,.8936,.9394,.9761,1];

function pointOnGlobe([longitude,latitude], radius=2.42) {
  const a=degToRad(longitude), b=degToRad(latitude), ring=radius*Math.cos(b);
  return v(ring*Math.cos(a),radius*Math.sin(b),-ring*Math.sin(a));
}

function makeGlobe(cities) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#091818');
  const geometry = new THREE.SphereGeometry(2.42,120,80);
  const uv=geometry.attributes.uv;
  for(let i=0;i<uv.count;i++){
    const height=uv.getY(i)-.5, band=Math.abs(height)*36, a=Math.min(17,Math.floor(band));
    const at=(table)=>THREE.MathUtils.lerp(table[a],table[a+1],band-a);
    uv.setXY(i,.5+(uv.getX(i)-.5)*at(robinsonX),.5+Math.sign(height)*at(robinsonY)/2);
  }
  const globeMaterial=new THREE.MeshStandardMaterial({ color:'#8ab2a9', roughness:.94, metalness:.06 });
  new THREE.TextureLoader().load(terrain,texture=>{
    texture.colorSpace = THREE.SRGBColorSpace;
    globeMaterial.map=texture;
    globeMaterial.color.set('#d7ebe2');
    globeMaterial.needsUpdate=true;
  });
  scene.add(new THREE.Mesh(geometry,globeMaterial));
  scene.add(new THREE.HemisphereLight('#d5f5e8','#101f2c',1.64));
  const sun=new THREE.DirectionalLight('#fff0d6',3.15);
  sun.position.set(3,5,1);
  scene.add(sun);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(2.49,64,40),new THREE.ShaderMaterial({
    uniforms:{color:{value:new THREE.Color('#45bdad')}},
    vertexShader:'varying vec3 n;varying vec3 p;void main(){ vec4 mv = modelViewMatrix * vec4(position,1.);n=normalize(normalMatrix*normal);p=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}',
    fragmentShader:'uniform vec3 color;varying vec3 n;varying vec3 p;void main(){float rim=pow(1.-abs(dot(normalize(n),normalize(p))),3.);gl_FragColor=vec4(color,.58*rim);}',
    transparent:true, side:THREE.BackSide, depthWrite:false, blending:THREE.AdditiveBlending,
  }));
  scene.add(glow);
  const ringMaterial=new THREE.MeshBasicMaterial({color:'#89bdb0',transparent:true,opacity:.09});
  for(const y of [0,.84,-.84]){
    const ring=new THREE.Mesh(new THREE.TorusGeometry(Math.sqrt(2.435**2-y*y),.005,5,120),ringMaterial);
    ring.rotation.x=Math.PI/2;
    ring.position.y=y;
    scene.add(ring);
  }
  const bright=new THREE.MeshBasicMaterial({color:'#b1f1c1'});
  const dim=new THREE.MeshBasicMaterial({color:'#dfaf7d'});
  for(const city of cities){
    const pinpoint=new THREE.Mesh(new THREE.SphereGeometry(city.upcoming?.024:.037,12,8),city.upcoming?dim:bright);
    pinpoint.position.copy(pointOnGlobe(city.coordinates,2.436));
    scene.add(pinpoint);
  }
  const stars = [];
  for(let i=0;i<290;i++){
    const angle=i*2.399963, y=2*i/289-1;
    const radius=22*Math.sqrt(1-y*y);
    stars.push(radius*Math.cos(angle),y*22,radius*Math.sin(angle));
  }
  const starsGeo=new THREE.BufferGeometry();
  starsGeo.setAttribute('position',new THREE.Float32BufferAttribute(stars,3));
  scene.add(new THREE.Points(starsGeo,new THREE.PointsMaterial({color:'#b0b9ad',size:.043,opacity:.49,transparent:true})));
  return scene;
}

export function createHomeScene(canvas, cities, onPins, onReady) {
  let renderer;
  try { renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power',preserveDrawingBuffer:false}); }
  catch { onReady('fallback'); return { update(){}, zoom(){}, rotate(){}, pan(){}, reset(){} }; }
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.12;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFShadowMap;
  const camera=new THREE.PerspectiveCamera(43,1,.08,245);
  const target=v(0,0,0), desired=v(0,0,0), eye=v(0,0,0), focus=v(0,0,0), projected=v(0,0,0);
  const models=new Map();
  const globeScene=makeGlobe(cities);
  const worldScene=new THREE.Scene();
  const mapGround=new THREE.Mesh(new THREE.PlaneGeometry(420,420),new THREE.MeshStandardMaterial({color:'#877b64',roughness:1}));
  mapGround.rotation.x=-Math.PI/2;
  mapGround.position.set(0,-.31,25);
  mapGround.receiveShadow=true;
  mapGround.visible=false;
  worldScene.add(mapGround);
  let world, physics, worldLoading, worldFailed=false, view, ready=null;
  let zoom=1, angle=0, tilt=0, longitude=10, latitude=13;
  let panX=0,panZ=0;
  let lastFrame=0, physicsTime=0, clock=0, lastView='', visible=true, timer=0;
  let width=0,height=0;
  const streetGuest={x:24,y:0,z:26,facing:0};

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
      next.setQuality({shadows:true,shadowSize:1536,lights:2,reach:30,crowd:49});
      const simulation=await createVisitPhysics(next.obstacles,next.slabs,next.slopes);
      next.start(simulation);
      simulation.step();
      next.player.group.visible=false;
      worldScene.fog.density=.009;
      world=next;physics=simulation;
      world.setHour(view?.night?18.95:view?.sundown?17.22:14.2);
    })().catch(()=>{
      worldFailed=true;
      if(view?.city==='tradecity') notify('fallback');
    });
  }

  function notify(value){
    if(value===ready)return;
    ready=value;onReady(value);
  }
  const variant = () => view.globe?'globe':view.city!=='tradecity'||view.mode==='model'?'model':view.mode==='map'?'map':'street';
  function transform(time){
    const mode=variant(), mobile=width<height*.95;
    if(mode==='globe'){
      target.set(0,0,0);
      eye.copy(pointOnGlobe([longitude,latitude],(mobile?8.2:7.28)/zoom));
      return {scene:globeScene, fov:40, mode};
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
    if(mode==='map'){
      const spot=mapSpots[view.stop] ?? mapSpots.market;
      target.set((view.centered?spot[0]-1:mobile?24:21)+panX,0,(view.centered?spot[2]+1:36)+panZ);
      const sweep=1.14+angle;
      const range=(mobile?34:42)/zoom*(view.centered?.74:1);
      eye.set(target.x+range*Math.sin(sweep),range*(.91+tilt),target.z+range*Math.cos(sweep));
      return {scene:worldScene,fov:mobile?50:40,mode};
    }
    const shot=streetShots[view.stop]??streetShots.market;
    const [x,y,z]=shot.from;
    const shift=typeof view.shift==='number'?view.shift:0;
    const travel=reducedMotion.matches?0:Math.sin(clock*.38)*.44;
    target.set(...shot.to);
    target.x+=shift+angle*3;
    eye.set(x+travel+angle*1.35,y+tilt*3,z+travel*.18);
    return {scene:worldScene,fov:(mobile?64:52)/zoom,mode};
  }

  function sendPins(mode){
    if(mode!=='map'&&mode!=='globe')return onPins([]);
    const points=mode==='map'
      ? Object.entries(mapSpots).map(([id,point])=>[id,v(point[0],2.1,point[2])])
      : cities.map(city=>[city.id,pointOnGlobe(city.coordinates,2.46)]);
    const pins=points.map(([id, point])=>{
      const facing=mode==='map'||point.dot(camera.position)>point.lengthSq()+.35;
      projected.copy(point).project(camera);
      const x=(projected.x+1)/2*width, y=(1-projected.y)/2*height;
      return {id,x,y,visible:facing&&projected.z<1&&x>26&&x<width-26&&y>38&&y<height-35};
    });
    onPins(pins);
  }

  function loop(timestamp){
    timer=requestAnimationFrame(loop);
    if(!view || !visible || document.hidden || width<=1 || timestamp-lastFrame<31)return;
    const dt=Math.min(.08,(timestamp-lastFrame)/1000);
    lastFrame=timestamp;
    const mode=variant();
    if((mode==='map'||mode==='street')&&!world){
      if(!worldFailed)notify('loading');
      return;
    }
    if(!reducedMotion.matches)clock+=dt;
    const frame=transform(clock);
    const key=frame.mode+'-'+view.city;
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
      const [x,,z]=mapSpots[view.stop]??mapSpots.market;
      world.trackLight(x,z,0);
    }
    renderer.render(frame.scene,camera);
    sendPins(mode);
    notify('ready');
  }

  function reset(){
    zoom=1;angle=0;tilt=0;panX=panZ=0;longitude=10;latitude=13;
  }
  function update(next){
    const previousMode=view?variant():'';
    const cityChanged=next.city!==view?.city;
    const stopChanged=next.stop!==view?.stop;
    const nightChanged=next.night!==view?.night||next.sundown!==view?.sundown;
    view=next;
    if(previousMode!==variant()||cityChanged)reset();
    if(stopChanged)panX=panZ=0;
    if(next.globe && (!previousMode||previousMode!=='globe'||cityChanged)){
      const coordinates=cities.find(city=>city.id===next.city)?.coordinates;
      if(coordinates){
        [longitude,latitude]=coordinates;
        latitude=clamp(latitude,-55,55);
      }
    }
    if(variant()==='street'||variant()==='map'){
      if(!world)notify(worldFailed?'fallback':'loading');
      loadWorld();
      const [x,,z]=mapSpots[view.stop]??mapSpots.market;
      streetGuest.x=x-10;streetGuest.z=z+11;
      if(nightChanged&&world)world.setHour(view.night?18.95:view.sundown?17.22:14.2);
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
    if(mode==='globe'){
      longitude-=dx*.48;
      latitude=clamp(latitude+dy*.36,-72,72);
    }else{
      angle=clamp(angle+dx*(mode==='street'?.004:.008),mode==='street'?-.65:-2.6,mode==='street'?.65:2.6);
      tilt=clamp(tilt+dy*.004,mode==='street'?-.24:-.48,.7);
    }
  }
  function magnify(amount){zoom=clamp(zoom*amount,.76,variant()==='globe'?1.20:1.82);}
  timer=requestAnimationFrame(loop);
  window.addEventListener('pagehide',event=>{if(!event.persisted)cancelAnimationFrame(timer);});
  return {update,rotate,pan,zoom:magnify,reset};
}
