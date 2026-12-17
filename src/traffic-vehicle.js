import { crowdOutfit } from './resident-styles.js';
import { dressStreetPerson } from './street-wardrobe.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { arm } from './character-poses.js';
import { actor } from './visit-people.js';

export function registration(text, commercial = false, region = 'GH') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 68;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = commercial ? '#f2bb24' : '#eae8d8';
  ctx.fillRect(0, 0, 256, 68);
  ctx.strokeStyle = '#403b2b';
  ctx.lineWidth = 3;
  ctx.strokeRect(3, 3, 250, 62);
  ctx.font = 'bold 43px Arial';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#282a27';
  ctx.fillText(text, 124, 49);
  ctx.font = 'bold 15px Arial';
  ctx.fillText(region, 233, 20);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

// The car models arrive as ~95 parts with ~60 materials: separate ones for bolts, springs,
// seals and so on. Plain parts (no texture, not see-through, not paint, not a lamp) are merged
// into three shared finishes (matte, gloss, metal), each part keeping its own colour as a vertex
// colour. Everything else merges only with parts that look identical. `keep` parts (lamps that
// change brightness, the steering wheel other code looks up) stay as they are.
const finishes = {
  matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, metalness: .05 }),
  gloss: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .14, metalness: .2 }),
  metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .4, metalness: .9 }),
};
function looks(material) {
  const m = material;
  return [m.type, m.color?.getHex(), m.emissive?.getHex(), m.emissiveIntensity, m.roughness, m.metalness,
    m.transparent, m.opacity, m.side, m.alphaTest, m.depthWrite, m.map?.uuid, m.normalMap?.uuid, m.roughnessMap?.uuid,
    m.metalnessMap?.uuid, m.emissiveMap?.uuid, m.aoMap?.uuid, m.alphaMap?.uuid].join('|');
}
function finishFor(m) {
  const plain = m.isMeshStandardMaterial && !m.map && !m.normalMap && !m.roughnessMap && !m.metalnessMap && !m.alphaMap
    && !m.transparent && m.side === THREE.FrontSide && !m.emissive?.getHex() && !/^Paint_/.test(m.name);
  return plain ? (m.metalness >= .5 ? 'metal' : m.roughness < .3 ? 'gloss' : 'matte') : null;
}
// The models store compressed (quantized, sometimes interleaved) vertex data; merged parts get
// plain floats so moving them into the car's space can't clip them.
function floats(attribute, size, count = attribute.count) {
  const array = new Float32Array(count * size);
  if (attribute) for (let i = 0; i < count; i++) for (let k = 0; k < size; k++) array[i * size + k] = attribute.getComponent(i, k);
  return new THREE.BufferAttribute(array, size);
}
function mergeParts(container, keep, skip = new Set()) {
  container.updateMatrixWorld(true);
  const toLocal = container.matrixWorld.clone().invert();
  const sets = new Map();
  const walk = node => {
    if (skip.has(node)) return;
    if (node.isMesh && !node.isSkinnedMesh && node.visible && !keep(node) && !node.material.onBeforeCompile?.patched) {
      const finish = finishFor(node.material);
      const key = (finish ?? looks(node.material)) + (node.castShadow ? ':cast' : '');
      if (!sets.has(key)) sets.set(key, { material: finish ? finishes[finish] : node.material, tint: Boolean(finish), castShadow: node.castShadow, parts: [] });
      sets.get(key).parts.push(node);
    }
    for (const child of node.children) walk(child);
  };
  walk(container);
  for (const { material, tint, castShadow, parts } of sets.values()) {
    if (parts.length < 2 && !tint) continue;
    const geometries = parts.map(mesh => {
      const source = mesh.geometry, count = source.attributes.position.count;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', floats(source.attributes.position, 3));
      geometry.setAttribute('normal', floats(source.attributes.normal, 3, count));
      geometry.setAttribute('uv', floats(source.attributes.uv, 2, count));
      if (tint) {
        const { r, g, b } = mesh.material.color, colors = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      }
      const index = source.index ? Array.from(source.index.array) : [...Array(count).keys()];
      const transform = toLocal.clone().multiply(mesh.matrixWorld);
      // Mirrored parts (negative scale) would turn inside out once baked, so flip their winding.
      if (transform.determinant() < 0) for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
      geometry.setIndex(index);
      return geometry.applyMatrix4(transform);
    });
    const merged = new THREE.Mesh(mergeGeometries(geometries), material);
    merged.castShadow = castShadow;
    merged.receiveShadow = true;
    container.add(merged);
    for (const mesh of parts) {
      // A merged part may still carry children that were not merged (a lamp, the steering wheel).
      if (mesh.children.length) {
        const stand = new THREE.Object3D();
        stand.name = mesh.name;
        stand.matrix.copy(mesh.matrix);
        stand.matrix.decompose(stand.position, stand.quaternion, stand.scale);
        mesh.parent.add(stand);
        for (const child of [...mesh.children]) stand.add(child);
      }
      mesh.removeFromParent();
    }
    geometries.forEach(geometry => geometry.dispose());
  }
}

function taxiPaint(mesh) {
  const material = mesh.material.clone();
  const toBody = mesh.matrixWorld.clone();
  material.onBeforeCompile = Object.assign(shader => {
    shader.uniforms.paintToBody = { value: toBody };
    shader.uniforms.wingColor = { value: new THREE.Color(0xe58f2c) };
    shader.vertexShader = 'varying vec3 paintPosition; uniform mat4 paintToBody;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n paintPosition = (paintToBody * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = 'varying vec3 paintPosition; uniform vec3 wingColor;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float leading = smoothstep(0.81, 0.84, paintPosition.z + (paintPosition.y - 0.68) * 0.25);
      float trailing = 1.0 - smoothstep(-0.99, -0.96, paintPosition.z);
      float shoulder = smoothstep(0.53, 0.68, abs(paintPosition.x)) * (1.0 - smoothstep(0.97, 1.02, paintPosition.y));
      diffuseColor.rgb = mix(diffuseColor.rgb, wingColor, max(leading, trailing) * shoulder);`);
  }, { patched: true });
  mesh.material = material;
}

export function roadCar(model, { length, color, number, taxi = false, plateRegion }) {
  const root = new THREE.Group();
  const bounds = new THREE.Box3().setFromObject(model);
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  const scale = length / size.z;
  let plate = registration(number, taxi, plateRegion);
  plate.flipY = false;
  const tails = new Set(), heads = new Set(), plates = new Set();
  const axleNodes = [];
  model.updateMatrixWorld(true);
  model.traverse(mesh => {
    if (/^Wheel_(FL|FR|RL|RR|(?:Front|Rear)_[LR])$/.test(mesh.name)) axleNodes.push(mesh);
    if (!mesh.isMesh) return;
    const name = mesh.material.name;
    if (/^Paint_/.test(name)) {
      if (taxi) taxiPaint(mesh);
      if (name !== 'Paint_Black') mesh.material.color.set(color);
      mesh.material.roughness = .50;
      mesh.material.metalness = .26;
    } else if (taxi && ['Wiper','Mirror','Mirror_Case'].includes(name)) {
      mesh.visible = false;
    } else if (name === 'Plate') {
      mesh.material.map = plate;
      mesh.material.color.set(0xffffff);
      plates.add(mesh.material);
    } else if (name === 'LED_Red' || (taxi && name === 'Lamp_Red')) {
      mesh.material.emissive.set(0xff2412);
      tails.add(mesh.material);
    } else if (name === 'LED' || name === 'Projector') {
      mesh.material.emissive.set(0xfff1d1);
      heads.add(mesh.material);
    }
    mesh.castShadow = /^(Paint_|Glass|Tyre|Tread)/.test(name);
    mesh.receiveShadow = true;
  });

  const wheels = axleNodes.map(node => {
    const pivot = new THREE.Group();
    const radius = new THREE.Box3().setFromObject(node).getSize(new THREE.Vector3()).y * scale / 2;
    pivot.position.copy(node.getWorldPosition(new THREE.Vector3()));
    model.add(pivot);
    pivot.attach(node);
    return { pivot, radius };
  });

  model.scale.setScalar(scale);
  model.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
  root.add(model);
  let doorMotion;
  if (taxi) {
    root.updateMatrixWorld(true);
    const door=model.getObjectByName('Door_Rear_R');
    const opening=new THREE.Box3().setFromObject(door);
    const hinge=new THREE.Group();
    hinge.position.set((opening.min.x+opening.max.x)/2,opening.min.y,opening.max.z-.024);
    root.add(hinge);hinge.attach(door);
    const berth=(opening.min.z+opening.max.z)/2;
    doorMotion={opening:0,boardingZ:berth,setDoor(amount){hinge.rotation.y=amount*1.13;}};
    const housing=new THREE.MeshStandardMaterial({color:0x303332,roughness:.57});
    const mirrorFace=new THREE.MeshStandardMaterial({color:0xaab9b9,metalness:.68,roughness:.22});
    for(const side of [-1,1]){
      const base=new THREE.Mesh(new THREE.BoxGeometry(.19,.034,.042),housing);
      base.position.set(side*.849*scale,1.024*scale,.663*scale);
      const mirror=new THREE.Mesh(new THREE.SphereGeometry(1,12,9),housing);
      mirror.scale.set(.088*scale,.062*scale,.061*scale);
      mirror.position.set(side*.940*scale,1.050*scale,.655*scale);
      const glass=new THREE.Mesh(new THREE.BoxGeometry(.122*scale,.076*scale,.010),mirrorFace);
      glass.position.copy(mirror.position);glass.position.z-=.052*scale;
      root.add(base,mirror,glass);
    }
    const probe = new THREE.Raycaster(new THREE.Vector3(0, 3, -.20), new THREE.Vector3(0,-1,0));
    const roof = probe.intersectObject(model, true).find(hit => /^Paint_/.test(hit.object.material.name));
    const material = new THREE.MeshStandardMaterial({ color: 0xffcf53, roughness: .54 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(.36, .065, .18), material);
    base.position.set(0, (roof?.point.y ?? size.y * scale - .09) + .032, -.20);
    root.add(base);
    const sign = registration('TAXI', true);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(.32, .075), new THREE.MeshStandardMaterial({ map: sign, roughness: .7 }));
    front.position.set(0, base.position.y + .025, -.105);
    const back = front.clone();
    back.position.z = -.295;
    back.rotation.y = Math.PI;
    root.add(front, back);
  }

  const lamps = new Set([...tails, ...heads]);
  const keep = mesh => lamps.has(mesh.material) || mesh.name === 'Steering_Wheel';
  for (const { pivot } of wheels) mergeParts(pivot, keep);
  mergeParts(model, keep, new Set(wheels.map(wheel => wheel.pivot)));

  // Clone the assembled civilian model before seating a driver. Wheel transforms,
  // paint, plates and lighting are independent. All geometry stays shared.
  function copyCar(color,number) {
    const group=root.clone(true), clones=new Map(), nodes=[];
    root.traverse(o=>nodes.push(o));
    let index=0;
    const nextPlate=registration(number,false,plateRegion);
    nextPlate.flipY=false;
    const rear=[],front=[];
    group.traverse(o=>{
      const source=nodes[index++];
      clones.set(source,o);
      if(!o.isMesh)return;
      const m=o.material;
      if(plates.has(m)){
        o.material=m.clone();
        o.material.map=nextPlate;
      }else if(lamps.has(m)){
        o.material=m.clone();
        (tails.has(m)?rear:front).push(o.material);
      }else if(/^Paint_/.test(m.name)&&m.name!=='Paint_Black'){
        o.material=m.clone();
        o.material.color.set(color);
      }
    });
    return {group,length,w:size.x*scale,height:size.y*scale,
      wheels:wheels.map(({pivot,radius})=>({pivot:clones.get(pivot),radius})),
      lights:(braking,night)=>lightCar(rear,front,braking,night)};
  }

  function lightCar(tails,heads,braking,night) {
    for (const lamp of tails) lamp.emissiveIntensity = braking ? 1.5 : night ? .55 : .14;
    for (const lamp of heads) lamp.emissiveIntensity = night ? 1.5 : .05;
  }

  function setPlate(next) {
    plate.dispose();
    plate = registration(next, taxi, plateRegion);
    plate.flipY = false;
    for (const material of plates) material.map = plate;
  }
  return { group: root, wheels, lights:(braking,night)=>lightCar(tails,heads,braking,night), copyCar, setPlate, length, w: size.x * scale, height: size.y * scale, ...doorMotion };
}

export async function seatDriver(car, look, slot=0) {
  const wheel = car.group.getObjectByName('Steering_Wheel');
  if (!wheel) return;
  const driver = await actor(car.group, look, 'Idle', { rides: true });
  dressStreetPerson(driver,crowdOutfit(slot));
  driver.contact.visible = false;
  driver.group.scale.setScalar(.92);
  driver.group.rotation.y = Math.PI;
  // Traffic drivers are posed once. Let the seat blend finish before measuring the rig.
  driver.animate(1, 0, 0, 1, 0, false, 10);
  const center = wheel.getWorldPosition(new THREE.Vector3());
  const hips = driver.body.getObjectByName('Hips').getWorldPosition(new THREE.Vector3());
  const head = driver.body.getObjectByName('Head').getWorldPosition(new THREE.Vector3());
  const compact=car.boardingZ!=null;
  driver.group.position.set(center.x - hips.x, Math.min(center.y - (compact?.27:.18) - hips.y, car.height - .16 - head.y), center.z - (compact?.55:.36) - hips.z);
  for (const [side, sign] of [['Left', 1], ['Right', -1]]) {
    arm(driver, side)(center.clone().add(new THREE.Vector3(sign * .107, .018, -.018)), .83);
  }
  driver.body.traverse(mesh => { if (mesh.isMesh) mesh.castShadow = false; });
}
