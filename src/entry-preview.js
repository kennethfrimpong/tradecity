import * as THREE from 'three';
import { h } from './business/kit.js';
import './entry-preview.css';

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

const effects = {
  stamp: {name:'Street Stamp',description:'A pair of colored rings and engraved marks spreads out from your feet.',duration:1050,build:streetStamp},
  lantern: {name:'Lantern Rise',description:'Warm gold sparks rise around your avatar and fade.',duration:1450,build:lanternRise},
  ribbon: {name:'Ribbon Sweep',description:'Cyan, pink and gold ribbons spiral upward around your avatar.',duration:1250,build:ribbonSweep},
};

export function mountEntryPreview({scene,player,effect}) {
  const group = new THREE.Group();
  scene.add(group);
  let current,start,frame;
  const status = h('p',{role:'status'});
  const buttons = Object.entries(effects).map(([id,item]) => h('button',{
    type:'button','aria-pressed':'false',onclick:()=>play(id),
  },item.name));
  const panel = h('aside.entry-preview',{'aria-label':'Entry animation preview'},h('h2','Entry effects'),
    h('div',buttons),status);
  document.querySelector('.visit').append(panel);

  function play(id,delay = 0) {
    const item = effects[id];
    if (current !== id) {
      const geometries = new Set(group.children.map(mesh=>mesh.geometry));
      const materials = new Set(group.children.map(mesh=>mesh.material));
      group.clear();
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
      frame = item.build(group);
      current = id;
      buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(Object.keys(effects)[i]===id)));
      status.textContent = item.description;
    }
    group.position.set(player.x,player.y+.035,player.z);
    group.visible = false;
    start = performance.now() + delay;
  }
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) play(Object.hasOwn(effects,effect) ? effect : 'stamp',650);
  else status.textContent = 'Choose an effect to play it.';
  return {
    tick(timestamp) {
      const age = timestamp - start;
      if (!current || age < 0) return;
      const duration = effects[current].duration;
      group.visible = age < duration;
      if (group.visible) frame(age / duration);
    },
  };
}
