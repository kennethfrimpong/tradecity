// The lobby uses one inexpensive animated layer. Older starfield previews remain available by URL.

import './home-backdrops.css';

export const defaultBackdrop = 'milky';
export const lobbyBackdrops=[
  {id:'velvet',name:'Velvet'},
  {id:'lagoon',name:'Lagoon'},
  {id:'junction',name:'Junction'},
  {id:'marigold',name:'Marigold'},
  {id:'ink',name:'City grid'},
  {id:'platform',name:'Night Platform'},
  {id:'afterglow',name:'Afterglow'},
  {id:'tidal',name:'Tidal'},
  {id:'neon-rain',name:'Neon Rain'},
];
export const backdrops = [
  ...lobbyBackdrops,
  { id:'current', name:'Plain' },
  { id:'space', name:'Deep space' },
  { id:'milky', name:'Milky Way' },
  { id:'aurora', name:'Aurora' },
  { id:'constellations', name:'Constellations' },
  { id:'dusk', name:'Harmattan dusk' },
];

// How each sky draws its stars: count per 10k px², brightness, colours, motion.
const skies = {
  space: { density:2.4, bright:.9, tint:['#ffffff', '#cfd8ff', '#ffd9f0', '#bff6ff'], drift:6, shooting:true },
  milky: { density:2.4, bright:.8, tint:['#ffffff', '#fff1d6', '#d9e4ff'], drift:3, band:true },
  aurora: { density:1.3, bright:.7, tint:['#ffffff', '#d6fff1'], drift:2 },
  constellations: { density:1.2, bright:.85, tint:['#ffffff', '#cfe0ff'], drift:4, links:true },
  dusk: { density:.7, bright:.6, tint:['#ffffff', '#ffe7d1'], drift:1.5, fade:.55 },
};

const layers = {
  ...Object.fromEntries(lobbyBackdrops.map(({id})=>[id,'<div class="bd-lobby-glow"></div><div class="bd-lobby-texture"></div>'])),
  space: '<div class="bd-nebula"></div><div class="bd-planet"><i></i></div>',
  milky: '<div class="bd-band"></div>',
  aurora: '<div class="bd-aurora"><i></i><i></i><i></i></div>',
  constellations: '',
  dusk: '<div class="bd-sun"></div><div class="bd-haze"></div>',
};

let stop = () => {};
const still = matchMedia('(prefers-reduced-motion: reduce)');

export const stopLobbyBackdrop = () => stop();

export function requestedBackdrop() {
  const id = new URLSearchParams(location.search).get('bg');
  if (id === null) return null;
  return backdrops.some(item => item.id === id) ? id : 'current';
}

export function mountLobbyBackdrop(section, id = requestedBackdrop() ?? defaultBackdrop, withSwitcher = requestedBackdrop() !== null, animated = true) {
  stop();
  section.querySelector('.home-backdrop')?.remove();
  section.querySelector('.home-backdrop-switch')?.remove();

  if (withSwitcher) section.append(switcher(section, id));
  if (id === 'current') { delete section.dataset.backdrop; return; }
  section.dataset.backdrop = id;
  const layer = document.createElement('div');
  layer.className = 'home-backdrop';
  if(id==='milky'&&animated)layer.classList.add('bd-static-drift');
  layer.setAttribute('aria-hidden', 'true');
  layer.innerHTML = `${skies[id]?'<canvas></canvas>':''}${layers[id]}`;
  section.prepend(layer);
  if(skies[id])stop = starfield(layer.querySelector('canvas'), skies[id], section, animated&&id!=='milky');
}

function switcher(section, current) {
  const bar = document.createElement('nav');
  bar.className = 'home-backdrop-switch';
  bar.setAttribute('aria-label', 'Background prototypes');
  bar.innerHTML = `<span>Background</span>${backdrops.map(item =>
    `<button type="button" data-bg="${item.id}" aria-pressed="${item.id === current}">${item.name}</button>`).join('')}`;
  bar.addEventListener('click', event => {
    const id = event.target.closest('[data-bg]')?.dataset.bg;
    if (!id) return;
    const url = new URL(location.href);
    url.searchParams.set('bg', id);
    history.replaceState(history.state, '', url.href);
    mountLobbyBackdrop(section, id, true);
    section.querySelector(`.home-backdrop-switch [data-bg="${id}"]`)?.focus();
  });
  return bar;
}

function starfield(canvas, sky, section, animated) {
  const context = canvas.getContext('2d');
  if (!context) return () => {};
  let width = 0, height = 0, ratio = 1, stars = [], links = [], meteor = null, frame = 0, last = 0, pointerX = 0, pointerY = 0;
  let random = seeded(7);

  function build() {
    random = seeded(7); // the same sky every time it is rebuilt
    ratio = Math.min(devicePixelRatio || 1, 1.5);
    width = section.clientWidth; height = section.clientHeight;
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    const count = Math.min(1400, Math.round(width * height / 10000 * sky.density * 10));
    stars = [];
    for (let i = 0; i < count; i++) {
      let x = random() * width, y = random() * height;
      if (sky.band && random() < .7) {
        // Pull stars into a band rising gently across the open top of the page (matches .bd-band).
        const t = random(), spread = (random() + random() + random() - 1.5) * .09;
        x = t * width; y = (.42 - t * .4 + spread) * Math.min(height, 900);
      }
      const depth = random();
      stars.push({
        x, y, depth,
        size: (.35 + depth * depth * 1.5) * (random() < .03 ? 1.8 : 1),
        alpha: (.25 + depth * .75) * sky.bright,
        speed: .4 + random() * 1.6, phase: random() * 6.28,
        color: sky.tint[Math.floor(random() * sky.tint.length)],
      });
    }
    links = [];
    if (sky.links) {
      // A dozen small constellations: chains of 4-7 bright stars, mostly in the open upper part of the page.
      for (let c = 0; c < Math.round(width / 120); c++) {
        let x = random() * width, y = random() * Math.min(height, 900) * .55, heading = random() * 6.28, previous = null;
        const length = 4 + Math.floor(random() * 4);
        for (let i = 0; i < length; i++) {
          const star = { x, y, depth: .9, size: 1.3 + random() * .9, alpha: .95 * sky.bright, speed: .3 + random() * .5, phase: random() * 6.28, color: '#ffffff' };
          stars.push(star);
          if (previous) links.push([previous, star, random() * 6.28]);
          if (previous && random() < .2 && links.length > 2) links.push([star, links[links.length - 3][0], random() * 6.28]);
          previous = star;
          heading += (random() - .5) * 1.8;
          const step = 34 + random() * 60;
          x += Math.cos(heading) * step; y += Math.sin(heading) * step * .7;
        }
      }
    }
  }

  function draw(time) {
    const seconds = time / 1000;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    const driftX = still.matches ? 0 : seconds * sky.drift;
    const place = star => {
      const x = (star.x - driftX * star.depth - pointerX * star.depth * 10) % width;
      return [x < 0 ? x + width : x, star.y - pointerY * star.depth * 10];
    };
    if (links.length) {
      context.lineWidth = .7;
      for (const [a, b, phase] of links) {
        const [ax, ay] = place(a), [bx, by] = place(b);
        if (Math.abs(ax - bx) > width / 2) continue;
        context.strokeStyle = `rgba(190,210,255,${.3 + .12 * Math.sin(seconds * .5 + phase)})`;
        context.beginPath(); context.moveTo(ax, ay); context.lineTo(bx, by); context.stroke();
      }
    }
    for (const star of stars) {
      const [x, y] = place(star);
      const fade = sky.fade ? Math.max(0, 1 - y / (height * sky.fade)) : 1;
      if (!fade) continue;
      const twinkle = still.matches ? 1 : .65 + .35 * Math.sin(seconds * star.speed + star.phase);
      context.globalAlpha = star.alpha * twinkle * fade;
      context.fillStyle = star.color;
      context.beginPath(); context.arc(x, y, star.size, 0, 6.283); context.fill();
      if (star.size > 1.6) {
        context.globalAlpha *= .25;
        context.fillRect(x - star.size * 3, y - .4, star.size * 6, .8);
        context.fillRect(x - .4, y - star.size * 3, .8, star.size * 6);
      }
    }
    context.globalAlpha = 1;
    if (sky.shooting && !still.matches) shootingStar(seconds);
  }

  function shootingStar(seconds) {
    if (!meteor && random() < .004) meteor = { x: random() * width * .8 + width * .2, y: random() * height * .3, start: seconds };
    if (!meteor) return;
    const t = (seconds - meteor.start) / .9;
    if (t > 1) { meteor = null; return; }
    const x = meteor.x - t * 260, y = meteor.y + t * 120;
    const tail = context.createLinearGradient(x, y, x + 120, y - 55);
    tail.addColorStop(0, `rgba(255,255,255,${.9 * (1 - t)})`); tail.addColorStop(1, 'rgba(255,255,255,0)');
    context.strokeStyle = tail; context.lineWidth = 1.6;
    context.beginPath(); context.moveTo(x, y); context.lineTo(x + 120, y - 55); context.stroke();
  }

  function loop(time) {
    frame = requestAnimationFrame(loop);
    if (time - last < 33) return; // about 30 fps is plenty for stars
    last = time;
    draw(time);
  }

  const onPointer = event => {
    pointerX = event.clientX / innerWidth - .5;
    pointerY = event.clientY / innerHeight - .5;
  };
  const animate = animated && !still.matches;
  const resize = new ResizeObserver(() => { build(); if (!animate) draw(0); });
  resize.observe(section);
  build();
  if (!animate) draw(0);
  else {
    frame = requestAnimationFrame(loop);
    if (matchMedia('(hover: hover)').matches) addEventListener('pointermove', onPointer, { passive: true });
  }
  return () => {
    cancelAnimationFrame(frame);
    resize.disconnect();
    removeEventListener('pointermove', onPointer);
  };
}

function seeded(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
