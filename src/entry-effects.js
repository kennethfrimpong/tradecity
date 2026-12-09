import * as THREE from 'three';

const twoPi = 2 * Math.PI;
const easeOut = t => 1 - (1 - t) ** 3;
const fade = (t, start = .5) => 1 - THREE.MathUtils.smoothstep(t,start,1);
const glow = color => new THREE.MeshBasicMaterial({color,transparent:true,depthWrite:false,toneMapped:false});

function ring(group,color,width = .06) {
  const geometry = new THREE.RingGeometry(1-width,1,56).rotateX(-Math.PI/2);
  const mesh = new THREE.Mesh(geometry,glow(color));
  group.add(mesh);
  return (radius,opacity) => {
    mesh.scale.setScalar(radius);
    mesh.material.opacity = opacity;
  };
}

function streetStamp(group) {
  const outer = ring(group,0x4ce5d5);
  const inner = ring(group,0xffdd86,.095);
  const marks = new THREE.RingGeometry(.87,1,4,1,0,.14).rotateX(-Math.PI/2);
  const gold = glow(0xffdd86);
  for (let i = 0; i < 12; i++) {
    const mark = new THREE.Mesh(marks,gold);
    mark.rotation.y = i * twoPi / 12;
    group.add(mark);
    mark.position.y = .012;
  }
  return t => {
    const size = .42 + 1.62 * easeOut(t);
    outer(size,fade(t,.3) * .84);
    inner(.3 + 1.07 * easeOut(t),fade(t,.23) * .88);
    gold.opacity = Math.sin(Math.PI*t) * .83;
    for (const mark of group.children.slice(2)) mark.scale.setScalar(size * .91);
  };
}

function lanternRise(group) {
  const halo = ring(group,0xffbd5a,.095);
  const diamond = new THREE.OctahedronGeometry(1,0);
  const colors = [0xffb34e,0xffdd87,0xfff2b8].map(glow);
  const lights = Array.from({length:24},(_,i) => {
    const mesh = new THREE.Mesh(diamond,colors[i % colors.length]);
    group.add(mesh);
    return {mesh,angle:i * 2.39996,size:.026 + (i % 5) * .008,delay:(i % 7)*.035};
  });
  return t => {
    halo(.42 + easeOut(t)*.92,Math.sin(Math.PI*t)*.58);
    for (const material of colors) material.opacity = fade(t,.61) * .94;
    for (const {mesh,angle,size,delay} of lights) {
      const age = Math.max(0,(t-delay)/(1-delay));
      const direction = angle + age * 1.45;
      const distance = .36 + .62 * Math.sin(age*2.25) + size*4;
      mesh.position.set(Math.cos(direction)*distance, .05 + age*(1.7+size*10), Math.sin(direction)*distance);
      mesh.rotation.set(age*5,angle,age*3);
      mesh.scale.setScalar(size * Math.min(1,age*10) * fade(age,.69));
    }
  };
}

function ribbonSweep(group) {
  const segments = 28;
  const colors = [0x48dfef,0xf468ab,0xffd577];
  const ribbons = colors.map((color,i) => {
    const geometry = new THREE.BufferGeometry();
    const coordinates = new THREE.Float32BufferAttribute(new Float32Array((segments+1)*6),3).setUsage(THREE.DynamicDrawUsage);
    const indices=[];
    for (let s=0;s<segments;s++) { const p=s*2; indices.push(p,p+1,p+2,p+1,p+3,p+2); }
    geometry.setAttribute('position',coordinates);
    geometry.setIndex(indices);
    const material = glow(color);
    material.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(geometry,material);
    mesh.frustumCulled = false;
    group.add(mesh);
    return {coordinates,material,angle:i * twoPi / 3};
  });
  return t => {
    const travel = easeOut(t);
    for (const {coordinates,material,angle} of ribbons) {
      material.opacity = Math.min(1,t*8) * fade(t,.62) * .88;
      for (let s=0;s<=segments;s++) {
        const tail=s/segments, spin=angle + travel*5.7 - tail*2.3;
        const distance=.52 + .32*Math.sin(Math.PI*travel) + tail*.15;
        const height=.12 + travel*1.9 - tail*travel*.67;
        const width=(.018 + .085*(1-tail)) * Math.sin(Math.PI*(tail*.87+.1));
        coordinates.setXYZ(s*2,Math.cos(spin)*distance,height-width*2,Math.sin(spin)*distance);
        coordinates.setXYZ(s*2+1,Math.cos(spin)*(distance+width),height+width,Math.sin(spin)*(distance+width));
      }
      coordinates.needsUpdate = true;
    }
  };
}

function tideRings(group) {
  const ripples = [0x4edfdc, 0x87c9ff, 0xefffff].map(color => ring(group,color,.07));
  return t => ripples.forEach((ripple,i) => {
    const age = THREE.MathUtils.clamp(t * 1.55 - i * .26, 0, 1);
    ripple(.32 + 1.95 * easeOut(age), Math.sin(Math.PI * age) * .8);
  });
}

function petalFall(group) {
  const geometry = new THREE.PlaneGeometry(1,1).rotateZ(Math.PI/4);
  const colors = [0xff8f9b, 0xffbfa8, 0xffe7c0].map(color => {
    const material = glow(color);
    material.side = THREE.DoubleSide;
    return material;
  });
  const petals = Array.from({ length:21 }, (_,i) => {
    const mesh = new THREE.Mesh(geometry,colors[i % colors.length]);
    group.add(mesh);
    return { mesh, angle:i * 2.39996, delay:i % 6 * .055, spread:.65 + (i % 5) * .15 };
  });
  return t => {
    for (const material of colors) material.opacity = fade(t,.69) * .88;
    for (const {mesh,angle,delay,spread} of petals) {
      const age = Math.max(0,(t-delay)/(1-delay));
      const turn = angle + age * 1.15, distance = spread * (.72 + age * .55);
      mesh.position.set(Math.cos(turn)*distance, 2.4 - age * 2.3, Math.sin(turn)*distance);
      mesh.rotation.set(age * 5 + angle,angle - age * 4,age * 3);
      mesh.scale.setScalar(.08 * Math.min(1,age * 13) * fade(age,.8));
    }
  };
}

function sunburst(group) {
  const geometry = new THREE.BoxGeometry(.035,1,.035);
  const colors = [0xffb253,0xffee9a].map(glow);
  const beams = Array.from({ length:16 },(_,i) => {
    const mesh = new THREE.Mesh(geometry,colors[i % colors.length]);
    const angle = i * twoPi / 16;
    const direction = new THREE.Vector3(Math.cos(angle),.4 + (i % 3) * .38,Math.sin(angle)).normalize();
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),direction);
    group.add(mesh);
    return {mesh,direction};
  });
  return t => {
    for (const color of colors) color.opacity = Math.min(1,t * 9) * fade(t,.45) * .86;
    for (const {mesh,direction} of beams) {
      mesh.position.copy(direction).multiplyScalar(.3 + easeOut(t) * 1.55);
      mesh.scale.y = .16 + Math.sin(Math.PI*t) * .55;
    }
  };
}

export const entryEffects = {
  lantern: { name:'Lantern Rise', description:'Gold sparks lift with warm, rising chimes.', duration:1450, build:lanternRise },
  ribbon: { name:'Ribbon Sweep', description:'Bright ribbons spiral upward with a soft sweep.', duration:1250, build:ribbonSweep },
  stamp: { name:'Street Stamp', description:'A soft thump sends two rings out from your feet.', duration:1050, build:streetStamp },
  tide: { name:'Tide Rings', description:'Three blue ripples spread with light water tones.', duration:1250, build:tideRings },
  petals: { name:'Petal Fall', description:'Peach and coral petals drift down to wooden notes.', duration:1600, build:petalFall },
  sunburst: { name:'Sunburst', description:'Golden rays fan out with a bright chime.', duration:950, build:sunburst },
};

export function nextEntryEffect(storage) {
  const key = 'tradecity.last-entry-effect';
  try {
    storage ??= globalThis.localStorage;
    const next = storage.getItem(key) === 'lantern' ? 'ribbon' : 'lantern';
    storage.setItem(key,next);
    return next;
  } catch { return 'lantern'; }
}

export function createEntryEffect({scene,player,sound}) {
  const group = new THREE.Group();
  let active;

  function clear() {
    const geometries = new Set(group.children.map(mesh => mesh.geometry));
    const materials = new Set(group.children.map(mesh => mesh.material));
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    group.clear();
    group.removeFromParent();
    active = null;
  }

  return {
    play(id,{delay = 0,motion = true} = {}) {
      clear();
      if (!Object.hasOwn(entryEffects,id)) return;
      const item = entryEffects[id];
      group.position.set(player.x,player.y + .035,player.z);
      group.visible = false;
      const draw = motion ? item.build(group) : null;
      if (draw) scene.add(group);
      active = { id, draw, duration:item.duration, start:performance.now() + delay, sounded:false };
    },
    tick(timestamp) {
      if (!active) return;
      const age = timestamp - active.start;
      if (age < 0) return;
      if (age >= active.duration) { clear(); return; }
      if (!active.sounded) {
        active.sounded = true;
        sound(active.id);
      }
      if (!active.draw) { clear(); return; }
      group.visible = true;
      active.draw(age / active.duration);
    },
  };
}
