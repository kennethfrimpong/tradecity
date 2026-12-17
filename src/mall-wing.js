import {salon} from './niche-gallery.js';
import * as THREE from 'three';
import { mallLevels } from './mall-layout.js';
import { galleryFit, mallApproach, gardenStage, mallConnector, mallForecourt, mallGarden, mallWing, wingShops } from './mall-wing-layout.js';

const matte = color => new THREE.MeshStandardMaterial({ color, roughness: .78 });
const glow = (color, strength) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: strength });
const flat = { shadow: false };

export function buildMallWing(b, m, sign) {
  const { box, wall, block, cylinder, ellipsoid, line, floor, seat } = b;
  const { left, right, front, back } = mallWing;
  const garden = mallGarden;
  const stone = matte('#c7af8b'), ink = matte('#244247'), brass = matte('#b8884f');
  const paving = matte('#a59081'), bed = matte('#483b30'), tile = matte('#cbc0ac'), pool = glow('#316d6e', .34), coral = matte('#a95949');
  const lamp = glow('#ffe2ae', 1.08);
  const glass = new THREE.MeshStandardMaterial({ color: '#aebfd0', opacity: .22, transparent: true, depthWrite: false, roughness: .24 });
  const waterRing = new THREE.MeshStandardMaterial({ color: '#578b8c', metalness: .42, roughness: .23 });
  const centerX = (left + right) / 2, centerZ = (front + back) / 2;
  const width = right - left, depth = back - front;
  const gx = (garden.left + garden.right) / 2, gz = (garden.front + garden.back) / 2;

  function deck(x0, x1, z0, z1, y, material = m.insideTile) {
    floor((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, y + .004, material);
  }

  function railing(x0, z0, x1, z1, y) {
    const across = z0 === z1, length = Math.hypot(x1 - x0, z1 - z0);
    const x = (x1 + x0) / 2, z = (z1 + z0) / 2;
    box(x, y + .53, z, across ? length : .063, 1.01, across ? .063 : length, glass, flat);
    block(x, z, across ? length : .1, across ? .1 : length, y, y + 1.2);
    line([x0, y + 1.09, z0], [x1, y + 1.09, z1], .038, brass, flat);
    const posts = Math.ceil(length / 2.1);
    for (let i = 0; i <= posts; i++) {
      box(x0 + (x1 - x0) * i / posts, y + .55, z0 + (z1 - z0) * i / posts, .073, 1.12, .073, ink, flat);
    }
  }

  deck(left, right, front, back, 0);
  deck(garden.left, garden.right, garden.front, garden.back, .012, paving);
  for (const { y, number, name, mark } of mallLevels) {
    if (number) {
      deck(left, right, front, garden.front, y);
      deck(left, right, garden.back, back, y);
      deck(left, garden.left, garden.front, garden.back, y);
      deck(garden.right, right, garden.front, garden.back, y);
      railing(garden.left, garden.front, garden.right, garden.front, y);
      railing(garden.left, garden.back, garden.right, garden.back, y);
      railing(garden.left, garden.front, garden.left, garden.back, y);
      railing(garden.right, garden.front, garden.right, garden.back, y);
    }
    sign([mark + '  ' + name.toUpperCase(), number === 0 ? 'GARDEN  /  STAGE  /  SHOPS' : 'TERRACE  /  SHOPS  /  LIFT →'], -20, y + 3.18, 43.25, 6.7, .73, '#244247');
    for (const z of [42.32, 60.12]) {
      box(centerX, y + 3.88, z, width - .6, .10, .15, ink, flat);
      box(centerX, y + 3.82, z, width - .7, .024, .059, lamp, flat);
      box(centerX, y + .014, z, width - .6, .018, .09, brass, flat);
    }
    for (const x of [-64.44, -47.5, -30.5, -13.55]) {
      for (const z of [41.74, 60.61]) {
        wall(x, y + 1.99, z, .44, 3.98, .44, stone);
        box(x, y + .34, z, .55, .65, .55, ink);
        box(x, y + 2.87, z + .24, .12, .53, .06, lamp, flat);
        box(x, y + 2.87, z - .24, .12, .53, .06, lamp, flat);
      }
    }
  }
  wall(centerX, 6.18, front, width, 12.36, .24, stone);
  wall(centerX, 6.18, back, width, 12.36, .24, stone);
  wall(right, 6.18, (front + mallConnector.front) / 2, .24, 12.36, mallConnector.front - front, stone);
  wall(right, 6.18, (mallConnector.back + back) / 2, .24, 12.36, back - mallConnector.back, stone);
  wall(left, 6.18, (front + 45) / 2, .26, 12.36, 45 - front, stone);
  wall(left, 6.18, (51 + back) / 2, .26, 12.36, back - 51, stone);
  wall(left, 7.86, 48, .25, 9.0, 6, glass);
  const court = mallForecourt;
  deck(court.left, left, court.front, court.back, 0, m.insideTile);
  deck(mallApproach.left, mallApproach.right, mallApproach.front, mallApproach.back, 0, m.insideTile);
  const courtWidth=left-court.left, courtLength=court.back-court.front;
  const courtCenter=(left+court.left)/2, courtZ=(court.front+court.back)/2;
  wall(court.left, .72, courtZ, .30, 1.44, courtLength, stone);
  box(court.left,1.46,courtZ,.44,.15,courtLength,ink);
  wall(courtCenter, .72, court.back, courtWidth, 1.44, .30, stone);
  wall(court.left+(courtWidth-3.2)/2, .72, court.front, courtWidth-3.2, 1.44, .30, stone);
  box(court.left-20, -.25, courtZ, 40, .35, courtLength+28, m.curb, flat);
  for (let i=0; i<6; i++) {
    const z=court.front+2.1+i*6.3;
    const x=court.left-6-(i%2)*2.1, height=4.6+(i%3)*1.35;
    box(x,height/2,z,5.4,height,5.8,[stone,m.chalk,paving][i%3]);
    box(x,height+.085,z,5.66,.22,6.05,ink);
    for (const dz of [-1.68,0,1.68]) {
      box(x+2.72,height*.62,z+dz,.044,.98,.89,glass,flat);
      box(x+2.76,height*.47,z+dz,.12,.064,1.0,brass,flat);
    }
    if (i===5)continue;
    const px=court.left+1.02, pz=z+1;
    box(px,.225,pz,1.40,.45,1.73,stone);
    box(px,.46,pz,1.23,.04,1.53,m.soil,flat);
    ellipsoid(px,.74,pz,.51,.39,.66,m.leaf[i% m.leaf.length],flat);
    block(px,pz,1.40,1.73,0,.54);
    cylinder(px-.38,1.30,z-1.43,.032,.059,2.6,ink,flat);
    box(px-.38,2.58,z-1.43,.24,.12,.24,lamp,flat);
  }
  box(left - .92, 3.24, 48, 1.91, .18, 6.95, ink);
  sign(['MANGO JUNCTION MALL', 'GARDEN ENTRANCE'], left - .146, 4.30, 48, 6.9, 1.08, '#244247', -Math.PI / 2);
  for (let x = left + 1.2; x < right - .9; x += 2.35) {
    for (const z of [front - .15, back + .15]) {
      box(x, 7.41, z, .19, 9.88, .19, ink, flat);
      box(x, 6.75, z, .085, 1.64, .21, brass, flat);
    }
  }

  const roofY = 12.58;
  deck(left, right, front, garden.front - 1, roofY, stone);
  deck(left, right, garden.back + 1, back, roofY, stone);
  deck(left, garden.left - 1, garden.front - 1, garden.back + 1, roofY, stone);
  deck(garden.right + 1, right, garden.front - 1, garden.back + 1, roofY, stone);
  for (let x = garden.left - .8; x <= garden.right + 1; x += 1.8) {
    line([x, roofY - .03, garden.front - 1], [x, roofY + .39, gz], .045, ink, flat);
    line([x, roofY + .39, gz], [x, roofY - .03, garden.back + 1], .045, ink, flat);
  }
  for (const z of [garden.front - 1, gz, garden.back + 1]) {
    line([garden.left - 1, roofY + (z === gz ? .4 : 0), z], [garden.right + 1, roofY + (z === gz ? .4 : 0), z], .07, brass, flat);
  }
  box(gx, roofY + .09, gz, garden.right - garden.left + 2, .04, garden.back - garden.front + 1.8, glass, flat);

  function bench(x, z, direction) {
    box(x, .48, z, 2.3, .13, .56, m.oak);
    box(x, .75, z - direction * .25, 2.3, .38, .085, m.oak);
    for (const dx of [-.86, .86]) box(x + dx, .22, z, .14, .44, .47, ink);
    block(x, z, 2.34, .60, 0, .93);
    for (const dx of [-.59, .59]) seat(x + dx, .113, z - direction * .025, direction > 0 ? Math.PI : 0, 'garden bench');
  }
  for (const [x, z, dir] of [[-44.2, 47.2, 1], [-40.9, 47.2, 1], [-31.1, 47.2, 1], [-27.9, 47.2, 1], [-43.7, 54.2, -1], [-27.9, 54.2, -1]]) bench(x, z, dir);
  for (const x of [-46.75, -25.25]) box(x, .032, gz, .21, .016, 13.48, brass, flat);
  for (const z of [44.25, 57.75]) box(gx, .033, z, 21.7, .016, .21, brass, flat);
  for (let offset = -6; offset <= 6; offset++) {
    const x = gx + offset * 1.32;
    for (const z of [45.4, 53.25, 57.3]) box(x, .031, z, 1.27, .012, .37, tile, flat);
  }
  for (const [x, z] of [[-44.8, 50.65], [-27.35, 50.65], [-44.5, 56.38], [-27.4, 56.38]]) {
    box(x, .26, z, 2.76, .52, 2.65, stone);
    box(x, .527, z, 2.51, .036, 2.4, bed);
    block(x, z, 2.76, 2.65, 0, .57);
    cylinder(x, 1.83, z, .14, .23, 3.43, m.bark);
    for (let i = 0; i < 7; i++) {
      const a = i * 2.399;
      ellipsoid(x + Math.cos(a) * .94, 3.58 + (i % 3) * .38, z + Math.sin(a) * .87, 1.14, .82, 1.13, m.leaf[i % m.leaf.length], flat);
      ellipsoid(x + Math.cos(a) * .88, .67, z + Math.sin(a) * .82, .52, .37, .45, m.leaf[(i + 2) % m.leaf.length], flat);
    }
    for (let i = 0; i < 16; i++) {
      const angle = i * 2.399;
      const px = x + Math.cos(angle) * (i % 2 ? .99 : 1.16);
      const pz = z + Math.sin(angle) * (i % 2 ? .99 : 1.12);
      const height = .65 + (i % 5) * .067;
      b.line([px, .53, pz], [px + .03, height, pz - .04], .014, m.leaf[i % m.leaf.length], flat);
      if (i % 3 !== 0) ellipsoid(px + .03, height, pz - .04, .082, .039, .077, i % 2 ? coral : brass, flat);
    }
    for (const dx of [-.94, .94]) box(x + dx, .55, z - .92, .12, .06, .12, lamp, flat);
  }
  const basinZ = 50.52;
  cylinder(gx, .19, basinZ, 2.25, 2.22, .38, stone, flat);
  cylinder(gx, .385, basinZ, 2.06, 2.06, .025, pool, flat);
  for (const radius of [1, 1.58, 2.13]) {
    b.mesh(new THREE.TorusGeometry(radius, .026, 6, 48), waterRing, gx, .409, basinZ, { rotation: [Math.PI / 2, 0, 0], shadow: false });
  }
  const water = new THREE.MeshStandardMaterial({ color: '#8bd6cd', emissive: '#538e81', emissiveIntensity: .5, transparent: true, opacity: .58, depthWrite: false, roughness: .14 });
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    const jet = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(gx + Math.cos(a) * 1.47, .42, basinZ + Math.sin(a) * 1.47),
      new THREE.Vector3(gx + Math.cos(a) * 1.06, 1.84, basinZ + Math.sin(a) * 1.06),
      new THREE.Vector3(gx + Math.cos(a) * .35, .43, basinZ + Math.sin(a) * .35),
    );
    b.mesh(new THREE.TubeGeometry(jet, 12, .018, 5, false), water, 0, 0, 0, flat);
  }
  cylinder(gx, .48, basinZ, .17, .31, .19, brass, flat);
  cylinder(gx, .91, basinZ, .044, .087, .85, water, flat);
  block(gx, basinZ, 3.17, 3.17, 0, .42);
  block(gx, basinZ, 4.3, 1.34, 0, .42);
  block(gx, basinZ, 1.34, 4.3, 0, .42);
  deck(gardenStage.x - 3.5, gardenStage.x + 3.5, gardenStage.z - 1.58, gardenStage.z - 1.15, .12, stone);
  deck(gardenStage.x - 4.4, gardenStage.x + 4.4, gardenStage.z - 1.15, gardenStage.z + 1.81, .20, m.oak);
  box(gardenStage.x, 1.03, gardenStage.z + 1.72, 8.88, 1.87, .18, ink);
  block(gardenStage.x, gardenStage.z + 1.72, 8.88, .18, .20, 2);
  sign(['GARDEN STAGE', 'MANGO JUNCTION MALL'], gardenStage.x, 1.17, gardenStage.z + 1.61, 5.15, 1.11, '#244247', Math.PI);
  for (const x of [gardenStage.x - 4.22, gardenStage.x + 4.22]) {
    box(x, .27, gardenStage.z + 1.34, .18, .13, .38, lamp, flat);
    box(x, 1.18, gardenStage.z + 1.08, .52, 1.74, .47, ink);
    for (const y of [.8, 1.30, 1.68]) cylinder(x, y, gardenStage.z + .839, .17, .17, .033, brass, {rotation:[Math.PI / 2, 0, 0], shadow:false});
  }

  const {width: span, depth: aisle, door} = galleryFit;
  const pane = (span - door) / 2 - .06;
  for (const shop of wingShops) {
    const { x, z, side, face, color, category, name, display, level } = shop;
    const y = mallLevels[level].y;
    if(shop.niche&&!shop.real){salon(b,shop,y,sign,m,glass);continue;}
    const tint = matte(color);
    const rotation = side < 0 ? 0 : Math.PI;
    box(x, y + .014, z, span - .12, .025, aisle - .07, shop.food ? m.tileGreen : m.laminate, flat);
    for (const s of [-1, 1]) {
      wall(x + s * span/2, y + 1.83, z, .12, 3.66, aisle, stone);
      const panelX = x + s * (door + pane)/2;
      box(panelX, y + 1.43, face, pane, 2.78, .071, glass, flat);
      block(panelX, face, pane, .096, y, y + 2.82);
      for (const dx of [-pane/2, 0, pane/2]) box(panelX + dx, y + 1.44, face, .070, 2.89, .12, ink, flat);
      box(panelX, y + .105, face, pane, .18, .14, brass);
      box(panelX, y + .86, face + side * 1.48, 4.76, .075, 1.15, m.oak);
      box(panelX, y + .39, face + side * 1.48, 4.49, .77, .94, ink);
      block(panelX, face + side * 1.48, 4.76, 1.15, y, y + .9);
      for (let i = 0; i < 7; i++) {
        const displayX = panelX + (i - 3) * .64, displayZ = face + side * 1.47;
        const mat = [tint, m.cloth, coral, brass, m.paint][i%5];
        if (shop.food || display === 'beauty' || display === 'home') {
          cylinder(displayX, y + 1.035, displayZ, .141, .16, .25, mat, flat);
        } else if(display==='books'){
          // Open titles face the aisle, raised on narrow brass ledges.
          const h=.42+(i%3)*.056;
          box(displayX,y+.904+h/2,displayZ,.375,h,.067,mat,flat);
          box(displayX,y+.904+h/2,displayZ-side*.042,.195,.105,.014,m.cloth,flat);
          box(displayX,y+.921,displayZ-side*.059,.43,.042,.055,brass,flat);
        } else if (['fabric', 'fashion'].includes(display)) {
          const height = .22 + (i % 3) * .13;
          box(displayX, y + .924 + height / 2, displayZ, .27, height, .34, mat, flat);
          box(displayX, y + .95 + height * .44, displayZ - side * .179, .24, .063, .012, m.cloth, flat);
        } else {
          box(displayX, y + 1.06, displayZ, .33, .30, .29, mat, flat);
        }
      }
    }
    box(x, y + 3.14, face, span - .16, .66, .16, tint);
    sign([name, category], x, y + 3.14, face - side * .09, 7.55, .58, color, rotation);
    box(x, y + 2.8, face + side * .046, span - .24, .025, .065, lamp, flat);
    wall(x, y + 1.72, face + side * (aisle-.06), span - .12, 3.44, .11, ink);
    const tillZ = face + side * 5.56;
    box(x + .2, y + .51, tillZ, 3.32, 1.02, .81, tint);
    box(x + .2, y + 1.045, tillZ, 3.46, .09, .91, stone);
    box(x + .6, y + 1.17, tillZ, .35, .19, .19, ink);
    block(x + .2, tillZ, 3.46, .91, y, y + 1.1);
    box(x+.2,y+.10,tillZ-side*.41,3.31,.11,.03,brass,flat);
    box(x+.2,y+.96,tillZ-side*.419,3.30,.026,.035,lamp,flat);
    // Keep the central aisle open from the concourse to the cashier.
    const rear = face + side * (aisle - .16);
    box(x, y + 1.7, rear, 5.56, 3.34, .08, m.oak, flat);
    for(let i=-7;i<=7;i++){
      box(x+i*.35, y+1.7,rear-side*.06,.075,3.34,.07,brass,flat);
    }
    sign([name], x, y + 2.36, rear - side * .13, 3.66, .57, color, rotation);
    for (const s of [-1, 1]) {
      const bayX = x + s * 5.24;
      box(bayX,y+3.86,z,4.62,.06,.19,lamp,flat);
      box(x + s * (door/2+.06), y + 1.4, face-side*.08,.11,2.8,.09,brass,flat);
      box(bayX,y + 1.39,rear-side*.1,4.64,2.76,.15,tint,flat);
      for(const end of [-1,1])box(bayX+end*2.28,y+1.39,rear-side*.38,.1,2.76,.62,m.oak,flat);
      block(bayX,rear-side*.36,4.68,.78,y,y+2.8);
      for (let shelf = 0; shelf <= 3; shelf++) {
        const base = y + .47 + shelf * .67;
        box(bayX,base,rear-side*.41,4.52,.064,.61,m.oak,flat);
        box(bayX,base-.042,rear-side*.66,4.47,.023,.04,lamp,flat);
        if (shelf === 3) break;
        for(let k=0;k<8;k++){
          const px=bayX+(k-3.5)*.51, pz=rear-side*.43;
          const shade=[m.cloth,tint,stone,coral,brass][(k+shelf)%5];
          const height=.21+((k+2*shelf)%3)*.074;
          if (display==='beauty'||display==='coffee'||display==='grocery'){
            cylinder(px,base+.033+height/2,pz,.103,.112,height,shade,flat);
            cylinder(px,base+.063+height,pz,.08,.08,.06,brass,flat);
          }else if(display==='books'||display==='fabric'){
            for(let j=0;j<4;j++){
              const h=height+.14+(j%2)*.05;
              const spine=px+(j-1.5)*.115;
              box(spine,base+.033+h/2,pz,.108,h,.285,j===1?m.oak:shade,flat);
              box(spine,base+h*.82,pz-side*.145,.093,.021,.01,brass,flat);
            }
          }else{
            const h=height;
            box(px,base+.033+h/2,pz,.354,h,.32,shade,flat);
            box(px,base+.033+h*.64,pz-side*.164,.195,.045,.012,m.paint,flat);
          }
        }
      }
    }
  }
}
