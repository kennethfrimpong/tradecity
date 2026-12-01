// The shared street on TradeCity's own room server (server/rooms.mjs). Turned on by `?online` in
// the link, optionally with a name: `?online=Kwasi`. Other players walk the street as
// townspeople, a small name tag shows only when you're close, and the caption under the place
// name says how many people are on your copy of the street. Nothing else on screen.
import * as THREE from 'three';
import { createDressedPlayer, playerLooks } from './player-looks.js';
import { setupProximityVoice } from './proximity-voice.js';
import { decodeSnapshot, encodePosition } from '../server/protocol.mjs';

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
const turnBy = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export function roomsUrl() {
  const configured = import.meta.env.VITE_ROOMS_URL;
  if (configured) return configured;
  return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/rooms`;
}

export function setupOnlineStreet({ scene, world, player, profile, voiceControls, onInvitation, onTheme, boutique }) {
  const asked = new URLSearchParams(location.search).get('online')?.trim();
  let name = profile?.name ?? (asked?.slice(0, 16) || localStorage.getItem('tradecity.name') || 'Visitor');
  const storedLook = Number(localStorage.getItem('tradecity.look'));
  let look = profile?.look ?? (playerLooks[storedLook] ? storedLook : 0);
  let outfitRevision = 0;

  function wear(outfit) {
    const current = ++outfitRevision;
    createDressedPlayer(scene, outfit, boutique?.equipped?.outfit).then(next => {
      if (current !== outfitRevision) return next.dispose();
      const previous = world.player;
      next.group.position.copy(previous.group.position);
      next.group.quaternion.copy(previous.group.quaternion);
      next.group.visible = previous.group.visible;
      world.player = next;
      previous.dispose();
    }).catch(error => console.error('Could not change outfit:', error));
  }
  if (!profile && look !== 0) wear(look);

  const wardrobeToken = boutique?.roomToken;
  const others = new Map();   // id → { name, look, avatar, tag, frames: [[time, x, y, z, yaw, speed, jump]], yaw }
  let socket, incoming, reconnect, me = null, room = null, status = 'connecting', retry = 1000, sendIn = 0, lastSent = '';

  const voice = setupProximityVoice({ ...voiceControls, player, send: message => {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  }, positionOf: id => others.get(id)?.frames.at(-1)?.slice(1, 4) });
  const fragment = new URLSearchParams(location.hash.slice(1));
  let invitation = fragment.get('roomInvite'), host = fragment.get('host');
  if (invitation || host) {
    fragment.delete('roomInvite');
    fragment.delete('host');
    history.replaceState(history.state, '', location.pathname + location.search + (fragment.size ? '#' + fragment : ''));
    if (!/^[\w-]{32}$/.test(invitation)) invitation = null;
    if (!/^[\w-]+\.[\w-]{43}$/.test(host)) host = null;
  }
  function forget(id) {
    const other = others.get(id); if (!other) return;
    if (other.tag) { other.tag.material.map.dispose(); other.tag.material.dispose(); }
    other.avatar?.dispose();
    others.delete(id);
  }
  function roster(list) {
    const present = new Set(list.map(([id]) => id));
    for (const id of others.keys()) if (!present.has(id)) forget(id);
    for (const [id, who, look, premium] of list) {
      if (id === me) continue;
      const known = others.get(id);
      if (known && known.look === look && known.premium === premium) continue;
      if (known) forget(id);
      const other = { name: who, look, premium, avatar: null, tag: null, frames: [], yaw: 0 };
      others.set(id, other);
      createDressedPlayer(scene, look, premium).then(avatar => {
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
  function offline(code) {
    voice.disconnect();
    status = code === 4003 ? 'removed' : 'offline'; me = room = null;
    for (const id of [...others.keys()]) forget(id);
    if (status !== 'removed') { reconnect = setTimeout(connect, retry); retry = Math.min(15000, retry * 2); }
  }
  function connect(ticket) {
    const url = new URL(roomsUrl());
    if (ticket) url.searchParams.set('transfer', ticket);
    const joiningInvite = !ticket && invitation;
    if (joiningInvite) url.searchParams.set('invite', joiningInvite);
    const hosting = !ticket && !joiningInvite && host;
    if (hosting) url.searchParams.set('host', hosting);
    const candidate = new WebSocket(url);
    candidate.binaryType = 'arraybuffer';
    if (ticket) incoming = candidate;
    else { status = 'connecting'; socket = candidate; }
    candidate.onopen = () => {
      retry = 1000;
      if (!ticket) candidate.send(JSON.stringify({ t: 'hi', name, look, wardrobe: wardrobeToken, zone: Intl.DateTimeFormat().resolvedOptions().timeZone }));
      lastSent = '';
    };
    candidate.onmessage = ({ data }) => {
      if (data instanceof ArrayBuffer) { const list = decodeSnapshot(data); if (candidate === socket && list) snapshot(list); return; }
      let message; try { message = JSON.parse(data); } catch { return; }
      if (message.t === 'welcome') {
        if (candidate === incoming) { closeSocket(socket); incoming = null; socket = candidate; }
        if (room && room !== message.room) for (const id of [...others.keys()]) forget(id);
        invitation = host = null;
        onTheme?.(message.theme);
        me = message.id; room = message.room; status = 'connected'; lastSent = '';
        publishPosition(0);
        voice.welcome(message);
      }
      else if (candidate === socket && message.t?.startsWith('voice-')) voice.receive(message);
      else if (candidate === socket && message.t === 'room-invite-ready') onInvitation?.(message);
      else if (candidate === socket && message.t === 'roster') roster(message.players);
      else if (candidate === socket && message.t === 'transfer' && typeof message.ticket === 'string' && !incoming) connect(message.ticket);
    };
    candidate.onclose = event => {
      if (candidate === incoming) {
        incoming = null;
        if (socket.readyState !== WebSocket.OPEN) offline(event.code);
      } else if (candidate === socket && !incoming) {
        if (hosting && host) { host = null; onInvitation?.({error:'Private hosting expired or the room is full. You’re joining the public street.'}); }
        if (joiningInvite && invitation) { invitation = null; onInvitation?.({ error: 'That room invite expired. You’re joining the public street.' }); }
        offline(event.code);
      }
    };
  }
  connect();
  function closeSocket(peer) {
    if (!peer) return;
    peer.onclose = peer.onmessage = peer.onopen = null;
    peer.close();
  }
  function disconnect() {
    voice.disconnect();
    clearTimeout(reconnect);
    closeSocket(incoming); incoming = null;
    closeSocket(socket);
  }
  window.addEventListener('pagehide', disconnect, { once: true });

  const round = n => Math.round(n * 100) / 100;
  function publishPosition(speed) {
    const at=[round(player.x),round(player.y ?? 0),round(player.z),round(-player.facing),round(speed),player.pose ?? 0];
    const key=at.join();
    if(key!==lastSent || Math.random()<.05){socket.send(encodePosition(...at));lastSent=key;}
  }
  return {
    invite() {
      if (status !== 'connected' || socket?.readyState !== WebSocket.OPEN) onInvitation?.({ error: 'Connect to the shared street first.' });
      else socket.send(JSON.stringify({ t: 'room-invite' }));
    },
    pushToTalk: voice.talk,
    focusSpeaker: voice.focusSpeaker,
    seatTaken: seat => [...others.values()].some(other => {
      const frame = other.frames.at(-1);
      return (frame?.[6] >> 1) === 1 && Math.hypot(frame[1] - seat.x, frame[2] - seat.y, frame[3] - seat.z) < .32;
    }),
    changeProfile(profile) {
      if (name === profile.name && look === profile.look) return;
      if (look !== profile.look) wear(profile.look);
      name = profile.name;
      look = profile.look;
      if (status === 'removed') return;
      disconnect();
      me = room = null;
      for (const id of [...others.keys()]) forget(id);
      connect();
    },
    tick(dt, speed) {
      voice.tick();
      if (status === 'connected' && (sendIn -= dt) <= 0) {
        sendIn = SEND_EVERY;
        publishPosition(speed);
      }
      const at = performance.now() - DELAY;
      for (const other of others.values()) {
        const { avatar, frames } = other;
        if (!avatar || !frames.length) continue;
        // Find the two snapshots either side of the moment being shown and blend between them.
        let i = frames.length - 1;
        while (i > 0 && frames[i - 1][0] > at) i--;
        const b = frames[i], a = frames[Math.max(0, i - 1)];
        const span = b[0] - a[0], k = span > 0 && !(b[6] & 1) ? THREE.MathUtils.clamp((at - a[0]) / span, 0, 1) : 1;
        const x = a[1] + (b[1] - a[1]) * k, y = a[2] + (b[2] - a[2]) * k, z = a[3] + (b[3] - a[3]) * k;
        const yaw = a[4] + turnBy(a[4], b[4]) * k, gait = a[5] + (b[5] - a[5]) * k;
        avatar.group.visible = true;
        avatar.group.position.set(x, y, z);
        other.yaw += turnBy(other.yaw, yaw) * Math.min(1, dt * 12);
        avatar.group.rotation.y = other.yaw;
        const pose = b[6] >> 1;
        avatar.animate(dt, gait, 0, Number(pose === 1 || pose === 2), 0, false, pose);
        const near = Math.hypot(x - player.x, z - player.z, y - (player.y ?? 0)) < TAG_NEAR;
        other.tag.material.opacity += ((near ? 1 : 0) - other.tag.material.opacity) * Math.min(1, dt * 6);
        other.tag.visible = other.tag.material.opacity > .01;
      }
    },
    // "2 online" under the place name, only when there's someone else to see.
    caption: () => status === 'removed' ? 'Disconnected by a moderator' : status === 'connected' && others.size ? `${others.size + 1} online` : '',
    info: () => ({ status, me, room, name, look, voice: voice.info(), others: [...others.values()].map(o => ({ name: o.name, look: o.look, at: o.avatar?.group.position.toArray().map(round) })) }),
  };
}
