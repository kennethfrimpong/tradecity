import {trackAt,lapLength,inArena} from './sports-layout.js';
import { buildEntertainment } from './entertainment-district.js';
import { buildStreetDirections } from './street-directions.js';
import { buildPavementTraders, pavementVendors } from './pavement-traders.js';
import { parkPeople } from './park-people.js';
import { buildAccraPark } from './accra-park.js';
import { insidePark } from './accra-park-layout.js';
import { createCourseLife } from './lakeside-course-life.js';
import {parkedCarts} from './lakeside-golf-rules.js';
import { createDrivableCart,roughBlades } from './lakeside-grounds.js';
import { buildLakesideGolf } from './lakeside-golf-world.js';
import { buildGardenDistrict } from './garden-district.js';
import { exchangeShop, gardenLamps } from './garden-layout.js';
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { buildMarketLane } from './market-lane.js';
import { buildPalmCourt } from './palm-court.js';
import { courtyardPeople } from './courtyard-people.js';
import { busker as streetBusker } from './busker.js';
import { streetCompanions } from './street-companions.js';
import { highStreetCrowd } from './high-street-people.js';
import { createRoutes } from './walk-routes.js';
import { buildArcade } from './arcade.js';
import { floorNumber, insideMall, mallLevels, mallStoreAt } from './mall-layout.js';
import { mallPeople } from './mall-people.js';
import { food } from './plate-view.js';
import { furnishMarket } from './market.js';
import { loadStreetLife } from './street-life.js';
import { loadPeople } from './visit-people.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { businessAt } from './high-street.js';
import { buildHighStreet, highStreetPeople } from './business-builder.js';
import { createSpeech } from './chatter.js';
import { buildStreetExtension, extensionLamps } from './street-extension.js';
import { buildEastJunction } from './east-junction.js';
import { inBounds, mallWing } from './mall-wing-layout.js';
import { buildStreetAdverts } from './street-adverts.js';
import { eastJunction } from './east-junction-layout.js';
import { buildWestEnd } from './west-end.js';
import { waakyeWura } from './accra-brand-catalog.js';
import { waakyeDoorway as doorway, waakyeShop } from './district.js';
import { shopIdentity } from './shop-identity.js';

export const counter = { x: .5, z: -4.1 };

const fileNames = [
  'asphalt', 'pavement', 'plaster', 'floor', 'wood',
  'asphalt-normal', 'pavement-normal', 'plaster-normal', 'floor-normal',
];
const imageUrls = import.meta.glob('./assets/visit/*.jpg', { eager: true, query: '?url', import: 'default' });

async function materials(anisotropy) {
  const loader = new THREE.TextureLoader();
  const textures = Object.fromEntries(await Promise.all(fileNames.map(async name => {
    const url = imageUrls['./assets/visit/' + name + '.jpg'];
    if (!url) return [name, null];
    const texture = await loader.loadAsync(url).catch(() => null);
    if (texture) {
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.colorSpace = name.endsWith('-normal') ? THREE.NoColorSpace : THREE.SRGBColorSpace;
      texture.anisotropy = anisotropy;
    }
    return [name, texture];
  })));
  const matte = (color, surface, repeat = 1, bump = .38, roughness = .87) => {
    const material = new THREE.MeshStandardMaterial({
      color, roughness, map: textures[surface] ?? null, normalMap: textures[surface + '-normal'] ?? null,
      normalScale: new THREE.Vector2(bump, bump),
    });
    material.userData.uvScale = surface ? repeat : 0;
    return material;
  };
  return {
    asphalt: matte(0xc2bdb2, 'asphalt', .33, .32),
    earth: matte(0xa17a56, 'pavement', .42, .35),
    paver: [0xcaad94, 0xc7a88f, 0xb9aa9e, 0xdccbb4, 0xbba993].map(color => matte(color, 'pavement', .48, .29)),
    curb: matte(0xc3bdb2, 'pavement', .47),
    gutter: matte(0x514d42, 'pavement', .52),
    cream: matte(0xe3ceb0, 'plaster', .49),
    yellow: matte(0xd3b07b, 'plaster', .48),
    chalk: matte(0xf1e4d3, 'plaster', .54, .28),
    blue: matte(0x71878a, 'plaster', .53),
    peach: matte(0xb8826c, 'plaster', .57),
    green: matte(0x416358, 'plaster', .54),
    darkGreen: matte(0x243f34),
    mortar: matte(0x524e46),
    skirting: matte(0x5c6258, 'plaster', .42, .4),
    insideTile: matte(0xf2ede4, 'floor', .42, .22, .58),
    wallTile: matte(0xded8ca, null, 0, 0, .45),
    red: matte(0x874932),
    zinc: matte(0x5f5e54, null, 0, 0, .61),
    shade: matte(0x3c3c36),
    rust: matte(0x594138),
    oak: matte(0xa78563, 'wood', .64, .16),
    laminate: matte(0xc4a485, 'wood', .64, .16, .51),
    tileGreen: matte(0x54786d, 'floor', .68, .18, .48),
    iron: new THREE.MeshStandardMaterial({ color: 0x444748, roughness: .54, metalness: .2 }),
    silver: new THREE.MeshStandardMaterial({ color: 0xb4b7b1, roughness: .38, metalness: .46 }),
    glass: new THREE.MeshStandardMaterial({ color: 0xa8c6bf, transparent: true, opacity: .19, roughness: .22, side: THREE.DoubleSide, depthWrite: false }),
    window: new THREE.MeshStandardMaterial({ color: 0x3c5757, roughness: .35, metalness: .21 }),
    pot: matte(0x6e4834, 'plaster', .69, .25),
    clay: matte(0xa25a3b, 'plaster', .74, .24),
    soil: matte(0x342b24),
    bark: matte(0x5f5141, 'plaster', .8, .42),
    leaf: [0x576746, 0x57684b, 0x686e44, 0x475c44, 0x738056].map(color => {
      const m = matte(color); m.side = THREE.DoubleSide; return m;
    }),
    cloth: matte(0xe5d7b6),
    paint: matte(0xede0bd),
    paper: matte(0xd6c39c),
    plastic: matte(0xb79d75, null, 0, 0, .58),
    lamp: new THREE.MeshStandardMaterial({ color: 0xffe6bc, emissive: 0xffcb86, emissiveIntensity: 1.4 }),
    rice: [0x69422b, 0x976243, 0xaa7958, 0x623e34].map(color => matte(color)),
    food: [0x9c4921, 0xd48d3f, 0x54352d, 0xa26f48].map(color => matte(color)),
  };
}

// The player only needs to slide along static walls and furniture. These same
// wall bounds also keep the follow camera on the correct side of the walls.
function sceneBuilder(scene,splitEast=false) {
  const seats = [];
  const seat = (x, y, z, facing, label) => seats.push({ x, y, z, facing, label });
  const groups = new Map();
  const walls = [];
  const obstacles = [];
  const slabs = [], slopes = [], terrains = [];

  function mesh(geometry, material, x, y, z, options = {}) {
    const { rotation, shadow = true } = options;
    if (material.userData.uvScale) {
      const vertex = geometry.attributes.position;
      const normal = geometry.attributes.normal;
      const uv = geometry.attributes.uv;
      const scale = material.userData.uvScale;
      for (let i = 0; i < vertex.count; i++) {
        const nx = Math.abs(normal.getX(i));
        const ny = Math.abs(normal.getY(i));
        const xt = vertex.getX(i) + x;
        const yt = vertex.getY(i) + y;
        const zt = vertex.getZ(i) + z;
        if (ny > .5) uv.setXY(i, xt * scale, -zt * scale);
        else if (nx > .5) uv.setXY(i, zt * scale, yt * scale);
        else uv.setXY(i, xt * scale, yt * scale);
      }
    }
    if (rotation) geometry.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rotation)));
    geometry.translate(x, y, z);
    // See-through pieces merge only with their neighbours (16 m cells), so they still sort
    // sensibly against each other; everything else merges by material across the scene.
    const cell = material.transparent ? ':' + Math.floor(x / 16) + ',' + Math.floor(z / 16) : '';
    const key = material.uuid + (shadow ? ':shadow' : ':surface') + (geometry.index ? ':indexed' : ':unindexed') + cell + (splitEast&&x>25?':east':'');
    if (!groups.has(key)) groups.set(key, { material, shadow, parts: [] });
    groups.get(key).parts.push(geometry);
  }

  const box = (x, y, z, w, h, d, material, options) =>
    mesh(new THREE.BoxGeometry(w, h, d), material, x, y, z, options);

  function block(x, z, w, d, minY = 0, maxY = 4, camera = false) {
    const bounds = new THREE.Box3(
      new THREE.Vector3(x - w / 2, minY, z - d / 2),
      new THREE.Vector3(x + w / 2, maxY, z + d / 2),
    );
    obstacles.push(bounds);
    if (camera) walls.push(bounds.clone().expandByScalar(.08));
  }

  function floor(x,z,w,d,y,material,thickness=.25){
    box(x,y-thickness/2,z,w,thickness,d,material,{shadow:false});
    slabs.push({x,z,w,d,y,thickness});
    if(y>.2)walls.push(new THREE.Box3(new THREE.Vector3(x-w/2,y-thickness,z-d/2),new THREE.Vector3(x+w/2,y,z+d/2)));
  }

  function slope(x0,y0,x1,y1,z,width){slopes.push({x0,y0,x1,y1,z,width});}

  function wall(x, y, z, w, h, d, material) {
    box(x, y, z, w, h, d, material);
    block(x, z, w, d, y - h / 2, y + h / 2, true);
  }

  const cylinder = (x, y, z, top, base, h, material, options, segments = 12) =>
    mesh(new THREE.CylinderGeometry(top, base, h, segments), material, x, y, z, options);

  const ellipsoid = (x, y, z, rx, ry, rz, material, options) =>
    mesh(new THREE.SphereGeometry(1, 8, 5).scale(rx, ry, rz), material, x, y, z, options);

  function line(from, to, radius, material, options) {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const direction = b.clone().sub(a);
    const orientation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize());
    const center = a.addScaledVector(direction, .5);
    const geometry = new THREE.CylinderGeometry(radius, radius, direction.length(), 6);
    geometry.applyQuaternion(orientation);
    mesh(geometry, material, center.x, center.y, center.z, options);
  }

  // Plain painted surfaces (one colour, no texture, not see-through or glowing) share a few
  // finishes and keep their colour per vertex, so the street costs one draw call per finish
  // rather than one per paint colour.
  const finishes = new Map();
  function plain(m) {
    return m.isMeshStandardMaterial && !m.isMeshPhysicalMaterial && !m.transparent && !m.vertexColors && !m.flatShading
      && !m.polygonOffset && m.depthWrite && !m.alphaTest && !m.emissive.getHex() && !m.userData.uvScale && m.onBeforeCompile === THREE.Material.prototype.onBeforeCompile
      && !['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap', 'bumpMap', 'lightMap', 'envMap'].some(key => m[key]);
  }
  function regroup() {
    const result = new Map();
    for (const [key, group] of groups) {
      const { material, shadow, parts } = group;
      if (!plain(material)) { result.set(key, group); continue; }
      const roughness = Math.round(material.roughness * 10) / 10, metalness = Math.round(material.metalness * 10) / 10;
      const look = [roughness, metalness, material.side].join(':');
      if (!finishes.has(look)) finishes.set(look, new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness, side: material.side }));
      const shared = 'finish:' + look + key.slice(material.uuid.length);
      if (!result.has(shared)) result.set(shared, { material: finishes.get(look), shadow, parts: [] });
      const { r, g, b } = material.color;
      for (const part of parts) {
        const colors = new Float32Array(part.attributes.position.count * 3);
        for (let i = 0; i < colors.length; i += 3) { colors[i] = r; colors[i + 1] = g; colors[i + 2] = b; }
        part.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        result.get(shared).parts.push(part);
      }
    }
    return result;
  }

  function terrain(geometry, material) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    scene.add(mesh);
    terrains.push({vertices:geometry.attributes.position.array,indices:new Uint32Array(geometry.index.array)});
  }

  function finish() {
    for (const [key,{material,shadow,parts}] of regroup()) {
      const geometry = mergeGeometries(parts);
      if (geometry) {
        geometry.computeBoundingSphere();
        const mesh = new THREE.Mesh(geometry, material);
        if(splitEast&&key.endsWith(':east'))mesh.userData.eastVenue=true;
        mesh.castShadow = shadow;
        mesh.receiveShadow = true;
        scene.add(mesh);
      }
      parts.forEach(part => part.dispose());
    }
    return { obstacles, walls, slabs, slopes, seats, terrains };
  }

  return { scene, box, cylinder, ellipsoid, wall, block, mesh, line, floor, slope, seat, terrain, finish };
}

async function makeSky(scene) {
  const sky = await new HDRLoader().loadAsync(new URL('./assets/visit/daylight.hdr', import.meta.url).href);
  sky.mapping = THREE.EquirectangularReflectionMapping;
  scene.background = scene.environment = sky;
  scene.backgroundRotation.y = scene.environmentRotation.y = 1.7;
  scene.backgroundIntensity = .78;
  scene.environmentIntensity = .46;
  scene.fog = new THREE.FogExp2(0xdacbb7,.013);
}

function paintedSign(lines, background, width = 1024, height = 256) {
  const profile = document.createElement('canvas');
  profile.width = width;
  profile.height = height;
  const ctx = profile.getContext('2d');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#865d3d';
  ctx.lineWidth = 2;
  ctx.strokeRect(13, 12, width - 26, height - 24);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const { text, x = width/2, y, size, color, family = 'Arial, sans-serif', weight = 800 } of lines) {
    ctx.font = weight + ' ' + size + 'px ' + family;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y, width - 55);
  }

  // Layers of tiny abrasions keep the hand-painted lettering on the same plane as the board.
  const random = seeded(71);
  for (let i = 0; i < width * height / 28; i++) {
    ctx.globalAlpha = random() * .19;
    ctx.fillStyle = i % 3 ? background : '#674632';
    ctx.fillRect(random() * width, random() * height, .6 + random() * 4, .6 + random() * 2);
  }
  const map = new THREE.CanvasTexture(profile);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map, roughness: .91, emissive: 0x473222, emissiveIntensity: .12 });
}

// TradeCity wayfinding boards share the UI's paint: night board, sun keyline,
// Unbounded title and Manrope subtitle, so the street and the screen read as one place.
paintedSign.wayfinding = function (lines, width = 1024, height = 256) {
  const items = typeof lines === 'string' ? [lines] : lines;
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#14112B'; ctx.fillRect(0, 0, width, height);
  const inset = Math.round(height * .07), key = Math.max(4, Math.round(height * .035));
  ctx.strokeStyle = '#FFD43B'; ctx.lineWidth = key;
  ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const maxWidth = width - inset * 4;
  if (items.length === 1) {
    ctx.font = '900 ' + Math.round(height * .44) + 'px Unbounded, sans-serif';
    ctx.fillStyle = '#FFFFFF'; ctx.fillText(items[0].toUpperCase(), width / 2, height * .53, maxWidth);
  } else {
    ctx.font = '900 ' + Math.round(height * .36) + 'px Unbounded, sans-serif';
    ctx.fillStyle = '#FFFFFF'; ctx.fillText(items[0].toUpperCase(), width / 2, height * .38, maxWidth);
    ctx.font = '800 ' + Math.round(height * .17) + 'px Manrope, sans-serif';
    ctx.fillStyle = '#FFD43B'; ctx.fillText(items[1].toUpperCase().split('').join(String.fromCharCode(8202)), width / 2, height * .72, maxWidth);
  }
  const random = seeded(29);
  for (let i = 0; i < width * height / 60; i++) {
    ctx.globalAlpha = random() * .12;
    ctx.fillStyle = i % 2 ? '#14112B' : '#3A3466';
    ctx.fillRect(random() * width, random() * height, .6 + random() * 3, .6 + random() * 2);
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map, roughness: .8, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .16 });
};

function seeded(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function ground(b, m) {
  const { box, ellipsoid } = b;
  const flat = { shadow: false };
  box((eastJunction.left - 95) / 2, -.29, 8.1, eastJunction.left + 95, .40, 69, m.earth, flat);
  box((eastJunction.left - 80.5) / 2, -.178, 13.3, eastJunction.left + 80.5, .22, 11.5, m.asphalt, flat);
  box(0, -.113, 5.41, 46, .19, 4.69, m.curb, flat);
  box(0, -.106, 7.99, 42, .2, .36, m.gutter, flat);
  box(0, -.104, 20.55, 51, .195, 3.13, m.curb, flat);
  const random = seeded(22);
  for (let row = 0; row < 7; row++) {
    for (let column = -28; column < 28; column++) {
      const paver = m.paver[Math.floor(random() * m.paver.length)];
      box(column * .66 + (row % 2) * .32, -.037 + random() * .006, 3.11 + row * .68, .646, .08, .665, paver, flat);
    }
  }
  for (let x = -20.7; x < 21; x += .82) {
    box(x, -.017, 7.72, .803, .12, .19, m.curb, flat);
    box(x, -.049, 8.26, .803, .095, .14, m.curb, flat);
    box(x, -.023, 19.0, .803, .113, .14, m.curb, flat);
  }
  for (let x = -.78; x < 1.6; x += .09) box(x, -.008, 7.99, .065, .05, .36, m.iron, flat);
  for (let x = -22; x < 22; x += 4.8) box(x, -.060, 13.45, 2.05, .004, .10, m.paint, flat);
  for (let i = 0; i < 120; i++) {
    const x = random() * 36 - 18;
    const z = 7.2 + random() * 1.5;
    const size = .02 + random() * .08;
    ellipsoid(x, -.008, z, size, .01, size * .57, i % 4 ? m.earth : m.curb, flat);
  }
}

function storefront(b, m, logo) {
  const { box, wall, block, mesh, line } = b;
  const f = doorway.z;
  const flat = { shadow: false };
  const left = -5.12;
  const right = 5.62;
  const red = m.chalk.clone();
  red.color.set(waakyeWura.color);
  const white = m.chalk.clone();
  white.color.set(waakyeWura.accent);
  const frontSpan = (a, z, startY, endY, material) => {
    wall((a + z) / 2, (startY + endY) / 2, f, z - a, endY - startY, .28, material);
  };

  wall(left, 1.77, -2.60, .27, 3.55, 10.58, m.cream);
  wall(right, 1.77, -2.60, .27, 3.55, 10.58, m.cream);
  wall(.25, 1.76, -7.89, 10.8, 3.52, .26, m.chalk);
  wall(.24, 3.48, -2.5, 11.0, .27, 10.95, m.zinc);
  frontSpan(left, -4.28, 0, 3.52, white);
  frontSpan(-4.28, -1.37, 0, 1.01, red);
  frontSpan(-1.37, doorway.left, 0, 3.52, white);
  frontSpan(doorway.right, 2.68, 0, 3.52, white);
  frontSpan(2.68, 5.02, 0, .99, red);
  frontSpan(5.02, right, 0, 3.52, white);
  frontSpan(left, right, 2.81, 3.52, white);
  box(.25, -.063, -2.57, 10.64, .12, 10.72, m.insideTile, flat);
  box(.457, .013, f + .09, 2.57, .05, .39, m.curb, flat);
  box(.25, 3.64, 2.82, 11.44, .43, .23, white);
  box(.25, 3.91, 2.82, 11.53, .14, .33, red);

  for (const [left, right, base] of [[-4.28, -1.37, 1.01], [2.68, 5.02, .99]]) {
    const center = (left + right) / 2;
    const width = right - left;
    box(center, base + .03, f + .16, width + .13, .115, .31, m.curb);
    box(center, 2.79, f + .08, width + .06, .09, .20, m.darkGreen);
    for (const x of [left, center, right]) {
      box(x, (base + 2.79) / 2, f + .15, .053, 2.79 - base, .12, m.darkGreen);
    }
    box(center, 1.92, f + .16, width, .045, .09, m.darkGreen);
    box(center, (base + 2.79) / 2, f - .014, width, 2.79 - base, .025, m.glass, flat);
    for (let x = left + .22; x < right; x += .24) {
      box(x, (base + 2.77) / 2, f + .05, .021, 2.77 - base, .025, m.iron);
    }
    for (const y of [1.26, 2.63]) box(center, y, f + .065, width, .035, .023, m.iron);
  }

  for (const x of [doorway.left, doorway.right]) {
    box(x, 1.39, f + .17, .096, 2.78, .23, m.darkGreen);
  }
  box(.455, 2.765, f + .12, 2.51, .10, .22, m.darkGreen);
  // Door leaf held open against the inside wall.
  box(1.65, 1.33, 2.135, .08, 2.6, 1.20, m.darkGreen);
  box(1.66, 1.64, 2.135, .087, 1.14, .93, m.glass, flat);
  box(1.57, 1.01, 1.74, .13, .075, .055, m.silver);
  block(1.66, 2.10, .09, 1.12, 0, 2.6);

  const signCenter = logo ? 840 : 760;
  const sign = paintedSign([
    { text: waakyeShop.name, x:signCenter, y:77, size:108, color:waakyeWura.accent },
    { text: 'WAAKYE  ·  RICE MEALS  ·  TAKEAWAY', x:signCenter, y:157, size:36, color:waakyeWura.accent },
  ], waakyeWura.color,1520,195);
  box(.28, 3.40, 2.942, 6.25, .813, .08, white);
  mesh(new THREE.PlaneGeometry(6.13, .74), sign, .28, 3.40, 2.987, flat);
  if (logo) mesh(new THREE.PlaneGeometry(.66, .66), logo, -2.32, 3.40, 2.991, flat);

  // Corrugated canopy and its brackets are above the walkable doorway.
  const clothRed = new THREE.MeshStandardMaterial({color:waakyeWura.color,roughness:.98,side:THREE.DoubleSide});
  const clothWhite = new THREE.MeshStandardMaterial({color:waakyeWura.accent,roughness:.98,side:THREE.DoubleSide});
  for (let i=0;i<28;i++) {
    const width=10.98/28, x=-5.18+(i+.5)*width;
    const fabric=i%2===0?clothWhite:clothRed;
    box(x,2.94,3.54,width+.001,.032,1.57,fabric,{rotation:[.15,0,0]});
    const hem=new THREE.Shape();
    hem.moveTo(-width/2,0); hem.lineTo(width/2,0); hem.lineTo(width/2,-.079);
    hem.quadraticCurveTo(0,-.177,-width/2,-.079); hem.closePath();
    mesh(new THREE.ShapeGeometry(hem),fabric,x,2.837,4.316);
  }
  box(.29,2.828,4.306,11.03,.026,.03,m.rust);
  for (const x of [-4.97, -1.21, 2.31, 5.33]) {
    line([x, 2.3, 2.86], [x, 2.84, 4.13], .024, m.rust);
    box(x, 2.904, 3.76, .068, .089, 1.3, m.rust);
  }

  box(.24, .05, 4.49, 3.41, .12, .49, m.curb, flat);
  box(.24, -.005, 4.88, 3.81, .04, .40, m.curb, flat);
  const frontBorder = new THREE.MeshStandardMaterial({color:0xac6745,roughness:.86});
  const frontBand = new THREE.MeshStandardMaterial({color:0xc89f6e,roughness:.82});
  for (const side of [-1,1]) for(let i=0;i<13;i++){
    const xx=.25+side*(2.08+i*.239), zz=5.70+(i%2)*.095;
    box(xx,.018,zz,.207,.008,.062,i%3?frontBorder:frontBand,flat);
  }
  for (const x of [-4.86, 5.1]) {
    box(x, .17, 2.89, .5, .34, .11, m.skirting);
    line([x + .08, 3.48, 2.94], [x + .08, .08, 2.94], .042, m.zinc);
  }
  const fascia = paintedSign([
    { text: 'WAAKYE', y: 68, size: 67, color: waakyeWura.color },
    { text: 'SILVER  ·  GOLD  ·  PLATINUM', y: 162, size: 33, color: waakyeWura.color },
  ], waakyeWura.accent, 528, 230);
  mesh(new THREE.PlaneGeometry(.88, .68), fascia, -1.63, .77, 5.13, { shadow: false, rotation: [-.11, 0, 0] });
  box(-1.63, .6, 5.07, .95, 1.06, .09, m.oak, { rotation: [-.11, 0, 0] });
  line([-1.99, .03, 4.81], [-1.99, .98, 5.05], .035, m.oak);
  line([-1.24, .03, 4.81], [-1.24, .98, 5.05], .035, m.oak);
  block(-1.63, 5.0, 1, .51, 0, 1.1);
  const blade=paintedSign([
    {text:'WAAKYE',y:60,size:71,color:waakyeWura.accent},
    {text:'WURA',y:145,size:79,color:waakyeWura.accent},
  ],waakyeWura.color,490,210);
  box(4.82,2.64,3.58,.122,.51,1.22,m.oak);
  for(const side of [-1,1])mesh(new THREE.PlaneGeometry(1.15,.46),blade,4.82+side*.068,2.64,3.58,{shadow:false,rotation:[0,side*Math.PI/2,0]});
  if(waakyeShop.real&&!waakyeShop.real.preview){
    const marker=paintedSign([{text:'REAL SHOP',y:49,size:58,color:'#e1faea'}],'#194f3d',460,111);
    mesh(new THREE.PlaneGeometry(1.02,.31),marker,-1.58,1.65,2.93,flat);
  }
}

function outdoorDetails(b, m) {
  const { box, cylinder, ellipsoid, mesh, line, block } = b;
  for (const x of [-13.65, 12.2]) {
    cylinder(x, 3.42, 6.84, .084, .137, 6.9, m.curb);
    box(x, 6.09, 6.82, 1.22, .07, .095, m.rust);
    for (const offset of [-.50, 0, .50]) {
      cylinder(x + offset, 6.19, 6.82, .043, .046, .16, m.iron);
    }
  }
  for (const offset of [-.50, 0, .50]) {
    const points = [];
    for (let i = 0; i <= 7; i++) {
      const t = i / 7;
      points.push([-13.65 + offset + 25.85 * t, 6.23 - 1.05 * Math.sin(t * Math.PI), 6.75 + (offset + .5) * .11]);
    }
    for (let i = 1; i < points.length; i++) line(points[i - 1], points[i], .013, m.iron, { shadow: false });
  }

  function broadPlant(x, z, scale, hue, big = false) {
    const random = seeded(Math.floor((x + 30) * 200 + z * 311));
    const h = .41 * scale;
    const r = .30 * scale;
    cylinder(x, h * .53, z, r, r * .73, h, hue, {}, 14);
    cylinder(x, h, z, r * 1.045, r * 1.07, h * .16, hue, {}, 14);
    cylinder(x, h * 1.015, z, r * .90, r * .90, .024, m.soil);
    block(x, z, r * 1.9, r * 1.9, 0, h + .18);
    const count = big ? 24 : 11;
    for (let i = 0; i < count; i++) {
      const angle = random() * Math.PI * 2;
      const reach = (.17 + random() * .65) * scale;
      const lift = h + scale * (.33 + random() * .72);
      const xx = x + Math.cos(angle) * reach;
      const zz = z + Math.sin(angle) * reach;
      line([x, h, z], [xx, lift, zz], .008 * scale, m.leaf[i % 5], { shadow: false });
      const shape = new THREE.BufferGeometry();
      const wd = (.07 + random() * .09) * scale;
      const tip = reach * .56;
      shape.setAttribute('position', new THREE.Float32BufferAttribute([0,0,0, tip*.45,wd,.02, tip*.43,.02,wd, tip,-.045,0, tip*.45,wd,-.02, tip*.43,.02,-wd],3));
      shape.setAttribute('uv',new THREE.Float32BufferAttribute([0,.5,.4,1,.4,.8,1,.5,.4,0,.4,.2],2));
      shape.setIndex([0,1,2,1,3,2,0,5,4,4,5,3,0,4,1,1,4,3]);
      shape.computeVertexNormals();
      mesh(shape, m.leaf[i % 5], xx, lift, zz, { rotation: [0, -angle, -.21 + random() * .7] });
    }
  }



  broadPlant(6.02, 3.25, .7, m.clay);
  broadPlant(-5.78, 3.3, .66, m.pot);



  for(const [x,z] of [[-10.5,5.85],[14.7,6.6]])block(x,z,.44,.44,0,3.3);

  // Produce counter, a sun-faded parasol and wall-mounted equipment at the adjoining shops.
  box(6.12,.77,3.79,1.81,.08,.89,m.oak);
  for (const x of [5.35,6.89]) for (const z of [3.45,4.12]) box(x,.38,z,.07,.76,.07,m.oak);
  block(6.12,4.03,2.16,1.40,0,.82,true);
  for (const [x,z] of [[-4.64,3.45],[4.84,3.44],[-5.25,4.39],[4.89,-3.52],[-4.44,-1.32]]) block(x,z,.47,.47,0,.75);
  cylinder(6.66,1.28,3.84,.027,.033,2.56,m.iron);
  for (let i=0;i<10;i++) {
    const a=i*Math.PI/5, c=(i+1)*Math.PI/5;
    const cloth=i%2?m.cloth:m.red;
    const g=new THREE.BufferGeometry(), pts=[];
    for (const [rad,ang,h] of [[0,0,2.88],[.71,a,2.73],[.71,c,2.73],[1.53,a,2.38],[1.53,c,2.38],[1.54,(a+c)/2,2.28]]) pts.push(Math.cos(ang)*rad,h,Math.sin(ang)*rad);
    g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(12),2));
    g.setIndex([0,2,1,1,2,3,2,4,3,3,4,5]);g.computeVertexNormals();
    mesh(g,cloth,6.66,0,3.84);line([6.66,2.77,3.84],[6.66+Math.cos(a)*1.53,2.38,3.84+Math.sin(a)*1.53],.012,m.iron);
  }
  const tank= new THREE.MeshStandardMaterial({color:0x3f4947,roughness:.74});
  cylinder(7.44,5.16,-1.4,.66,.67,1.37,tank,{},36);
  for (let i=0;i<8;i++) cylinder(7.44,4.59+i*.16,-1.4,.69,.69,.045,tank,{},36);
  cylinder(7.44,5.85,-1.4,.46,.67,.09,tank,{},36);
  for (const [x, z] of [[-5.95, 4.35], [5.4, 4.6]]) {
    box(x, .19, z, .51, .38, .48, m.oak);
    for (const y of [.10, .23, .34]) box(x, y, z + .247, .52, .075, .031, m.laminate);
    block(x, z, .54, .53, 0, .39);
  }

  for (const [x,z] of [[-6.66,20.31],[5.0,20.11],[11.01,20.80]]) {
    block(x,z,.72,.72,0,.54);
  }
  for (const [x,z] of [[-13,20.1], [14.8,20.58]]) {
    cylinder(x, .42, z, .38, .36, .84, m.green);
    cylinder(x, .865, z, .4, .4, .08, m.iron);
    block(x, z, .82, .82, 0, .9);
  }
}

function interior(b, m, scene, logo) {
  const { box, mesh, cylinder, ellipsoid, block, line } = b;
  const flat = { shadow: false };
  box(.27, .44, -7.731, 10.6, .88, .035, m.skirting, flat);
  box(-4.969, .42, -2.53, .045, .84, 10.4, m.skirting, flat);
  box(5.467, .42, -2.53, .045, .84, 10.4, m.skirting, flat);
  for (let y = 1.18; y <= 1.99; y += .24) {
    for (let x = -4.71; x <= 5.1; x += .27) {
      box(x, y, -7.70, .264, .234, .031, m.wallTile, flat);
    }
  }
  box(.271, 3.332, -2.5, 10.63, .027, 10.62, m.chalk, flat);

  function table(x, z, chairs = 2) {
    box(x, .755, z, 1.16, .061, .85, m.laminate);
    box(x, .701, z, 1.11, .04, .79, m.oak);
    for (const dx of [-.47, .47]) for (const dz of [-.34, .34]) {
      box(x + dx, .36, z + dz, .061, .72, .071, m.iron);
    }
    block(x, z, 1.17, .86, 0, .8, true);
    for (let i = 0; i < chairs; i++) {
      const back = i === 0 ? 1 : -1;
      const zz = z + back * .69;
      block(x, zz, .5, .49, 0, .91);
      if (x !== 3.57 || back < 0) b.seat(x, 0, z + back * .76, back > 0 ? 0 : Math.PI, 'chair');
    }
    box(x - .16, .818, z - .18, .16, .11, .115, m.cloth);
    box(x + .12, .819, z - .18, .086, .12, .072, m.plastic);
    cylinder(x + .12, .889, z - .18, .038, .045, .022, m.red);
  }

  table(-3.35, .58);
  table(-3.38, -2.25);
  table(3.57, .64);
  table(3.70, -2.1);
  for (const x of [-4.81, 5.22]) {
    box(x, 1.32, -4.77, .22, .52, .42, m.iron);
    box(x, 1.43, -4.516, .2, .1, .019, m.plastic);
  }

  // Service counter, display guard and trays.
  box(.70, .47, -5.31, 6.40, .94, 1.29, m.tileGreen);
  box(.70, .96, -5.31, 6.61, .07, 1.37, m.laminate);
  box(.70, .11, -4.658, 6.46, .19, .07, m.darkGreen);
  box(.70, .77, -4.648, 6.45, .024, .036, m.silver);
  block(.70, -5.31, 6.53, 1.38, 0, 1.04, true);
  for (const x of [-2.12, -.40, 1.32, 3.05]) {
    box(x, 1.245, -5.04, .043, .55, .048, m.silver);
  }
  box(.46, 1.48, -5.04, 5.23, .045, .048, m.silver);
  box(.46, 1.215, -5.04, 5.20, .50, .019, m.glass, flat);
  box(.46, 1.50, -5.30, 5.19, .020, .54, m.glass, flat);

  for (let i = 0; i < 6; i++) {
    const x = -1.83 + i * .72;
    box(x, 1.018, -5.37, .617, .067, .53, m.silver);
    box(x, 1.059, -5.37, .57, .032, .48, m.iron);
    for (const sign of [-1, 1]) {
      box(x + .294 * sign, 1.077, -5.37, .029, .058, .54, m.silver);
      box(x, 1.077, -5.37 + .258 * sign, .614, .06, .027, m.silver);
    }
    const serving=food(['rice-1','egg','plantain','spaghetti','wele','gari'][i]);
    const bounds=new THREE.Box3().setFromObject(serving);
    const scale=.50/(bounds.max.x-bounds.min.x);
    serving.scale.multiplyScalar(scale);
    serving.rotation.y=(i%3-1)*.19;
    serving.position.set(x,1.08,-5.37);
    scene.add(serving);
  }
  box(2.82, 1.048, -5.41, .31, .13, .22, m.iron);
  box(2.83, 1.128, -5.38, .25, .027, .18, m.window);
  for (let i = 0; i < 5; i++) cylinder(3.36, 1.036 + i * .017, -5.42, .14, .115, .033, m.cloth, flat, 16);

  box(.35, .84, -7.3, 8.95, .067, .75, m.silver);
  box(.33, .38, -7.41, 8.9, .10, .62, m.iron);
  box(.33, 1.88, -7.58, 8.84, .048, .43, m.iron, flat);
  for (const x of [-3.98, -2.52, 2.92, 3.60, 4.27]) {
    cylinder(x, 1.01, -7.27, .224, .19, .32, m.silver);
    cylinder(x, 1.18, -7.27, .236, .249, .041, m.silver, flat);
    cylinder(x, 1.226, -7.27, .053, .074, .061, m.iron, flat);
  }
  for (let i = 0; i < 16; i++) {
    cylinder(4.11 - i * .14, 1.969, -7.54, .054, .047, .14, i % 4 ? m.cloth : m.red, flat, 8);
  }

  const boardCenter = logo ? 530 : 470;
  const board = paintedSign([
    { text: 'WAAKYE WURA', x:boardCenter, y: 65, size: 42, color: waakyeWura.accent, weight: 760 },
    { text: 'Choose your pack', x:boardCenter, y: 157, size: 82, color: waakyeWura.accent },
    { text: 'SILVER  ·  GOLD  ·  DIAMOND  ·  PLATINUM', x:boardCenter, y: 264, size: 36, color: waakyeWura.accent, weight: 720 },
  ], waakyeWura.color, 940, 330);
  box(.26, 2.64, -7.64, 4.96, .98, .08, m.oak);
  mesh(new THREE.PlaneGeometry(4.82, .88), board, .26, 2.64, -7.595, flat);
  if (logo) mesh(new THREE.PlaneGeometry(.67, .67), logo, -1.67, 2.64, -7.591, flat);
  const sidesBoard = paintedSign([
    { text: 'SIDES', y: 42, size: 51, color: '#6d3123' },
    { text: 'Egg  ·  Gari', y: 112, size: 38, color: '#30392d', weight: 600 },
    { text: 'Wele  ·  Plantain', y: 173, size: 35, color: '#30392d', weight: 600 },
  ], '#ded0af', 430, 230);
  box(-3.66, 2.57, -7.65, 1.58, .82, .06, m.oak);
  mesh(new THREE.PlaneGeometry(1.51, .76), sidesBoard, -3.66, 2.57, -7.615, flat);
  const riceBoard=paintedSign([
    {text:'RICE MEALS',y:46,size:48,color:'#6d3123'},
    {text:'Plain rice  ·  Jollof',y:113,size:34,color:'#383128'},
    {text:'Fried rice & chicken',y:174,size:34,color:'#383128'},
  ],'#ded0af',440,230);
  box(4.17,2.57,-7.65,1.64,.82,.065,m.oak);
  mesh(new THREE.PlaneGeometry(1.55,.76),riceBoard,4.17,2.57,-7.61,flat);
  for (const [x,z] of [[4.64,-6.81], [4.64,-7.09]]) {
    for (let i = 0; i < 5; i++) box(x, .907 + i*.041, z, .34, .031, .24, m.paper);
  }
  for (const x of [-3.30, 3.54]) {
    line([x-.62, 3.30, -2.39], [x-.62, 3.19, -2.39], .028, m.iron);
    line([x+.62, 3.30, -2.39], [x+.62, 3.19, -2.39], .028, m.iron);
    box(x, 3.16, -2.39, 1.52, .085, .23, m.iron);
    box(x, 3.108, -2.39, 1.43, .026, .17, m.lamp, flat);
  }
  box(.58, 3.18, -4.38, 2.45, .096, .24, m.iron);
  box(.58, 3.127, -4.38, 2.33, .018, .18, m.lamp, flat);

  const warm = new THREE.PointLight(0xffe0b5, 24, 12, 1.65);
  warm.position.set(.55, 2.51, -4.2);
  scene.add(warm);
  const bounce = new THREE.PointLight(0xffecd2, 17, 10, 1.6);
  bounce.position.set(-1.5, 2.27, -.65);
  scene.add(bounce);

  const fan = new THREE.Group();
  fan.position.set(-.95, 2.9, -.67);
  cylinder(-.95, 3.115, -.67, .024, .027, .36, m.iron, flat);
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(.108,.13,.15,12),m.zinc);
  fan.add(motor);
  for (let i = 0; i < 3; i++) {
    const mount = new THREE.Group();
    mount.rotation.y = Math.PI * 2 * i / 3;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(.64,.018,.12),m.zinc);
    blade.position.x = .37;
    blade.rotation.x = .15;
    mount.add(blade);
    fan.add(mount);
  }
  scene.add(fan);
  return fan;
}

export async function buildVisitWorld(scene, anisotropy) {
  const speech = createSpeech();
  const park=parkPeople(scene,speech);
  const [m, people, life, crowd, companions, mallCast, shoppers, busker, , foliage] = await Promise.all([
    materials(anisotropy),loadPeople(scene),loadStreetLife(scene,speech),courtyardPeople(scene,speech),streetCompanions(scene),mallPeople(scene,speech),highStreetCrowd(scene,speech),streetBusker(scene,speech),makeSky(scene),furnishMarket(scene),
  ]);
  const skyFill = new THREE.HemisphereLight(0xf0f3f7, 0x89765f, .74);
  scene.add(skyFill);
  const sun = new THREE.DirectionalLight(0xffdfb5, 2.35);
  sun.position.set(-16, 12, 7);
  sun.target.position.set(0, 0, 1);
  sun.castShadow = true;
  const camera = sun.shadow.camera;
  camera.left = -20;
  camera.right = 20;
  camera.top = 17;
  camera.bottom = -16;
  camera.near = 1;
  camera.far = 52;
  sun.shadow.mapSize.set(2048,2048);
  sun.shadow.bias = -.00019;
  sun.shadow.normalBias = .032;
  sun.shadow.radius = 2;
  scene.add(sun, sun.target);

  await Promise.all([document.fonts.load('700 32px "Barlow Condensed"'),document.fonts.load('650 32px Fraunces'),document.fonts.load('800 32px "DM Sans"'),document.fonts.load('800 32px Manrope'),document.fonts.load('900 32px Unbounded')]);
  const builder = sceneBuilder(scene);
  const highStreet = buildHighStreet(builder, m, scene);
  buildStreetExtension(builder, m);
  buildWestEnd(builder, m);
  ground(builder, m);
  const {logo:waakyeLogo}=shopIdentity(waakyeShop);
  let waakyeMark=null;
  if (waakyeLogo) {
    const map=new THREE.TextureLoader().load(waakyeLogo);
    map.colorSpace=THREE.SRGBColorSpace;
    map.anisotropy=anisotropy;
    waakyeMark=new THREE.MeshStandardMaterial({ map, roughness:.9 });
  }
  storefront(builder, m, waakyeMark);
  outdoorDetails(builder, m);
  const mallLift=buildArcade(builder,m,scene,paintedSign);
  buildMarketLane(builder,m,paintedSign);
  buildPalmCourt(builder,m,paintedSign);
  buildGardenDistrict(builder,m,paintedSign);
  const parkFeatures=buildAccraPark(builder,m,scene,paintedSign);
  const lakesideCourse=buildLakesideGolf(builder,m,paintedSign,scene);roughBlades(scene);
  const fleet=parkedCarts.map(()=>{const vehicle=createDrivableCart(m);scene.add(vehicle.group);return vehicle;});
  const courseLife=createCourseLife(scene,fleet);
  buildStreetDirections(builder,paintedSign);
  const setEastNight = buildEastJunction(builder,m,paintedSign,scene);
  buildPavementTraders(builder, m);
  const adverts = buildStreetAdverts(builder);
  const fan = interior(builder, m, scene, waakyeMark);
  const collision = builder.finish();
  const districtGroup=new THREE.Group();
  const districtBuilder=sceneBuilder(districtGroup,true);
  const inside=new THREE.Group(),interiorBuilder=sceneBuilder(inside);
  const packEdges=buildEntertainment(districtBuilder,m,districtGroup,interiorBuilder);
  for(const south of [districtBuilder.finish(),interiorBuilder.finish()]){
    for(const key of Object.keys(south))collision[key].push(...south[key]);
  }
  const beforeCity=scene.onBeforeRender;
  scene.onBeforeRender=function(renderer,view,camera,...rest){
    beforeCity.call(this,renderer,view,camera,...rest);
    if(districtGroup.visible)packEdges(camera,false);
  };
  scene.add(districtGroup,inside);
  const [shopPeople, vendors] = await Promise.all([highStreetPeople(scene, highStreet.spots, highStreet, speech), pavementVendors(scene)]);
  const routes=mallLevels.map(level=>createRoutes(collision.obstacles,level.number));
  const findRoute=(from,dest,pedestrian=false,level=0)=>routes[level](from,dest,pedestrian);

  const daylightSky = scene.background;
  const nightSky = new THREE.Color(0x26344b);
  // The HDR sky is a midday photo, so at dawn and dusk a dome just inside the far plane multiplies
  // it: the horizon warms toward the sun and the sky overhead cools. Anything in front hides it.
  const skyTint = new THREE.Mesh(new THREE.SphereGeometry(118, 32, 16), new THREE.ShaderMaterial({
    uniforms: { horizon: { value: new THREE.Color(1, 1, 1) }, zenith: { value: new THREE.Color(1, 1, 1) }, sunDir: { value: new THREE.Vector3(1, 0, 0) } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 horizon, zenith, sunDir; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        float low = 1.0 - smoothstep(-0.05, 0.55, d.y);
        float toward = 0.3 + 0.7 * max(0.0, dot(normalize(vec3(d.x, 0.0, d.z) + 1e-5), normalize(vec3(sunDir.x, 0.0, sunDir.z) + 1e-5)));
        gl_FragColor = vec4(mix(zenith, horizon, low * toward), 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false, transparent: true,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor,
  }));
  skyTint.renderOrder = 10;
  skyTint.frustumCulled = false;
  skyTint.visible = false;
  scene.add(skyTint);
  const white = new THREE.Color(1, 1, 1), duskHorizon = new THREE.Color(1, .66, .42), duskZenith = new THREE.Color(.74, .7, .9);
  const streetLamps = [[-7,7.2],[7,7.2],[24,33.5],[25.5,49.3],[25.6,59.5],...extensionLamps].map(([x,z]) => {
    const lamp = new THREE.PointLight(0xffcd89,0,20,1.75);
    lamp.position.set(x,3.6,z);
    scene.add(lamp);
    return lamp;
  });
  const shopFill = new THREE.PointLight(0xffecce, 0, 6.6, 1.66);
  scene.add(shopFill);
  const gardenLight = new THREE.PointLight(0xffdeaa,0,15,1.75);
  scene.add(gardenLight);
  // Light pool: phones pay per pixel for every point light in the scene, so the fixed lamps
  // become anchors and only the few nearest the visitor are actually lit. The pool size never
  // changes, so three.js never has to recompile shaders as the visitor walks around.
  const floodlights=[];
  for(let i=0;i<24;i++){
    const v=trackAt(lapLength*i/24,-10),light=new THREE.PointLight(0xfff2d7,0,47,1.56);
    light.position.set(v.x,11,v.z);scene.add(light);floodlights.push(light);
  }
  for(const x of [51,69,82,95,111])for(const z of [230,242,252,264,273]){
    const fixture=new THREE.PointLight(z===264?0x7abaff:z===273?0xff957a:0xffeddc,55,19,1.76);
    fixture.position.set(x,7.1,z);scene.add(fixture);
  }
  const anchors=[];
  scene.traverse(o=>{if(o.isPointLight&&o!==shopFill&&o!==gardenLight)anchors.push({source:o,point:o.getWorldPosition(new THREE.Vector3())});});
  for(const anchor of anchors)anchor.source.removeFromParent();
  const pool=Array.from({length:4},()=>{const light=new THREE.PointLight(0xffffff,0,10,2);scene.add(light);return {light,anchor:null};});
  const visitor=new THREE.Vector3();
  // Quality: fewer lit lamps and no sun shadows on Battery saver. Hiding a pooled light
  // changes the light count, so three.js rebuilds shaders once, then carries on.
  let activeLights=pool.length;
  // Small moving things (people, cars, animals, carried bags) are each their own group in the
  // scene. They only cast sun shadows near the player, and on phones distant people are not
  // drawn at all (both distances come from the quality level). Distant people move to a layer
  // the cameras don't render, which leaves visibility to the systems that move them.
  const movers=[];
  for(const child of scene.children){
    if(child===districtGroup||child===inside||child.isMesh||child.isLight||child.isCamera)continue;
    const casters=[];let person=false;
    child.traverse(o=>{if(o.isMesh&&o.castShadow)casters.push(o);if(o.isSkinnedMesh)person=!child.userData.vehicle;});
    if(casters.length||person)movers.push({root:child,casters,person,lit:true,drawn:true});
  }
  let shadowReach=Infinity,crowdReach=Infinity;
  // Nor is anyone right up against the follow camera, or standing just in front of it between the
  // camera and the player, so a passer-by's head never fills the view. They're drawn again once
  // they've stepped a little further off (the margins differ so nobody flickers at the edge).
  const eye=new THREE.Vector3();let eyeSet=false,keepDrawn=null;
  function crowdsEye(root,near,x,z){
    const top=root.position.y+1.8,y=Math.min(Math.max(eye.y,root.position.y),top);
    const distance=Math.hypot(root.position.x-eye.x,y-eye.y,root.position.z-eye.z);
    if(distance<(near?1.2:.9))return true;
    // Across the ground, along the line from the camera to the player.
    const lineX=x-eye.x,lineZ=z-eye.z,length=Math.hypot(lineX,lineZ);
    if(length<.5)return false;
    const offX=root.position.x-eye.x,offZ=root.position.z-eye.z;
    const along=(offX*lineX+offZ*lineZ)/length,across=Math.abs(offX*lineZ-offZ*lineX)/length;
    return along>0&&along<Math.min(length-.6,near?2.7:2.4)&&across<(near?.7:.55);
  }
  function updateMovers(x,z){
    for(const mover of movers){
      const {root}=mover;
      const distance=Math.hypot(root.position.x-x,root.position.z-z);
      const lit=root.visible&&distance<shadowReach;
      if(lit!==mover.lit){mover.lit=lit;for(const mesh of mover.casters)mesh.castShadow=lit;}
      mover.near=eyeSet&&mover.person&&root!==keepDrawn&&crowdsEye(root,mover.near,x,z);
      const drawn=distance<crowdReach&&!mover.near;
      if(mover.person&&drawn!==mover.drawn){mover.drawn=drawn;root.traverse(o=>o.layers.set(drawn?0:1));}
    }
  }
  function setQuality({shadows,shadowSize,lights,reach,crowd}){
    park.quality({shadows,reach,crowd});
    shadowReach=reach;crowdReach=crowd;
    activeLights=Math.min(lights,pool.length);
    pool.forEach((slot,i)=>{slot.light.visible=i<activeLights;if(i>=activeLights){slot.anchor=null;slot.light.intensity=0;}});
    sun.castShadow=shadows;
    if(sun.shadow.mapSize.x!==shadowSize){
      sun.shadow.mapSize.set(shadowSize,shadowSize);
      sun.shadow.map?.dispose();sun.shadow.map=null;
    }
  }
  function poolLights(x,y,z){
    visitor.set(x,y+1.4,z);
    const shop = businessAt(x,z)?.id;
    const rank = anchor => anchor.source.userData.shopInterior === shop && shop ? -1 : anchor.point.distanceToSquared(visitor);
    const wanted=anchors.filter(a=>a.source.intensity>0&&a.point.distanceTo(visitor)<a.source.distance+14)
      .sort((a,b)=>rank(a)-rank(b)).slice(0,activeLights);
    for(const slot of pool)if(slot.anchor&&!wanted.includes(slot.anchor))slot.anchor=null;
    for(const anchor of wanted){
      if(pool.some(slot=>slot.anchor===anchor))continue;
      const slot=pool.find((s,i)=>i<activeLights&&!s.anchor);
      const {light}=slot;slot.anchor=anchor;
      light.position.copy(anchor.point);light.color.copy(anchor.source.color);
      light.distance=anchor.source.distance;light.decay=anchor.source.decay;light.intensity=0;
    }
    for(const {light,anchor} of pool)light.intensity=anchor?THREE.MathUtils.lerp(light.intensity,anchor.source.intensity,.1):0;
  }
  let nightStrength=0;
  const lightDirection=new THREE.Vector3();
  const noonSun=new THREE.Color(0xfff0d8), goldenSun=new THREE.Color(0xff9a57);
  const noonSky=new THREE.Color(0xf0f3f7), warmSky=new THREE.Color(0xffd9b8), moonSky=new THREE.Color(0xb7cceb);
  const noonHaze=new THREE.Color(0xdacbb7), goldenHaze=new THREE.Color(0xe8b48a), nightHaze=new THREE.Color(0x354052);
  function trackLight(x,z,y){
    poolLights(x,y,z);
    adverts.track(x,z);
    skyTint.position.set(x,y,z);
    sun.target.position.set(x,0,z);
    sun.position.copy(sun.target.position).add(lightDirection);
    const level = floorNumber(y);
    const shop = insideMall(x,z) && mallStoreAt(x,z,level);
    const exchange=exchangeShop(x,z);
    if(exchange){
      shopFill.position.set(exchange.x,2.50,exchange.z);
      shopFill.color.set(0xffe9cc);
    }else if (shop) {
      const cooler = shop.display === 'grocery' || shop.display === 'tech' || shop.display === 'sport';
      shopFill.position.set(shop.x,mallLevels[level].y+2.55,shop.z-.35);
      shopFill.color.set(cooler ? 0xf5fbff : 0xffe9cc);
    }
    const target = exchange ? 15 : shop ? shop.flagship ? 21 : shop.gallery ? 24 : 15 * THREE.MathUtils.smoothstep(x*shop.wing,4.9,7.3) : 0;
    shopFill.intensity = THREE.MathUtils.lerp(shopFill.intensity,target,.12);
    if(inBounds(x,z,mallWing)){
      gardenLight.position.set(x,Math.round(y / 4.12) * 4.12 + 3.16,z + (z < 51 ? 1.75 : -1.75));
      gardenLight.intensity=14+nightStrength*24;
    }else if(!insidePark(x,z)&&z>67&&x<49.2){
      const nearest=gardenLamps.reduce((best,p)=>Math.hypot(p[0]-x,p[1]-z)<Math.hypot(best[0]-x,best[1]-z)?p:best);
      gardenLight.position.set(nearest[0],3.03,nearest[1]);
      gardenLight.intensity=nightStrength*39;
    }else gardenLight.intensity=0;
  }
  function setHour(hour) {
    highStreet.setHour(hour);
    life.setHour(hour);
    speech.hour = hour;
    const elevation = Math.sin((hour-6)*Math.PI/12);
    life.setNight(elevation<.08);
    const light = THREE.MathUtils.smoothstep(elevation,-.09,.27);
    scene.background = elevation < -.09 ? nightSky : daylightSky;
    // Golden hour: the low sun warms up and the haze picks up its colour; midday stays crisp.
    const golden = elevation > -.09 ? 1 - THREE.MathUtils.smoothstep(elevation, .04, .42) : 0;
    scene.backgroundIntensity = .11 + .68*light;
    scene.environmentIntensity = .23 + .19*light;
    skyFill.intensity = .47 + .17*light;
    skyFill.color.copy(noonSky).lerp(warmSky, golden).lerp(moonSky, 1-light);
    sun.intensity = .19 + 2.86*light;
    lightDirection.set(15*Math.cos((hour-6)*Math.PI/12),5+19*Math.max(0,elevation),9);
    sun.color.copy(noonSun).lerp(goldenSun, golden);
    scene.fog.color.copy(elevation < -.09 ? nightHaze : noonHaze.clone().lerp(goldenHaze, golden));
    // Sky colour follows the sun: orange low toward it, lavender overhead, deeper as the light goes.
    skyTint.visible = golden > .01 && elevation >= -.09;
    skyTint.material.uniforms.sunDir.value.copy(lightDirection);
    skyTint.material.uniforms.horizon.value.copy(white).lerp(duskHorizon, golden);
    skyTint.material.uniforms.zenith.value.copy(white).lerp(duskZenith, golden).multiplyScalar(.55 + .45 * light);
    nightStrength=1-light;
    for(const lamp of floodlights)lamp.intensity=185*nightStrength;
    for (const lamp of streetLamps) lamp.intensity=62*nightStrength;
    setEastNight(nightStrength);
    parkFeatures.setLight(nightStrength);
    courseLife.setNight?.(nightStrength);
    adverts.setNight(nightStrength);
  }
  const streetPositions=[...people.pedestrianPositions,...life.crossing.positions,...busker.positions];
  const crossingNeighbors=[...crowd.positions,...companions.positions,...life.crossing.positions,...busker.positions];
  const otherPedestrians=[...people.pedestrianPositions,...companions.positions,...shoppers.positions,...busker.positions];
  const companionNeighbors=[...crowd.positions,...streetPositions,...shoppers.positions];
  const shopperNeighbors=[...companions.positions,...streetPositions];
  // People you can walk up to and talk to on Junction Road (src/conversations.js).
  // Each crowd owns the ids it hands out (shopper-*, court-*, mall-*).
  const golfTalker={
    engage:id=>courseLife.engage(id),
    release:id=>courseLife.releaseTalk(id),
    point:(id,x,z)=>courseLife.point(id,x,z),
  };
  const owner = id => id === 'park-golf-starter' ? golfTalker : id.startsWith('park-') ? park : id.startsWith('court-') ? crowd : id.startsWith('mall-') || id === 'clerk-skin-gourmet' ? mallCast : id.startsWith('shopper-') ? shoppers : id.startsWith('market-') ? life : id === 'busker' ? busker : null;
  const talkers = {
    people: () => [...shoppers.people().map(n => ({ ...n, who: 'shopper' })),
      ...Object.values(speech.staff).filter(c => highStreet.isOpen(c.shop.id) && c.person.group.visible)
        .map(c => ({ id: 'clerk-' + c.shop.id, name: c.name, voice: c.voice, person: c.person, p: c.person.group.position, who: 'clerk', shop: c.shop })),
      ...crowd.talkers(), ...mallCast.talkers(), ...life.talkers(), ...busker.talkers(), ...park.talkers(), ...courseLife.talkers()],
    engage: id => owner(id)?.engage(id), release: id => owner(id)?.release(id), point: (id, x, z) => owner(id)?.point(id, x, z),
  };
  // The follow camera's position each frame, and the one figure never hidden for being close (the player).
  function cameraAt(position,keep){eye.copy(position);eyeSet=true;keepDrawn=keep??null;}
  // A second render list borrows the real circuit, lights and drivers. Keep
  // their parents intact so walking spectators and the city resume normally.
  const raceScene=new THREE.Scene();
  const backdrop=scene.children.filter(o=>o.material?.userData?.circuitBackdrop);
  const raceSun=new THREE.DirectionalLight();
  const scenery=[...districtGroup.children.filter(o=>!o.userData.eastVenue),...backdrop,...foliage.trees,skyTint,skyFill,raceSun,raceSun.target,...pool.slice(0,2).map(s=>s.light)];
  raceScene.fog=new THREE.FogExp2(0xdacbb7,.014);
  raceScene.onBeforeRender=(_renderer,_scene,camera)=>{
    foliage.pack(camera,true);
    packEdges(camera,true);
  };
  function renderRace(renderer,camera,actors){
    const {x,y,z}=camera.position;
    districtGroup.visible=true;
    skyTint.position.set(x,y,z);
    raceSun.position.copy(lightDirection);
    raceSun.color.copy(sun.color);
    raceSun.intensity=sun.intensity;
    poolLights(x,y,z);
    raceScene.background=scene.background;
    raceScene.environment=scene.environment;
    raceScene.environmentRotation.copy(scene.environmentRotation);
    raceScene.backgroundRotation.copy(scene.backgroundRotation);
    raceScene.backgroundIntensity=scene.backgroundIntensity;
    raceScene.environmentIntensity=scene.environmentIntensity;
    raceScene.fog.color.copy(scene.fog.color);
    raceScene.children.length=0;
    raceScene.children.push(...scenery,...actors);
    renderer.render(raceScene,camera);
  }
  return { ...collision, ...people, renderRace, districtGroup, courseLife, setCourseWind(wind){lakesideCourse.setWind(wind);courseLife.setWind(wind);}, fan, cameraAt, findRoute, fameWall:parkFeatures.fameWall,setMazeMarks:parkFeatures.setMazeMarks, mallLift, setHour, speech, talkers, setQuality, trackLight, ambientCount:mallCast.ambientCount,
    setGolfView(onCourse,height=0){
      // Keep the fairway legible when scouting from high above the course.
      scene.fog.density=height>25?Math.min(.0047,.36/height):onCourse?.0047:.013;
    },
    soundState:()=>({...life.sound(),doors:highStreet.doorNoises()}), parkAudience:park.audience, parkAudienceSize:park.audienceSize, parkReaction:park.reaction, parkAudienceCaption:park.audienceCaption, busker, music:busker.music, parkSeatTaken:park.seatTaken,
    streetState:()=>({...life.state(),crowd:crowd.state(),companions:companions.state(),shoppers:shoppers.state(),mall:mallCast.state(),park:park.state()}),
    start(physics,player){courseLife.start(physics);vendors.start(physics);people.start(physics);life.start(physics);crowd.start(physics,findRoute);companions.start(physics);mallCast.start(physics,findRoute);shoppers.start(physics,findRoute,highStreet.isOpen);highStreet.start(physics);busker.start(physics);return park.start(physics,findRoute,player);},
    tick(dt,p,remote=[],escorts=[]){
      districtGroup.visible=p.z>78||eye.z>100||eye.y>65;
      // The exterior occludes the entire arcade from across the district.
      inside.visible=eye.y>65||inArena(p.x,p.z)||(eye.x>25&&eye.x<137&&eye.z>182&&eye.z<287);
      courseLife.update(dt,p);
      speech.tick(dt);
      people.tick(dt,p,escorts.length?[...crossingNeighbors,...escorts]:crossingNeighbors,life.crossing.vendorGuest);
      crowd.tick(dt,p,escorts.length?[...otherPedestrians,...escorts]:otherPedestrians);
      life.update(dt,p,remote,otherPedestrians);
      companions.update(dt,p,companionNeighbors);
      shoppers.update(dt,p,escorts.length?[...shopperNeighbors,...escorts]:shopperNeighbors);
      mallCast.tick(dt,p);
      park.tick(dt,p,escorts);
      busker.update(dt,p,speech.hour??12);
      highStreet.tick(dt,p,shoppers.positions);
      shopPeople.tick(dt,p);
      vendors.update(dt,p);
      updateMovers(p.x,p.z);
    }
  };
}
