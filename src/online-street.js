// The shared street on TradeCity's own room server (server/rooms.mjs). Turned on by `?online` in
// the link, optionally with a name: `?online=Kwasi`. Other players walk the street as
// townspeople, a small name tag shows only when you're close, and the caption under the place
// name says how many people are on your copy of the street. Nothing else on screen.
import * as THREE from 'three';
import { actor, playerAvatar } from './visit-people.js';
import { dressStreetPerson } from './street-wardrobe.js';
import { decodeSnapshot, encodePosition } from '../server/protocol.mjs';

// Twelve outfits; the server only relays the number.
const LOOKS = [
  ['visitor', null],
  ['customer', { top: '#705066', bottom: '#584b4d', print: 1, hair: 'braids' }],
  ['neighbor', { top: '#897b57', bottom: '#565344', hair: 'crop', accessories: ['glasses', 'backpack'] }],
  ['browser', { top: '#9b4a3c', bottom: '#47483f', hair: 'crop', accessories: ['satchel'] }],
  ['reader', { top: '#3c7d8c', bottom: '#3b3338', hair: 'puff', accessories: ['earrings'] }],
  ['customer', { top: '#2f6b8a', bottom: '#2d3436', hair: 'cap', hairColor: 0x2b2b2b }],
  ['neighbor', { top: '#d9a52e', bottom: '#3d3a33', print: 1, hair: 'cap', hairColor: 0x1f5d4a }],
  ['browser', { top: '#3f7d4e', bottom: '#2f3640', hair: 'braids', accessories: ['backpack'] }],
  ['reader', { top: '#b84a3a', bottom: '#4a4560', print: 1, hair: 'wrap', hairColor: 0xe0b13a }],
  ['customer', { top: '#e7e1d3', bottom: '#5a4a3a', hair: 'crop', accessories: ['glasses'] }],
  ['neighbor', { top: '#7b3fa0', bottom: '#2a2b2e', hair: 'puff' }],
  ['browser', { top: '#ff7a1a', bottom: '#3b3338', print: 1, hair: 'wrap', hairColor: 0x14112b }],
];
const DELAY = 150;        // ms behind the newest snapshot, so motion stays smooth through jitter
const TAG_NEAR = 9;       // metres: name tags show only this close
const SEND_EVERY = .1;    // seconds between position updates

function nameTag(name) {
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
async function dressed(scene, look, own) {
  const [model, outfit] = LOOKS[look] ?? LOOKS[0];
  const person = own ? await playerAvatar(scene, model) : await actor(scene, model, 'Idle', { relaxedStanding: true });
  if (outfit) dressStreetPerson(person, outfit);
  return person;
}
const turnBy = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export function roomsUrl() {
  const configured = import.meta.env.VITE_ROOMS_URL;
  if (configured) return configured;
  return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/rooms`;
}

export function setupOnlineStreet({ scene, world, player }) {
  const asked = new URLSearchParams(location.search).get('online')?.trim();
  if (asked) localStorage.setItem('tradecity.name', asked.slice(0, 16));
  const name = localStorage.getItem('tradecity.name') || 'Visitor';
  let look = Number(localStorage.getItem('tradecity.look'));
  if (!Number.isInteger(look) || look < 0 || look >= LOOKS.length) {
    look = Math.floor(Math.random() * LOOKS.length);
    localStorage.setItem('tradecity.look', look);
  }
  // You wear your own outfit too, so you look to yourself the way others see you.
  if (look !== 0) dressed(scene, look, true).then(next => {
    const previous = world.player;
    next.group.position.copy(previous.group.position);
    next.group.quaternion.copy(previous.group.quaternion);
    next.group.visible = previous.group.visible;
    world.player = next; previous.dispose();
  });

  const others = new Map();   // id → { name, look, avatar, tag, frames: [[time, x, y, z, yaw, speed, jump]], yaw }
  let socket, me = null, room = null, status = 'connecting', retry = 1000, sendIn = 0, lastSent = '';

  function forget(id) {
    const other = others.get(id); if (!other) return;
    if (other.tag) { other.tag.material.map.dispose(); other.tag.material.dispose(); }
    other.avatar?.dispose();
    others.delete(id);
  }
  function roster(list) {
    const present = new Set(list.map(([id]) => id));
    for (const id of others.keys()) if (!present.has(id)) forget(id);
    for (const [id, who, outfit] of list) {
      if (id === me) continue;
      const known = others.get(id);
      if (known && known.look === outfit) continue;
      if (known) forget(id);
      const other = { name: who, look: outfit, avatar: null, tag: null, frames: [], yaw: 0 };
      others.set(id, other);
      dressed(scene, outfit, false).then(avatar => {
        if (others.get(id) !== other) { avatar.dispose(); return; }
        other.avatar = avatar; other.tag = nameTag(who);
        avatar.group.add(other.tag); avatar.group.visible = false;
      });
    }
  }
  function snapshot(list) {
    const now = performance.now();
    for (const [id, x, y, z, yaw, speed, jump] of list) {
      const other = others.get(id); if (!other) continue;
      other.frames.push([now, x, y, z, yaw, speed, jump]);
      if (other.frames.length > 12) other.frames.shift();
    }
  }
  function connect() {
    status = 'connecting';
    socket = new WebSocket(roomsUrl());
    socket.binaryType = 'arraybuffer';
    socket.onopen = () => { retry = 1000; socket.send(JSON.stringify({ t: 'hi', name, look })); lastSent = ''; };
    socket.onmessage = ({ data }) => {
      if (data instanceof ArrayBuffer) { const list = decodeSnapshot(data); if (list) snapshot(list); return; }
      let message; try { message = JSON.parse(data); } catch { return; }
      if (message.t === 'welcome') { me = message.id; room = message.room; status = 'connected'; }
      else if (message.t === 'roster') roster(message.players);
    };
    socket.onclose = () => {
      status = 'offline'; me = null;
      for (const id of [...others.keys()]) forget(id);
      setTimeout(connect, retry); retry = Math.min(15000, retry * 2);
    };
  }
  connect();
  window.addEventListener('pagehide', () => { socket.onclose = null; socket.close(); }, { once: true });

  const round = n => Math.round(n * 100) / 100;
  return {
    tick(dt, speed) {
      if (status === 'connected' && (sendIn -= dt) <= 0) {
        sendIn = SEND_EVERY;
        const at = [round(player.x), round(player.y ?? 0), round(player.z), round(-player.facing), round(speed)], key = at.join();
        // Standing still sends nothing new, except a reminder every so often.
        if (key !== lastSent || Math.random() < .05) { socket.send(encodePosition(...at)); lastSent = key; }
      }
      const at = performance.now() - DELAY;
      for (const other of others.values()) {
        const { avatar, frames } = other;
        if (!avatar || !frames.length) continue;
        // Find the two snapshots either side of the moment being shown and blend between them.
        let i = frames.length - 1;
        while (i > 0 && frames[i - 1][0] > at) i--;
        const b = frames[i], a = frames[Math.max(0, i - 1)];
        const span = b[0] - a[0], k = span > 0 && !b[6] ? THREE.MathUtils.clamp((at - a[0]) / span, 0, 1) : 1;
        const x = a[1] + (b[1] - a[1]) * k, y = a[2] + (b[2] - a[2]) * k, z = a[3] + (b[3] - a[3]) * k;
        const yaw = a[4] + turnBy(a[4], b[4]) * k, gait = a[5] + (b[5] - a[5]) * k;
        avatar.group.visible = true;
        avatar.group.position.set(x, y, z);
        other.yaw += turnBy(other.yaw, yaw) * Math.min(1, dt * 12);
        avatar.group.rotation.y = other.yaw;
        avatar.animate(dt, gait);
        const near = Math.hypot(x - player.x, z - player.z, y - (player.y ?? 0)) < TAG_NEAR;
        other.tag.material.opacity += ((near ? 1 : 0) - other.tag.material.opacity) * Math.min(1, dt * 6);
        other.tag.visible = other.tag.material.opacity > .01;
      }
    },
    // "2 online" under the place name, only when there's someone else to see.
    caption: () => status === 'connected' && others.size ? `${others.size + 1} online` : '',
    info: () => ({ status, me, room, name, look, others: [...others.values()].map(o => ({ name: o.name, look: o.look, at: o.avatar?.group.position.toArray().map(round) })) }),
  };
}
