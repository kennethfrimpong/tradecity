// The far west end of Junction Road. Road works fence off the pavements where the playable
// street stops (the traffic lanes stay open), and past them the town carries on into the haze:
// shopfronts, upstairs flats, water tanks on the roofs and electricity poles. Nothing here can
// be entered; it is there so the street doesn't end in open sand.
import * as THREE from 'three';
import { streetWest } from './high-street.js';

const END = -150;           // where the backdrop stops (well inside the haze)

function seeded(seed) {
  return () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
}
const paint = color => new THREE.MeshStandardMaterial({ color, roughness: .9 });

function closedSign() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f4f0e6'; ctx.fillRect(0, 0, 1024, 512);
  ctx.fillStyle = '#d8342b'; ctx.fillRect(0, 0, 1024, 150);
  // Diagonal warning stripes along the bottom.
  ctx.save(); ctx.beginPath(); ctx.rect(0, 440, 1024, 72); ctx.clip();
  for (let x = -80; x < 1100; x += 80) { ctx.fillStyle = '#d8342b'; ctx.beginPath(); ctx.moveTo(x, 512); ctx.lineTo(x + 40, 512); ctx.lineTo(x + 112, 440); ctx.lineTo(x + 72, 440); ctx.fill(); }
  ctx.restore();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff'; ctx.font = '900 96px Unbounded, Arial, sans-serif'; ctx.fillText('ROAD WORKS', 512, 80, 960);
  ctx.fillStyle = '#14112B'; ctx.font = '800 54px Manrope, Arial, sans-serif';
  ctx.fillText('No pedestrians past this point', 512, 225, 960);
  ctx.fillStyle = '#4a4560'; ctx.font = '700 40px Manrope, Arial, sans-serif';
  ctx.fillText('All shops open · drive slowly', 512, 320, 960);
  ctx.fillText('Sorry for the inconvenience', 512, 380, 960);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map, roughness: .7 });
}

export function buildWestEnd(b, m) {
  const { box, cylinder, line, mesh, ellipsoid } = b;
  const flat = { shadow: false }, far = { shadow: false };
  const random = seeded(4407);
  const dark = paint(0x2a2b2e), glass = paint(0x3d4a52), shutter = m.zinc, white = paint(0xf2efe6), red = paint(0xd8342b);
  const orange = paint(0xf06a1d), tank = paint(0x1c1d20), pole = paint(0x5a4a3a), cable = paint(0x1d1d1d);
  const walls = [m.cream, m.yellow, m.blue, m.peach, m.green, m.chalk];
  const awnings = [paint(0xb84a3a), paint(0x2f6b8a), paint(0xd9a52e), paint(0x3f7d4e), paint(0x7b3fa0)];
  const boards = [paint(0xffd43b), paint(0xe2322f), paint(0x0fa3a3), paint(0xff7a1a), paint(0x1f9d55), paint(0xf4f0e6)];

  // The road, its pavements and the ground carry on west.
  // Each piece starts where the existing one stops, so no two surfaces overlap and flicker.
  const strip = (from, y, z, h, d, material) => box((from + END - 8) / 2, y, z, from - END + 8, h, d, material, flat);
  strip(-95, -.29, 8.1, .40, 69, m.earth);
  strip(-80.5, -.178, 13.3, .22, 11.5, m.asphalt);
  strip(-65.3, -.113, 5.41, .19, 4.69, m.curb);
  strip(-65.3, -.104, 20.55, .195, 3.13, m.curb);
  for (let x = streetWest - 2; x > END; x -= 4.8) box(x, -.060, 13.45, 2.05, .004, .10, m.paint, flat);

  // A row of buildings along each side. South fronts face north at z 2.6, north fronts face
  // south at z 22, as on the playable street.
  for (const [face, dir] of [[2.6, -1], [22, 1]]) {
    let x = streetWest - .4;
    while (x > END) {
      const width = 6 + random() * 6, height = 3.6 + Math.floor(random() * 3) * 2.9 + random() * .6, depth = 9;
      const cx = x - width / 2, cz = face + dir * depth / 2, front = face - dir * .02;
      const wall = walls[Math.floor(random() * walls.length)];
      box(cx, height / 2, cz, width - .2, height, depth, wall, far);
      // Parapet and a roof edge.
      box(cx, height + .25, face + dir * .15, width - .2, .5, .3, wall, far);
      // Ground floor: a shop with its shutter down, or an open front with an awning and a board.
      const shop = random() < .75;
      if (shop) {
        const open = random() < .45;
        box(cx, 1.35, front, width - 1.4, 2.5, .06, open ? glass : shutter, far);
        if (open) {
          box(cx, 2.85, face - dir * .7, width - .9, .08, 1.4, awnings[Math.floor(random() * awnings.length)], far);
        } else for (let y = .3; y < 2.6; y += .22) box(cx, y, front - dir * .02, width - 1.42, .03, .02, dark, far);
        box(cx, 3.3, front - dir * .03, Math.min(width - 1.2, 5), .7, .08, boards[Math.floor(random() * boards.length)], far);
      } else {
        box(cx - width / 4, 1.1, front, 1.0, 2.2, .06, dark, far);
        for (const wx of [cx + .4, cx + width / 4 + .3]) box(wx, 1.6, front, .9, 1.1, .06, glass, far);
      }
      // Upstairs windows, a balcony now and then, and a water tank on many roofs.
      for (let y = 5.0; y < height - .6; y += 2.9) {
        const count = Math.max(1, Math.floor(width / 2.4));
        for (let i = 0; i < count; i++) {
          const wx = x - width + (i + .5) * width / count;
          box(wx, y, front, 1.0, 1.25, .06, glass, far);
          box(wx, y - .7, front - dir * .05, 1.2, .1, .14, wall, far);
        }
        if (random() < .3) {
          box(cx, y - 1.0, face - dir * .55, width * .6, .12, 1.1, m.zinc, far);
          for (let rx = cx - width * .3; rx <= cx + width * .3; rx += .5) box(rx, y - .55, face - dir * 1.05, .04, .9, .04, dark, far);
        }
      }
      if (random() < .55) {
        const tx = cx + (random() - .5) * width * .5, tz = cz + dir * (1 + random() * 2);
        cylinder(tx, height + .75, tz, .62, .62, 1.5, tank, far, 14);
        cylinder(tx, height + 1.55, tz, .25, .62, .2, tank, far, 14);
      }
      x -= width + (random() < .2 ? 1.2 + random() * 2 : 0);
    }
  }

  // Electricity poles along both pavements, with the cables sagging between them.
  for (const z of [7.4, 19.4]) {
    let last = null;
    for (let x = streetWest - 4; x > END; x -= 22) {
      cylinder(x, 4.5, z, .1, .14, 9, pole, far, 8);
      box(x, 8.4, z, .12, .12, 1.8, pole, far);
      if (last) for (const dz of [-.8, 0, .8]) {
        const sag = [(last + x) / 2, 7.6, z + dz];
        line([last, 8.45, z + dz], sag, .015, cable, far);
        line(sag, [x, 8.45, z + dz], .015, cable, far);
      }
      last = x;
    }
  }

  // Road works where the street stops. The pavements are fenced off (pedestrians can't go on),
  // while both traffic lanes stay open between lines of cones, with the sign on the centre line.
  const bx = streetWest + .35;
  for (const z of [3.6, 5.65, 20.25]) {
    for (const dz of [-.85, .85]) { box(bx, .5, z + dz, .08, 1.0, .08, white); box(bx, .03, z + dz, .5, .06, .12, dark); }
    for (let k = 0; k < 6; k++) box(bx, .85, z - .75 + k * .3 + .15, .05, .22, .3, k % 2 ? white : red);
    box(bx, .45, z, .05, .12, 1.8, red);
  }
  for (let x = bx + 2; x > bx - 14; x -= 3) for (const z of [8.9, 12.6, 14.85, 18.55]) {
    cylinder(x, .3, z, .05, .2, .6, orange, {}, 12);
    cylinder(x, .38, z, .085, .12, .1, white, {}, 12);
    box(x, .02, z, .4, .04, .4, dark);
  }
  const sign = closedSign();
  for (const dz of [-.75, .75]) cylinder(bx + .5, .9, 13.72 + dz, .04, .04, 1.8, dark, {}, 8);
  box(bx + .5, 1.55, 13.72, .05, 1.0, 2.0, dark);
  mesh(new THREE.PlaneGeometry(1.92, .94), sign, bx + .53, 1.55, 13.72, { ...flat, rotation: [0, Math.PI / 2, 0] });
  ellipsoid(bx - 3.4, .1, 4.9, 2.4, .9, 1.6, m.earth, flat);
  ellipsoid(bx - 6.2, .05, 5.4, 1.6, .6, 1.2, paint(0x8d8a82), flat);
  const concrete = new THREE.MeshStandardMaterial({ color: 0x9b978c, roughness: .95, side: THREE.DoubleSide });
  for (const [px, py, pz] of [[0, .45, 0], [0, .45, 1.0], [0, 1.25, .5]]) {
    const geometry = new THREE.CylinderGeometry(.45, .45, 2.4, 16, 1, true);
    mesh(geometry, concrete, bx - 3.5 + px, py, 20.1 + pz, { rotation: [0, 0, Math.PI / 2] });
  }
}
