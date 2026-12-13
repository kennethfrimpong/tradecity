import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { actor, playerAvatar } from './visit-people.js';
import { sculptCompanion } from './boutique-pet-sculpt.js';
import { dressBoutiquePet } from './boutique-pet-accessories.js';
import { addBoutiqueGarment, disposeBoutiqueGarment } from './boutique-garments.js';

const petPaths = {
  'miso-calico': new URL('./assets/boutique/miso.glb', import.meta.url).href,
  'lop-eared-rabbit':new URL('./assets/boutique/lop-eared-rabbit.glb',import.meta.url).href,
  'red-squirrel':new URL('./assets/boutique/red-squirrel.glb',import.meta.url).href,
  'guinea-pig':new URL('./assets/boutique/guinea-pig.glb',import.meta.url).href,
  'koko-beagle': new URL('./assets/boutique/koko.glb', import.meta.url).href,
};
const fetchModel = new Map();
const petGaits = {
  'koko-beagle': [1.18, 2.50, 3.6],
  'miso-calico': [.92, 2.13, 5.2],
  'lop-eared-rabbit': [.76, 1.77, 4.1],
  'red-squirrel': [.80, 1.89, 5.8],
  'guinea-pig': [.66, 1.49, 4.6],
};
const loader = new GLTFLoader();
const color = (hex, metalness = 0, roughness = .68) => new THREE.MeshStandardMaterial({ color: hex, metalness, roughness });
const sourceFor = id => {
  if (!fetchModel.has(id)) fetchModel.set(id, loader.loadAsync(petPaths[id]).then(source=>{
    // Clones share immutable geometry. Sculpt once, before cloning.
    source.scene.traverse(node=>{if(node.isSkinnedMesh)sculptCompanion(node,id);});
    return source;
  }).catch(error => { fetchModel.delete(id); throw error; }));
  return fetchModel.get(id);
};

import {cityCompanion,companionIds} from './companion-models.js';
export async function boutiquePet(scene, id) {
  if(companionIds.includes(id))return cityCompanion(scene,id);
  const source = await sourceFor(id);
  const group = clone(source.scene);
  const dog = id === 'koko-beagle';
  group.scale.setScalar(id==='miso-calico'?1.09:1);
  const finish=dressBoutiquePet(group,id);
  scene.add(group);
  const mixer = new THREE.AnimationMixer(group);
  const clips = new Map(source.animations.map(clip => [clip.name,mixer.clipAction(clip)]));
  const [walkPace,trotPace,restAfter] = petGaits[id];
  let active = clips.get('Idle')?.play(), waited = 0, elapsed=0, reacting=0, pace=0, trotting=false, walking=false;
  const reaction=clips.get(dog?'Bark':id==='miso-calico'?'Meow':'Sniff');
  reaction?.setLoop(THREE.LoopOnce,1);
  return {
    group, direction: 1,
    react() {
      if(!reaction)return;
      reacting=reaction.getClip().duration;
      reaction.reset().play();
      if(active&&active!==reaction)active.crossFadeTo(reaction,.17,false);
      active=reaction;
    },
    animate(dt, speed, show = false) {
      elapsed+=dt;finish.tick(elapsed,speed);
      if(reacting>0){reacting-=dt;mixer.update(dt);return;}
      pace = THREE.MathUtils.damp(pace, speed, 12, dt);
      walking = pace > (walking ? .10 : .19);
      trotting = walking && pace > trotPace * (trotting ? .71 : .83);
      waited = walking ? 0 : waited + dt;
      const next = clips.get(trotting ? 'Trot' : walking ? 'Walk' : waited > (show ? 7 : restAfter) ? 'Sit' : 'Idle') ?? clips.get('Idle');
      if (next && next !== active) { next.reset().play(); active?.crossFadeTo(next,.23,false); active = next; }
      if (walking && active) active.timeScale = THREE.MathUtils.clamp(pace / (trotting ? trotPace : walkPace), .58, 1.5);
      else if (active) active.timeScale = 1;
      mixer.update(dt);
    },
    dispose() {
      mixer.stopAllAction(); mixer.uncacheRoot(group); group.removeFromParent();
      finish.dispose();
      group.traverse(node=>{if(node.isSkinnedMesh)node.skeleton.dispose();});
    },
  };
}

export async function boutiquePerson(scene, id, model, edition, following = false) {
  const character = model ?? ({'kaba-coral':'customer','fugu-indigo':'neighbor','kente-occasion':'neighbor','linen-court':'browser',
    'street-assistant':'neighbor','venue-bouncer':'browser','vip-detail':'neighbor','vip-trailing':'ama','ankara-dashiki':'visitor','accra-kente-drape':'neighbor','mens-kente-wrapper':'neighbor'})[id];
  const avatar = following
    ? await actor(scene, character, 'Idle', { relaxedStanding:true, gait:id === 'vip-trailing' ? 'stroll' : 'balanced' })
    : await playerAvatar(scene, character);
  try { await addBoutiqueGarment(avatar,id,edition); }
  catch(error) { avatar.dispose(); throw error; }
  const dispose = avatar.dispose;
  avatar.dispose = () => { disposeBoutiqueGarment(avatar); dispose(); };
  return { ...avatar, direction: -1 };
}

function materialObject(group, mat, geo, x, y, z) {
  const object = new THREE.Mesh(geo,mat);
  object.position.set(x,y,z); object.castShadow=true; object.receiveShadow=true;
  group.add(object); return object;
}

export function hostedPavilion(scene, theme, miniature = false) {
  if (!['garden-reception','palm-after-dark'].includes(theme)) return null;
  const dusk = theme === 'palm-after-dark';
  const group = new THREE.Group();
  const oak=color(dusk ? '#483043' : '#846a4a'), canopy=color(dusk ? '#6c355b' : '#ded0ad');
  canopy.side=THREE.DoubleSide;
  const trim=color(dusk?'#b38b73':'#567461', .26);
  const lantern=new THREE.MeshStandardMaterial({color:'#fbe2af',emissive:'#d98c3e',emissiveIntensity:.65,roughness:.39});
  const rug=color(dusk?'#4b283e':'#b4a889');
  const box = (x,y,z,w,h,d,mat) => materialObject(group,mat,new THREE.BoxGeometry(w,h,d),x,y,z);
  for (const x of [-1.5,1.5]) for (const z of [-1.18,1.18]) {
    box(x,1.11,z,.076,2.22,.075,oak);
    box(x,.068,z,.23,.14,.23,trim);
  }
  for (const x of [-1.5,1.5]) box(x,2.18,0,.077,.09,2.45,oak);
  for (const z of [-1.18,1.18]) box(0,2.18,z,3.13,.09,.077,oak);
  const fabric = new THREE.PlaneGeometry(3.22,2.6,24,14);
  fabric.rotateX(-Math.PI/2);
  const points=fabric.getAttribute('position');
  for (let i=0;i<points.count;i++) points.setY(i,.07*Math.cos(points.getZ(i)*2.1)+.025*Math.cos(points.getX(i)*10));
  fabric.computeVertexNormals();
  materialObject(group,canopy,fabric,0,2.22,0);
  for (let i=0;i<8;i++) {
    const x=(i-3.5)*.385, z=-1.15;
    box(x,2.05,z,.012,.15,.012,trim);
    materialObject(group,lantern,new THREE.SphereGeometry(.047,12,8),x,1.96,z);
  }
  box(0,.018,0,2.85,.022,2.24,rug);
  for(const x of [-.84,.84]) {
    box(x,.39,.65,.92,.055,.37,oak);
    for(const n of [-.34,.34])box(x+n,.20,.65,.05,.39,.32,trim);
  }
  for(const x of [-1.32,1.32]) {
    materialObject(group,trim,new THREE.CylinderGeometry(.18,.14,.28,16),x,.14,-.99);
    for (let n=0;n<8;n++){
      const a=n*2.4;
      const leaf=materialObject(group,canopy,new THREE.SphereGeometry(1,10,6),x+Math.cos(a)*.105,.37+(n%3)*.04,-.99+Math.sin(a)*.09);
      leaf.scale.set(.052,.14,.041);
      leaf.rotation.z=Math.cos(a)*.58;
    }
  }
  if (!miniature) {
    const canvas=Object.assign(document.createElement('canvas'),{width:768,height:160});
    const ctx=canvas.getContext('2d');
    ctx.fillStyle=dusk?'#572b48':'#315343';ctx.fillRect(0,0,768,160);
    ctx.fillStyle='#f8e9cf';ctx.font='700 49px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(dusk?'Palm Court After Dark':'Garden Reception',384,78);
    const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
    const sign=new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide});
    materialObject(group,sign,new THREE.PlaneGeometry(1.52,.29),0,1.68,-1.159);
    group.position.set(dusk?34.6:37.4,.03,dusk?57.9:77.2);
    group.rotation.y=dusk?Math.PI/2:Math.PI;
  }
  scene.add(group);
  return { group, animate() {}, dispose() {
    const materials=new Set();
    group.traverse(node=>{if(node.isMesh){node.geometry.dispose();materials.add(node.material);}});
    for(const mat of materials){mat.map?.dispose();mat.dispose();}
    group.removeFromParent();
  } };
}
