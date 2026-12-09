import * as THREE from 'three';
import { nameplates } from './nameplate-styles.js';

function texture(name, state, style) {
  const speaking=state==='speaking';
  const design=nameplates[style]??nameplates.guest;
  if(state==='away')name+=' · Away';
  const sheet = document.createElement('canvas'); sheet.width = 256; sheet.height = 56;
  const ctx = sheet.getContext('2d');
  ctx.font = '700 26px Manrope, system-ui, sans-serif';
  const width = Math.min(240, ctx.measureText(name).width + (speaking ? 64 : 34));
  const left = (256 - width) / 2;
  const shine=design.shine && !speaking ? ctx.createLinearGradient(left,0,left+width,56) : null;
  if(shine){shine.addColorStop(0,design.fill);shine.addColorStop(.54,design.shine);shine.addColorStop(1,design.fill);}
  ctx.fillStyle = speaking ? '#153e32' : shine??design.fill;
  ctx.beginPath(); ctx.roundRect(left, 6, width, 44, 22); ctx.fill();
  ctx.strokeStyle=speaking?'#a4efc6':design.edge;
  ctx.lineWidth=design.shine?3:2;
  ctx.stroke();
  if (speaking) {
    ctx.fillStyle = '#a4efc6';
    [9,17,12].forEach((height, index) => ctx.fillRect(left + 12 + index * 6, 29 - height / 2, 3, height));
  }
  ctx.fillStyle = design.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(name, speaking ? 143 : 128, 29, speaking ? 188 : 220);
  const map = new THREE.CanvasTexture(sheet); map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function nameTag(name,style) {
  const plain = texture(name, 'active',style);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: plain, transparent: true, opacity: 0, depthWrite: false }));
  sprite.scale.set(.92, .2, 1); sprite.position.y = 2.05;
  let speaking, away;
  sprite.userData.state = state => {
    sprite.material.map = state==='speaking' ? (speaking ??= texture(name, 'speaking',style)) :
      state==='away' ? (away ??= texture(name, 'away',style)) : plain;
  };
  sprite.userData.dispose = () => { plain.dispose(); speaking?.dispose(); away?.dispose(); sprite.material.dispose(); };
  return sprite;
}
