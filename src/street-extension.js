// Junction Road continues west past the old end of the street: pavements, kerbs, lane
// markings, street lamps and the advertising boards along it.
import * as THREE from 'three';
import { ADS, adMaterial } from './business-builder.js';

export const extensionLamps = [[-21, 7.2], [-35, 7.2], [-49, 7.2], [-62, 7.2], [-29, 20.7], [-43, 20.7], [-57, 20.7]];

export function buildStreetExtension(b, m) {
  const { box, cylinder, line, mesh, block } = b;
  const flat = { shadow: false };
  const post = new THREE.MeshStandardMaterial({ color: 0x2c2f33, roughness: .5, metalness: .4 });
  const lampHead = new THREE.MeshStandardMaterial({ color: 0xffe6bc, emissive: 0xffcb86, emissiveIntensity: 1.2 });

  // Pavements, gutter, kerbs and road paint from x -65 to the original street.
  box(-44.15, -.113, 5.41, 42.3, .19, 4.69, m.curb, flat);
  box(-43.15, -.106, 7.99, 44.3, .2, .36, m.gutter, flat);
  box(-45.4, -.104, 20.55, 39.8, .195, 3.13, m.curb, flat);
  let seed = 917;
  const random = () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
  for (let row = 0; row < 7; row++) {
    for (let x = -65 + (row % 2) * .32; x < -18.8; x += .66) {
      box(x, -.037 + random() * .006, 3.11 + row * .68, .646, .08, .665, m.paver[Math.floor(random() * m.paver.length)], flat);
    }
  }
  for (let x = -64.9; x < -20.7; x += .82) {
    box(x, -.017, 7.72, .803, .12, .19, m.curb, flat);
    box(x, -.049, 8.26, .803, .095, .14, m.curb, flat);
    box(x, -.023, 19.0, .803, .113, .14, m.curb, flat);
  }
  for (let x = -64; x < -22; x += 4.8) box(x, -.060, 13.45, 2.05, .004, .10, m.paint, flat);

  // Street lamps with a single arm over the road.
  for (const [x, z] of extensionLamps) {
    const out = z < 13 ? 1 : -1;
    cylinder(x, 2.9, z, .06, .09, 5.8, post);
    cylinder(x, .12, z, .16, .18, .24, post);
    line([x, 5.7, z], [x, 6.05, z + out * 1.1], .04, post);
    box(x, 6.0, z + out * 1.25, .26, .1, .55, post);
    box(x, 5.94, z + out * 1.25, .2, .02, .45, lampHead, flat);
    block(x, z, .3, .3, 0, 5.8);
  }

  // Rooftop billboards facing the road.
  function billboard(x, z, y, facing, ad, w = 7.2, h = 3.4) {
    const rot = facing > 0 ? 0 : Math.PI;
    for (const dx of [-w * .32, w * .32]) {
      line([x + dx, y - h / 2 - 1.3, z - facing * .9], [x + dx, y - h / 2, z], .06, post);
      box(x + dx, y - h / 2 - .6, z, .14, 1.3, .14, post);
    }
    box(x, y, z - facing * .08, w + .25, h + .25, .14, post);
    mesh(new THREE.PlaneGeometry(w, h), adMaterial(ad), x, y, z + facing * .005, { ...flat, rotation: [0, rot, 0] });
    mesh(new THREE.PlaneGeometry(w, h), adMaterial(ADS.mall), x, y, z - facing * .16, { ...flat, rotation: [0, rot + Math.PI, 0] });
    for (const dx of [-w * .3, 0, w * .3]) {
      line([x + dx, y + h / 2 + .15, z - facing * .05], [x + dx, y + h / 2 + .45, z + facing * .7], .03, post);
      box(x + dx, y + h / 2 + .45, z + facing * .75, .3, .08, .16, lampHead, flat);
    }
  }
  billboard(-34, -.6, 7.6, 1, ADS.akwaaba);
  billboard(-58, -.6, 7.8, 1, ADS.kasa);
  billboard(-18.6, 24.8, 7.95, -1, ADS.bank, 7.6, 3.4);
  billboard(-44.5, 24.8, 6.6, -1, ADS.chale);

  // A tall roadside board at the east end, angled to be read walking toward Market Lane.
  {
    const x = 19.6, z = 3.6, angle = -.95, w = 6.4, h = 3.0, y = 6.8;
    cylinder(x, (y - h / 2) / 2, z, .2, .26, y - h / 2, post);
    const nx = Math.sin(angle), nz = Math.cos(angle);
    mesh(new THREE.BoxGeometry(w + .25, h + .25, .16), post, x - nx * .1, y, z - nz * .1, { rotation: [0, angle, 0] });
    mesh(new THREE.PlaneGeometry(w, h), adMaterial(ADS.everyday), x + nx * .0, y, z + nz * .0, { ...flat, rotation: [0, angle, 0] });
    mesh(new THREE.PlaneGeometry(w, h), adMaterial(ADS.frozy), x - nx * .2, y, z - nz * .2, { ...flat, rotation: [0, angle + Math.PI, 0] });
  }

  // Double-sided lightbox panels at the kerb, read by people walking along the pavement.
  const lightboxes = [
    [-25.2, 6.75, ADS.chale, ADS.pharmacy], [-38.6, 6.75, ADS.everyday, ADS.akwaaba], [-52.4, 6.75, ADS.glow, ADS.kasa],
    [-12.8, 6.75, ADS.akwaaba, ADS.chale],
    [-35.5, 20.6, ADS.bank, ADS.frozy], [-50.2, 20.6, ADS.mall, ADS.glow],
  ];
  for (const [x, z, a, c] of lightboxes) {
    box(x, 1.25, z, .16, 2.3, 1.36, post);
    box(x, .06, z, .3, .12, 1.5, post);
    mesh(new THREE.PlaneGeometry(1.2, 2.0), adMaterial(a, true), x + .085, 1.3, z, { ...flat, rotation: [0, Math.PI / 2, 0] });
    mesh(new THREE.PlaneGeometry(1.2, 2.0), adMaterial(c, true), x - .085, 1.3, z, { ...flat, rotation: [0, -Math.PI / 2, 0] });
    block(x, z, .3, 1.4, 0, 2.4);
  }

  // Litter bins and planters along the new pavement.
  const bin = new THREE.MeshStandardMaterial({ color: 0x2f6b4a, roughness: .6 });
  for (const x of [-28.5, -45.5, -60]) {
    cylinder(x, .45, 6.95, .24, .21, .9, bin, {}, 14);
    block(x, 6.95, .5, .5, 0, .9);
  }
}
