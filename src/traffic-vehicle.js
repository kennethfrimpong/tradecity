import * as THREE from 'three';
import { arm } from './character-poses.js';
import { actor } from './visit-people.js';

export function registration(text, commercial = false) {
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
  ctx.fillText('GH', 233, 20);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function taxiPaint(mesh) {
  const material = mesh.material.clone();
  const toBody = mesh.matrixWorld.clone();
  material.onBeforeCompile = shader => {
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
  };
  mesh.material = material;
}

export function roadCar(model, { length, color, number, taxi = false }) {
  const root = new THREE.Group();
  const bounds = new THREE.Box3().setFromObject(model);
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  const scale = length / size.z;
  const plate = registration(number, taxi);
  plate.flipY = false;
  const tails = new Set(), heads = new Set();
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

  function lights(braking, night) {
    for (const lamp of tails) lamp.emissiveIntensity = braking ? 1.5 : night ? .55 : .14;
    for (const lamp of heads) lamp.emissiveIntensity = night ? 1.5 : .05;
  }

  return { group: root, wheels, lights, length, w: size.x * scale, height: size.y * scale, ...doorMotion };
}

export async function seatDriver(car, look) {
  const wheel = car.group.getObjectByName('Steering_Wheel');
  if (!wheel) return;
  const driver = await actor(car.group, look, 'Idle', { rides: true });
  driver.contact.visible = false;
  driver.group.scale.setScalar(.92);
  driver.group.rotation.y = Math.PI;
  driver.animate(1 / 60, 0, 0, 1);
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
