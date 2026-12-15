import { shelfPrice } from './merchant-prices.js';
import { playPrice } from '../commerce/src/lib/usd.ts';
// Builds the high-street businesses: shell, shopfront, sliding doors and a furnished interior
// for each one, plus the staff and seated customers inside. Layout follows how quick-service
// restaurants and shops are laid out (queue and counter, backlit menu boards, kiosks, a
// kitchen line behind the counter, dining zones), dressed in TradeCity's own brands.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { businessAt, businesses, isOpenAt, opensAt } from './high-street.js';
import { nextLines, thanksFor, welcomeFor } from './chatter.js';
import { CLERKS } from './conversations.js';
import { actor } from './visit-people.js';
import { arm } from './character-poses.js';
import { dressStreetPerson } from './street-wardrobe.js';

export const prepareHighStreet = () => Promise.all(['900 64px Unbounded', '800 32px Manrope', '700 32px Manrope']
  .map(font => document.fonts?.load(font).catch(() => null)));

function seeded(seed) {
  return () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
}
const random = seeded(4401);
const pick = list => list[Math.floor(random() * list.length)];
const matte = (color, roughness = .72, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

function canvasMaterial(width, height, draw, { glow = 0, roughness = .7 } = {}) {
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  draw(c.getContext('2d'), width, height);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map, roughness, ...(glow ? { emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow } : {}) });
}

// Simple brand marks, one per kind of business.
export function drawLogo(ctx, s, x, y, r) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = s.accent; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  const k = r / 50;
  ctx.fillStyle = s.brand; ctx.strokeStyle = s.brand; ctx.lineWidth = 9 * k; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const circle = (cx, cy, rr) => { ctx.beginPath(); ctx.arc(cx * k, cy * k, rr * k, 0, Math.PI * 2); ctx.fill(); };
  switch (s.kind) {
    case 'burger':
      ctx.beginPath(); ctx.ellipse(0, -6 * k, 31 * k, 22 * k, 0, Math.PI, 0); ctx.fill();
      ctx.fillRect(-33 * k, -1 * k, 66 * k, 9 * k);
      ctx.beginPath(); ctx.roundRect(-31 * k, 12 * k, 62 * k, 13 * k, 6 * k); ctx.fill(); break;
    case 'chicken':
      ctx.beginPath(); ctx.ellipse(-8 * k, -8 * k, 22 * k, 17 * k, -.75, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(2 * k, 2 * k); ctx.lineTo(22 * k, 22 * k); ctx.stroke();
      circle(27, 19, 7); circle(19, 27, 7); break;
    case 'phone':
      ctx.beginPath(); ctx.roundRect(-30 * k, -26 * k, 60 * k, 40 * k, 11 * k); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-12 * k, 12 * k); ctx.lineTo(-20 * k, 30 * k); ctx.lineTo(4 * k, 12 * k); ctx.fill();
      ctx.fillStyle = s.accent; circle(-13, -6, 5); circle(0, -6, 5); circle(13, -6, 5); break;
    case 'pharmacy':
      ctx.fillRect(-11 * k, -32 * k, 22 * k, 64 * k); ctx.fillRect(-32 * k, -11 * k, 64 * k, 22 * k); break;
    case 'bakery':
      ctx.beginPath(); ctx.ellipse(0, 2 * k, 34 * k, 20 * k, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = s.accent; ctx.lineWidth = 5 * k;
      for (const dx of [-14, 0, 14]) { ctx.beginPath(); ctx.moveTo((dx - 6) * k, -8 * k); ctx.lineTo((dx + 6) * k, 12 * k); ctx.stroke(); } break;
    case 'grocery':
      ctx.beginPath(); ctx.moveTo(-32 * k, -4 * k); ctx.lineTo(32 * k, -4 * k); ctx.lineTo(24 * k, 26 * k); ctx.lineTo(-24 * k, 26 * k); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -4 * k, 20 * k, Math.PI, 0); ctx.stroke(); break;
    case 'bank':
      ctx.font = `900 ${70 * k}px Unbounded, Arial Black, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('$', 0, 4 * k); break;
    case 'fashion':
      ctx.beginPath(); ctx.arc(0, -20 * k, 8 * k, Math.PI, Math.PI * 2.4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -10 * k); ctx.lineTo(34 * k, 18 * k); ctx.lineTo(-34 * k, 18 * k); ctx.closePath(); ctx.stroke(); break;
    case 'chopbar':
      ctx.beginPath(); ctx.arc(0, 0, 30 * k, 0, Math.PI); ctx.fill(); ctx.fillRect(-36 * k, -3 * k, 72 * k, 7 * k);
      ctx.lineWidth = 5 * k;
      for (const dx of [-12, 0, 12]) { ctx.beginPath(); ctx.moveTo(dx * k, -10 * k); ctx.bezierCurveTo((dx + 8) * k, -18 * k, (dx - 8) * k, -26 * k, dx * k, -34 * k); ctx.stroke(); } break;
    case 'salon':
      ctx.lineWidth = 7 * k;
      for (const side of [-1, 1]) {
        ctx.beginPath(); ctx.arc(side * 14 * k, 18 * k, 10 * k, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(side * 9 * k, 10 * k); ctx.lineTo(-side * 18 * k, -30 * k); ctx.stroke();
      } break;
    case 'books':
      for (const side of [-1, 1]) {
        ctx.beginPath(); ctx.roundRect(side < 0 ? -33 * k : 3 * k, -24 * k, 30 * k, 45 * k, 4 * k); ctx.fill();
      }
      break;
    case 'home':
      ctx.beginPath(); ctx.moveTo(-33 * k, -1 * k); ctx.lineTo(0, -29 * k); ctx.lineTo(33 * k, -1 * k); ctx.stroke();
      ctx.fillRect(-21 * k, 0, 42 * k, 27 * k); break;
  }
  ctx.restore();
}

function fasciaMaterial(s, w, h) {
  const H = 256, W = Math.min(2048, Math.round(H * w / h));
  return canvasMaterial(W, H, ctx => {
    ctx.fillStyle = s.brand; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#00000022'; ctx.fillRect(0, H - 18, W, 18);
    drawLogo(ctx, s, H * .56, H / 2, H * .37);
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.fillStyle = s.ink; ctx.font = `900 ${Math.round(H * .34)}px Unbounded, Arial Black, sans-serif`;
    ctx.fillText(s.name.toUpperCase(), H * 1.08, H * .41, W - H * 1.3);
    ctx.fillStyle = s.accent; ctx.font = `800 ${Math.round(H * .13)}px Manrope, Arial, sans-serif`;
    ctx.fillText(s.tagline.split('').join(String.fromCharCode(8202)), H * 1.1, H * .76, W - H * 1.3);
  }, { glow: .32 });
}

function logoMaterial(s) {
  return canvasMaterial(256, 256, (ctx, w, h) => { drawLogo(ctx, s, w / 2, h / 2, w * .46); }, { glow: .25 });
}

// Backlit menu panel listing the shop's own products and prices.
function menuMaterial(s, items, title, light = false) {
  const W = 768, H = 432;
  return canvasMaterial(W, H, ctx => {
    ctx.fillStyle = light ? '#FFF8EC' : '#1B1817'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = s.brand; ctx.fillRect(0, 0, W, 84);
    ctx.fillStyle = s.ink; ctx.font = '900 44px Unbounded, Arial Black, sans-serif'; ctx.textBaseline = 'middle';
    ctx.fillText(title.toUpperCase(), 28, 44, W - 60);
    items.forEach(([name, unit, price], i) => {
      const y = 132 + i * (300 / Math.max(items.length, 1));
      ctx.fillStyle = s.accent; ctx.beginPath(); ctx.arc(64, y, 36, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = light ? '#C98B3D' : '#E7A24A'; ctx.beginPath(); ctx.ellipse(64, y + 6, 26, 15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = light ? '#1B1817' : '#FFFFFF'; ctx.font = '800 34px Manrope, Arial, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(name, 120, y - 12, W - 390);
      ctx.fillStyle = light ? '#6B625A' : '#BDB5AE'; ctx.font = '700 22px Manrope, Arial, sans-serif';
      ctx.fillText(unit, 120, y + 22, W - 390);
      ctx.fillStyle = s.brand === '#26211F' ? '#FFFFFF' : s.brand; ctx.font = '900 40px Unbounded, Arial Black, sans-serif'; ctx.textAlign = 'right';
      ctx.fillText(shelfPrice(s,price), W - 30, y, 220);
    });
  }, { glow: light ? .12 : .55 });
}

function textMaterial(text, bg, fg, { width = 512, height = 128, size = .46, font = 'Unbounded, Arial Black, sans-serif', glow = .2 } = {}) {
  return canvasMaterial(width, height, ctx => {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = fg; ctx.font = `900 ${Math.round(height * size)}px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, width / 2, height * .54, width * .92);
  }, { glow });
}

function brickMaterial() {
  const m = canvasMaterial(512, 512, ctx => {
    ctx.fillStyle = '#C9BBA8'; ctx.fillRect(0, 0, 512, 512);
    const r = seeded(9);
    for (let row = 0; row < 16; row++) for (let col = -1; col < 5; col++) {
      const x = col * 128 + (row % 2) * 64, y = row * 32;
      ctx.fillStyle = ['#9A4A32', '#A9563A', '#8C4330', '#B0603F'][Math.floor(r() * 4)];
      ctx.fillRect(x + 3, y + 3, 122, 26);
    }
  }, { roughness: .92 });
  m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping;
  return m;
}

// Corrugated steel with the shop's name and when it opens again.
function shutterMaterial(s, width) {
  const material = canvasMaterial(1024, Math.round(1024 * 2.9 / width), (ctx, w, h) => {
    ctx.fillStyle = '#8d9293'; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 9) {
      ctx.fillStyle = y % 18 ? '#a4a9aa' : '#7a7f80'; ctx.fillRect(0, y, w, 4);
    }
    ctx.fillStyle = '#6c7172'; ctx.fillRect(0, h - 16, w, 16);
    ctx.fillStyle = s.brand; ctx.fillRect(w * .3, h * .32, w * .4, h * .36);
    ctx.fillStyle = s.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.round(h * .1)}px Unbounded, Arial Black, sans-serif`;
    ctx.fillText('CLOSED', w / 2, h * .44);
    ctx.font = `700 ${Math.round(h * .055)}px Manrope, Arial, sans-serif`;
    ctx.fillText(`OPENS ${opensAt(s)} · ${s.name.toUpperCase()}`, w / 2, h * .58);
  }, { roughness: .55 });
  material.side = THREE.DoubleSide;
  material.metalness = .35;
  return material;
}

export function buildHighStreet(b, m, scene) {
  const flat = { shadow: false };
  const doors = [], spots = [], fronts = [];
  const goods = [0xE2322F, 0x2F64C8, 0xFFD43B, 0x1F9D55, 0xF2F0EA, 0xFF7A1A, 0x7B3FE4, 0x2DD4E8, 0xD6336C, 0x6B3F26]
    .map(color => matte(color, .55));
  const steel = matte(0xc4c7c6, .32, .62), darkSteel = matte(0x4a4d4f, .4, .5), black = matte(0x1d1d20, .5);
  const screenOff = matte(0x101418, .25, .3), wood = m.oak, white = matte(0xf4f2ee, .6);
  const glassCase = new THREE.MeshStandardMaterial({ color: 0xd7ecea, transparent: true, opacity: .22, roughness: .08, depthWrite: false });
  const doorGlass = new THREE.MeshStandardMaterial({ color: 0xbfd6d2, transparent: true, opacity: .26, roughness: .1, metalness: .1, depthWrite: false });
  const mirror = matte(0xd9e2e4, .06, .95);
  const glow = matte(0xffffff, .4, 0, { emissive: 0xfff4e0, emissiveIntensity: 1.2 });
  const tinted = color => { const t = m.cream.clone(); t.color.set(color); return t; };
  // Ceilings catch little direct light, so they carry a soft bounce of their own.
  const ceiling = matte(0xf1ede6, .9, 0, { emissive: 0x6f6a62, emissiveIntensity: .55 });
  const tile = color => { const t = m.insideTile.clone(); t.color.set(color); return t; };

  for (const s of businesses) {
    const { width: W, depth: D, height: H, dir } = s, half = W / 2;
    const X = u => s.cx + u, Z = v => s.face - dir * v;
    const bx = (u, y, v, w, h, d, mat, o) => b.box(X(u), y, Z(v), w, h, d, mat, o);
    const wl = (u, y, v, w, h, d, mat) => b.wall(X(u), y, Z(v), w, h, d, mat);
    const blk = (u, v, w, d, y0 = 0, y1 = 1.1) => b.block(X(u), Z(v), w, d, y0, y1);
    const faceY = dir > 0 ? 0 : Math.PI;
    // A plane facing the street (turn 0) or into the shop (turn Math.PI).
    const pl = (u, y, v, w, h, mat, turn = 0) => b.mesh(new THREE.PlaneGeometry(w, h), mat, X(u), y, Z(v), { shadow: false, rotation: [0, faceY + turn, 0] });
    // A plane facing along +u (sign 1) or -u (sign -1).
    const ps = (u, y, v, w, h, mat, sign) => b.mesh(new THREE.PlaneGeometry(w, h), mat, X(u), y, Z(v), { shadow: false, rotation: [0, sign * Math.PI / 2, 0] });
    const brand = matte(s.brand, .55), accent = matte(s.accent, .55);
    const look = (u, v) => { const [x, z] = s.at(u, v); return [x, z]; };
    const staff = (u, v, model, lookV = v - 2, extra = {}) => spots.push({ kind: 'staff', model, at: look(u, v), toward: look(u, lookV), top: extra.top ?? s.brand, apron: extra.apron, shop: s.id });
    const diner = (u, v, lookU, lookV, top) => spots.push({ kind: 'diner', at: look(u, v), toward: look(lookU, lookV), top, shop: s.id });

    // ---- Shell -------------------------------------------------------------
    const facade = tinted(s.facade ?? { burger: '#F1E7D6', chicken: '#4A4240', phone: '#F1EEF6', pharmacy: '#F4F4EF', bakery: '#D9A27A',
      grocery: '#EFE6D6', bank: '#D8D2C4', fashion: '#F1DFE6', chopbar: '#E0C79A', salon: '#EADCF2' }[s.kind]);
    const inside = tinted({ burger: '#F6EFE3', chicken: '#F3E9DE', phone: '#FBFAFD', pharmacy: '#F7FAF7', bakery: '#F5E6CF',
      grocery: '#F6F3EC', bank: '#EEEAE1', fashion: '#FBF1F4', chopbar: '#EBD9B4', salon: '#F7EEF9', books: '#f0e3cf', home: '#efe8d9' }[s.kind]);
    const floorMat = tile({ burger: '#D9D5CC', chicken: '#BDB3A9', phone: '#ECEBEF', pharmacy: '#F0F1EE', bakery: '#C9A27C',
      grocery: '#E3E1DA', bank: '#CFCAC0', fashion: '#E9E2DC', chopbar: '#B79B78', salon: '#E8E0EC', books: '#bca186', home: '#d0c1ac' }[s.kind]);
    wl(-half + .13, H / 2, D / 2, .26, H, D, facade);
    wl(half - .13, H / 2, D / 2, .26, H, D, facade);
    wl(0, H / 2, D - .13, W, H, .26, facade);
    b.floor(X(0), Z((D - .45) / 2), W - .3, D + .15, .006, floorMat, .12);
    bx(0, 3.42, D / 2, W - .4, .1, D - .3, ceiling);
    bx(0, H - .08, D / 2, W + .12, .18, D + .12, m.zinc);
    bx(0, H + .08, .1, W + .14, .2, .34, m.curb);
    // Interior wall skins and skirting.
    bx(0, 1.72, D - .27, W - .56, 3.36, .02, inside, flat);
    for (const side of [-1, 1]) bx(side * (half - .27), 1.72, D / 2, .02, 3.36, D - .36, inside, flat);
    bx(0, .06, D - .29, W - .56, .12, .03, darkSteel, flat);
    // Ceiling light panels (each shop has its own glow, so it can go dark at closing time).
    const lit = glow.clone();
    if (s.compact && s.food) lit.emissive.set(0xffdcac);
    for (let u = -half + 1.6; u < half - 1; u += 2.4) for (let v = 1.6; v < D - 1; v += 2.4) bx(u, 3.36, v, .9, .03, .9, lit, flat);
    const light = new THREE.PointLight(['bank', 'pharmacy', 'phone', 'grocery'].includes(s.kind) ? 0xf3f7ff : 0xffe7c8,
      s.compact ? 14 : 20, 10, s.compact ? 1.6 : 1.45);
    light.position.set(X(0), s.compact ? 2.66 : 3.05, Z(D * .48));
    light.userData.shopInterior = s.id;
    scene.add(light);

    // ---- Shopfront: pilasters, bulkheads, glazing, door, fascia and canopy ---
    const dU = s.doorU, dHalf = W < 4 ? .76 : 1;
    wl(-half + .25, H / 2, .13, .5, H, .26, facade);
    wl(half - .25, H / 2, .13, .5, H, .26, facade);
    wl(0, (3.0 + H) / 2, .13, W - 1.0, H - 3.0, .26, facade);
    for (const [a, c] of [[-half + .5, dU - dHalf], [dU + dHalf, half - .5]]) {
      if (c - a < .3) continue;
      const w = c - a, mid = (a + c) / 2;
      wl(mid, .25, .13, w, .5, .26, s.kind === 'chicken' ? accent : brand);
      bx(mid, 1.75, .13, w, 2.5, .025, m.glass, flat);
      b.block(X(mid), Z(.13), w, .26, 0, 3.0);
      for (let u = a; u <= c + .01; u += w / Math.max(1, Math.round(w / 1.7))) bx(u, 1.75, .13, .07, 2.5, .12, darkSteel);
      for (const y of [.52, 2.98]) bx(mid, y, .13, w, .07, .13, darkSteel);
    }
    for (const side of [-1, 1]) bx(dU + side * dHalf, 1.5, .13, .09, 3.0, .16, darkSteel);
    bx(dU, 2.53, .13, dHalf * 2, .07, .14, darkSteel);
    bx(dU, 2.76, .13, dHalf * 2, .44, .025, m.glass, flat);
    for (const side of [-1, 1]) {
      const leaf = new THREE.Group();
      leaf.add(new THREE.Mesh(new THREE.BoxGeometry(dHalf, 2.44, .03), doorGlass));
      // The frame is one mesh: four bars merged.
      const edge = dHalf / 2 - .025;
      const bars = [[-edge, 0, .05, 2.44], [edge, 0, .05, 2.44], [0, 1.19, dHalf, .06], [0, -1.19, dHalf, .06]]
        .map(([x, y, w, h]) => new THREE.BoxGeometry(w, h, .045).translate(x, y, 0));
      leaf.add(new THREE.Mesh(mergeGeometries(bars), darkSteel));
      bars.forEach(bar => bar.dispose());
      const push = new THREE.Mesh(new THREE.BoxGeometry(.04, .5, .06), steel); push.position.set(-side * dHalf * .38, 0, 0); leaf.add(push);
      leaf.position.set(X(dU + side * dHalf * .5), 1.25, Z(.2));
      scene.add(leaf);
      doors.push({ leaf, closed: leaf.position.x, open: X(dU + side * dHalf * 1.45), point: s.at(dU, .1), t: 0 });
    }
    b.floor(X(dU), Z(-.12), 2.2, .5, .02, m.curb, .1);
    // Roller shutter: rolled up into its box while open, pulled down after closing time.
    bx(0, 2.93, -.08, W - 1.0, .16, .16, darkSteel);
    const shutterGeometry = new THREE.PlaneGeometry(W - 1.0, 2.9).translate(0, -1.45, 0);
    const shutter = new THREE.Mesh(shutterGeometry, shutterMaterial(s, W - 1.0));
    shutter.position.set(X(0), 2.86, Z(-.05));
    shutter.rotation.y = faceY;
    shutter.scale.y = .001;
    shutter.visible = false;
    scene.add(shutter);
    const front = { shop: s, lit, light, shutter, open: true, wanted: true, t: 0, place: [X(0), Z(-.05)], move: null, doors: doors.slice(-2) };
    front.doors.forEach(door => { door.front = front; });
    fronts.push(front);
    // Fascia sign and canopy.
    const signY = H >= 5.2 ? 3.62 : (3.18 + H) / 2, signH = H >= 5.2 ? .82 : Math.min(1.05, H - 3.3);
    bx(0, signY, -.03, W - 1.3, signH + .1, .06, darkSteel);
    pl(0, signY, -.07, W - 1.45, signH, fasciaMaterial(s, W - 1.45, signH));
    if (s.kind !== 'bank') {
      const reach = s.frontage === 'studio' ? .74 : 1.2;
      bx(0, 3.06, -reach * .52, W - .6, .12, reach, brand);
      bx(0, 2.97, -reach, W - .6, .16, .05, accent);
      for (const u of [-half + .6, half - .6]) b.line([X(u), 3.2, Z(-1.15)], [X(u), 3.9, Z(-.02)], .02, darkSteel);
      if (s.compact) {
        bx(0, 2.985, -reach * .57, W - .92, .026, .049, lit, flat);
        const entryLight = new THREE.PointLight(0xffd2a0, 0, 6.8, 2);
        entryLight.position.set(X(0), 2.83, Z(-reach));
        scene.add(entryLight);
        front.entryLight = entryLight;
      }
    }
    if (s.upper) for (let u = -half + 1.6; u < half - 1; u += 2.3) {
      bx(u, 4.6, -.02, 1.25, .95, .06, m.window);
      bx(u, 4.1, -.08, 1.4, .07, .18, m.curb);
    }
    // Wall-mounted air conditioners and a polytank on the roof, as on most Accra shops.
    bx(half - 1.0, H - .65, D + .14, .9, .55, .3, white);
    if (s.id.length % 3 === 0) { b.cylinder(X(-half + 1.5), H + .6, Z(D - 1.6), .55, .58, 1.2, matte(0x2a2f33, .7), {}, 20); }
    // Opening hours and a small logo sticker on the door glass.
    pl(dU + 1.35, 1.55, .08, .36, .36, logoMaterial(s));

    // ---- Interior --------------------------------------------------------------
    const counter = (u0, u1, v, { top = white, front = brand, h = 1.02, d = .72 } = {}) => {
      const w = u1 - u0, mid = (u0 + u1) / 2;
      bx(mid, h / 2, v, w, h, d, front);
      bx(mid, h + .02, v, w + .06, .04, d + .08, top);
      blk(mid, v, w, d, 0, h + .05);
    };
    const table = (u, v, w, d, { h = .75, top = wood } = {}) => {
      bx(u, h, v, w, .04, d, top); b.cylinder(X(u), h / 2, Z(v), .045, .045, h, darkSteel);
      b.cylinder(X(u), .02, Z(v), .24, .24, .03, darkSteel); blk(u, v, w, d, 0, h + .05);
    };
    const chair = (u, v, back, mat = brand) => {
      b.seat(X(u), .006, Z(v), Math.atan2(-back[0], Z(v + back[1]) - Z(v)), 'chair');
      bx(u, .45, v, .42, .05, .42, mat);
      bx(u + (back[0] * .2), .72, v + (back[1] * .2), back[0] ? .04 : .42, .5, back[1] ? .04 : .42, mat);
      for (const du of [-.18, .18]) for (const dv of [-.18, .18]) bx(u + du, .22, v + dv, .03, .44, .03, darkSteel);
    };
    const stool = (u, v, h = .75, mat = brand) => { b.cylinder(X(u), h, Z(v), .17, .17, .06, mat); b.cylinder(X(u), h / 2, Z(v), .03, .03, h, darkSteel); };
    const bench = (u, v, len, back = 0, mat = brand) => {
      bx(u, .44, v, len, .1, .48, mat); bx(u, .2, v, len, .4, .44, darkSteel);
      if (back) bx(u, .8, v + back * .26, len, .78, .1, mat);
      blk(u, v, len, .5, 0, .5);
    };
    const pendant = (u, v, y = 2.4) => {
      b.line([X(u), 3.38, Z(v)], [X(u), y + .12, Z(v)], .006, black);
      b.cylinder(X(u), y, Z(v), .07, .2, .22, black, {}, 14); bx(u, y - .12, v, .2, .02, .2, lit, flat);
    };
    // Rows of packaged goods along a shelf; along u (face toward -v) or along v.
    const stockU = (u0, u1, y, v, h = .22) => {
      for (let u = u0; u < u1 - .08;) { const w = .08 + random() * .14, hh = h * (.55 + random() * .45); bx(u + w / 2, y + hh / 2, v, w - .015, hh, .17, pick(goods)); u += w; }
    };
    const stockV = (v0, v1, y, u, h = .22) => {
      for (let v = v0; v < v1 - .08;) { const d = .08 + random() * .14, hh = h * (.55 + random() * .45); bx(u, y + hh / 2, v + d / 2, .17, hh, d - .015, pick(goods)); v += d; }
    };
    const wallShelvesV = (u, v0, v1, levels, sign) => {
      bx(u, levels.at(-1) + .3, (v0 + v1) / 2, .4, .04, v1 - v0, wood);
      for (const y of levels) { bx(u, y, (v0 + v1) / 2, .42, .03, v1 - v0, white); stockV(v0 + .05, v1 - .05, y + .02, u - sign * .02); }
      blk(u, (v0 + v1) / 2, .45, v1 - v0, 0, 2.2);
    };
    const gondola = (u, v0, v1, levels) => {
      bx(u, levels.at(-1) / 2 + .1, (v0 + v1) / 2, .12, levels.at(-1) + .3, v1 - v0, white);
      for (const y of levels) for (const side of [-1, 1]) { bx(u + side * .22, y, (v0 + v1) / 2, .32, .03, v1 - v0, white); stockV(v0 + .05, v1 - .05, y + .02, u + side * .25); }
      blk(u, (v0 + v1) / 2, .78, v1 - v0, 0, 1.9);
    };
    const menuScreens = (v, title, y = 2.62) => {
      const parts = [s.products.slice(0, 2), s.products.slice(2, 4)];
      [-.95, .95].forEach((u, i) => {
        bx(u, y, v + .03, 1.78, 1.02, .05, black);
        pl(u, y, v - .005, 1.7, .96, menuMaterial(s, parts[i], i ? 'Sides & drinks' : title));
        b.line([X(u - .6), 3.38, Z(v)], [X(u - .6), y + .5, Z(v)], .006, black);
        b.line([X(u + .6), 3.38, Z(v)], [X(u + .6), y + .5, Z(v)], .006, black);
      });
    };
    const posMachines = (us, v) => { for (const u of us) { bx(u, 1.2, v, .34, .24, .05, screenOff, { rotation: [-.35, 0, 0] }); bx(u, 1.08, v + .05, .1, .1, .1, black); } };
    const cv = s.counter.v, cu = s.counter.u;

    if (s.compact) {
      const narrow = W < 5.2;
      const range = Math.min(2.12, half - .5);
      const lane = narrow ? half - .36 : half - .58;
      counter(-range, range, cv, { front: brand, top: wood, d: .62 });
      posMachines([Math.min(range - .35, .65)], cv - .06);
      staff(0, cv + .83, s.food ? 'customer' : 'reader', cv - 1.7, { apron: s.food ? s.brand : undefined });
      const tag = s.food ? 'ORDER & PICKUP' : s.kind === 'salon' ? 'APPOINTMENTS' : 'CHECKOUT';
      const sign = textMaterial(tag, s.brand, s.ink, { glow: .35 });
      pl(0, 2.85, D - .31, Math.min(2.5, W - .7), .27, sign);
      if (s.food) {
        const menu = menuMaterial(s, s.products.slice(0, 3), s.category, true);
        pl(0, 2.02, D - .32, Math.min(2.9, W - .7), 1.19, menu);
        // Order and pickup share the rear counter. Window seating leaves the door axis open.
        for (const v of [2.02, 4.1].filter(v => v < cv - 1.9)) {
          const u = -half + .9;
          table(u, v, .84, .65, { top: wood });
          chair(u, v - .56, [0, -1], accent);
          pendant(u, v);
          if (v < 3) diner(u, v - .56, u, v, s.accent);
        }
        bx(lane, .68, 1.92, .30, 1.36, .91, darkSteel);
        pl(lane - .18, 1.1, 1.9, .42, .44, textMaterial('PICKUP', s.brand, s.ink, { size: .27 }));
        blk(lane, 1.92, .32, .91, 0, 1.36);
      } else if (s.kind === 'phone') {
        // Low demo tables keep the support counter visible from the door.
        for (const side of [-1, 1]) {
          const u = side * (half - .66);
          table(u, 2.42, .73, 1.02, { h: .90, top: white });
          for (const v of [2.24, 2.59]) bx(u, .95, v, .16, .035, .24, glassCase);
          wallShelvesV(side * lane, 3.52, Math.max(4.35, cv - 1.4), [1.08, 1.55], side);
        }
      } else if (s.kind === 'salon') {
        for (const v of [2.1, 3.72]) {
          const u = -half + 1.0;
          ps(-half + .26, 1.65, v, .83, 1.12, mirror, 1);
          chair(u, v, [1, 0], brand);
          bx(-half + .38, .91, v, .25, .05, .9, wood);
          blk(u, v, .47, .48, 0, .9);
        }
      } else {
        // Merchandising follows the category. Lower displays preserve a straight aisle to checkout.
        for (const side of [-1, 1]) {
          const u = side * lane;
          if (s.kind === 'fashion' && !narrow) {
            b.line([X(u), 1.79, Z(1.72)], [X(u), 1.79, Z(4.97)], .035, darkSteel);
            for (let v = 1.83; v < 4.90; v += .23) bx(u - side * .08, 1.44, v, .43, .63, .105, pick(goods), flat);
            blk(u, 3.33, .56, 3.3, 0, 1.85);
          } else wallShelvesV(u, 1.67, Math.max(3.25, cv - 1.33), [.55, .99, 1.45], side);
        }
        if (!narrow) {
          const u = -half + 1.88;
          table(u, 2.60, .92, 1.40, { h: .76, top: wood });
          if (s.kind === 'home') {
            for (const v of [2.16, 2.68, 3.06]) b.cylinder(X(u), .88, Z(v), .17, .14, .24, pick(goods), flat, 14);
          } else for (const v of [2.2, 2.51, 2.83]) bx(u, .836, v, .52, .12, .19, pick(goods), flat);
        }
      }
      continue;
    }

    if (s.kind === 'burger') {
      counter(cu - 2.8, cu + 2.8, cv, { front: brand, top: white });
      pl(0, .55, cv - .37, .7, .7, logoMaterial(s));
      posMachines([-1.3, 1.3], cv - .1);
      bx(-3.8, .5, cv + .6, 1.6, 1.0, 1.7, steel); blk(-3.8, cv + .6, 1.6, 1.7, 0, 1.1);
      for (let i = 0; i < 4; i++) bx(-4.2 + i * .28, 1.2, cv + .1, .12, .4, .2, i % 2 ? darkSteel : accent);
      // Kitchen line: grill, fryers, heat-lamp pass.
      bx(0, .47, D - .75, W - 1.4, .94, .8, steel); blk(0, D - .75, W - 1.4, .8, 0, 1.0);
      bx(-.9, .97, D - .75, 1.6, .05, .7, darkSteel);
      for (const u of [1.6, 2.35, 3.1]) { bx(u, .98, D - .75, .6, .06, .62, black); bx(u, 1.2, D - .5, .55, .35, .04, steel); }
      bx(0, 1.48, cv + .55, 4.2, .04, .5, steel);
      bx(0, 1.84, cv + .55, 4.2, .1, .3, darkSteel); bx(0, 1.78, cv + .55, 4.0, .02, .2, matte(0xffa64d, .5, 0, { emissive: 0xff8a2a, emissiveIntensity: .9 }), flat);
      for (const u of [-1.5, -.7, .4, 1.2]) bx(u, 1.56, cv + .55, .22, .12, .16, pick([accent, brand, white]));
      menuScreens(cv + .25, 'Burgers');
      // Self-order kiosks by the door.
      for (const v of [1.6, 2.6, 3.6]) {
        bx(half - .62, .85, v, .14, 1.7, .62, white); bx(half - .62, .04, v, .5, .08, .7, darkSteel);
        ps(half - .70, 1.2, v, .5, .78, menuMaterial(s, s.products.slice(0, 2), 'Order here', true), -1);
        blk(half - .62, v, .5, .7, 0, 1.8);
      }
      ps(half - .74, 2.25, 2.6, 1.6, .36, textMaterial('ORDER HERE', s.accent, '#FFFFFF'), -1);
      // Booths along the timber-slatted wall.
      for (let v = .8; v < D - 3.5; v += .22) bx(-half + .29, 1.7, v, .04, 3.3, .1, wood, flat);
      for (const v of [1.85, 3.95]) {
        table(-half + 1.05, v, 1.0, .72);
        for (const side of [-1, 1]) {
          bx(-half + 1.05, .44, v + side * .72, 1.25, .1, .46, accent); bx(-half + 1.05, .2, v + side * .72, 1.2, .4, .42, darkSteel);
          bx(-half + 1.05, .85, v + side * .97, 1.25, .8, .1, accent); blk(-half + 1.05, v + side * .72, 1.25, .5, 0, 1.2);
        }
      }
      // Communal high table and a four-top.
      bx(.2, 1.05, 3.1, 3.0, .05, .85, wood); for (const u of [-1.1, 1.5]) bx(u, .52, 3.1, .08, 1.05, .6, darkSteel);
      blk(.2, 3.1, 3.0, .85, 0, 1.1);
      for (const u of [-.9, .2, 1.3]) for (const side of [-1, 1]) stool(u, 3.1 + side * .7);
      for (const u of [-.9, .2, 1.3]) pendant(u, 3.1, 2.35);
      table(2.6, 5.3, .9, .9); chair(2.6, 4.62, [0, -1]); chair(2.6, 5.98, [0, 1]); chair(1.92, 5.3, [-1, 0]);
      bx(-2.2, .55, .62, .95, 1.1, .5, brand); bx(-2.2, 1.12, .62, 1.0, .04, .55, white); blk(-2.2, .62, .95, .5, 0, 1.15);
      staff(.6, cv + .9, 'agent', cv - 2, { top: s.brand });
      staff(-1.0, D - 1.55, 'hawker', cv, { top: '#2a2a2a', apron: s.brand });
      diner(-half + 1.05, 1.85 - .72, -half + 1.05, 1.85, '#d0874f');
      diner(2.6, 4.62, 2.6, 5.3, '#5a7fa8');
    }

    if (s.kind === 'chicken') {
      const bricks = brickMaterial(); bricks.map.repeat.set(4, 1.6);
      ps(-half + .29, 1.72, (D - 1.2) / 2, D - 1.8, 3.3, bricks, 1);
      for (let u = -half + .6; u < half - .4; u += .32) bx(u, 3.3, 3.2, .1, .1, 5.8, wood, flat);
      counter(cu - 2.6, cu + 2.6, cv, { front: brand, top: accent });
      for (let u = -2.4; u < 2.5; u += .4) bx(u, .55, cv - .37, .14, .9, .02, accent, flat);
      pl(0, .58, cv - .39, .66, .66, logoMaterial(s));
      posMachines([-1.2, 1.2], cv - .1);
      bx(0, .5, D - .7, W - 1.4, 1.0, .75, steel); blk(0, D - .7, W - 1.4, .75, 0, 1.05);
      for (const u of [-3.4, -2.6, -1.8, -1.0]) { bx(u, 1.03, D - .7, .7, .08, .6, darkSteel); bx(u, 1.1, D - .7, .55, .05, .45, matte(0xc88a2c, .3)); }
      bx(2.2, 1.6, D - .75, 2.4, 1.2, .7, darkSteel);
      bx(2.2, 1.6, D - 1.11, 2.2, 1.0, .02, matte(0xffb46a, .3, 0, { emissive: 0xff8a2a, emissiveIntensity: .8, transparent: true, opacity: .75 }), flat);
      for (const u of [1.5, 2.2, 2.9]) for (const y of [1.3, 1.75]) b.cylinder(X(u), y, Z(D - .75), .16, .13, .26, pick([brand, white]), {}, 14);
      menuScreens(cv + .25, 'Chicken');
      for (const [u, v] of [[-2.9, 2.4], [-2.9, 4.8], [1.2, 3.0]]) {
        table(u, v, .9, .9); chair(u, v - .68, [0, -1], accent); chair(u, v + .68, [0, 1], accent); chair(u - .68, v, [-1, 0], accent); chair(u + .68, v, [1, 0], accent);
      }
      bx(-half + 2.3, 1.05, .55, 3.3, .05, .4, wood); blk(-half + 2.3, .55, 3.3, .4, 0, 1.1);
      for (const u of [-half + 1.2, -half + 2.3, -half + 3.4]) stool(u, 1.05);
      // Delivery pick-up shelf for the riders outside.
      bx(half - .52, 1.1, 2.0, .5, 2.2, 1.8, darkSteel); blk(half - .52, 2.0, .5, 1.8, 0, 2.2);
      for (const y of [.6, 1.2, 1.8]) for (const v of [1.4, 2.0, 2.6]) bx(half - .55, y, v, .34, .3, .4, pick([brand, white, m.paper]));
      ps(half - .78, 2.45, 2.0, 1.6, .3, textMaterial('DELIVERY PICK-UP', s.brand, '#FFFFFF'), -1);
      staff(-.5, cv + .9, 'ama', cv - 2, { top: s.accent, apron: s.brand });
      staff(.8, D - 1.5, 'agent', cv, { top: '#3b3b3b' });
      diner(1.2, 3.0 - .68, 1.2, 3.0, '#8e4f6b');
      // Two delivery bikes waiting at the kerb.
      for (const [i, u] of [[0, 2.8], [1, 4.0]]) {
        const [x, z] = s.at(u, -2.4), rot = [0, Math.PI / 2, 0];
        b.mesh(new THREE.TorusGeometry(.27, .07, 8, 20), black, x, .34, z - .62, { rotation: rot });
        b.mesh(new THREE.TorusGeometry(.27, .07, 8, 20), black, x, .34, z + .62, { rotation: rot });
        b.box(x, .62, z, .26, .3, 1.0, i ? brand : darkSteel); b.box(x, .82, z + .18, .3, .1, .55, black);
        b.line([x, .5, z - .62], [x, 1.05, z - .45], .025, darkSteel); b.box(x, 1.05, z - .45, .7, .04, .04, darkSteel);
        b.box(x, 1.18, z + .45, .5, .45, .5, brand); b.mesh(new THREE.PlaneGeometry(.4, .4), logoMaterial(s), x + .26, 1.18, z + .45, { shadow: false, rotation: [0, Math.PI / 2, 0] });
        b.block(x, z, .5, 1.7, 0, 1.4);
      }
    }

    if (s.kind === 'phone') {
      counter(cu - 2.4, cu + 2.4, cv, { front: brand, top: white });
      posMachines([-.8], cv - .1);
      bx(0, .5, D - .7, 4.5, 1.0, .7, white); blk(0, D - .7, 4.5, .7, 0, 1.0);
      for (const u of [-1.5, -.6, .4]) bx(u, 1.03, D - .7, .3, .02, .18, screenOff);
      bx(1.4, 1.3, D - .7, .05, .55, .05, darkSteel); bx(1.55, 1.55, D - .7, .35, .05, .12, lit, flat);
      pl(0, 2.35, D - .3, 4.0, 1.5, adMaterial(ADS.kasa));
      for (const sign of [-1, 1]) {
        const u = sign * (half - .32);
        ps(u - sign * .02, 1.6, D / 2 - .5, D - 3.2, 2.0, matte(0xe7e3ec, .8), -sign);
        for (let y = .8; y < 2.4; y += .38) for (let v = 1.3; v < D - 2.3; v += .3) bx(u - sign * .08, y, v, .06, .22, .14, pick(goods));
        blk(u - sign * .05, D / 2 - .5, .3, D - 3.2, 0, 2.4);
      }
      for (const u of [-2.0, 2.0]) {
        bx(u, .45, 3.6, 2.0, .9, .9, white); bx(u, .92, 3.6, 2.06, .04, .96, brand); blk(u, 3.6, 2.0, .9, 0, 1.0);
        for (let i = 0; i < 5; i++) { bx(u - .8 + i * .4, 1.0, 3.6, .14, .02, .26, black); bx(u - .8 + i * .4, 1.01, 3.6, .12, .005, .23, matte(0x2d4f7a, .2, 0, { emissive: 0x2d6fbf, emissiveIntensity: .5 }), flat); }
      }
      staff(.5, cv + .9, 'customer', cv - 2, { top: s.brand });
      staff(-1.0, D - 1.4, 'neighbor', D, { top: '#3a3a3a' });
    }

    if (s.kind === 'pharmacy') {
      counter(cu - 2.6, cu + 2.6, cv, { front: white, top: brand });
      bx(0, 1.55, cv - .05, 5.0, .9, .02, glassCase, flat);
      posMachines([1.4], cv - .1);
      pl(-1.3, 2.4, cv - .02, 2.2, .4, textMaterial('PRESCRIPTIONS', s.brand, '#FFFFFF'));
      for (const y of [.35, .8, 1.25, 1.7, 2.15]) { bx(0, y, D - .45, W - 1.4, .03, .5, white); stockU(-half + .8, half - .8, y + .02, D - .45, .18); }
      blk(0, D - .45, W - 1.4, .5, 0, 2.3);
      wallShelvesV(-half + .5, .8, cv - .8, [.4, .85, 1.3, 1.75], -1);
      wallShelvesV(half - .5, .8, cv - .8, [.4, .85, 1.3, 1.75], 1);
      gondola(0, 2.4, 4.8, [.35, .8, 1.25]);
      // Blood pressure corner.
      chair(-half + 1.4, 1.2, [0, -1], brand); bx(-half + 1.4, 1.0, 1.75, .5, .35, .3, white);
      ps(-half + .32, 2.45, 1.4, 1.2, .3, textMaterial('FREE BP CHECK', '#FFFFFF', s.brand), 1);
      // Green cross blade sign over the pavement.
      const crossMat = canvasMaterial(256, 256, (ctx) => { ctx.fillStyle = '#0D3B22'; ctx.fillRect(0, 0, 256, 256); ctx.fillStyle = '#2BE37A'; ctx.fillRect(98, 28, 60, 200); ctx.fillRect(28, 98, 200, 60); }, { glow: 1.1 });
      bx(half - .7, 3.9, -.42, .1, .9, .9, darkSteel);
      ps(half - .64, 3.9, -.42, .82, .82, crossMat, 1); ps(half - .76, 3.9, -.42, .82, .82, crossMat, -1);
      staff(.3, cv + .9, 'reader', cv - 2, { top: '#F4F4EF' });
    }

    if (s.kind === 'bakery') {
      bx(cu, .45, cv, 5.4, .9, .8, wood); blk(cu, cv, 5.4, .8, 0, 1.4);
      bx(cu, 1.12, cv, 5.4, .44, .8, glassCase, flat); bx(cu, 1.36, cv, 5.44, .03, .84, wood);
      for (let u = -2.4; u <= 2.4; u += .42) {
        b.ellipsoid(X(u), 1.0, Z(cv), .17, .09, .1, matte(pick([0xC98B3D, 0xD9A05A, 0xB5702F]), .7));
        b.cylinder(X(u + .2), .96, Z(cv - .2), .08, .08, .05, matte(0xE2B169, .7));
      }
      posMachines([2.4], cv + .1);
      for (const u of [-3.0, -1.0]) {
        bx(u, 1.2, D - .5, 1.6, 2.4, .5, wood); blk(u, D - .5, 1.6, .5, 0, 2.4);
        for (const y of [.5, .95, 1.4, 1.85]) for (let k = 0; k < 4; k++) b.ellipsoid(X(u - .6 + k * .4), y, Z(D - .55), .17, .1, .13, matte(pick([0xC98B3D, 0xE0B070, 0xA8642B]), .7));
      }
      bx(2.6, 1.0, D - .6, 2.0, 2.0, .7, steel); bx(2.6, 1.2, D - .96, 1.6, .4, .02, matte(0xff9a3d, .4, 0, { emissive: 0xff7a1a, emissiveIntensity: .9 }), flat);
      blk(2.6, D - .6, 2.0, .7, 0, 2.0);
      pl(-2.0, 2.65, D - .3, 2.6, 1.3, menuMaterial(s, s.products.slice(0, 4), 'Fresh today'));
      for (const [u, v] of [[-3.6, 1.6], [-1.4, 1.6], [3.4, 2.4]]) {
        b.cylinder(X(u), .74, Z(v), .36, .36, .04, white, {}, 20); b.cylinder(X(u), .37, Z(v), .04, .04, .74, darkSteel); blk(u, v, .72, .72, 0, .78);
        chair(u - .6, v, [-1, 0], accent); chair(u + .6, v, [1, 0], accent);
      }
      for (const u of [-3.6, -1.4]) pendant(u, 1.6, 2.4);
      staff(-.6, cv + .9, 'ama', cv - 2, { top: '#F6D7A7', apron: s.brand });
      diner(-1.4 - .6, 1.6, -1.4, 1.6, '#5f7d63');
    }

    if (s.kind === 'grocery') {
      // Checkout near the door, aisles behind, chillers along the back.
      bx(cu, .45, cv, 2.6, .9, .8, brand); bx(cu, .92, cv, 2.6, .04, .8, darkSteel); blk(cu, cv, 2.6, .8, 0, 1.0);
      bx(cu - .5, .93, cv, 1.4, .02, .5, black); posMachines([cu + .8], cv - .1);
      for (const u of [-3.4, -.9, 1.6]) gondola(u, 4.2, 7.8, [.25, .65, 1.05, 1.45]);
      for (let u = -half + .8; u < half - .7; u += 1.0) {
        bx(u, 1.05, D - .55, .96, 2.1, .7, darkSteel);
        bx(u, 1.1, D - .9, .86, 1.85, .02, matte(0xe8f6ff, .2, 0, { emissive: 0xdff1ff, emissiveIntensity: .35, transparent: true, opacity: .55 }), flat);
        for (const y of [.45, .9, 1.35, 1.8]) for (let k = 0; k < 5; k++) b.cylinder(X(u - .32 + k * .16), y, Z(D - .6), .04, .04, .26, pick(goods), {}, 8);
      }
      blk(0, D - .55, W - 1.2, .7, 0, 2.1);
      for (const [i, v] of [[0, 1.4], [1, 2.4]]) {
        bx(-half + 1.2, .4, v, 1.4, .8, .8, wood, { rotation: [0, 0, 0] }); blk(-half + 1.2, v, 1.4, .8, 0, .9);
        for (let k = 0; k < 14; k++) b.ellipsoid(X(-half + .65 + (k % 7) * .18), .86, Z(v - .2 + Math.floor(k / 7) * .3), .08, .08, .08, matte([0xF28C28, 0x7DB83A, 0xF2C230][i * 2 % 3 + k % 2], .6));
      }
      for (let k = 0; k < 6; k++) bx(dU + 1.4, .15 + k * .12, 1.0, .5, .1, .35, brand);
      pl(0, 2.7, D - .3, 4.5, .9, textMaterial('FRESH EVERY DAY', s.brand, '#FFFFFF', { width: 1024, height: 200 }));
      staff(cu, cv - 1.0, 'customer', cv + 2, { top: s.brand });
      staff(-2.15, 6.0, 'neighbor', 6.0, { top: s.brand });
    }

    if (s.kind === 'bank') {
      counter(-4.2, 4.2, cv, { front: matte(0x2b3a4f, .5), top: accent, h: 1.1 });
      for (const u of [-2.8, 0, 2.8]) {
        bx(u, 1.75, cv - .02, 2.6, 1.2, .02, glassCase, flat);
        pl(u, 2.5, cv - .05, .9, .3, textMaterial(String(dir > 0 ? [-2.8, 0, 2.8].indexOf(u) + 1 : 3 - [-2.8, 0, 2.8].indexOf(u)), s.brand, '#FFFFFF', { width: 256, height: 96 }));
      }
      for (const u of [-1.4, 1.4]) bx(u, 1.8, cv, .06, 1.4, .08, darkSteel);
      posMachines([-2.8, 0, 2.8], cv - .1);
      pl(0, 2.75, D - .3, 3.2, .7, fasciaMaterial(s, 3.2, .7));
      for (const [u0, u1] of [[-1.6, 1.6]]) for (const v of [3.6, 4.7]) {
        for (let u = u0; u <= u1 + .01; u += 1.6) { b.cylinder(X(u), .5, Z(v), .03, .03, 1.0, steel); b.cylinder(X(u), .02, Z(v), .16, .16, .03, steel); }
        bx(0, .9, v, u1 - u0, .03, .03, matte(0x7a1d2e, .8));
      }
      for (let v = 1.3; v < 5.6; v += .62) chair(-half + .75, v, [-1, 0], matte(0x2b3a4f, .6));
      // ATM in the lobby by the door.
      bx(half - .55, .85, 1.4, .5, 1.7, .8, darkSteel); blk(half - .55, 1.4, .5, .8, 0, 1.8);
      ps(half - .81, 1.25, 1.4, .5, .4, matte(0x123a6b, .3, 0, { emissive: 0x2a6fd0, emissiveIntensity: .6 }), -1);
      ps(half - .81, 1.75, 1.4, .6, .16, textMaterial('ATM', s.accent, s.brand, { width: 256, height: 80 }), -1);
      staff(-2.8, cv + .9, 'reader', cv - 2, { top: '#F4F4EF' });
      staff(2.8, cv + .9, 'agent', cv - 2, { top: '#2b3a4f' });
    }

    if (s.kind === 'fashion') {
      counter(cu - 1.8, cu + 1.8, cv, { front: accent, top: white });
      posMachines([.6], cv - .1);
      const cloth = [0xD6336C, 0xFFD43B, 0x1F9D55, 0x2F64C8, 0xFF7A1A, 0xF2F0EA, 0x14112B].map(c => matte(c, .85));
      for (const [u, v] of [[-3.2, 3.0], [0, 3.6], [3.2, 3.0]]) {
        bx(u, 1.55, v, 1.8, .03, .03, steel); for (const du of [-.85, .85]) bx(u + du, .78, v, .03, 1.56, .03, steel);
        for (let k = 0; k < 11; k++) bx(u - .75 + k * .15, 1.12, v, .05, .76, .42, cloth[(k + Math.round(u) + 70) % cloth.length]);
        blk(u, v, 1.8, .5, 0, 1.6);
      }
      for (const u of [-half + 2.0, half - 2.0]) {
        b.cylinder(X(u), .05, Z(.8), .25, .25, .05, darkSteel); b.cylinder(X(u), .5, Z(.8), .02, .02, 1.0, darkSteel);
        bx(u, 1.25, .8, .42, .6, .24, cloth[u < 0 ? 0 : 2]); bx(u, .85, .8, .48, .35, .28, cloth[u < 0 ? 1 : 3]);
        b.ellipsoid(X(u), 1.7, Z(.8), .1, .13, .1, white); blk(u, .8, .5, .5, 0, 1.8);
      }
      for (let v = 1.4; v < D - 3.5; v += .5) for (const y of [.5, 1.0, 1.5, 2.0]) for (let k = 0; k < 3; k++) bx(half - .45, y + k * .05, v, .32, .045, .38, cloth[(Math.round(v * 2) + k) % cloth.length]);
      blk(half - .45, (D - 2.1) / 2, .4, D - 4.1, 0, 2.2);
      ps(-half + .3, 1.3, 2.6, 1.0, 2.0, mirror, 1); ps(-half + .3, 1.3, 4.0, 1.0, 2.0, mirror, 1);
      for (const v of [D - 2.0]) { bx(-half + 1.2, 1.5, v, 1.8, 2.6, .04, matte(0x7a1d4a, .9)); }
      staff(.4, cv + .9, 'ama', cv - 2, { top: s.brand });
    }

    if (s.kind === 'chopbar') {
      counter(cu - 2.8, cu + 2.8, cv, { front: wood, top: steel });
      for (let i = 0; i < 4; i++) { const u = -2.1 + i * 1.4; b.cylinder(X(u), 1.25, Z(cv + .05), .3, .27, .42, steel, {}, 18); b.cylinder(X(u), 1.48, Z(cv + .05), .31, .31, .03, darkSteel, {}, 18); }
      bx(0, 1.6, D - .26, 2.4, 1.2, .04, black, flat);
      pl(-3.2, 2.5, D - .3, 2.8, 1.3, menuMaterial(s, s.products.slice(0, 4), 'Today’s pot', true));
      const red = matte(0xC8312E, .5), blue = matte(0x2F64C8, .5);
      for (const v of [1.8, 4.0]) {
        bx(-2.4, .76, v, 3.2, .05, .9, wood); for (const du of [-1.4, 1.4]) bx(-2.4 + du, .38, v, .06, .76, .7, wood);
        blk(-2.4, v, 3.2, .9, 0, .8);
        for (const side of [-1, 1]) bench(-2.4, v + side * .72, 3.0, 0, wood);
      }
      for (const [u, v] of [[2.8, 2.0], [2.8, 4.2]]) {
        table(u, v, .9, .9, { top: white }); chair(u, v - .68, [0, -1], red); chair(u, v + .68, [0, 1], blue); chair(u - .68, v, [-1, 0], red); chair(u + .68, v, [1, 0], blue);
      }
      // Veronica bucket hand-wash station by the door.
      b.cylinder(X(-half + .9), .9, Z(.8), .22, .2, .45, blue, {}, 16); b.cylinder(X(-half + .9), .45, Z(.8), .05, .05, .9, darkSteel);
      b.cylinder(X(-half + .9), .35, Z(1.15), .2, .15, .14, red, {}, 16); blk(-half + .9, .9, .5, .7, 0, 1.2);
      for (const [u, v] of [[-2.4, 2.9], [2.8, 3.1]]) { b.cylinder(X(u), 3.3, Z(v), .02, .02, .2, darkSteel); for (let k = 0; k < 3; k++) bx(u, 3.18, v, 1.1, .02, .12, wood, { rotation: [0, k * Math.PI / 3, 0] }); }
      staff(.2, cv + .9, 'ama', cv - 2, { top: s.accent, apron: '#F2F0EA' });
      diner(-3.2, 1.8 - .72, -3.2, 1.8, '#a8553c');
      diner(-1.4, 4.0 + .72, -1.4, 4.0, '#3d6b8f');
    }

    if (s.kind === 'salon') {
      counter(cu - 1.6, cu + 1.6, cv, { front: brand, top: white });
      for (const v of [1.6, 3.2, 4.8]) {
        ps(-half + .3, 1.55, v, .9, 1.3, mirror, 1); bx(-half + .45, 1.0, v, .3, .04, 1.0, white);
        for (let k = 0; k < 4; k++) b.cylinder(X(-half + .42), 1.08, Z(v - .3 + k * .2), .03, .03, .14, pick(goods), {}, 8);
        b.cylinder(X(-half + 1.25), .25, Z(v), .25, .28, .1, darkSteel, {}, 16); b.cylinder(X(-half + 1.25), .35, Z(v), .05, .05, .2, steel);
        bx(-half + 1.25, .5, v, .5, .12, .5, black); bx(-half + 1.5, .85, v, .08, .6, .5, black);
        blk(-half + 1.25, v, .6, .6, 0, .9);
      }
      for (const v of [2.0, 3.6]) {
        chair(half - .9, v, [1, 0], accent); b.ellipsoid(X(half - .95), 1.45, Z(v), .32, .28, .32, white);
        b.line([X(half - .6), 1.4, Z(v)], [X(half - .5), .05, Z(v)], .025, steel); blk(half - .9, v, .6, .6, 0, 1.6);
      }
      for (const u of [-2.2, -.6]) { bx(u, .7, D - .7, .7, .3, .55, white); b.cylinder(X(u), .4, Z(D - .7), .06, .06, .6, steel); bx(u, .5, D - 1.4, .55, .1, .9, black); }
      bx(2.4, .75, 1.4, 1.2, .04, .6, white); bx(2.4, .37, 1.4, .1, .74, .4, darkSteel); blk(2.4, 1.4, 1.2, .6, 0, .8);
      chair(2.4, 2.0, [0, 1], accent);
      pl(2.5, 2.4, D - .3, 2.2, 1.2, adMaterial(ADS.glow));
      staff(-half + 1.25, 2.1, 'ama', 1.6, { top: s.brand });
      staff(0, cv + .9, 'customer', cv - 2, { top: '#F4F4EF' });
      diner(-half + 1.25, 1.6, -half + .3, 1.6, '#c27a3c');
    }
  }

  // Opening hours: at closing time the lights go down and the shutter comes down (and blocks the
  // doorway). A shop never closes on a player who is still inside; it waits until they leave.
  function setHour(hour) {
    const night = 1 - THREE.MathUtils.smoothstep(Math.sin((hour - 6) * Math.PI / 12), -.09, .27);
    for (const front of fronts) {
      front.wanted = isOpenAt(front.shop, hour);
      if (front.entryLight) front.entryLight.intensity = front.wanted ? 13 + 30 * night : 0;
    }
  }
  function start(physics) {
    fronts.forEach((front, i) => {
      front.move = physics.movingObstacle(2000 + i * 20, 2000, front.shop.width - 1.0, .3, 3.0);
      front.parked = [2000 + i * 20, 2000];
    });
  }
  function settle(front, player) {
    if (front.wanted === front.open) return;
    const { bounds } = front.shop;
    const inside = player.x > bounds.left && player.x < bounds.right && player.z > bounds.front && player.z < bounds.back;
    if (!front.wanted && inside) return;
    front.open = front.wanted;
    front.light.intensity = front.open ? 20 : 0;
    front.lit.emissiveIntensity = front.open ? 1.2 : .04;
    front.lit.color.set(front.open ? 0xffffff : 0x8a8a8a);
    const [x, z] = front.open ? front.parked : front.place;
    front.move?.(x, z, true);
  }

  // Sliding doors open as you approach. Each pair is heard once as it starts to open or close.
  const doorNoises = [];
  function tick(dt, player, pedestrians = []) {
    for (const front of fronts) {
      settle(front, player);
      front.t = THREE.MathUtils.damp(front.t, front.open ? 0 : 1, 1.6, dt);
      front.shutter.scale.y = Math.max(.001, front.t);
      front.shutter.visible = front.t > .01;
    }
    const nearby = [player, ...pedestrians];
    for (const door of doors) {
      const near = door.front.open && nearby.some(p => (door.point[0] - p.x) ** 2 + (door.point[1] - p.z) ** 2 < 2.6 ** 2);
      if (door === door.front.doors[0] && door.near !== undefined && near !== door.near && doorNoises.length < 8)
        doorNoises.push({ x: door.point[0], z: door.point[1], opening: near });
      door.near = near;
      door.t = THREE.MathUtils.damp(door.t, near ? 1 : 0, 5, dt);
      door.leaf.position.x = THREE.MathUtils.lerp(door.closed, door.open, door.t);
    }
  }
  const isOpen = id => fronts.find(front => front.shop.id === id)?.open ?? true;
  return { tick, spots, setHour, start, isOpen, doorNoises: () => doorNoises.splice(0) };
}

// ---- Street advertising ------------------------------------------------------
export const ADS = {
  chale: { bg: '#FF7A1A', fg: '#FFFFFF', accent: '#26211F', kind: 'chicken', title: 'CHALE, IT’S CRUNCHY', line: '2-piece & fries · ' + playPrice(45), small: 'Chale Chicken · Junction Road' },
  akwaaba: { bg: '#0FA3A3', fg: '#FFF6E4', accent: '#FF6B4A', kind: 'burger', title: 'THE BIG AKWAABA', line: 'Double patty · ' + playPrice(55), small: 'Akwaaba Burger · open till late' },
  kasa: { bg: '#7B3FE4', fg: '#FFFFFF', accent: '#FFD43B', kind: 'phone', title: '10 GB FOR ' + playPrice(20), line: 'Data that keeps up with you', small: 'Kasa Mobile · dial *505#' },
  bank: { bg: '#123A6B', fg: '#FFFFFF', accent: '#E8B33A', kind: 'bank', title: 'SAVE SMALL, GROW BIG', line: 'Open an account in 10 minutes', small: 'Cedi Trust Bank' },
  mall: { bg: '#14112B', fg: '#FFFFFF', accent: '#FFD43B', kind: 'chopbar', title: 'FOOD COURT, LEVEL 2', line: 'Mango Junction Mall', small: 'Lunch from ' + playPrice(18) },
  frozy: { bg: '#2DD4E8', fg: '#14112B', accent: '#FFFFFF', kind: 'grocery', title: 'COOL DOWN WITH FROZY', line: 'Ice cream from the cart · ' + playPrice(5), small: 'Look for the bell' },
  everyday: { bg: '#E2322F', fg: '#FFFFFF', accent: '#FFD43B', kind: 'grocery', title: 'FRESH EVERY DAY', line: 'Rice, oil, tins & more', small: 'Everyday Supermarket' },
  glow: { bg: '#9B4DCA', fg: '#FFFFFF', accent: '#FFC2E0', kind: 'salon', title: 'BRAIDS FROM ' + playPrice(250), line: 'Walk-ins welcome', small: 'Glow Beauty Salon' },
  pharmacy: { bg: '#1F9D55', fg: '#FFFFFF', accent: '#FFFFFF', kind: 'pharmacy', title: 'ASK YOUR PHARMACIST', line: 'Free blood pressure checks', small: 'Nkwa Pharmacy' },
};
const adCache = new Map();
export function adMaterial(ad, portrait = false) {
  const key = ad.title + (portrait ? ':p' : '');
  if (adCache.has(key)) return adCache.get(key);
  const material = portrait ? canvasMaterial(512, 852, ctx => {
    ctx.fillStyle = ad.bg; ctx.fillRect(0, 0, 512, 852);
    ctx.fillStyle = ad.accent; ctx.globalAlpha = .18;
    for (let i = -4; i < 8; i++) { ctx.beginPath(); ctx.moveTo(i * 110, 852); ctx.lineTo(i * 110 + 300, 0); ctx.lineTo(i * 110 + 340, 0); ctx.lineTo(i * 110 + 40, 852); ctx.fill(); }
    ctx.globalAlpha = 1;
    drawLogo(ctx, { kind: ad.kind, brand: ad.bg, accent: ad.accent }, 256, 210, 140);
    ctx.fillStyle = ad.fg; ctx.textAlign = 'center';
    const words = ad.title.split(' '), lines = [];
    for (const w of words) { const last = lines.at(-1); if (last && (last + ' ' + w).length <= 10) lines[lines.length - 1] = last + ' ' + w; else lines.push(w); }
    ctx.font = '900 58px Unbounded, Arial Black, sans-serif';
    lines.slice(0, 3).forEach((l, i) => ctx.fillText(l, 256, 450 + i * 70, 470));
    ctx.font = '800 28px Manrope, Arial, sans-serif'; ctx.fillStyle = ad.accent === '#FFFFFF' ? ad.fg : ad.accent;
    ctx.fillText(ad.line, 256, 450 + Math.min(lines.length, 3) * 70 + 10, 470);
    ctx.fillStyle = '#00000044'; ctx.fillRect(0, 780, 512, 72);
    ctx.fillStyle = '#FFFFFF'; ctx.font = '800 22px Manrope, Arial, sans-serif'; ctx.fillText(ad.small.toUpperCase(), 256, 825, 480);
  }, { glow: .4 }) : canvasMaterial(1024, 512, ctx => {
    ctx.fillStyle = ad.bg; ctx.fillRect(0, 0, 1024, 512);
    ctx.fillStyle = ad.accent; ctx.globalAlpha = .18;
    for (let i = -4; i < 12; i++) { ctx.beginPath(); ctx.moveTo(i * 120, 512); ctx.lineTo(i * 120 + 260, 0); ctx.lineTo(i * 120 + 300, 0); ctx.lineTo(i * 120 + 40, 512); ctx.fill(); }
    ctx.globalAlpha = 1;
    drawLogo(ctx, { kind: ad.kind, brand: ad.bg, accent: ad.accent }, 830, 230, 150);
    ctx.fillStyle = ad.fg; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    const words = ad.title.split(' '), lines = [];
    for (const w of words) { const last = lines.at(-1); if (last && (last + ' ' + w).length <= 12) lines[lines.length - 1] = last + ' ' + w; else lines.push(w); }
    ctx.font = '900 84px Unbounded, Arial Black, sans-serif';
    lines.slice(0, 3).forEach((l, i) => ctx.fillText(l, 56, 130 + i * 96, 640));
    ctx.font = '800 38px Manrope, Arial, sans-serif'; ctx.fillStyle = ad.accent === '#FFFFFF' ? ad.fg : ad.accent;
    ctx.fillText(ad.line, 58, 130 + Math.min(lines.length, 3) * 96 + 10, 680);
    ctx.fillStyle = '#00000044'; ctx.fillRect(0, 452, 1024, 60);
    ctx.fillStyle = '#FFFFFF'; ctx.font = '800 28px Manrope, Arial, sans-serif'; ctx.fillText(ad.small.toUpperCase(), 56, 492, 900);
  }, { glow: .28 });
  adCache.set(key, material);
  return material;
}

// Seated customers and the staff behind each counter. In the food places the diners have a meal
// on the table and eat it, a bite every few seconds. Everyone goes home when the shop closes.
const EATERIES = new Set(['burger', 'chicken', 'bakery', 'chopbar']);
function mealParts(kind, brand) {
  const parts = [];
  const add = (geometry, color, x, y, z) => parts.push({ geometry: geometry.translate(x, y, z), color });
  const cup = () => add(new THREE.CylinderGeometry(.036, .03, .12, 12), brand, .16, .06, -.06);
  if (kind === 'burger') {
    add(new THREE.BoxGeometry(.38, .02, .28), brand, 0, .01, 0);
    add(new THREE.CylinderGeometry(.055, .055, .025, 14), '#c98a3e', -.04, .034, .02);
    add(new THREE.CylinderGeometry(.057, .057, .014, 14), '#5a3420', -.04, .053, .02);
    add(new THREE.SphereGeometry(.056, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), '#d79b4a', -.04, .06, .02);
    add(new THREE.BoxGeometry(.06, .08, .035), '#d8332a', .08, .06, .07);
    cup();
  } else if (kind === 'chicken') {
    add(new THREE.CylinderGeometry(.08, .065, .11, 14), '#f4f1ea', -.03, .055, .02);
    add(new THREE.SphereGeometry(.05, 10, 7), '#b5651d', -.05, .12, .02);
    add(new THREE.SphereGeometry(.045, 10, 7), '#a85a19', .0, .115, .04);
    cup();
  } else if (kind === 'bakery') {
    add(new THREE.CylinderGeometry(.11, .1, .012, 18), '#f6f3ec', -.03, .006, .01);
    add(new THREE.SphereGeometry(.06, 12, 8).scale(1.4, .7, 1), '#c88a4a', -.03, .04, .01);
    add(new THREE.CylinderGeometry(.04, .035, .09, 12), '#efe7da', .15, .045, -.05);
  } else {
    add(new THREE.CylinderGeometry(.12, .08, .08, 18), '#efe2c6', -.02, .04, .01);
    add(new THREE.CylinderGeometry(.1, .1, .01, 18), '#c0431f', -.02, .07, .01);
    add(new THREE.SphereGeometry(.05, 12, 8), '#f3ecd9', -.04, .085, .0);
    add(new THREE.CylinderGeometry(.05, .045, .05, 12), '#d9a441', .17, .025, -.06);
  }
  return parts;
}

export async function highStreetPeople(scene, spots, highStreet, speech) {
  const surfaces = scene.children.filter(o => o.isMesh && !o.material.transparent);
  const ray = new THREE.Raycaster();
  const meals = [];
  const cast = await Promise.all(spots.map(async (spot, i) => {
    const model = spot.kind === 'diner' ? 'diner' : spot.model;
    // The agent and hawker rigs only carry a service stance; the others have a plain idle.
    const person = await actor(scene, model, spot.kind === 'diner' ? 'Seated' : model === 'agent' || model === 'hawker' ? 'Serve' : 'Idle');
    dressStreetPerson(person, { top: spot.top, bottom: ['#3d4545', '#2f3a4a', '#4a3d35'][i % 3], hair: ['wrap', 'crop', 'puff', 'braids'][i % 4], hairColor: 0x3d3128, ...(spot.apron ? { apron: spot.apron } : {}) });
    person.group.position.set(spot.at[0], .012, spot.at[1]);
    person.group.rotation.y = Math.atan2(spot.at[0] - spot.toward[0], spot.at[1] - spot.toward[1]);
    const shop = businesses.find(b => b.id === spot.shop);
    let eater = null;
    if (spot.kind === 'diner' && EATERIES.has(shop.kind)) {
      // Find the table top in front of the seat, then set the meal on it.
      const fx = spot.toward[0] - spot.at[0], fz = spot.toward[1] - spot.at[1], length = Math.hypot(fx, fz) || 1;
      const point = new THREE.Vector3(spot.at[0] + fx / length * .44, 1.5, spot.at[1] + fz / length * .44);
      ray.set(point, new THREE.Vector3(0, -1, 0));
      const hit = ray.intersectObjects(surfaces, false).find(h => h.point.y > .5 && h.point.y < 1.25);
      if (hit) {
        const yaw = Math.atan2(fx, fz);
        meals.push({ parts: mealParts(shop.kind, shop.brand), x: point.x, y: hit.point.y, z: point.z, yaw });
        eater = { reach: arm(person, 'Right'), plate: new THREE.Vector3(point.x, hit.point.y + .06, point.z),
          head: person.body.getObjectByName('Head'), forward: [fx / length, fz / length], clock: -(i % 5) * 1.3, gap: 3 + (i % 4) };
      }
    }
    return { person, spot, eater, hair: ['wrap', 'crop', 'puff', 'braids'][i % 4], model };
  }));
  // The clerk at each counter (the staff member standing nearest it) talks to customers.
  const welcomed = {};
  let inside = null;
  if (speech) for (const shop of businesses) {
    const [cx, cz] = shop.at(shop.counter.u, shop.counter.v);
    const clerk = cast.filter(c => c.spot.kind === 'staff' && c.spot.shop === shop.id)
      .sort((a, b) => Math.hypot(a.spot.at[0] - cx, a.spot.at[1] - cz) - Math.hypot(b.spot.at[0] - cx, b.spot.at[1] - cz))[0];
    if (!clerk) continue;
    const voice = clerk.model === 'ama' || clerk.hair !== 'crop' ? 'f' : 'm';
    const say = text => highStreet.isOpen(shop.id) && speech.say(clerk.person, text, { voice, cast: 'staff', rate: [1, .96, 1.04][shop.id.length % 3] });
    speech.staff[shop.id] = {
      person: clerk.person, name: shop.clerk ?? CLERKS[shop.id], shop, voice, say,
      next: () => say(speech.pick(nextLines())),
      thanks: () => say(speech.pick(thanksFor(EATERIES.has(shop.kind)))),
      welcome: () => say(speech.pick(welcomeFor(shop, speech.hour))),
    };
  }
  // All the meals are one mesh.
  if (meals.length) {
    const geometries = [];
    for (const { parts, x, y, z, yaw } of meals) for (const { geometry, color } of parts) {
      const tint = new THREE.Color(color), count = geometry.attributes.position.count, colors = new Float32Array(count * 3);
      for (let k = 0; k < count; k++) colors.set([tint.r, tint.g, tint.b], k * 3);
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geometries.push(geometry.rotateY(yaw).translate(x, y, z));
    }
    const table = new THREE.Mesh(mergeGeometries(geometries.map(g => g.index ? g.toNonIndexed() : g)), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 }));
    table.receiveShadow = true;
    scene.add(table);
  }
  const mouth = new THREE.Vector3(), target = new THREE.Vector3(), { smoothstep } = THREE.MathUtils;
  return {
    tick(dt, player) {
      // Walking into an open shop: the clerk says hello (not every time you step in and out).
      const shop = businessAt(player.x, player.z);
      if (shop?.id !== inside) {
        inside = shop?.id ?? null;
        const clerk = shop && speech?.staff[shop.id];
        if (clerk && !(welcomed[shop.id] > performance.now() - 60000)) {
          welcomed[shop.id] = performance.now();
          speech.after(.7, () => businessAt(player.x, player.z) === shop && clerk.welcome());
        }
      }
      for (const { person, spot, eater } of cast) {
        const p = person.group.position;
        const visible = Math.abs(p.x - player.x) < 24 && Math.abs(p.z - player.z) < 24 && highStreet.isOpen(spot.shop);
        person.group.visible = visible;
        if (!visible) continue;
        person.animate(dt, 0, 0, 0, .05);
        if (!eater) continue;
        // A bite: hand to the plate, up to the mouth, back down.
        eater.clock += dt;
        const cycle = 2.4 + eater.gap, phase = (eater.clock % cycle) / 2.4;
        if (eater.clock < 0 || phase >= 1) continue;
        const weight = smoothstep(phase, 0, .2) * (1 - smoothstep(phase, .8, 1));
        const lift = smoothstep(phase, .28, .5) * (1 - smoothstep(phase, .62, .82));
        person.body.updateMatrixWorld(true);
        eater.head.getWorldPosition(mouth);
        mouth.x += eater.forward[0] * .13; mouth.z += eater.forward[1] * .13; mouth.y += .03;
        target.copy(eater.plate).lerp(mouth, lift);
        eater.reach(target, weight);
      }
    },
  };
}
