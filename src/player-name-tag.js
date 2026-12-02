import * as THREE from 'three';

function texture(name, state) {
  const speaking=state==='speaking';
  if(state==='away')name+=' · Away';
  const sheet = document.createElement('canvas'); sheet.width = 256; sheet.height = 56;
  const ctx = sheet.getContext('2d');
  ctx.font = '700 26px Manrope, system-ui, sans-serif';
  const width = Math.min(240, ctx.measureText(name).width + (speaking ? 64 : 34));
  const left = (256 - width) / 2;
  ctx.fillStyle = speaking ? '#153e32' : 'rgba(20,17,43,.72)';
  ctx.beginPath(); ctx.roundRect(left, 6, width, 44, 22); ctx.fill();
  if (speaking) {
    ctx.strokeStyle = '#a4efc6';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#a4efc6';
    [9,17,12].forEach((height, index) => ctx.fillRect(left + 12 + index * 6, 29 - height / 2, 3, height));
  }
  ctx.fillStyle = '#fff8e8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(name, speaking ? 143 : 128, 29, speaking ? 188 : 220);
  const map = new THREE.CanvasTexture(sheet); map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function nameTag(name) {
  const plain = texture(name, 'active');
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: plain, transparent: true, opacity: 0, depthWrite: false }));
  sprite.scale.set(.92, .2, 1); sprite.position.y = 2.05;
  let speaking, away;
  sprite.userData.state = state => {
    sprite.material.map = state==='speaking' ? (speaking ??= texture(name, 'speaking')) :
      state==='away' ? (away ??= texture(name, 'away')) : plain;
  };
  sprite.userData.dispose = () => { plain.dispose(); speaking?.dispose(); away?.dispose(); sprite.material.dispose(); };
  return sprite;
}
