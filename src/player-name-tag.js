import * as THREE from 'three';

export function nameTag(name) {
  const sheet = document.createElement('canvas'); sheet.width = 256; sheet.height = 56;
  const ctx = sheet.getContext('2d');
  ctx.font = '700 26px Manrope, system-ui, sans-serif';
  const width = Math.min(240, ctx.measureText(name).width + 34);
  ctx.fillStyle = 'rgba(20,17,43,.72)';
  ctx.beginPath(); ctx.roundRect((256 - width) / 2, 6, width, 44, 22); ctx.fill();
  ctx.fillStyle = '#fff8e8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(name, 128, 29, 220);
  const map = new THREE.CanvasTexture(sheet); map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, opacity: 0, depthWrite: false }));
  sprite.scale.set(.92, .2, 1); sprite.position.y = 2.05;
  return sprite;
}
