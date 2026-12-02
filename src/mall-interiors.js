import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mallLevels } from './mall-layout.js';
import { nkutoHaven } from './accra-brand-catalog.js';
import { brandImage, catalogImage } from './accra-brand-media.js';
import { createNkutoPackaging } from './nkuto-packaging.js';

const flat = { shadow: false };
const material = (color, options) => new THREE.MeshStandardMaterial({ color, roughness: .73, ...options });

function textile(base, ink, trim, paletteIndex) {
  const art = document.createElement('canvas');
  art.width = art.height = 128;
  const ctx = art.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 128, 128);
  const weave = ctx.createLinearGradient(0, 0, 128, 128);
  weave.addColorStop(0, '#ffffff28');
  weave.addColorStop(.6, '#00000016');
  weave.addColorStop(1, '#ffffff1e');
  ctx.fillStyle = weave;
  ctx.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 32) for (let y = 0; y < 128; y += 32) {
    ctx.save();
    ctx.translate(x + 16, y + 16);
    ctx.rotate(((x + y) / 32 % 2) * Math.PI / 2);
    ctx.strokeStyle = trim;
    ctx.fillStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (paletteIndex === 1) {
      ctx.ellipse(0, 0, 8, 14, Math.PI / 4, 0, Math.PI * 2);
    } else {
      ctx.moveTo(0, -13); ctx.lineTo(12, 0); ctx.lineTo(0, 13); ctx.lineTo(-12, 0); ctx.closePath();
    }
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = trim;
    ctx.fillRect(-2, -2, 4, 4);
    ctx.restore();
  }
  const map = new THREE.CanvasTexture(art);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return material(0xffffff, { map });
}

export function makeMallInteriors(b, m, plaque, photo) {
  const ivory = material(0xe9dfcb), sand = material(0xcdbba7), walnut = material(0x78513e);
  const oak = material(0xad8054), slat = material(0x684b34), dark = material(0x263135), cream = material(0xf5e8ce);
  const steel = material(0xa3aeae, { roughness: .32, metalness: .36 });
  const stone = material(0xb6aca1, { roughness: .48 });
  const brass = material(0xb68e4a, { roughness: .39, metalness: .31 });
  const teal = material(0x3a6563), amber = material(0x914a2b), cork = material(0xa5794d);
  const screen = material(0x243c4c, { emissive: 0x366f83, emissiveIntensity: .32, roughness: .27 });
  const whiteLight = material(0xfff2dc, { emissive: 0xffebd1, emissiveIntensity: .65 });
  const warmLight = material(0xffd5a0, { emissive: 0xffa756, emissiveIntensity: .75 });
  const caseGlass = material(0xcce7de, { transparent: true, opacity: .15, depthWrite: false, roughness: .18 });
  const goods = [m.red, m.green, m.cream, m.blue, m.peach, oak, m.darkGreen];
  const pantryLabels = [
    ['LOCAL', 'RICE', '#2e613b', '#f1dc9e'],
    ['HIBISCUS', 'TEA', '#8b3642', '#f5dfcc'],
    ['ROASTED', 'GROUNDNUTS', '#ba6c33', '#fff0be'],
    ['MAIZE', 'FLOUR', '#2b5975', '#fae6bb'],
  ].map(([top, bottom, accent, background]) => {
    const art = document.createElement('canvas');
    art.width = 96; art.height = 124;
    const ctx = art.getContext('2d');
    ctx.fillStyle = background; ctx.fillRect(0,0,96,124);
    ctx.fillStyle = accent; ctx.fillRect(0,0,96,25); ctx.fillRect(0,62,96,30); ctx.fillRect(0,119,96,5);
    ctx.textAlign = 'center'; ctx.fillStyle = background; ctx.font = '800 13px sans-serif';
    ctx.fillText(top,48,17);
    ctx.fillStyle = accent; ctx.fillRect(30,30,36,23);
    ctx.fillStyle = background; ctx.fillRect(33,33,30,17);
    ctx.fillStyle = accent; ctx.font = '900 17px sans-serif'; ctx.fillText('✦',48,48);
    ctx.fillStyle = background; ctx.font = '800 11px sans-serif'; ctx.fillText(bottom,48,81);
    for (let x=28;x<70;x+=3) ctx.fillRect(x,104,1,9);
    const map = new THREE.CanvasTexture(art);
    map.colorSpace = THREE.SRGBColorSpace;
    return material(0xffffff, { map });
  });
  const prints = [
    ['#9b432a', '#e8b05b', '#472d3d'], ['#17544d', '#e8a23e', '#fcdf95'],
    ['#3f2a60', '#be784c', '#efc98d'], ['#dd9c48', '#723a32', '#222941'],
  ].map((colors, i) => textile(...colors, i));

  return function buildInterior(shop) {
    const { wing, z, level, display, id, color } = shop;
    const tint = material(color), y = mallLevels[level].y;
    const box = (u, h, v, w, tall, d, mat) => b.box(wing * u, y + h, z + v, w, tall, d, mat, flat);
    const round = (u, h, v, top, base, tall, mat) => b.cylinder(wing * u, y + h, z + v, top, base, tall, mat, flat);
    const oval = (u, h, v, rx, ry, rz, mat) => b.ellipsoid(wing * u, y + h, z + v, rx, ry, rz, mat, flat);
    const mesh = (geometry, u, h, v, mat, rotation = [0, 0, 0]) =>
      b.mesh(geometry, mat, wing * u, y + h, z + v, { rotation, shadow: false });
    const block = (u, v, w, d, height, base = 0) => b.block(wing * u, z + v, w, d, y + base, y + height);
    const line = (from, to, width, mat) => b.line([wing * from[0], y + from[1], z + from[2]], [wing * to[0], y + to[1], z + to[2]], width, mat, flat);
    const sign = (lines, u, h, v, w, tall, bg = color) =>
      plaque(lines, wing * u, y + h, z + v, w, tall, bg, -wing * Math.PI / 2);
    const range = (n, start, gap) => Array.from({ length: n }, (_, i) => start + gap * i);

    function fixture(u, v, w, depth, height, finish, top = finish) {
      box(u, height / 2, v, w - .07, height, depth - .02, finish);
      box(u, height - .016, v, w, .048, depth, top);
      block(u, v, w, depth, height);
    }
    function till(v, top = .95, u = 10.16) {
      box(u, top + .034, v, .29, .049, .31, dark);
      box(u, top + .161, v, .065, .19, .31, dark);
      box(u - .034, top + .169, v, .007, .144, .253, screen);
      box(u - .21, top + .037, v + .24, .12, .054, .089, steel);
    }
    function mat(u, v, w, depth, surface) {
      box(u, .03, v, w, .012, depth, surface);
    }
    function shelves(u, v, depth, width, heights, finish, populate) {
      for (const h of heights) {
        box(u, h, v, width, .046, depth, finish);
        populate(h + .024, v, depth);
      }
      for (const edge of [-1, 1]) box(u, heights.at(-1) / 2 + .09, v + edge * depth / 2, width, heights.at(-1) + .18, .046, finish);
      block(u, v, width, depth + .05, heights.at(-1) + .20);
    }
    function priceRail(u, h, v, width, side) {
      box(u,h,v,width,.052,.018,steel);
      range(6,u-width*.40,width*.16).forEach(x=>box(x,h,v+side*.011,.115,.032,.004,cream));
    }
    function lightTracks(finish = whiteLight, positions = [-2.4, -1.22, 0, 1.22, 2.4]) {
      for (const u of [8.05, 10.51]) {
        box(u, 3.18, 0, .09, .073, 5.98, dark);
        for (const v of positions) {
          round(u, 3.106, v, .078, .085, .12, dark);
          round(u, 3.044, v, .066, .067, .009, finish);
        }
      }
    }
    function jars(u, h, v, product, radius = .087, tall = .133) {
      round(u, h + tall / 2, v, radius, radius * .95, tall, product);
      round(u, h + tall * .52, v, radius + .001, radius, tall * .38, cream);
      round(u, h + tall + .018, v, radius + .007, radius + .007, .036, dark);
    }
    function vitrine(u, h, v, w, depth, tall) {
      for (const edge of [-1, 1]) {
        box(u, h + tall / 2, v + edge * depth / 2, w, tall, .018, caseGlass);
        box(u + edge * w / 2, h + tall, v, .022, .025, depth, steel);
      }
      box(u - w / 2, h + tall / 2, v, .016, tall, depth, caseGlass);
      box(u, h + tall, v, w, .014, depth, caseGlass);
    }
    function counter(finish, top, size, v = .05) {
      fixture(10.17, v, .80, size, .95, finish, top);
      till(v - size / 2 + .25);
    }
    function bench(u, v, width, depth, finish) {
      box(u, .48, v, width, .115, depth, finish);
      for (const d of [-.39, .39]) box(u, .24, v + depth * d, width * .78, .48, .09, dark);
      block(u, v, width, depth, .54);
    }
    function slatWall(u, start, count, finish) {
      for (const v of range(count, start, .115)) box(u, 1.45, v, .038, 2.78, .076, finish);
    }
    function phone(u, h, v, tone) {
      box(u + .045, h + .018, v, .23, .033, .132, cream);
      const tilt = -wing * .32;
      mesh(new THREE.BoxGeometry(.027, .216, .108), u, h + .134, v, dark, [0, 0, tilt]);
      mesh(new THREE.BoxGeometry(.010, .184, .085), u - .017, h + .135, v, tone, [0, 0, tilt]);
    }
    function menu(texts, accent) {
      texts.forEach((lines, i) => {
        const v = -.2 + (i - 1) * 1.74;
        box(11.54, 2.55, v, .13, .69, 1.66, dark);
        sign(lines, 11.467, 2.55, v, 1.57, .60, accent);
        box(11.45, 2.197, v, .028, .025, 1.55, warmLight);
      });
    }

    if (display === 'grocery') {
      box(11.86, 1.63, 0, .11, 3.24, 7.13, ivory);
      for (const v of [-2.28, -1.46, -.64, 1.26, 2.08, 2.90]) {
        box(11.61, 1.14, v, .50, 2.28, .80, dark);
        box(11.42, 1.28, v, .081, 1.53, .72, teal);
        for (const h of [.79, 1.16, 1.53]) {
          box(11.31, h, v, .21, .029, .73, whiteLight);
          range(4, -.24, .16).forEach((d, i) => jars(11.37, h, v + d, goods[i], .055, .22));
        }
        box(11.24, 1.28, v, .018, 1.60, .73, caseGlass);
        box(11.22, 1.27, v + .28, .055, .37, .028, steel);
        block(11.58, v, .62, .80, 2.28);
      }
      for (const side of [-1,1]) {
        box(9.37,.21,side*3.545,4.91,.39,.028,teal);
        box(9.37,.411,side*3.522,4.91,.046,.021,ivory);
      }
      for (const [v, label] of [[-2.17, 'PANTRY'], [2.18, 'FRUIT & VEG']]) {
        shelves(8.45, v, 1.01, 1.68, [.31,.69,1.07], ivory, (h, center) => {
          const side = -Math.sign(v);
          priceRail(8.45,h-.021,center+side*.515,1.65,side);
          for (const u of range(6, 7.80, .26)) for (const d of [-.24,.19]) {
            const i = Math.round(u * 10 + d * 10) % goods.length;
            if (v > 0) {
              box(u, h + .026, center + d, .23, .106, .37, slat);
              for (const a of [-.072,.004,.07]) {
                const fruitV = center + d + .067 * Math.cos(u * 11 + a * 97);
                const fruitH = h + .115 + .016 * Math.sin(u * 13 + a * 51);
                oval(u+a,fruitH,fruitV,.054,.054 + .012 * Math.sin(u * 5),.054,goods[(i+1)%goods.length]);
              }
            } else {
              box(u, h + .105, center + d, .188, .211, .132, goods[i]);
              mesh(new THREE.PlaneGeometry(.161,.197),u,h+.107,center+d+side*.067,pantryLabels[i%pantryLabels.length],[0,side<0?Math.PI:0,0]);
            }
          }
        });
        sign(label, 8.01, 1.63, v, .96, .19, '#234f75');
      }
      counter(tint, steel, 1.92);
      box(10.20, .965, .45, .63, .027, .56, dark);
      box(10.16, .986, .38, .22, .014, .24, steel);
      sign(['CHECKOUT','BASKETS HERE'],9.766,.58,.35,1.08,.23,'#244b75');
      sign('CHILLED', 11.32, 2.13, 1.86, 2.38, .23, '#234f75');
      lightTracks();
    } else if (display === 'fabric') {
      box(11.86, 1.62, 0, .10, 3.22, 7.13, sand);
      for (const v of [-2.31, -.91, .49, 1.89, 3.29]) box(11.54, 1.28, v, .55, 2.57, .049, walnut);
      shelves(11.55, .48, 5.58, .56, [.27,.71,1.15,1.59,2.03,2.47], walnut, h => {
        range(12, -2.05, .444).forEach((v, i) => {
          for (let layer = 0; layer < 3; layer++) {
            box(11.52, h + .047 + layer * .082, v, .44 - layer * .04, .077, .36, prints[(i + layer) % prints.length]);
          }
        });
      });
      counter(walnut, oak, 2.43);
      box(10.08,.989,.40,.61,.012,.75,prints[1]);
      box(9.77,.999,.35,.034,.013,.79,cream);
      for (const v of range(11, .01, .07)) box(9.765,1.007,v,.035,.004,.006,dark);
      fixture(8.18,-2.61,1.46,1.15,.47,walnut);
      for (const [i,v] of range(4,-2.99,.245).entries()) {
        mesh(new THREE.CylinderGeometry(.099,.099,1.23,14),8.15,.57,v,prints[i],[0,0,Math.PI/2]);
        mesh(new THREE.CylinderGeometry(.036,.036,.019,10),7.53,.57,v,cork,[0,0,Math.PI/2]);
      }
      line([7.62,2.47,2.93],[9.51,2.47,2.93],.026,oak);
      for (const [i,u] of range(3,7.95,.54).entries()) box(u,1.79,2.93,.49,1.27,.05,prints[i]);
      sign(['WAX PRINT','CUT TO MEASURE'],11.48,2.98,0,2.21,.40,'#643823');
      lightTracks(warmLight);
    } else if (display === 'books') {
      box(11.88,1.63,0,.09,3.25,7.12,sand);
      for (const [v,text] of [[-1.98,'SCHOOL & STUDY'],[1.56,'FICTION & CHILDREN']]) {
        shelves(11.55,v,2.71,.51,[.29,.72,1.15,1.58,2.01],walnut,(h,center) => {
          range(25,center-1.25,.101).forEach((pos,i)=>{
            const high=.23+((i*7+Math.round(h*13))%9)*.018;
            box(11.48,h+high/2,pos,.21,high,.079,goods[i%goods.length]);
            box(11.369,h+high*.73,pos,.008,.028,.054,cream);
          });
        });
        sign(text,11.26,2.40,v,2.62,.22,'#674533');
      }
      fixture(8.22,-2.27,1.40,1.24,.74,oak);
      for (const [i,v] of range(4,-2.70,.29).entries()) {
        mesh(new THREE.BoxGeometry(.24,.043,.19),8.20,.815,v,goods[(i+2)%goods.length],[0,.2*i,0]);
        mesh(new THREE.BoxGeometry(.20,.042,.15),8.24,.867,v,cream,[0,-.28*i,0]);
      }
      bench(8.04,2.52,.44,1.13,teal);
      counter(walnut,oak,1.67);
      lightTracks(warmLight);
    } else if (display === 'tech') {
      box(11.85,1.61,0,.13,3.23,7.08,dark);
      for (const v of [-2.42,-1.38,1.38,2.42]) {
        box(11.72,1.49,v,.075,2.33,.97,teal);
        box(11.674,2.66,v,.025,.03,.90,whiteLight);
        for (const h of [.77,1.18,1.59,2]) for (const d of [-.29,0,.29]) {
          box(11.63,h,v+d,.067,.28,.16,cream);
          box(11.59,h-.012,v+d,.018,.135,.085,h>1.4?dark:screen);
          box(11.608,h+.17,v+d,.12,.019,.036,steel);
        }
      }
      box(11.68,2.06,0,.094,1.01,1.49,steel);
      box(11.625,2.06,0,.021,.923,1.39,screen);
      sign(['CONNECT','DEVICES & ACCESSORIES'],11.607,2.06,0,1.26,.65,'#244450');
      for (const v of [-2.12,2.12]) {
        fixture(8.22,v,1.44,1.09,.92,teal,ivory);
        for (const d of [-.32,0,.32]) phone(8.2,.95,v+d,d?screen:teal);
        box(7.513,.42,v,.022,.53,.83,whiteLight);
      }
      counter(dark,ivory,1.78);
      phone(10.15,.98,.43,screen);
      lightTracks();
    } else if (display === 'fashion') {
      box(11.87,1.62,0,.10,3.24,7.12,sand);
      const mannequin = (u,v,print) => {
        round(u,.064,v,.26,.28,.072,stone);
        round(u,.234,v,.022,.022,.32,steel);
        oval(u,1.45,v,.155,.235,.22,print);
        round(u,1.05,v,.17,.32,.55,print);
        oval(u,1.738,v,.105,.127,.11,ivory);
        block(u,v,.49,.50,1.89);
      };
      const rail = (u,v,depth) => {
        for (const d of [-depth/2,depth/2]) line([u,.10,v+d],[u,1.78,v+d],.027,dark);
        line([u,1.77,v-depth/2],[u,1.77,v+depth/2],.024,steel);
        range(8,v-depth*.39,depth*.11).forEach((p,i) => {
          line([u,1.75,p],[u-.20,1.57,p],.013,oak);
          line([u,1.75,p],[u+.20,1.57,p],.013,oak);
          box(u,1.38,p,.42,.39,.064,prints[(i*3)%4]);
          box(u,.97,p,.34,.45,.059,prints[(i*3)%4]);
        });
        block(u,v,.44,depth,1.8);
      };
      rail(11.38,-1.97,2.75);
      rail(8.66,2.66,1.34);
      mannequin(7.83,-2.29,prints[2]);
      mannequin(9.05,-2.83,prints[1]);
      box(11.65,1.47,2.05,.21,2.66,2.19,tint);
      for (const v of range(13,1.02,.171)) oval(11.49,1.41,v,.083,1.21,.107,tint);
      sign('FITTING',11.43,2.83,2.07,1.38,.26,'#7b3b43');
      mat(8.82,0,2.50,2.61,ivory);
      counter(tint,stone,1.59);
      lightTracks(warmLight);
    } else if (display === 'beauty') {
      const packs=createNkutoPackaging(mesh);
      const clay=material(0x996c4d);
      const paper=material(0xe9d9bd);
      box(11.88,1.63,0,.085,3.25,7.10,cork);
      slatWall(11.80,-3.28,57,oak);
      const wallDisplays=[
        {side:-1, slug:'nkuto-glo-350g', title:'THE SHEA RANGE', line:'Whipped shea butter', finish:paper},
        {side:1, slug:'nkuto-haven-box', title:'GIFT BOXES', line:'Shea, soap & lip care', finish:clay},
      ];
      for(const {side,slug,title,line:caption,finish} of wallDisplays){
        const rotation=side<0?0:Math.PI;
        const mount=side*3.525;
        const front=offset=>mount-side*offset;
        box(9.39,1.49,mount,4.79,2.94,.045,finish);
        box(9.39,.36,front(.034),4.77,.68,.033,walnut);
        for(const u of range(41,7.064,.116)){
          box(u,.365,front(.057),.072,.67,.024,oak);
        }
        box(9.39,.716,front(.068),4.77,.045,.057,brass);
        box(9.39,2.83,front(.036),4.77,.038,.079,walnut);
        box(9.39,2.804,front(.066),4.17,.014,.019,warmLight);

        const artU=side<0?8.75:9.84;
        const textU=side<0?10.48:8.22;
        const source=nkutoHaven.catalog.find(product=>product.id===slug);
        box(artU,1.77,front(.064),1.45,1.55,.077,walnut);
        box(artU,1.77,front(.106),1.32,1.41,.021,ivory);
        photo(catalogImage(source.images[0]),wing*artU,y+1.77,z+front(.119),1.13,1.22,rotation);
        plaque([title,caption],wing*textU,y+1.91,z+front(.044),1.54,.47,'#4b3021',rotation,'Fraunces,serif');
        for(const h of [1.56,1.51])box(textU,h,front(.04),h>1.53?.63:.39,.011,.009,brass);
      }
      const sheaRows=[1,2,3,4];
      for (const [section,v] of [-2.25,0,2.25].entries()) {
        box(11.71,1.49,v,.16,2.34,2.10,sand);
        let row=0;
        shelves(11.52,v,1.98,.43,[.62,1.14,1.66,2.18],oak,(h,center)=>{
          box(11.399,h-.049,center,.028,.018,1.91,warmLight);
          const riserHeight=.057;
          const riserWidth=.154;
          const tray=(offset,length)=>{
            box(11.534,h+riserHeight/2,center+offset,riserWidth,riserHeight,length,walnut);
            box(11.455,h+.014,center+offset,.012,.013,length,brass);
          };
          if(section===0) {
            for (const [i,offset] of [-.45,.45].entries()) {
              const variant=row===0&&i===1?0:sheaRows[row];
              tray(offset,.66);
              for(const d of [-.205,0,.205]){
                packs.jar(11.55,h+riserHeight,center+offset+d,variant,d*.61);
              }
              packs.jar(11.37,h,center+offset,variant,i===0?.14:-.14);
            }
            const shelfNames=['BALANCE / 500 G JARS','GLO · COCONUT OIL','SWEET ALMOND','TEA TREE & HONEY'];
            sign(shelfNames[row],11.287,h-.031,center,1.30,.073,'#4b3021');
          } else if(section===1) {
            for(const [variant,offset] of [-.46,.46].entries()){
              tray(offset,.66);
              for(const d of [-.21,-.07,.07,.21])packs.dropper(11.54,h+riserHeight,center+offset+d,variant,d*.55);
              for(const d of [-.10,.10])packs.dropper(11.39,h,center+offset+d,variant,d*.85);
            }
            sign('OIL BLENDS',11.288,h-.03,center-.46,.66,.072,'#4b3021');
            sign('LUXE SHIMMER',11.288,h-.03,center+.46,.66,.072,'#4b3021');
          } else if(row<2) {
            for(const d of [-.62,-.08,.49])packs.gift(11.51,h,center+d,row===0,false);
          } else {
            for(const [index,offset] of [-.43,.43].entries()){
              tray(offset,.61);
              for(const d of [-.20,-.10,0,.10,.20])packs.lip(11.52,h+riserHeight,center+offset+d,index);
            }
            sign('LIP CARE',11.288,h-.03,center,.80,.072,'#4b3021');
          }
          row++;
        });
      }
      const plinth = (u,v,radius,height) => {
        round(u,height/2,v,radius-.04,radius-.057,height-.034,cork);
        round(u,height-.041,v,radius-.012,radius-.013,.016,brass);
        round(u,height-.018,v,radius,radius,.038,stone);
        block(u,v,radius*1.77,radius*1.77,height);
      };
      plinth(8.02,-2.25,.50,.83);
      plinth(8.04,2.42,.46,.94);
      box(8.14,.85,-2.25,.36,.043,.52,walnut);
      packs.jar(8.11,.874,-2.42,1,.18);
      packs.jar(8.15,.874,-2.19,0,-.15);
      packs.jar(7.91,.834,-2.06,2,.13);
      packs.dropper(7.94,.834,-2.42,0,.22);
      packs.gift(8.03,.943,2.34,false,true);
      packs.lip(7.80,.943,2.53);
      packs.lip(7.88,.943,2.65,1);
      sign('DISCOVER THE SHEA RANGE',7.51,.67,-2.25,.74,.123,'#4b3021');
      sign('THE NKUTO GIFT BOX',7.568,.77,2.42,.70,.122,'#4b3021');
      for (const [v,label] of [[-2.25,'SHEA BUTTER'],[0,'BODY OILS'],[2.25,'GIFT SETS']]) {
        sign(label,11.38,2.60,v,1.68,.23,nkutoHaven.color);
      }
      sign(['NKUTO HAVEN','GHANAIAN SHEA SKINCARE'],11.44,3.17,0,2.59,.38,nkutoHaven.color);
      counter(walnut,stone,1.78);
      packs.dropper(10.14,.964,.48,1,.17);
      packs.jar(10.16,.964,.69,4,-.11);
      const counterMark=brandImage('nkuto-logo-dark');
      box(9.753,.55,0,.034,.52,1.04,brass,flat);
      box(9.730,.55,0,.018,.485,1.004,dark,flat);
      photo(counterMark,wing*9.716,y+.56,z,.77,.435,-wing*Math.PI/2,true);
      box(9.752,.17,0,.027,.027,1.69,brass,flat);
      lightTracks(warmLight,[-2.4,-1.25,1.25,2.4]);
    } else if (display === 'drinks') {
      const bottleColors=[material(0xb89967),material(0xf1bc42),material(0xca7b8c),material(0xeae0bb),material(0xb49a71)];
      const greenTile=material(0x376d58,{roughness:.38});
      box(11.86,1.63,0,.13,3.22,7.12,teal);
      for (let i=0;i<24;i++) box(11.757,.91, -3.43+i*.295,.02,1.74,.277,greenTile);
      function bottle(u,h,v,index) {
        const tone=bottleColors[index];
        round(u,h+.15,v,.062,.066,.29,tone);
        round(u,h+.306,v,.048,.061,.055,tone);
        round(u,h+.345,v,.05,.05,.035,dark);
        box(u-.055,h+.145,v,.026,.095,.082,index===2?m.peach:cream);
      }
      for (const [i,v] of [-2.49,-1.64,1.55,2.40].entries()) {
        box(11.73,1.36,v,.09,2.16,.81,dark);
        box(11.42,.315,v,.64,.13,.81,dark);
        box(11.42,2.47,v,.64,.11,.81,dark);
        for(const side of [-1,1])box(11.42,1.39,v+side*.38,.64,2.08,.062,dark);
        box(11.095,1.44,v,.04,1.70,.70,caseGlass);
        for (const h of [.73,1.19,1.65,2.11]) {
          box(11.41,h-.027,v,.56,.045,.66,steel);
          box(11.13,h-.04,v,.03,.025,.65,whiteLight);
          for(const d of [-.207,0,.207])bottle(11.33,h,v+d,i===3&&h>1.6?4:i);
        }
      }
      sign(['SIPS & MUNCHIES','TIGERNUT · PINEAPPLE · BRUKINA'],11.61,2.69,0,2.65,.51,'#17483b');
      counter(tint,ivory,2.68);
      for(const v of range(21,-1.18,.117))box(9.759,.43,v,.042,.78,.037,greenTile);
      sign('BOTTLED COLD',9.728,.54,0,1.27,.22,'#17483b');
      box(9.728,.925,0,.034,.021,2.61,brass);
      vitrine(10.16,.985,.70,.60,.80,.38);
      for(const [i,v] of [.44,.70,.96].entries())bottle(10.17,1.001,v,i+2);
      bench(8.52,2.64,1.89,.65,teal);
      round(8.54,.38,1.77,.065,.19,.74,dark);
      round(8.54,.755,1.77,.36,.36,.055,oak);
      block(8.54,1.77,.72,.72,.81);
      for(const v of [-1.3,1.3]) {
        line([9.28,3.25,v],[9.28,2.72,v],.012,brass);
        round(9.28,2.65,v,.113,.211,.19,tint);
        round(9.28,2.543,v,.189,.20,.025,warmLight);
      }
      lightTracks(whiteLight);
    } else if (display === 'home') {
      box(11.88,1.61,0,.10,3.22,7.1,sand);
      slatWall(11.79,-3.4,59,walnut);
      const cushion = material(0xb99579), cushionTrim = material(0xd3b49a);
      mat(8.87,-2.12,3.4,2.78,cream);
      for (let i=0;i<3;i++) mat(8.87,-3.45+i*.085,3.4,.042,walnut);
      box(8.72,.22,-2.89,1.94,.38,.74,walnut);
      for (const u of range(3,8.16,.55)) {
        mesh(new RoundedBoxGeometry(.52,.17,.65,2,.042),u,.43,-2.83,cushion);
        mesh(new RoundedBoxGeometry(.52,.47,.175,2,.055),u,.70,-3.13,cushionTrim,[-.19,0,0]);
      }
      for (const u of [7.76,9.68]) mesh(new RoundedBoxGeometry(.14,.37,.78,2,.048),u,.54,-2.87,cushion);
      mesh(new RoundedBoxGeometry(.36,.36,.13,2,.045),8.02,.68,-2.98,teal,[-.24,-.18,.28]);
      mesh(new RoundedBoxGeometry(.31,.32,.12,2,.041),9.41,.67,-2.96,cork,[-.27,.1,-.3]);
      block(8.72,-2.89,2.06,.82,.96);
      oval(8.73,.39,-1.79,.58,.043,.34,walnut);
      round(8.73,.205,-1.79,.041,.104,.35,dark);
      block(8.73,-1.79,1.15,.68,.45);
      round(9.68,.062,-2.02,.14,.14,.051,brass);
      round(9.68,.81,-2.02,.023,.025,1.54,walnut);
      round(9.68,1.60,-2.02,.134,.225,.31,cream);
      round(9.68,1.455,-2.02,.213,.213,.013,warmLight);
      for (const v of [1.77,2.70]) {
        bench(8.22,v,1.18,.58,oak);
        round(8.21,.68,v,.32,.24,.27,cork);
        round(8.21,.809,v,.319,.319,.027,walnut);
      }
      for (const [i,v] of [-2.61,-1.24,.13,1.5,2.87].entries()) {
        box(11.72,1.95,v,.054,.93,1.13,i%2?stone:ivory);
        box(11.69,1.95,v,.02,.65,.84,i%2?oak:teal);
      }
      counter(walnut,stone,1.56);
      lightTracks(warmLight);
    } else if (display === 'sport') {
      box(11.86,1.62,0,.11,3.24,7.13,ivory);
      function shoe(u,h,v,finish) {
        box(u,h+.037,v,.31,.065,.13,cream);
        oval(u,h+.09,v,.152,.054,.067,finish);
        oval(u+.055,h+.125,v,.095,.066,.066,finish);
        for (const x of [u-.044,u,u+.044]) box(x,h+.156,v,.009,.013,.064,cream);
      }
      shelves(11.55,-1.68,3.34,.51,[.44,.86,1.28,1.70,2.12],steel,(h,center) => {
        range(8,center-1.43,.41).forEach((v,i)=>shoe(11.53,h,v,goods[(i+Math.round(h*3))%goods.length]));
      });
      sign('RUNNING',11.26,2.57,-1.68,3.27,.27,'#28549a');
      fixture(11.52,2.19,.54,2.05,1.55,steel,teal);
      for (const h of [.72,1.07,1.42]) {
        box(11.23,h,2.19,.08,.044,1.97,steel);
        range(5,1.43,.37).forEach((v,i)=>{
          oval(11.22,h+.15,v,.133,.133,.133,i%3?cream:m.blue);
          mesh(new THREE.TorusGeometry(.128,.007,5,14),11.22,h+.15,v,dark,[.4*i,Math.PI/2,0]);
        });
      }
      sign('TEAM SPORTS',11.21,2.43,2.19,2.01,.27,'#28549a');
      mat(8.37,-2.14,2.15,1.71,teal);
      bench(8.27,-2.24,1.08,.53,tint);
      sign('TRY ON',7.76,.70,-2.24,.62,.15,'#28549a');
      fixture(8.40,2.64,1.58,.97,.72,tint,ivory);
      for (const [i,v] of [-.27,.03,.30].entries()) {
        round(8.25,.88,2.64+v,.076,.083,.263,goods[i+2]);
        round(8.25,1.031,2.64+v,.060,.066,.045,dark);
      }
      counter(tint,ivory,1.65);
      lightTracks();
    } else if (id === 'papaye') {
      box(11.87,1.62,0,.09,3.24,7.12,ivory);
      for (const h of [.54,.92,1.31,1.7,2.06]) box(11.811,h,0,.018,.012,7.04,stone);
      menu([['GRILL','CHICKEN & JOLLOF'],['RICE','FRIED RICE & SIDES'],['DRINKS','FRESH JUICE']], '#9c402c');
      counter(tint,steel,3.0);
      fixture(10.22,2.39,.65,1.39,.95,tint,steel);
      vitrine(10.21,.967,1.03,.64,.83,.39);
      for (const v of [.77,1.06,1.31]) {
        box(10.24,1.011,v,.42,.043,.24,steel);
        oval(10.24,1.07,v,.18,.053,.095,m.food[1]);
      }
      sign('COLLECT',9.88,.61,2.38,1.28,.21,'#6e3227');
      fixture(11.54,2.23,.54,2.09,.92,steel);
      box(11.51,2.00,2.26,.61,.299,1.9,steel);
      for (const v of [1.74,2.30,2.82]) box(11.56,.963,v,.43,.033,.46,dark);
      for (const [u,v] of [[7.91,-2.49],[9.19,-2.49]]) {
        round(u,.055,v,.114,.119,.11,steel);
        round(u,.518,v,.029,.030,.88,steel);
      }
      line([7.91,.88,-2.49],[9.19,.88,-2.49],.028,tint);
      block(8.55,-2.49,1.40,.10,.95);
      lightTracks();
    } else if (id === 'pizzaman') {
      box(11.88,1.62,0,.085,3.24,7.11,dark);
      menu([['PIZZA','CHICKEN PIZZA'],['WINGS','HOT WINGS'],['SIDES','KELEWELE']], '#7d3750');
      counter(tint,steel,2.29);
      fixture(11.54,-2.32,.57,1.75,1.39,steel);
      box(11.50,1.53,-2.32,.59,.29,1.73,steel);
      box(11.196,1.49,-2.32,.017,.20,1.29,dark);
      box(11.184,1.48,-2.32,.009,.087,1.15,warmLight);
      fixture(11.53,1.76,.56,1.29,.94,steel);
      for (const v of [1.34,1.76,2.18]) {
        box(11.55,.973,v,.40,.038,.37,dark);
        oval(11.55,.998,v,.16,.024,.14,goods[Math.round(v*10)%goods.length]);
      }
      shelves(10.29,2.55,1.09,.60,[.46,.83,1.20,1.57],walnut,(h,v) => {
        for (let i=0;i<3;i++) box(10.29,h+.039+i*.056,v+.035*i,.50,.051,.49,cream);
      });
      sign('ORDER PICKUP',9.956,1.87,2.55,1.09,.22,'#7d3750');
      vitrine(10.20,.97,.73,.62,.73,.37);
      round(10.20,.992,.73,.26,.26,.036,steel);
      round(10.20,1.027,.73,.23,.23,.036,cork);
      for (const [u,v] of [[10.09,.68],[10.26,.63],[10.28,.80],[10.07,.84]]) round(u,1.052,v,.041,.041,.014,m.red);
      lightTracks();
    } else if (display === 'coffee') {
      box(11.88,1.63,0,.085,3.25,7.14,cork);
      slatWall(11.81,-3.39,60,walnut);
      for (const v of [-2.0,2.02]) for (const h of [1.01,1.54,2.07]) {
        box(11.57,h,v,.38,.043,1.75,walnut);
        for (const [i,d] of range(5,-.66,.32).entries()) {
          box(11.55,h+.134,v+d,.16,.22,.17,i%2?cork:cream);
          box(11.463,h+.124,v+d,.017,.075,.128,i%2?teal:tint);
        }
      }
      sign(['JUNCTION COFFEE','ESPRESSO · FILTER · SOBOLO'],11.65,2.23,0,2.18,.63,'#3d3931');
      counter(walnut,oak,2.62);
      fixture(11.52,-.96,.50,1.28,.96,walnut,steel);
      box(11.42,1.33,-.97,.52,.49,1.02,steel);
      box(11.142,1.265,-.97,.035,.23,.81,dark);
      for (const v of [-1.21,-.79]) {
        round(11.14,1.31,v,.081,.073,.079,steel);
        line([11.13,1.286,v],[10.95,1.286,v+.08],.023,dark);
      }
      for (const v of [-1.27,-1.05,-.83,-.61]) round(11.41,1.64,v,.066,.055,.12,cream);
      vitrine(10.14,.97,.69,.69,.85,.41);
      for (const d of [-.24,0,.24]) for (const u of [9.99,10.23]) {
        oval(u,1.018,.69+d,.104,.047,.073,cork);
        for (const v of [-.044,.044]) oval(u-.038,1.027,.69+d+v,.066,.038,.043,m.food[1]);
      }
      bench(8.41,-2.74,1.89,.61,teal);
      round(8.42,.403,-1.98,.054,.101,.74,dark);
      round(8.42,.79,-1.98,.388,.38,.065,oak);
      block(8.42,-1.98,.77,.77,.82);
      for (const v of [-2.10,2.10]) {
        line([8.74,3.29,v],[8.74,2.78,v],.012,dark);
        round(8.74,2.66,v,.128,.228,.26,walnut);
        round(8.74,2.527,v,.204,.207,.019,warmLight);
      }
    }
  };
}
