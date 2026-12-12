import * as THREE from 'three';
import { playerLooks } from './player-looks.js';
import { petInfo } from './pet-avatar.js';
import './emotes.css';

// Emotes animate the avatar and show a bubble. The room server passes them on to players nearby.

export const emotes = [
  { id:'wave', icon:'👋', label:'Wave' },
  { id:'laugh', icon:'😂', label:'Laugh' },
  { id:'clap', icon:'👏', label:'Clap', sound:'emote-clap' },
  { id:'heart', icon:'❤️', label:'Love' },
  { id:'dance', icon:'💃', label:'Dance' },
  { id:'thumbs', icon:'👍', label:'Nice' },
];

const calls = {
  dog: { label:'Bark', word:'Woof!', sound:'pet-bark' },
  cat: { label:'Meow', word:'Meow!', sound:'pet-meow' },
  rabbit: { label:'Squeak', word:'Squeak!', sound:'pet-rabbit' },
  squirrel: { label:'Chatter', word:'Chk-chk!', sound:'pet-squirrel' },
};
export const emoteSounds = ['emote-clap', ...Object.values(calls).map(call => call.sound)];

// A pet look's call, or null for people.
export function petCall(look) {
  const pet = playerLooks[look]?.[2]?.pet;
  if (!pet) return null;
  const breed = (petInfo(pet)?.breed ?? '').toLowerCase();
  const kind = /rabbit/.test(breed) ? 'rabbit' : /squirrel/.test(breed) ? 'squirrel' :
    /chihuahua|beagle|dog|terrier/.test(breed) ? 'dog' : 'cat';
  return calls[kind];
}

// ── Bubbles over heads ─────────────────────────────────────────────────────────────────────
const textures = new Map();
function bubbleTexture(text, emoji) {
  const key = (emoji ? 'e:' : 't:') + text;
  if (textures.has(key)) return textures.get(key);
  const sheet = document.createElement('canvas');
  sheet.width = emoji ? 128 : 256; sheet.height = 128;
  const ctx = sheet.getContext('2d');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (emoji) {
    ctx.font = '92px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    ctx.fillText(text, 64, 70);
  } else {
    // A speech bubble with a little tail, for the pet's call.
    ctx.fillStyle = '#fff8e8'; ctx.strokeStyle = '#14112b'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.roundRect(10, 14, 236, 80, 36); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(112, 92); ctx.lineTo(128, 118); ctx.lineTo(146, 92); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(112, 94); ctx.lineTo(128, 118); ctx.lineTo(146, 94); ctx.stroke();
    ctx.fillStyle = '#14112b'; ctx.font = '800 44px Unbounded, Manrope, system-ui, sans-serif';
    ctx.fillText(text, 128, 56, 214);
  }
  const map = new THREE.CanvasTexture(sheet); map.colorSpace = THREE.SRGBColorSpace;
  textures.set(key, map);
  return map;
}

const live = new Set();
const LIFE = 2.6;
// Starts the emote and its bubble. Returns the sound to play for it, if any.
export function showEmote(avatar, id, look) {
  if (!avatar?.group) return null;
  const call = id === 'call' ? petCall(look) : null;
  const emote = emotes.find(item => item.id === id);
  if (!call && !emote) return null;
  avatar.playEmote?.(id);
  // One bubble at a time per player: a new one replaces the last.
  for (const bubble of live) if (bubble.avatar === avatar) remove(bubble);
  const map = call ? bubbleTexture(call.word, false) : bubbleTexture(emote.icon, true);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
  sprite.renderOrder = 10;
  const wide = call ? 2 : 1, size = call ? .42 : .5;
  sprite.userData.size = [size * wide, size];
  // Above the name tag (2.05 m), whatever the avatar's own scale.
  const scale = avatar.group.scale.y || 1;
  sprite.position.y = 2.42 / scale;
  sprite.scale.set(0, 0, 1);
  avatar.group.add(sprite);
  live.add({ avatar, sprite, age: 0, base: sprite.position.y, scale });
  return call?.sound ?? emote?.sound ?? null;
}
function remove(bubble) {
  bubble.sprite.removeFromParent();
  bubble.sprite.material.dispose();
  live.delete(bubble);
}
// Call once a frame: the bubble pops in, drifts up and fades.
export function tickEmotes(dt) {
  for (const bubble of live) {
    bubble.age += dt;
    const { age, sprite, base, scale } = bubble;
    if (age >= LIFE || !sprite.parent) { remove(bubble); continue; }
    const pop = age < .22 ? THREE.MathUtils.smoothstep(age, 0, .22) * 1.15 : age < .34 ? 1.15 - (age - .22) / .12 * .15 : 1;
    const [w, h] = sprite.userData.size;
    sprite.scale.set(w * pop / scale, h * pop / scale, 1);
    sprite.position.y = base + age * .12 / scale;
    sprite.material.opacity = 1 - THREE.MathUtils.smoothstep(age, LIFE - .5, LIFE);
  }
}

// ── The picker ────────────────────────────────────────────────────────────────────────────
// A smiley button that opens a row of emotes (plus the pet's call when you play as one).
// Keys: G opens it, 1-6 pick while it is open, B is the pet's call.
export function emotePicker({ button, look, send }) {
  const panel = document.createElement('div');
  panel.className = 'emote-picker';
  panel.id = 'emote-picker';
  panel.setAttribute('role', 'menu');
  panel.setAttribute('aria-label', 'Emotes');
  panel.hidden = true;
  // Under the top bar's row of buttons, not inside it.
  (button.closest('.hud-actions') ?? button.parentElement).append(panel);
  button.setAttribute('aria-controls', panel.id);
  button.setAttribute('aria-expanded', 'false');

  function render() {
    const call = petCall(look());
    panel.innerHTML = emotes.map((emote, index) =>
      `<button type="button" role="menuitem" data-emote="${emote.id}" title="${emote.label} · ${index + 1}" aria-label="${emote.label}">${emote.icon}</button>`).join('') +
      ['Sit','Lie down','Crouch'].map((title,i)=>'<button type="button" role="menuitem" class="emote-call emote-pose" data-emote="'+['sit','lie','crouch'][i]+'">'+title+'</button>').join('')+
      (call ? `<button type="button" role="menuitem" class="emote-call" data-emote="call" title="${call.label} · B">${call.label}<kbd>B</kbd></button>` : '');
  }
  function open(show = panel.hidden) {
    if (show) render();
    panel.hidden = !show;
    button.setAttribute('aria-expanded', String(show));
  }
  function pick(id) {
    if (id === 'call' && !petCall(look())) return;
    send(id);
    open(false);
  }
  button.addEventListener('click', () => open());
  panel.addEventListener('click', event => {
    const id = event.target.closest('[data-emote]')?.dataset.emote;
    if (id) pick(id);
  });
  document.addEventListener('pointerdown', event => {
    if (!panel.hidden && !panel.contains(event.target) && !button.contains(event.target)) open(false);
  });
  return {
    get open() { return !panel.hidden; },
    close: () => open(false),
    // Returns true when the key was an emote key and has been handled.
    key(key) {
      if (key === 'g') { open(); return true; }
      if (key === 'b' && petCall(look())) { send('call'); return true; }
      if (!panel.hidden && /^[1-6]$/.test(key)) { pick(emotes[+key - 1].id); return true; }
      if (!panel.hidden && key === 'escape') { open(false); return true; }
      return false;
    },
  };
}
