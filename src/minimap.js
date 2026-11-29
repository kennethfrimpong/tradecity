import { drawDistrictMap, drawMallMap } from './district-map.js';
import { playerArea } from './atlas-catalog.js';
import { floorNumber, insideMall, lift, mallLevels, mallName, stairs } from './mall-layout.js';
import './minimap.css';

const gold = '#FFD43B';
const pad = 12;
const streetSize = { width: 1036, height: 960 };
const floorSize = { width: 488, height: 520 };

export function createMinimap({ button, player, atlas, liftControl, walkObjective }) {
  const canvas = button.querySelector('canvas');
  const caption = button.querySelector('.minimap-caption');
  const ctx = canvas.getContext('2d');
  const maps = new Map();
  let lastFrame = -Infinity;
  let layer;
  let drawWidth = 0;
  let drawHeight = 0;
  let resolution = 0;
  let state = null;

  function getMap(nextLayer) {
    if (maps.has(nextLayer)) return maps.get(nextLayer);
    const bitmap = document.createElement('canvas');
    const street = nextLayer === 'street';
    const size = street ? streetSize : floorSize;
    const layout = street ? drawDistrictMap(bitmap, size) : drawMallMap(bitmap, nextLayer, size);
    const map = { bitmap, ...size, X: layout.X, Z: layout.Z, scale: layout.X(1) - layout.X(0) };
    maps.set(nextLayer, map);
    return map;
  }

  function dot(x, y, radius, fill, stroke) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function verticalMarker(x, y, glyph) {
    ctx.fillStyle = '#14112B';
    ctx.strokeStyle = '#FFFFFF90';
    ctx.lineWidth = 1;
    ctx.fillRect(x-6,y-6,12,12);
    ctx.strokeRect(x-6,y-6,12,12);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 9px Manrope, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(glyph,x,y+3);
  }

  function update(timestamp) {
    if (timestamp - lastFrame < 42) return;
    lastFrame = timestamp;
    const nextLayer = insideMall(player.x, player.z) ? floorNumber(player.y) : 'street';
    if (nextLayer !== layer) {
      layer = nextLayer;
      caption.textContent = layer === 'street' ? 'Junction streets' : mallName + ' · ' + mallLevels[layer].mark;
    }
    if(layer==='street'){
      const district=playerArea(player);
      if(caption.textContent!==district)caption.textContent=district;
    }
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    if (w !== drawWidth || h !== drawHeight || ratio !== resolution) {
      drawWidth = w;
      drawHeight = h;
      resolution = ratio;
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }
    ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    const map = getMap(layer);
    // Small (phone) minimaps show a wider area, so streets and shops stay recognisable.
    const span = layer === 'street' ? (w < 150 ? 44 : 34) : (w < 150 ? 24 : 19);
    const scale = Math.min(w, h * 1.25) / span;
    const zoom = scale / map.scale;
    const cx = w / 2, cy = h / 2 + 2;
    const X = x => cx + (x - player.x) * scale;
    const Z = z => cy + (z - player.z) * scale;
    ctx.fillStyle = '#1E1A40';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(map.bitmap, cx - map.X(player.x) * zoom, cy - map.Z(player.z) * zoom, map.width * zoom, map.height * zoom);
    if (layer !== 'street') {
      verticalMarker(X(lift.x), Z(lift.z), '↕');
      verticalMarker(X(-2.65), Z((stairs.front + stairs.back) / 2), '≋');
    }
    const route = atlas.radarRoute();
    const gardenStop = layer==='street' ? walkObjective() : null;
    const stop = route.stop ?? gardenStop;
    const points = route.stop ? route.points : gardenStop ? [[player.x,player.z],gardenStop] : [];
    const waitingAtLift = route.waitingAtLift;
    if (stop && !liftControl.busy()) {
      ctx.beginPath();
      ctx.moveTo(cx,cy);
      for (const [x,z] of points.slice(1)) ctx.lineTo(X(x),Z(z));
      ctx.lineCap = ctx.lineJoin = 'round';
      ctx.strokeStyle = '#14112B';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.strokeStyle = gold;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([4,4]);
      ctx.stroke();
      ctx.setLineDash([]);
      const x = X(stop[0]), y = Z(stop[1]);
      if (x >= pad && x <= w - pad && y >= pad && y <= h - pad) {
        dot(x,y,waitingAtLift ? 6 : 4,gold,'#14112B');
      } else {
        const [gx,gz] = points.find(([px,pz]) => Math.abs(X(px)-cx) > cx-pad || Math.abs(Z(pz)-cy) > h/2-pad) ?? stop;
        const dx = X(gx) - cx, dy = Z(gz) - cy;
        const inset = Math.min((cx - pad) / (Math.abs(dx) || 1), (h/2 - pad) / (Math.abs(dy) || 1));
        ctx.save();
        ctx.translate(cx + dx * inset, cy + dy * inset);
        ctx.rotate(Math.atan2(dy,dx));
        ctx.beginPath();
        ctx.moveTo(5,0);ctx.lineTo(-3,-4);ctx.lineTo(-3,4);ctx.closePath();
        ctx.fillStyle = gold;
        ctx.fill();
        ctx.strokeStyle = '#14112B';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      }
    }
    dot(cx,cy,12,'#14112B99','#FFFFFF99');
    ctx.save();
    ctx.translate(cx,cy);
    ctx.rotate(player.facing);
    ctx.beginPath();
    ctx.moveTo(0,-9);ctx.lineTo(6.6,6);ctx.lineTo(0,3);ctx.lineTo(-6.6,6);ctx.closePath();
    ctx.strokeStyle = '#14112B';
    ctx.lineWidth = 2;
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#14112B';
    ctx.fillRect(w/2-11,0,22,14);
    ctx.font = '800 9px Manrope, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = gold;
    ctx.fillText('N',w/2,10);
    state = { layer, facing: player.facing, route: Boolean(stop && !liftControl.busy()) };
  }

  button.hidden = false;
  button.onclick = () => { if (!liftControl.busy()) atlas.open(); };
  return { update, info: () => state };
}
