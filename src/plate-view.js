import {portion} from './wura-food.js';
import * as THREE from 'three';

const locations = {
  'rice-1': [-.28, -.06], 'rice-2': [-.01, .51],
  egg: [.46, .28], spaghetti: [.50, -.45], gari: [-.55, -.65],
  wele: [-.66, .53], plantain: [.37, .72], shito: [.56, -.05],
};

const material = (color, roughness = .75) => new THREE.MeshStandardMaterial({ color, roughness });

export function createPlateView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1.6,1.6,1.6,-1.6,.03,20);
  camera.position.set(0,4.38,1.19);
  camera.lookAt(0,.085,0);
  const light = new THREE.DirectionalLight(0xffe7ca, 3.3);
  light.position.set(-2.6,4.5,2.2);
  light.castShadow = true;
  light.shadow.mapSize.set(1024,1024);
  light.shadow.camera.left=-1.6; light.shadow.camera.right=1.6;
  light.shadow.camera.top=1.6; light.shadow.camera.bottom=-1.6;
  light.shadow.bias=-.00025; light.shadow.normalBias=.015;
  scene.add(light, new THREE.HemisphereLight(0xe5f1fa,0x877357,1.34));
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(7,7), new THREE.ShadowMaterial({ color: 0x10231d, opacity: .45 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -.083;
  shadow.receiveShadow = true;
  scene.add(shadow);

  const profile = [[0,-.043],[.89,-.043],[.99,-.036],[1.1,-.001],[1.22,.042],[1.26,.091],[1.26,.113],
    [1.23,.121],[1.16,.093],[1.03,.045],[.95,.027],[0,.022]].map(([x,y])=>new THREE.Vector2(x,y));
  const porcelain = new THREE.Mesh(new THREE.LatheGeometry(profile,90), material(0xf0deb4,.35));
  porcelain.castShadow = porcelain.receiveShadow = true;
  scene.add(porcelain);
  for (const [radius,thickness,y] of [[1.216,.017,.118],[1.168,.008,.103]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius,thickness,10,95), material(0xad1a2b,.38));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    scene.add(ring);
  }

  const spoon = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0xa7adb1, metalness: .38, roughness: .27 });
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI*2, Math.PI/2, Math.PI/2), steel);
  steel.side = THREE.DoubleSide;
  bowl.scale.set(.15,.065,.21);
  const handle = new THREE.Mesh(new THREE.CapsuleGeometry(.022,.77,4,12), steel);
  handle.rotation.x = Math.PI/2 + .24;
  handle.position.set(0,.071,.54);
  spoon.add(bowl, handle);
  spoon.rotation.y = .92;
  spoon.visible = false;
  scene.add(spoon);
  let spoonStart = 0;
  const thumbnails = new Map();
  const items = new Map();
  const quiet = matchMedia('(prefers-reduced-motion: reduce)');
  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0,1,0),-.045);
  const intersection = new THREE.Vector3();
  let scheduled = 0;
  let dirty = true;
  let visible = true;

  function fit() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const span = 1.36;
    const ratio = w/h;
    camera.left = -span * Math.max(1,ratio);
    camera.right = span * Math.max(1,ratio);
    camera.top = span / Math.min(1,ratio);
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    renderer.setSize(w,h,false);
    dirty = true;
    schedule();
  }

  function render(time) {
    scheduled = 0;
    if (!visible) return;
    let moving = false;
    for (const item of items.values()) {
      if (!item.group.visible || !item.started) continue;
      const t = Math.min(1,(time-item.started)/410);
      const drop = t < .66 ? 1-(t/.66)**2 : Math.max(0, .12*Math.sin((t-.66)/.34*Math.PI));
      item.group.position.y = .040 + .40*drop;
      item.group.rotation.y = item.angle + (1-t)*.52;
      if (t === 1) item.started = 0;
      else moving = true;
    }
    if (spoonStart) {
      const t = Math.min(1, (time - spoonStart) / 570);
      spoon.visible = t < 1;
      spoon.position.y = .18 + Math.abs(t - .47) * 1.15;
      spoon.rotation.z = Math.sin(t * Math.PI) * .83;
      if (t === 1) spoonStart = 0;
      else moving = true;
    }
    if (dirty || moving) renderer.render(scene,camera);
    dirty = moving;
    if (moving) schedule();
  }

  function schedule() {
    if (visible && !scheduled) scheduled = requestAnimationFrame(render);
  }
  new ResizeObserver(fit).observe(canvas);

  return {
    show(parent) {
      parent.append(canvas);
      visible = true;
      fit();
    },
    hide() {
      visible = false;
      spoonStart = 0;
      spoon.visible = false;
      for (const item of items.values()) item.started = 0;
    },
    thumbnail(id,field) {
      if (thumbnails.has(id)) return thumbnails.get(id);
      const preview = new THREE.Scene();
      const group = portion(id,true,()=>{
        // The initial thumbnail may precede its photo textures. Render a
        // copy once they decode without moving the live plate or utensils.
        const copy=group.clone();
        copy.visible=true;copy.position.set(0,0,0);copy.rotation.set(0,0,0);
        preview.add(copy);
        renderer.setSize(104,104,false);renderer.render(preview,lens);
        const image=canvas.toDataURL();
        thumbnails.set(id,image);
        if(field?.isConnected)field.src=image;
        preview.remove(copy);fit();
      });
      preview.add(group, new THREE.HemisphereLight(0xfff1db,0x7b6651,1.8));
      const key = new THREE.DirectionalLight(0xffe4ba,3);
      key.position.set(-1,2,1);
      preview.add(key);
      const size = new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3());
      const span = Math.max(size.x,size.z) * .57;
      const lens = new THREE.OrthographicCamera(-span,span,span,-span,.01,10);
      lens.position.set(.12,1.6,1.1);
      lens.lookAt(0,.06,0);
      renderer.setSize(104,104,false);
      renderer.render(preview,lens);
      const url = canvas.toDataURL();
      thumbnails.set(id,url);
      // Reuse the same geometry and materials when the food is plated.
      scene.add(group);
      group.visible = false;
      items.set(id,{group, started:0, angle:0});
      fit();
      return url;
    },
    positionAt(x,y) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      ray.setFromCamera({x:(x-rect.left)/rect.width*2-1,y:1-(y-rect.top)/rect.height*2},camera);
      if (!ray.ray.intersectPlane(plane,intersection) || Math.hypot(intersection.x,intersection.z) > 1.17) return null;
      const factor = Math.min(1,.83/Math.max(.01,Math.hypot(intersection.x,intersection.z)));
      return [intersection.x*factor,intersection.z*factor];
    },
    set(ids, placements, animatedId) {
      for (const [id,item] of items) item.group.visible = ids.includes(id);
      for (const id of ids) {
        if (!items.has(id)) {
          const group = portion(id,true,()=>{dirty=true;schedule();});
          items.set(id,{group,started:0,angle:(items.size*.57)%1.5});
          scene.add(group);
        }
        const item = items.get(id);
        const desired = placements.get(id) ?? locations[id.startsWith('shito') ? 'shito' : id];
        const limit = id.startsWith('rice') ? .60 : .86;
        const scale = Math.min(1,limit/Math.max(.01,Math.hypot(...desired)));
        const point = desired.map(v=>v*scale);
        item.group.visible = true;
        item.group.position.set(point[0],.040,point[1]);
        item.group.rotation.y = item.angle;
        if (id === animatedId && !quiet.matches) {
          item.started = performance.now();
          spoonStart = item.started;
          spoon.position.set(point[0],.65,point[1]);
          item.group.position.y = .44;
        }
      }
      dirty = true;
      schedule();
    },
  };
}
