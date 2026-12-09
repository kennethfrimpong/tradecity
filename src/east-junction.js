import * as THREE from 'three';
import { parkAccess } from './accra-park-layout.js';
import { eastApproachBuildings, eastBenches, eastBlocks, eastBuildings, eastCrossings, eastEntry, eastJunction, eastLamps, eastRoads, eastShopHeight, eastSquare, eastTrees, gardenMarketGates, lanternGate, lanternRoads } from './east-junction-layout.js';

export function buildEastJunction(b, m, sign, scene) {
  const { box, block, cylinder, floor, line, mesh } = b;
  const flat = { shadow: false };
  const paint = color => new THREE.MeshStandardMaterial({ color, roughness: .83 });
  const trim = paint('#e3d4b6'), timber = paint('#6d4c38'), dark = paint('#292e30');
  const glass = paint('#3b555c'), shutter = paint('#62736a');
  const grass = paint('#6d7049'), brick = paint('#a58167');
  const windowGlow = new THREE.MeshStandardMaterial({ color: '#5d6456', emissive: '#dc8741', roughness: .55 });
  const lampGlow = new THREE.MeshStandardMaterial({ color: '#ffead1', emissive: '#ffcc8b' });
  const lightSources = [];
  const rectangle = ([left, front, right, back], y, h, material) =>
    box((left + right) / 2, y, (front + back) / 2, right - left, h, back - front, material, flat);
  const surface = ([left, front, right, back], height, material) =>
    floor((left + right) / 2, (front + back) / 2, right - left, back - front, height, material);

  // Road and pavement share the same join with the original Junction Road.
  for (const [left, front, right, back] of eastBlocks) {
    surface([left, front, right, back], -.087, m.earth);
  }
  for (const road of [...eastRoads, ...lanternRoads]) surface(road, -.058, m.asphalt);
  surface([16.3, 3.7, 34, 7.55], .025, m.paver[0]);
  surface([68.35, 65, 69.1, 81], .023, m.paver[1]);
  surface([76.7, 65, 77.65, 81], .023, m.paver[1]);
  surface([49.2, 78.55, 69.1, 81], .023, m.paver[1]);
  surface([76.7, 78.55, 83.6, 81], .023, m.paver[1]);
  surface([49.2, 87.5, 83.6, 88.05], .023, m.paver[1]);
  for (const {x, z, path} of gardenMarketGates) surface([x, z-path/2, 52.1, z+path/2], .026, m.paver[1]);
  for (const z of [68.4, 72.9, 77.4]) box(72.9, -.053, z, .1, .005, 1.9, m.paint, flat);
  for (let x = 53.3; x < 82; x += 4.2) box(x, -.053, 84.2, 1.85, .005, .1, m.paint, flat);
  for (let z = 81.65; z < 87.1; z += .73) box(61.5, -.05, z, 1.86, .008, .33, trim, flat);
  for (let x = 69.8; x < 76.5; x += .71) box(x, -.05, 79.95, .32, .008, 1.32, trim, flat);
  surface([34, 3.7, 83.6, 7.55], .025, m.curb);
  surface([34, 19.05, 55, 22.4], .025, m.paver[0]);
  surface([63.8, 19.05, 71.6, 22.4], .025, m.paver[1]);
  surface([79.6, 19.05, 83.6, 22.4], .025, m.paver[1]);
  for (const [a, c] of [[53.1, 55], [63.8, 65.3], [70.1, 71.6], [79.6, 81]]) {
    surface([a, 22.4, c, 45.7], .024, m.paver[0]);
  }
  surface([44, 53.7, 83.6, 56.1], .023, m.paver[1]);
  surface([eastSquare.left, 56.1, eastSquare.right, eastSquare.back], .023, m.paver[1]);
  surface([37.35, 32.1, 53.1, 33.4], .023, m.paver[0]);
  surface([37.35, 42.3, 53.1, 45.7], .023, m.paver[0]);
  const seam = paint('#766d61');
  for (let x = 34.5; x < 83; x += 1.15) {
    box(x, .026, 5.64, .027, .004, 3.86, seam, flat);
    if (!eastRoads.slice(1, 3).some(([left,,right]) => x >= left && x <= right)) box(x, .026, 20.73, .028, .004, 3.37, seam, flat);
  }
  for (const z of [4.89, 6.39]) box(58.8, .027, z, 49.6, .004, .026, seam, flat);

  for (let x = 35.6; x < eastJunction.right; x += 4.8) {
    if (!eastCrossings.some(c => Math.abs(c - x) < 2.1)) box(x, -.054, 13.45, 2.05, .006, .095, m.paint, flat);
  }
  for (const x of eastCrossings) {
    for (let z = 8.3; z < 18.6; z += .83) box(x, -.052, z, 2.25, .008, .39, trim, flat);
  }
  for (const [x, width] of [[59.4, 8.8], [75.6, 8]]) {
    for (const z of [21.3, 44.1]) {
      for (let offset = -.5 * width + .85; offset < .5 * width - .45; offset += .72) {
        box(x + offset, -.05, z, .32, .009, 1.5, trim, flat);
      }
    }
    for (let z = 25.8; z < 42; z += 4) box(x, -.053, z, .09, .006, 1.8, m.paint, flat);
  }
  for (let x = 46; x < 82; x += 4) box(x, -.052, 49.7, 1.72, .006, .09, m.paint, flat);

  // Signal the district limit with low walls and planted edges. The road continues visually.
  function wallEdge(x, z, w, d, visual = true) {
    block(x, z, w, d, -.12, 3.4);
    if (visual) {
      box(x, .37, z, w, .76, d, brick);
      box(x, .775, z, w + .16, .09, d + .16, trim);
    }
  }
  wallEdge(58.8, -7.47, 49.7, .25);
  wallEdge(34, -1.97, .22, 11.1);
  wallEdge(35.65, 22.52, 3.3, .22);
  wallEdge(37.35, 43.75, .26, 42.5);
  for (const [left, right] of [[37.3, lanternGate.left], [lanternGate.right, 83.6]]) {
    wallEdge((left + right) / 2, lanternGate.z, right - left, .23);
  }
  const [parkLaneLeft,,parkLaneRight]=parkAccess.approach;
  for(const [left,right] of [[eastJunction.left+15.2,parkLaneLeft],[parkLaneRight,eastJunction.right]]) {
    wallEdge((left+right)/2,eastJunction.back,right-left,.24);
  }
  wallEdge(83.6, 80.75, .26, 31.5);
  wallEdge(83.6, .025, .26, 15.15);
  wallEdge(83.6, 42.04, .26, 45.92);
  wallEdge(83.6, 13.31, .22, 11.5, false);
  for (let z = 7.95; z < 19.05; z += 1.55) {
    cylinder(83.43, .38, z, .107, .14, .82, dark);
    cylinder(83.43, .74, z, .112, .112, .10, trim, flat);
  }
  // Preserve the approach between the old end and the new shops.
  block(34, (eastEntry.back + 22.5) / 2, .22, 22.5 - eastEntry.back, -.11, 3.4);
  rectangle([83.6, 7.55, 113, 19.05], -.169, .222, m.asphalt);
  rectangle([34, -27, 132, 111], -.25, .30, m.earth);
  rectangle([113, 7.55, 126, 26], -.169, .222, m.asphalt);
  for (let x = 85.4; x < 110; x += 4.8) box(x, -.054, 13.45, 2.05, .006, .095, m.paint, flat);

  function building([id, x, z, w, d, stories, face, color, style], index) {
    const aboveShop = Boolean(id);
    if (aboveShop && stories === 1) return;
    const base = aboveShop ? eastShopHeight + .025 : 0;
    const wall = paint(color);
    const facade = z + face * d / 2;
    const h = (aboveShop ? eastShopHeight + .19 : 3.25) + (stories - 1) * 2.47;
    const balcony = style === 'balcony';
    box(x, (h + base) / 2, z, w, h - base, d, wall);
    if (!aboveShop) {
      box(x, .25, z, w + .04, .50, d + .04, brick);
      block(x,z,w,d,0,h,true);
    }
    box(x, h + .05, z, w + .26, .15, d + .25, trim);
    for (const dx of [-1, 1]) box(x + dx * (w / 2 - .14), h + .26, z, .25, .32, d, wall);
    box(x, h + .26, z - face * (d / 2 - .14), w, .32, .25, wall);
    const tankX = x + w * .23, tankZ = z - face * d * .22;
    if (index % 3 !== 1) {
      box(tankX, h + .24, tankZ, 1.47, .32, 1.48, trim);
      cylinder(tankX, h + .91, tankZ, .60, .68, 1.05, dark, {}, 16);
      for (let n = 0; n < 4; n++) cylinder(tankX, h + .53 + n * .22, tankZ, .671, .671, .034, dark, flat, 16);
    }
    const bays = w > 9 ? 4 : w > 5.2 ? 3 : 2;
    const bay = (w - .42) / bays;
    for (let row = aboveShop ? 1 : 0; row < stories; row++) {
      const y = row ? (aboveShop ? 4.90 : 4.43) + (row - 1) * 2.47 : 1.46;
      if (row) box(x, y - .89, facade + face * .045, w + .17, .13, .17, trim);
      for (let i = 0; i < bays; i++) {
        const center = x - w / 2 + .21 + (i + .5) * bay;
        const span = bay * (row ? .64 : .82), tall = row ? 1.28 : 2.17;
        box(center, y, facade + face * .033, span + .13, tall + .14, .08, dark, flat);
        const lit = (row === 0 && (i + index) % 4 !== 0) || (i + index + row) % 4 === 1;
        box(center, y, facade + face * .083, span, tall, .036, lit ? windowGlow : glass, flat);
        box(center, y, facade + face * .113, .055, tall, .052, dark, flat);
        box(center, y + (row ? 0 : .61), facade + face * .116, span, .052, .055, dark, flat);
        if (!row && lit) {
          box(center, y - .71, facade + face * .108, span, .73, .033, shutter, flat);
          for (const dx of [-.26, .22]) {
            box(center + span * dx, y - .20, facade + face * .128, span * .18, .36, .047, timber, flat);
          }
        }
        if (row && lit && (index + i) % 2 === 0) {
          for (let l = 0; l < 5; l++) box(center, y + .12 + l * .095, facade + face * .119, span * .91, .024, .04, trim, flat);
        }
        box(center, y - tall / 2 - .04, facade + face * .123, span + .20, .12, .35, trim, flat);
        if (row && !balcony && index % 2 === 0) {
          for (const side of [-1, 1]) box(center + side * span * .65, y, facade + face * .107, .21, tall, .12, shutter, flat);
        }
        if (row && balcony) {
          box(center, y - .73, facade + face * .39, span + .38, .15, .94, trim);
          for (const level of [-.56, -.18]) box(center, y + level, facade + face * .83, span + .38, .047, .044, dark);
          for (let r = -span * .45; r <= span * .5; r += .25) box(center + r, y - .37, facade + face * .83, .036, .40, .051, dark, flat);
        }
      }
      // Return façades stay detailed from the footpath between buildings.
      for (const side of [-1, 1]) {
        for (const sideZ of [z - d * .22, z + d * .22]) {
          box(x + side * (w / 2 + .031), y, sideZ, .069, row ? 1.10 : 1.45, 1.10, (row + index) % 3 === 0 ? windowGlow : glass, flat);
          box(x + side * (w / 2 + .079), y - .60, sideZ, .2, .08, 1.24, trim, flat);
          box(x + side * (w / 2 + .071), y, sideZ, .045, .055, 1.12, dark, flat);
        }
      }
      for (const dx of [-.26, .26]) {
        const rear = z - face * (d / 2 + .034);
        box(x + dx * w, y, rear, Math.min(w * .21, 1.5), 1.09, .078, row && index % 3 === 0 ? windowGlow : glass, flat);
        box(x + dx * w, y - .59, rear, Math.min(w * .21, 1.5) + .13, .09, .17, trim, flat);
      }
    }
  }
  [...eastApproachBuildings, ...eastBuildings].forEach(building);
  const horizon = [
    [89, -.2, 8.7, 9, 3, 1, '#ac9e86', 'veranda'], [98, -.9, 8.1, 8.5, 4, 1, '#bdac9b', 'studio'],
    [109, -1.6, 12.2, 11.5, 4, 1, '#8a9c9d', 'studio'], [91, 28.4, 10.2, 12, 3, -1, '#b78c71', 'balcony'],
    [102, 30.1, 10.5, 13, 5, -1, '#a4978a', 'studio'], [98, 56, 12.4, 10, 4, -1, '#968d83', 'balcony'],
    [96, 104, 12, 9.5, 3, -1, '#b7ac91', 'veranda'], [112, 108.5, 13.4, 10, 3, -1, '#b98b73', 'studio'],
    [121.5, 4.5, 11.7, 10.4, 4, 1, '#a5927c', 'balcony'], [126.3, 19.4, 8.4, 11.7, 6, -1, '#9caaa2', 'studio'],
    [95.5, 73.7, 9.8, 8, 4, -1, '#bbc3b5', 'studio'], [109.4, 69, 14, 9.5, 3, -1, '#917d69', 'veranda'],
  ];
  horizon.forEach((entry, i) => building([null, ...entry], i + eastBuildings.length));

  function lamp(x, z, h, i) {
    const arm = z < 13 ? 1 : z < 22 ? -1 : 0;
    const side = arm ? 0 : i % 2 ? .78 : -.78;
    cylinder(x, h / 2, z, .042, .079, h, dark);
    cylinder(x, .16, z, .13, .16, .32, dark);
    line([x, h - .43, z], [x + side, h, z + arm * .79], .037, dark);
    box(x + side, h - .025, z + arm * .79, .31, .105, .42, dark);
    box(x + side, h - .084, z + arm * .79, .24, .022, .33, lampGlow, flat);
    block(x, z, .24, .24, 0, h);
    const bulb = new THREE.PointLight(i < 8 ? '#ffd3ad' : '#ffe3bb', 0, i < 6 ? 21 : 14, 1.85);
    bulb.position.set(x + side, h - .19, z + arm * .79);
    scene.add(bulb);
    lightSources.push(bulb);
  }
  eastLamps.forEach(([x, z, h], i) => lamp(x, z, h, i));
  for (const z of [71.6, 75.8]) {
    const span = 8.75;
    const wire = t => [68.5 + t * span, 5.11 - .49 * Math.sin(Math.PI * t), z];
    for (let i = 0; i < 10; i++) line(wire(i / 10), wire((i + 1) / 10), .011, dark, flat);
    for (const t of [.12, .27, .42, .58, .73, .88]) {
      const [x, y] = wire(t);
      cylinder(x, y - .08, z, .028, .028, .16, dark, flat);
      cylinder(x, y - .22, z, .076, .098, .16, lampGlow, flat, 10);
      cylinder(x, y - .29, z, .10, .10, .027, dark, flat, 10);
    }
  }

  for (const [x, z] of eastTrees) {
    box(x, .23, z, 1.76, .43, 1.75, brick);
    box(x, .459, z, 1.67, .046, 1.65, grass, flat);
    block(x, z, 1.76, 1.75, 0, .50);
  }
  // The plaza is a destination with working benches, not an asphalt dead end.
  for (const [x, z] of eastBenches) {
    box(x, .46, z, 2.17, .08, .47, m.laminate);
    for (const dx of [-.84, .84]) {
      box(x + dx, .25, z, .085, .49, .47, dark);
      box(x + dx, .65, z + .21, .085, .38, .07, dark);
    }
    for (const y of [.64, .79]) box(x, y, z + .23, 2.17, .087, .052, m.laminate);
    block(x, z, 2.18, .49, 0, .82);
    for (const offset of [-.53, .53]) b.seat(x + offset, .023, z - .225, Math.PI, 'bench');
  }
  // A shaded pavilion gives the square a distinct roofline and a place to meet.
  for (const x of [56.9, 63.0]) for (const z of [58.55, 63.35]) {
    box(x, 1.46, z, .19, 2.92, .19, timber);
    block(x, z, .21, .21, 0, 3);
  }
  for (const z of [58.55, 63.35]) box(59.95, 2.91, z, 6.50, .19, .18, timber);
  for (let x = 56.85; x <= 63.2; x += .39) box(x, 3.05, 60.95, .23, .115, 5.13, shutter);
  for (const [x, z, label] of [[53.6, 21.7, 'AGOO LANE'], [61.8, 63.8, 'AGOO SQUARE'], [67, 78.8, 'LANTERN ROW']]) {
    const panel = sign.wayfinding(label, 750, 172);
    for (const offset of [-.80, .80]) {
      cylinder(x + offset, 1.19, z, .047, .071, 2.38, dark);
      block(x + offset, z, .16, .16, 0, 2.53);
    }
    box(x, 2.28, z, 1.91, .46, .06, dark);
    mesh(new THREE.PlaneGeometry(1.84, .43), panel, x, 2.28, z - .036, { rotation: [0, Math.PI, 0], shadow: false });
  }

  return hourLight => {
    windowGlow.emissiveIntensity = .02 + hourLight * .78;
    lampGlow.emissiveIntensity = .17 + hourLight * 2;
    lightSources.forEach((lamp, i) => { lamp.intensity = hourLight * (i < 6 ? 110 : 74); });
  };
}
