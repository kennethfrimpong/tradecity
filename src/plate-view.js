import * as THREE from 'three';

const locations = {
  'rice-1': [-.28, -.06], 'rice-2': [-.01, .51],
  egg: [.46, .28], spaghetti: [.50, -.45], gari: [-.55, -.65],
  wele: [-.66, .53], plantain: [.37, .72], shito: [.56, -.05],
};

const material = (color, roughness = .75) => new THREE.MeshStandardMaterial({ color, roughness });

function randomStream(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const unitSphere = new THREE.SphereGeometry(1, 10, 7);

const grainShape = new THREE.SphereGeometry(1,7,4);

function scatter(group, size, colors, sample) {
  const grains = new THREE.InstancedMesh(grainShape, material(0xffffff), size);
  const transform = new THREE.Object3D();
  const tint = new THREE.Color();
  for (let i = 0; i < size; i++) {
    const { x, y, z, sx, sy, sz, angle, color } = sample(i);
    transform.position.set(x, y, z);
    transform.rotation.set(angle * .38, angle, angle * .17);
    transform.scale.set(sx, sy, sz);
    transform.updateMatrix();
    grains.setMatrixAt(i, transform.matrix);
    grains.setColorAt(i, tint.set(colors[color % colors.length]));
  }
  grains.castShadow = true;
  grains.receiveShadow = true;
  group.add(grains);
}

function ball(group, color, position, scale, roughness = .7) {
  const piece = new THREE.Mesh(unitSphere, material(color, roughness));
  piece.position.set(...position);
  piece.scale.set(...scale);
  piece.castShadow = true;
  piece.receiveShadow = true;
  group.add(piece);
  return piece;
}

export function food(id) {
  const group = new THREE.Group();
  const r = randomStream(id.split('').reduce((seed, val) => seed * 3 + val.charCodeAt(0), 173));
  const footprint = radius => {
    const angle = r() * Math.PI * 2;
    const length = Math.sqrt(r());
    return { x: Math.cos(angle) * radius * length, z: Math.sin(angle) * radius * length, length };
  };
  if (id.startsWith('rice')) {
    const size = id === 'rice-2' ? 1.16 : 1.43;
    ball(group, 0x82523c, [0,.033,0], [.34 * size,.093,.34 * size]);
    scatter(group, 1530, [0x9a5942, 0xb57c62, 0xb08668, 0x8b4534, 0xc49b79, 0x714437], i => {
      const { x,z,length } = footprint(.38 * size);
      return { x,z,y:.029 + .16 * (1 - length ** 2) + r() * .04,
        sx:.021+r()*.010,sy:.010+r()*.004,sz:.010+r()*.006,angle:r()*6.28,color:i };
    });
    scatter(group, 53, [0x462922, 0x664036, 0x88523c, 0xb99777], i => {
      const { x,z,length } = footprint(.36 * size);
      return { x,z,y:.041+.17*(1-length**2)+r()*.036,sx:.028,sy:.019,sz:.020,angle:r()*6.28,color:i };
    });
  } else if (id === 'vegetables') {
    scatter(group,115,[0x4c7923,0xbacf58,0xd74529,0xf8932a,0x8aab39],i=>{
      const {x,z,length}=footprint(.197);
      return {x,z,y:.04+.102*(1-length)+.05*r(),sx:.051,sy:.009,sz:.024,angle:6.28*r(),color:i};
    });
  } else if (id === 'sausage') {
    for(let i=0;i<5;i++){
      const piece=new THREE.Mesh(new THREE.CylinderGeometry(.076,.076,.072,20),material(0xa04426,.34));
      piece.position.set((i-2)*.077,.071,-.016*i);piece.rotation.z=-.78;group.add(piece);
      const cut=new THREE.Mesh(new THREE.CircleGeometry(.066,20),material(0xe09269));
      cut.position.y=.037;cut.rotation.x=-Math.PI/2;piece.add(cut);
    }
  } else if (id === 'egg') {
    group.scale.setScalar(1.39);
    for (const [x,z,angle] of [[-.116,.071,.4],[.11,-.057,-.3]]) {
      const piece = new THREE.Group();
      piece.position.set(x, 0, z);
      piece.rotation.y = angle;
      const white = new THREE.Mesh(
        new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
        material(0xf7ebcd, .45),
      );
      white.scale.set(.105,.101,.162);
      white.position.y = .106;
      white.castShadow = true;
      piece.add(white);
      const cut = new THREE.Mesh(new THREE.CircleGeometry(1, 28), material(0xfff6e1, .55));
      cut.rotation.x = -Math.PI / 2;
      cut.scale.set(.105,.162,1);
      cut.position.y = .107;
      piece.add(cut);
      ball(piece, 0xf4a022, [.009,.111,.032], [.062,.017,.069], .69);
      group.add(piece);
    }
  } else if (id === 'spaghetti') {
    group.scale.setScalar(1.27);
    const colors = [0xcf7f36,0xf3bd69,0xe7a552,0xf3c374,0xdd8f45].map(color=>material(color,.43));
    const loc = new THREE.Vector3();
    for (let i = 0; i < 26; i++) {
      const points = [];
      const phase = i * 1.47;
      for (let j = 0; j <= 15; j++) {
        const t = j / 15;
        const sweep = t * (4.9 + i % 5 * .49) + phase;
        const d = .07 + .14 * Math.sin(t * 3 + i * .8) ** 2;
        loc.set(Math.cos(sweep) * d, .024 + .078 * Math.sin(t * Math.PI) + i%6*.009, Math.sin(sweep) * d * .86);
        points.push(loc.clone());
      }
      const noodle = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 22, .009, 5, false), colors[i%5]);
      noodle.castShadow = true;
      group.add(noodle);
    }
  } else if (id === 'gari') {
    ball(group, 0xccad68, [0,.042,0],[.178,.074,.154]);
    scatter(group, 240, [0xe7c780,0xd2ad67,0xf0d899,0xc5a463], i => {
      const { x,z,length } = footprint(.194);
      const size = .007+r()*.008;
      return { x,z,y:.03+.091*(1-length**2)+r()*.023,sx:size*1.43,sy:size*.60,sz:size,angle:r()*6,color:i };
    });
  } else if (id === 'plantain') {
    group.scale.setScalar(1.52);
    for (let i = 0; i < 4; i++) {
      const piece = new THREE.Group();
      piece.position.set((i-1.5)*.083, i*.011+.012, -.077+Math.sin(i*.8)*.108);
      piece.rotation.y = -.58+i*.28;
      ball(piece, 0xa65322, [0,.030,0],[.075,.027,.138],.54);
      ball(piece, i%2 ? 0xf1a637 : 0xdb8829, [0,.039,0],[.064,.023,.126],.58);
      scatter(piece, 30, [0xa55b29,0xc6772a,0x8c4922,0xe19938], j => {
        const {x,z,length}=footprint(.06);
        return {x,z:z*1.89,y:.057+.006*(1-length),sx:.005,sy:.0017,sz:.006,angle:r()*6,color:j};
      });
      group.add(piece);
    }
  } else if (id === 'wele') {
    group.scale.setScalar(1.26);
    const color = material(0x83502d, .57);
    const edge = material(0xb27440, .52);
    for (let i = 0; i < 9; i++) {
      const angle = i * 2.39;
      const radius = .05 + i*.014;
      const mesh = new THREE.Mesh(new THREE.TorusGeometry(.057+i%3*.008,.020,6,11,Math.PI*1.65), i%3 ? color : edge);
      mesh.position.set(Math.cos(angle)*radius,.06+i%3*.032,Math.sin(angle)*radius);
      mesh.rotation.set(-1.15+i*.21,angle,i*.34);
      mesh.castShadow = true;
      group.add(mesh);
    }
  } else {
    const hot = id === 'shito-hot';
    const colors = hot ? [0x542015,0x762f18,0x9e3c23,0xc06739] : [0x431f13,0x64371e,0x7c4a28,0xb47944];
    ball(group, colors[0], [0,.033,0],[hot?.154:.123,.063,hot?.135:.114],.32);
    scatter(group, hot ? 85 : 59, colors, i => {
      const {x,z,length}=footprint(hot?.150:.118);
      return {x,z,y:.029+.058*(1-length**2)+r()*.017,sx:.013,sy:.008,sz:.013,angle:r()*6,color:i};
    });
  }
  group.traverse(obj => { if (obj.isMesh) obj.receiveShadow = true; });
  return group;
}

export function disposeServing(group) {
  const materials=new Set();
  group.traverse(obj=>{
    if(!obj.isMesh)return;
    if(obj.isInstancedMesh)obj.dispose();
    if(obj.geometry!==unitSphere&&obj.geometry!==grainShape)obj.geometry.dispose();
    materials.add(obj.material);
  });
  for(const mat of materials)mat.dispose();
}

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
    thumbnail(id) {
      if (thumbnails.has(id)) return thumbnails.get(id);
      const preview = new THREE.Scene();
      const group = food(id);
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
          const group = food(id);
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
