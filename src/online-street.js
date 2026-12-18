import { reconnectDelay } from './reconnect-delay.js';
import {skinHunter} from './night-cast.js';
import {isRestPose} from './hide-seek-layout.js';
// The shared street on TradeCity's own room server (server/rooms.mjs). Turned on by `?online` in
// the link, optionally with a name for a new guest: `?online=Kwasi` (a saved profile's name wins,
// so two test windows need different origins, e.g. localhost and 127.0.0.1). Other players walk the street as
// townspeople, a small name tag shows only when you're close, and the caption under the place
// name says how many people are on your copy of the street. Nothing else on screen.
import { crouchHeight, crouchPose } from './hide-seek-layout.js';
import * as THREE from 'three';
import { createDressedPlayer, playerLooks } from './player-looks.js';
import { nameTag } from './player-name-tag.js';
import { bikeType, mountRider, standingTransport } from './street-bikes.js';
import { setupProximityVoice } from './proximity-voice.js';
import { createAwayRest } from './away-rest.js';
import { normalizeRoomCode, roomName as friendlyRoomName } from '../server/room-names.mjs';
import { api } from './business/kit.js';
import {visitId,receivedProof} from './visit-path.js';
import { decodeSnapshot, encodePosition } from '../server/protocol.mjs';

const DELAY = 150;        // ms behind the newest snapshot, so motion stays smooth through jitter
const TAG_NEAR = 9;       // metres: name tags show only this close
const SEND_EVERY = .1;    // seconds between position updates

const turnBy = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export function roomsUrl() {
  const configured = import.meta.env.VITE_ROOMS_URL;
  if (configured) return configured;
  return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/rooms`;
}

export function setupOnlineStreet({ scene, world, physics, player, tablePose, watchingTable, profile, voiceControls, awayRest, onInitialSeat, onInvitation, onRoomJoin, onRoomReady, onPresence, onTheme, onCity, onEmote, boutique, maze, terrace, parkEvents, hideSeek, fameWall, chairMessage, dining }) {
  let name = profile?.name ?? 'Guest', profileToken=profile?.token ?? null;
  const storedLook = Number(localStorage.getItem('tradecity.look'));
  let look = profile?.look ?? (playerLooks[storedLook] ? storedLook : 0);
  let extras=profile?.extras;
  let outfitRevision = 0;

  function wear(outfit) {
    const current = ++outfitRevision;
    createDressedPlayer(scene, outfit, boutique?.equipped?.outfit,extras).then(next => {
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

  let wardrobeToken = boutique?.roomToken;
  let recreationId;
  try {
    recreationId=localStorage.getItem('tradecity.recreation-id')??crypto.randomUUID();
    localStorage.setItem('tradecity.recreation-id',recreationId);
  } catch {}
  const others = new Map();   // id → { name, look, avatar, tag, frames: [[time, x, y, z, yaw, speed, jump]], yaw }
  let chairsEnabled=false;
  let waiting=0,roundTrip=null;
  let socket, incoming, reconnect, resumeTicket, presenceState='active', lastActivity=0, me = null, room = null, roomName = '', code = '', joinedCity, capacity = 0, autoCapacity = 0, status = 'connecting', retry = reconnectDelay(), sendIn = 0, lastSent = '';

  const voice = setupProximityVoice({ ...voiceControls, player, send: message => {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  }, positionOf: id => others.get(id)?.frames.at(-1)?.slice(1, 4) });
  const fragment = new URLSearchParams(location.hash.slice(1));
  let studioRoom=fragment.get('studioRoom'), studioSocket;
  if(!/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{14}$/.test(studioRoom??''))studioRoom=null;
  let privateCity=fragment.get('privateCity');
  if (!/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{10}$/.test(privateCity ?? '')) privateCity=null;
  let invitation = fragment.get('roomInvite'), host = fragment.get('host'), initialCode = normalizeRoomCode(fragment.get('roomCode'));
  if (invitation || host || fragment.has('roomCode')) {
    fragment.delete('roomInvite');
    fragment.delete('host');
    fragment.delete('roomCode');
    history.replaceState(history.state, '', location.pathname + location.search + (fragment.size ? '#' + fragment : ''));
    if (!/^[\w-]{32}$/.test(invitation)) invitation = null;
    if (!/^[\w-]+\.[\w-]{43}$/.test(host)) host = null;
  }
  // Only an actual position in the recipient's snapshot grants visibility.
  // The roster also contains players concealed by Hide & Seek.
  function conceal(id, other) {
    other.frames.length=0;
    if(other.avatar) other.avatar.group.visible=false;
    other.rest?.cancel();
    other.contact?.dispose();
    other.contact=null;
    other.bike?.dispose();
    other.bike=null;
    if(other.golfCart)world.courseLife.remoteSeat(id,-1);
    other.golfCart=false;
  }
  function forget(id) {
    const other = others.get(id); if (!other) return;
    if (other.tag) { other.tag.userData.dispose(); }
    conceal(id,other);
    other.rest?.dispose();
    if(other.avatar)skinHunter(other.avatar,null,0);
    other.avatar?.dispose();
    others.delete(id);
  }
  function roster(list) {
    const present = new Set(list.map(([id]) => id));
    for (const id of others.keys()) if (!present.has(id)) forget(id);
    for (const [id, who, look, premium, away, plate, accessories] of list) {
      if (id === me) {
        if(profileToken&&plate==='guest'){void renewProfile();continue;}
        name=who;continue;
      }
      const known = others.get(id);
      if (known && known.look === look && known.premium === premium && known.accessories===accessories) {
        known.away=away;
        if(known.name!==who||known.plate!==plate){
          known.name=who;known.plate=plate;
          if(known.tag){
            known.tag.userData.dispose();known.tag.removeFromParent();
            known.tag=nameTag(who,plate);known.avatar.group.add(known.tag);
          }
        }
        continue;
      }
      if (known) forget(id);
      const other = { name: who, plate, look, premium, away, accessories, avatar: null, tag: null, frames: [], yaw: 0 };
      others.set(id, other);
      createDressedPlayer(scene, look, premium, accessories).catch(error => {
        console.warn('Using default outfit for remote player',error);
        return createDressedPlayer(scene,0);
      }).then(avatar => {
        if (others.get(id) !== other) { avatar.dispose(); return; }
        other.avatar = avatar; other.tag = nameTag(other.name,other.plate);
        avatar.group.add(other.tag); avatar.group.visible = false;
      }).catch(error=>console.error('Unable to load remote player',error));
    }
  }
  function snapshot(list) {
    const visible=new Set(list.map(([id])=>id));
    for(const [id,person] of others)if(!visible.has(id)){
      if(person.frames.length)conceal(id,person);
    }
    const now = performance.now();
    for (const [id, x, y, z, yaw, speed, jump] of list) {
      const other = others.get(id); if (!other) continue;
      other.frames.push([now, x, y, z, yaw, speed, jump]);
      if (other.frames.length > 12) other.frames.shift();
    }
  }
  const nudge=document.createElement('button');
  nudge.type='button';nudge.hidden=true;nudge.className='street-ad-invite';
  document.body.append(nudge);
  let mutedUntil=0;
  nudge.onclick=()=>{
    if(socket?.readyState!==WebSocket.OPEN)return;
    socket.send(JSON.stringify({t:'room-nudge',id:Number(nudge.dataset.id)}));
    mutedUntil=Date.now()+30000;nudge.hidden=true;
  };
  function setPresence(state, deadline) {
    presenceState=state;
    if(state!=='active')voice.talk(false);
    onPresence?.(state,deadline);
  }
  function noteActivity(force=false) {
    const now=performance.now();
    if(status!=='connected' || socket?.readyState!==WebSocket.OPEN ||
      (!force && presenceState==='active' && now-lastActivity<4000))return;
    lastActivity=now;
    socket.send(JSON.stringify({t:'room-activity'}));
  }
  function userActivity(event) { if(event.isTrusted && !document.hidden && !event.repeat)noteActivity(); }
  for(const type of ['pointerdown','keydown','wheel'])window.addEventListener(type,userActivity,{capture:true,passive:true});
  function offline(code) {
    voice.disconnect();
    maze?.connection(false);
    terrace?.connection(false);
    parkEvents?.connection(false);
    hideSeek?.connection(false);
    fameWall?.connection(false);
    dining?.connection(false);
    chairsEnabled=false;
    chairMessage?.({t:'chair-world',games:[],challenges:[]},null);
    status = code === 4003 ? 'removed' : code === 4005 ? 'idle' : 'offline';
    me = room = null;
    for (const id of [...others.keys()]) forget(id);
    if (status === 'idle') { resumeTicket=null; setPresence('released'); }
    else if (status === 'removed') { resumeTicket=null; setPresence('active'); }
    else {
      if(code!==1006)resumeTicket=null;
      reconnect=setTimeout(()=>connect(null,null,null,resumeTicket),retry.next());
    }
  }
  // Room identity proofs expire independently of the browser session. Never
  // replace a signed-in name with the guest fallback after a suspended tab.
  let proofRefresh, proofDue=0;
  function renewProfile(){
    if(!profileToken||Date.now()<proofDue)return;
    if(proofRefresh)return proofRefresh;
    const old=profileToken;
    proofRefresh=api('/player/profile',{signal:AbortSignal.timeout(4500)}).then(({profile})=>{
      if(profileToken!==old)return;
      if(!profile?.token){
        onRoomJoin?.('Sign in again from My player to restore your username.');
        proofDue=Date.now()+60000;
        return;
      }
      name=profile.name;
      profileToken=profile.token;
      proofDue=Date.now()+40*60000;
      if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify({t:'player-profile',look,extras,profile:profileToken}));
    }).catch(()=>{proofDue=Date.now()+10000;}).finally(()=>{proofRefresh=null;});
    return proofRefresh;
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)void renewProfile();});
  setInterval(()=>{if(!document.hidden&&profileToken&&Date.now()>=proofDue)void renewProfile();},30000);
  async function connect(ticket, requestedCode, onResult, recovering, pass) {
    if(!ticket&&profileToken&&socket)await renewProfile();
    const roomEntry=studioRoom&&!requestedCode;
    if(roomEntry&&studioSocket===undefined){
      const roomCode=studioRoom;
      try{
        const {socket:host}=await api('/room-directory/'+roomCode,{signal:AbortSignal.timeout(4000)});
        if(studioRoom!==roomCode)return;
        if(host){
          const endpoint=new URL(host);
          if(endpoint.protocol!=='wss:'||!endpoint.hostname.endsWith('.tradecity.app')||endpoint.pathname!=='/rooms'||
            endpoint.username||endpoint.password||endpoint.search||endpoint.hash||endpoint.port)throw new Error('Invalid room endpoint.');
        }
        studioSocket=host??null;
      }catch{
        if(studioRoom!==roomCode)return;
        status='code-error';
        onRoomJoin?.('This custom room is unavailable. Check your invite link.');
        return;
      }
    }
    const url = new URL(roomEntry&&studioSocket?studioSocket:roomsUrl());
    if (ticket) url.searchParams.set('transfer', ticket);
    const joiningCity=!ticket && !requestedCode && !recovering && (studioRoom||privateCity);
    if (joiningCity) url.searchParams.set('privateCity',joiningCity);
    const joiningCode = !ticket && !joiningCity && (requestedCode || initialCode);
    const joiningInvite = !ticket && !joiningCity && !joiningCode && (recovering || invitation);
    if (joiningInvite) url.searchParams.set('invite', joiningInvite);
    if (joiningCode) url.searchParams.set('code', joiningCode);
    const hosting = !ticket && !joiningCity && !joiningCode && !joiningInvite && host;
    if (hosting) url.searchParams.set('host', hosting);
    // A full city can hold this connection outside the simulation. Don't
    // replace a working session while attempting an in-place room switch.
    if(!ticket&&!recovering&&!(requestedCode&&status==='connected'))url.searchParams.set('wait','1');
    if(pass)url.searchParams.set('admit',pass);
    const candidate = new WebSocket(url);
    candidate.binaryType = 'arraybuffer';
    let welcomed = false;
    const codeTimeout=joiningCode?setTimeout(()=>{ if(!welcomed)candidate.close(); },9000):null;
    const codeSwitch = Boolean(requestedCode && socket?.readyState === WebSocket.OPEN && status === 'connected');
    if (ticket || codeSwitch) incoming = candidate;
    else { status = 'connecting'; socket = candidate; }
    candidate.onopen = () => {
      if (!ticket) candidate.send(JSON.stringify({ t: 'hi', name, look, extras, visit:visitId(), profile:profileToken, wardrobe: wardrobeToken, recreationId, zone: Intl.DateTimeFormat().resolvedOptions().timeZone }));
      lastSent = '';
    };
    candidate.onmessage = ({ data }) => {
      if (data instanceof ArrayBuffer) { const list = decodeSnapshot(data); if (candidate === socket && list) snapshot(list); return; }
      let message; try { message = JSON.parse(data); } catch { return; }
      if(candidate===socket&&!welcomed&&message.t==='queue'){
        clearTimeout(codeTimeout);
        waiting=message.rank;
        status='queued';
        return;
      }
      if(candidate===socket&&!welcomed&&message.t==='admit'){
        clearTimeout(codeTimeout);
        waiting=0;
        closeSocket(candidate);
        connect(ticket,requestedCode,onResult,recovering,message.pass);
        return;
      }
      if (message.t === 'welcome') {
        waiting=0;roundTrip=null;retry.reset();
        welcomed = true;
        clearTimeout(codeTimeout);
        if (candidate === incoming) { closeSocket(socket); incoming = null; socket = candidate; }
        if (room && room !== message.room){
          for (const id of [...others.keys()]) forget(id);
          chairMessage?.({t:'chair-world',games:[],challenges:[]},null);
        }
        invitation = host = null;
        initialCode = '';
        resumeTicket = message.resume;
        onTheme?.(message.theme);
        chairsEnabled=message.chairs===true;
        me = message.id; room = message.room; roomName = message.roomName ?? friendlyRoomName(room);
        joinedCity=message.city;
        if (joinedCity) roomName=joinedCity.name??(joinedCity.kind==='clubhouse'?'Clubhouse':'Private City');
        else if (requestedCode||ticket) {privateCity=null;studioRoom=null;studioSocket=undefined;}
        onCity?.(joinedCity);
        code = message.code ?? ''; capacity = message.cap; autoCapacity = message.autoCap ?? capacity; status = 'connected'; lastSent = '';
        onInitialSeat?.(message.entrySlot);onInitialSeat=null;
        setPresence('active');
        publishPosition(0);
        voice.welcome(message);
        maze?.connection(message.maze===true);
        terrace?.connection(message.terrace===true);
        parkEvents?.connection(message.parkEvents===true);
        hideSeek?.connection(message.hideSeek===true);
        fameWall?.connection(message.fame===true);
        dining?.connection(message.dining===true,me);
        if(joiningCode||joiningCity||(joiningInvite&&!recovering))onRoomReady?.();
        if(joiningCode) (onResult ?? onRoomJoin)?.(null);
      }
      else if(candidate===socket&&message.t==='room-activity-proof')receivedProof(message.proof);
      else if(candidate===socket&&message.t==='room-latency')roundTrip=message.ms;
      else if (candidate === socket && message.t==='paid-city-settings' && joinedCity && message.city?.code===joinedCity.code) {
        joinedCity=message.city;
        roomName=joinedCity.name??roomName;
        capacity=joinedCity.capacity??capacity;
        onCity?.(joinedCity);
      }
      else if (candidate === socket && message.t?.startsWith('voice-')) voice.receive(message);
      else if (candidate === socket && message.t?.startsWith('dine-')) dining?.receive(message);
      else if (candidate === socket && message.t?.startsWith('chair-')) chairMessage?.(message,me);
      else if (candidate === socket && message.t?.startsWith('table-')) terrace?.receive(message);
      else if (candidate === socket && message.t?.startsWith('seek-')) hideSeek?.receive(message);
      else if (candidate === socket && message.t === 'fame-board') fameWall?.receive(message);
      else if (candidate === socket && message.t?.startsWith('park-')) parkEvents?.receive(message);
      else if (candidate === socket && message.t?.startsWith('maze-')) maze?.receive(message);
      else if (candidate === socket && message.t === 'room-invite-ready') onInvitation?.({ ...message, roomName: message.roomName ?? roomName });
      else if(candidate===socket&&message.t==='room-nudge'&&presenceState!=='active')onPresence?.('nudge',message.name);
      else if (candidate === socket && message.t === 'roster') roster(message.players);
      else if (candidate === socket && message.t === 'emote') {
        const other = others.get(message.id);
        if (other?.avatar?.group.visible && !hideSeek?.active()) onEmote?.(other.avatar, message.e, other.look);
      }
      else if (candidate === socket && message.t === 'room-presence') setPresence(message.state,message.deadline);
      else if (candidate === socket && message.t === 'transfer' && typeof message.ticket === 'string' && !incoming) connect(message.ticket);
    };
    candidate.onclose = event => {
      clearTimeout(codeTimeout);
      if(candidate===socket&&status==='queued'){
        waiting=0;status='offline';
        reconnect=setTimeout(()=>connect(ticket,requestedCode,onResult,recovering),retry.next());
        return;
      }
      if (candidate===socket && (event.code===4006 || (joiningCity && !welcomed))) {
        voice.disconnect();status='code-error';me=room=null;
        for (const id of [...others.keys()]) forget(id);
        onRoomJoin?.(event.code===4006?'This room has ended.':'This room is full, unavailable, or has ended.');
        return;
      }
      if(recovering && !welcomed){
        resumeTicket=null;
        reconnect=setTimeout(()=>connect(),600);
        return;
      }
      if(joiningCode && !welcomed){
        if(candidate===incoming)incoming=null;
        if(candidate===socket){initialCode='';status='code-error';}
        (onResult ?? onRoomJoin)?.('This room is full or the code has expired. Check the code and try again.');
        return;
      }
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
    peer.close(1000);
  }
  function disconnect() {
    voice.disconnect();
    maze?.connection(false);
    terrace?.connection(false);
    parkEvents?.connection(false);
    hideSeek?.connection(false);
    fameWall?.connection(false);
    dining?.connection(false);
    chairsEnabled=false;
    chairMessage?.({t:'chair-world',games:[],challenges:[]},null);
    clearTimeout(reconnect);
    closeSocket(incoming); incoming = null;
    closeSocket(socket);
  }
  window.addEventListener('pagehide', disconnect);
  window.addEventListener('pageshow',event=>{
    if(event.persisted&&status!=='removed'&&status!=='idle'){
      const previousCode=code;
      disconnect();
      connect(null,privateCity||studioRoom?null:previousCode||null);
    }
  });

  const round = n => Math.round(n * 100) / 100;
  function publishPosition(speed) {
    const at=[round(player.x),round(player.y ?? 0),round(player.z),round(-player.facing),round(speed),player.pose ?? 0];
    const key=at.join();
    if(socket?.readyState===1&&socket.bufferedAmount<16384&&(key!==lastSent || Math.random()<.05)){socket.send(encodePosition(...at));lastSent=key;}
  }
  return {
    invite() {
      if (status !== 'connected' || socket?.readyState !== WebSocket.OPEN) onInvitation?.({ error: 'Connect to the shared street first.' });
      else socket.send(JSON.stringify({ t: 'room-invite' }));
    },
    joinRoom(requested, done) {
      if (incoming) return done('Another room is already connecting.');
      if (status === 'connected' && code === requested) return done('You are already in this room.');
      if(status!=='connected')disconnect();
      connect(null, requested, done);
    },
    joinPublic() { disconnect(); privateCity=studioRoom=null; studioSocket=undefined; initialCode=''; resumeTicket=null; connect(); },
    markActive: () => noteActivity(true),
    pushToTalk: voice.talk,
    muteMic: voice.mute,
    gamepadMic: voice.gamepadMic,
    bindTalk: voice.bindTalk,
    voice: voice.info,
    chairs: () => chairsEnabled,
    diningAction(message){
      if(status!=='connected'||socket?.readyState!==WebSocket.OPEN)return false;
      publishPosition(0);
      socket.send(JSON.stringify(message));return true;
    },
    chairAction(message){
      if(!chairsEnabled||socket?.readyState!==WebSocket.OPEN)return false;
      publishPosition(0);
      socket.send(JSON.stringify(message));
      return true;
    },

    focusSpeaker: voice.focusSpeaker,
    seatTaken: seat => [...others.values()].some(other => {
      const frame = other.frames.at(-1);
      return (frame?.[6] >> 1) === 1 && Math.hypot(frame[1] - seat.x, frame[2] - seat.y, frame[3] - seat.z) < .32;
    }),
    changeCollection(state) {
      wardrobeToken=state.roomToken;
      wear(look);
      if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify({t:'wardrobe',token:wardrobeToken}));
    },
    changeProfile(profile) {
      if (look !== profile.look || extras!==profile.extras) {
        extras=profile.extras;
        wear(profile.look);
      }
      name = profile.name;
      look = profile.look;
      profileToken=profile.token??null;
      if (status==='connected' && socket?.readyState===WebSocket.OPEN) socket.send(JSON.stringify({t:'player-profile',look,extras:extras??null,profile:profileToken}));
    },
    tick(dt, speed) {
      if(hideSeek?.blocksVoice())voice.talk(false);
      let sleeping=null,closestSleep=3;
      voice.tick();
      if (status === 'connected' && (sendIn -= dt) <= 0) {
        sendIn = SEND_EVERY;
        publishPosition(speed);
      }
      const at = performance.now() - DELAY;
      for (const [id, other] of others) {
        const { avatar, frames } = other;
        if (!avatar || !frames.length) continue;
        other.rest?.restore();
        // Find the two snapshots either side of the moment being shown and blend between them.
        let i = frames.length - 1;
        while (i > 0 && frames[i - 1][0] > at) i--;
        const b = frames[i], a = frames[Math.max(0, i - 1)];
        const span = b[0] - a[0], k = span > 0 && !(b[6] & 1) ? THREE.MathUtils.clamp((at - a[0]) / span, 0, 1) : 1;
        const x = a[1] + (b[1] - a[1]) * k, y = a[2] + (b[2] - a[2]) * k, z = a[3] + (b[3] - a[3]) * k;
        const yaw = a[4] + turnBy(a[4], b[4]) * k, gait = a[5] + (b[5] - a[5]) * k;
        avatar.group.position.set(x, y, z);
        avatar.group.visible = true;
        other.yaw += turnBy(other.yaw, yaw) * Math.min(1, dt * 12);
        avatar.group.rotation.y = other.yaw;
        const pose = b[6] >> 1;
        // On a bicycle or motorbike: the ride follows them, wheels turning with the way they move.
        const cart=pose>=10&&pose<=12;
        if(cart||other.golfCart)world.courseLife.remoteSeat(id,cart?pose-10:-1,x,y,z,other.yaw,dt);
        other.golfCart=cart;
        const type = bikeType(pose);
        if (other.bike && (other.bike.type !== type || other.bike.avatar !== avatar)) { other.bike.dispose(); other.bike = null; }
        if (type) {
          if (!other.bike) { other.bike = mountRider(scene, avatar, type); other.ridden = { x, z, facing: -other.yaw }; }
          const last = other.ridden, facing = -other.yaw;
          const forwardX = Math.sin(facing), forwardZ = -Math.cos(facing);
          const distance = (x - last.x) * forwardX + (z - last.z) * forwardZ;
          const speed = dt > 0 ? distance / dt : 0, yawRate = dt > 0 ? turnBy(last.facing, facing) / dt : 0;
          const wheelbase = other.bike.ride.wheelbase * other.bike.ride.scale * (avatar.unit ?? 1);
          const steer = Math.abs(speed) > .2 ? THREE.MathUtils.clamp(Math.atan(yawRate * wheelbase / speed), -.6, .6) : 0;
          const lean = THREE.MathUtils.clamp(Math.atan2(speed * yawRate, 9.81), -.5, .5) - (Math.abs(speed) < .3 ? .07 : 0);
          other.ridden = { x, z, facing };
          other.bike.place({ x, y, z, facing, speed, steer, lean, distance, pedalling: speed > .1, mount: 1 });
          const riderPose=Number(!standingTransport(type));
          avatar.animate(dt, 0, 0, riderPose, 0, false, riderPose?pose:0);
          other.bike.pose();
        } else avatar.animate(dt, gait, 0, Number(cart || pose === 1 || pose === 2), 0, false, pose);
        if(!type&&(pose===1||pose===2))tablePose?.(avatar);
        const talking = voice.isSpeaking(id);
        skinHunter(avatar,hideSeek?.hunter?.(id),gait);
        if((other.away||isRestPose(pose)) && !other.rest)other.rest=createAwayRest(avatar,awayRest);
        other.rest?.update(dt,other.away||isRestPose(pose),gait<.2&&(isRestPose(pose)||pose===0&&!talking&&!hideSeek?.active()),isRestPose(pose)?pose:0);
        const distance=Math.hypot(x-player.x,z-player.z,y-player.y);
        if(other.away&&other.rest?.sleeping&&distance<closestSleep){
          sleeping={id,name:other.name};closestSleep=distance;
        }
        const nearby=distance<8;
        if(nearby && !cart && !hideSeek?.watching()){
          other.contact ??= physics.remoteCharacter(x,y,z);
          const height=other.rest?.sleeping ? .46:pose===crouchPose?crouchHeight:pose===1||pose===2?1.22:1.68;
          other.contact.place(x,y,z,height);
        } else if(other.contact){
          other.contact.dispose();
          other.contact=null;
        }
        other.tag.position.y=other.rest?.tagHeight??(cart||pose===1||pose===2?1.53:2.05);
        other.tag.userData.state(talking?'speaking':other.away?'away':'active');
        const teammate = !hideSeek?.active() || hideSeek.teammate(id);
        const near = teammate && (talking || Math.hypot(x - player.x, z - player.z, y - (player.y ?? 0)) < TAG_NEAR);
        other.tag.material.opacity += ((near ? 1 : 0) - other.tag.material.opacity) * Math.min(1, dt * 6);
        other.tag.visible = !watchingTable?.() && teammate && other.tag.material.opacity > .01;
      }
      nudge.hidden=!sleeping||Date.now()<mutedUntil||presenceState!=='active';
      if(!nudge.hidden&&nudge.dataset.id!==String(sleeping.id)){
        nudge.dataset.id=sleeping.id;
        nudge.textContent='Ping '+sleeping.name;
      }
    },
    caption: () => status==='queued'?'City busy · Queue position '+waiting:
      status==='offline'?'Reconnecting…':status==='removed'?'Disconnected by a moderator':'',
    dinerName:id=>others.get(id)?.name,
    sportAvatar:id=>others.get(id)?.avatar,
    huntView(id){
      const other=others.get(id),at=other?.avatar?.group.position;
      return at&&other.avatar.group.visible?{x:at.x,y:at.y,z:at.z,yaw:-other.yaw,pitch:.16}:null;
    },
    // An emote or pet call for the players nearby; false when not connected.
    emote(id) {
      if(status!=='connected' || socket?.readyState!==WebSocket.OPEN)return false;
      publishPosition(0);
      socket.send(JSON.stringify({ t: 'emote', e: id }));return true;
    },
    sendActivity(message) {
      if(status!=='connected' || socket?.readyState!==WebSocket.OPEN)return false;
      if(message.t==='chair-escort'||message.t==='seek-tag'||(message.t==='park-arena'&&message.op==='join'))publishPosition(0);
      socket.send(JSON.stringify(message));return true;
    },
    sendMaze(message) {
      if(status==='connected' && socket?.readyState===WebSocket.OPEN){socket.send(JSON.stringify(message));return true;}
      return false;
    },
    sendRide(message) {
      if(status==='connected' && socket?.readyState===WebSocket.OPEN){socket.send(JSON.stringify(message));return true;}
      return false;
    },
    latency:()=>status==='connected'?roundTrip:null,
    room: () => status === 'connected' ? { name: roomName, code, city:joinedCity, players: others.size + 1, capacity } : null,
    info: () => ({ status, me, room, roomName, code, capacity, autoCapacity, name, look, voice: voice.info(), others: [...others.values()].map(o => ({ name: o.name, look: o.look, visible: Boolean(o.avatar?.group.visible), at: o.avatar?.group.position.toArray().map(round), away: Boolean(o.away), sleeping: Boolean(o.rest?.sleeping) })) }),
  };
}
