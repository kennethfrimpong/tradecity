import * as THREE from 'three';
import { buildRide } from './city-pet-rides.js';
import { boutiquePerson, boutiquePet, hostedPavilion } from './boutique-models.js';

function vehiclePreview(item) {
  const ride=buildRide(item.type,{stature:1.55,arm:.55,shoulderHeight:.47,shoulderWidth:.19},{scale:1.18});
  return {
    group:ride.group,animate(){},
    dispose(){
      ride.group.removeFromParent();
      ride.group.traverse(node=>{if(node.isMesh){node.geometry.dispose();node.material.dispose();}});
    },
  };
}

export function startShowcase(canvas, unavailable) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
  catch { unavailable(); return { show: async () => { throw new Error('3D preview unavailable'); } }; }
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(33,1,.04,40);
  const key=new THREE.DirectionalLight(0xffe5c4,3.2);
  key.position.set(-3,5,-6);key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);
  key.shadow.normalBias=.021;key.shadow.bias=-.00035;
  key.shadow.camera.left=key.shadow.camera.bottom=-3;
  key.shadow.camera.right=key.shadow.camera.top=3;
  const fill=new THREE.DirectionalLight(0xcbe4fa,1.43);fill.position.set(4,2,-2.5);
  const edge=new THREE.DirectionalLight(0xffc59a,2.1);edge.position.set(1,4,3.5);
  scene.add(key,fill,edge,new THREE.HemisphereLight(0xffecd2,0x747178,1.63));
  const disc=new THREE.Mesh(new THREE.CylinderGeometry(1.40,1.42,.068,72),new THREE.MeshStandardMaterial({color:0x534a40,roughness:.84}));
  disc.position.y=-.035;disc.receiveShadow=true;scene.add(disc);
  let revision=0, actors=[], item, angle=.21, pointer=null, previous=0, clock=0, walking=false, closeView=false,viewBlend=0, comparing=false;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const target = new THREE.Vector3(), closeTarget=new THREE.Vector3(), camOffset=new THREE.Vector3();
  function dimensions() {
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(width&&height){renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();}
  }
  const resize=new ResizeObserver(dimensions);resize.observe(canvas);dimensions();
  canvas.addEventListener('pointerdown',event=>{pointer=event.clientX;canvas.setPointerCapture(event.pointerId);});
  canvas.addEventListener('pointermove',event=>{if(pointer!==null){angle-=(event.clientX-pointer)*.009;pointer=event.clientX;}});
  canvas.addEventListener('lostpointercapture',()=>{pointer=null;});
  canvas.addEventListener('keydown',event=>{
    if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();angle+=event.key==='ArrowLeft'?-.14:.14;}
  });
  renderer.setAnimationLoop(now=>{
    const dt=previous?Math.min(.055,(now-previous)/1000):.016;
    previous=now;clock+=dt;
    for(const actor of actors)actor.animate(dt,walking ? 1.05 : 0,0.001);
    const pet=item?.kind==='pet', vehicle=item?.kind==='vehicle', pavilion=item?.kind==='room', dog=item?.id==='koko-beagle', pair=item?.id==='vip-detail';
    const smallPet=item?.height;
    const fullHeight=pavilion?1.10:vehicle?.48:pet?(smallPet?smallPet*.51:dog?.23:.155):.91;
    const viewportAspect=canvas.clientWidth/Math.max(canvas.clientHeight,1);
    const fullDistance=pavilion?(viewportAspect<1?8.5:7.5):pet?Math.max(smallPet?Math.max(smallPet*2.7,item.length*1.42):dog?1.32:.94,(item.length??(dog?.69:.54))*1.88/Math.max(.45,viewportAspect)):pair&&viewportAspect<.9?4.82:3.79;
    const portraitDistance=pet?(smallPet?Math.max(.255,smallPet*1.77):dog?.68:.48)*Math.max(1,.88/viewportAspect):pair?(viewportAspect<1?3.25:2.58):1.53;
    viewBlend=reduced.matches?Number(closeView):THREE.MathUtils.damp(viewBlend,Number(closeView),7.5,dt);
    target.set(0,fullHeight,0);
    closeTarget.set(0,pair?1.18:1.24,0);
    if(pet&&actors[0]){
      const head=actors[0].group.getObjectByName('Head');
      head?.getWorldPosition(closeTarget);
      closeTarget.y-=dog?.022:.006;
    }
    target.lerp(closeTarget,viewBlend);
    const distance=THREE.MathUtils.lerp(fullDistance,portraitDistance,viewBlend);
    const spin=angle+(reduced.matches?0:Math.sin(clock*.44)*.12);
    const rise=THREE.MathUtils.lerp(pavilion?1.91:pet?distance*.19:.17,pet?distance*.08:.08,viewBlend);
    camera.position.set(target.x+Math.sin(spin)*distance,target.y+rise,target.z-Math.cos(spin)*distance);
    camera.lookAt(target);
    camOffset.copy(camera.position).sub(target);
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(!width || !height)return;
    renderer.setScissorTest(comparing);
    const columns=comparing?actors.length:1;
    for(let i=0;i<columns;i++){
      const left=Math.round(width*i/columns), right=Math.round(width*(i+1)/columns);
      renderer.setViewport(left,0,right-left,height);
      if(comparing){
        renderer.setScissor(left,0,right-left,height);
        actors.forEach((actor,index)=>{actor.group.visible=index===i;});
      }
      camera.aspect=(right-left)/height;
      if(comparing && camera.aspect<.4) camera.position.copy(target).addScaledVector(camOffset,.40/camera.aspect);
      camera.updateProjectionMatrix(); renderer.render(scene,camera);
    }
  });
  return {
    dispose(){
      revision++;
      resize.disconnect();
      renderer.setAnimationLoop(null);
      actors.forEach(actor=>actor.dispose());
      disc.geometry.dispose();disc.material.dispose();key.shadow.dispose();
      renderer.dispose();renderer.forceContextLoss();
    },
    async show(next, editions, selectedEdition) {
      const current=++revision;
      const stage=new THREE.Group();
      const builds=editions ? editions.map(edition=>boutiquePerson(stage,next.id,undefined,edition)) :
        next.kind==='room' ? [hostedPavilion(stage,next.id,true)] :
        next.kind==='pet' ? [boutiquePet(stage,next.id)] :
        next.kind==='vehicle' ? [vehiclePreview(next)] :
        next.id==='vip-detail' ? [boutiquePerson(stage,next.id),boutiquePerson(stage,'vip-trailing')] : [boutiquePerson(stage,next.id,undefined,selectedEdition)];
      const results=await Promise.allSettled(builds);
      const models=results.filter(result=>result.status==='fulfilled').map(result=>result.value);
      const error=results.find(result=>result.status==='rejected');
      if(current!==revision || error){
        models.forEach(actor=>actor.dispose());
        if(error)throw error.reason;
        return;
      }
      actors.forEach(actor=>actor.dispose());
      actors=models; item=next; comparing=Boolean(editions); walking=false; closeView=false;viewBlend=0;
      key.shadow.normalBias=next.kind==='pet'?.0018:.012;
      key.shadow.bias=next.kind==='pet'?-.00004:-.00025;
      angle=next.kind==='pet'?.38:next.kind==='room'?.5:.14;clock=0;
      disc.scale.setScalar(next.kind==='room'?1.6:next.kind==='pet'?(next.length??.63)*.59:1);
      disc.material.color.set(next.kind==='pet'?'#42534e':'#534a40');
      for(const [index,actor] of actors.entries()){
        scene.add(actor.group);actor.alignPreview?.();
        actor.group.rotation.y=next.kind==='pet'?Math.PI:comparing?0:index===0?-.20:.27;
        actor.group.position.x=!comparing&&actors.length>1?(index===0?-.43:.43):0;
      }
    },
    walk(on){walking=on;},
    view(view){
      const front=item?.kind==='pet'?.38:.14;
      angle=view==='back'?front+Math.PI:view==='side'?Math.PI/2:view==='detail'?.06:front;
      closeView=view==='detail';
    },
    react(){actors[0]?.react?.();},
  };
}
