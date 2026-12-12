// Shoppers on Junction Road's high street. Each one strolls their own pavement, and now and
// then walks into one of the businesses that is open, joins the queue at the counter, gets
// served and comes back out carrying what they bought.
import { BoxGeometry, MathUtils, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { arm } from './character-poses.js';
import { BUMPS, CALLS, CHATS, HELLOS, PARTINGS, QUEUE, orderFor, timeOfDay } from './chatter.js';
import { nameFor } from './conversations.js';
import { turnToward, walkVelocity } from './pedestrian-motion.js';
import { businesses } from './high-street.js';
import { handGrip, shoppingBag } from './street-props.js';
import { dressStreetPerson } from './street-wardrobe.js';
import { actor } from './visit-people.js';

const { damp, smoothstep } = MathUtils;
// Wraps, braids, puffs and earrings read as women's looks; the murmur picks a voice to match.
const voiceOf = look => ['wrap', 'braids', 'puff'].includes(look.hair) || look.accessories?.includes('earrings') ? 'f' : 'm';

const looks = [
  { model: 'reader', gait: 'stroll', top: '#b4573f', bottom: '#3f4a3c', hair: 'wrap', hairColor: 0x3b2a20, accessories: ['earrings'], side: 'south', start: [-20, 5.6] },
  { model: 'browser', gait: 'measured', top: '#3f6c8a', bottom: '#45403b', hair: 'crop', accessories: ['glasses'], side: 'south', start: [-37, 5.9] },
  { model: 'customer', gait: 'quick', top: '#d9a441', bottom: '#2f3640', print: 1, hair: 'braids', accessories: ['satchel'], side: 'south', start: [-52, 5.4] },
  { model: 'visitor', gait: 'balanced', top: '#5a7d4f', bottom: '#2f3138', hair: 'cap', hairColor: 0x2d2a28, side: 'south', start: [-29, 6.3] },
  { model: 'neighbor', gait: 'long', top: '#8a4f7d', bottom: '#3c4250', hair: 'crop', accessories: ['backpack'], side: 'south', start: [-12.5, 5.8] },
  { model: 'customer', gait: 'stroll', top: '#e0e0d8', bottom: '#5a3d52', print: 2, hair: 'puff', accessories: ['earrings'], side: 'north', start: [-22, 20.6] },
  { model: 'reader', gait: 'quick', top: '#2f5f6b', bottom: '#4a4038', hair: 'braids', side: 'north', start: [-41, 20.8] },
  { model: 'browser', gait: 'long', top: '#a6763c', bottom: '#33373e', hair: 'cap', hairColor: 0x2b2b2b, accessories: ['backpack'], side: 'north', start: [-56, 20.5] },
  { model: 'neighbor', gait: 'measured', top: '#c43d3d', bottom: '#2c2f36', hair: 'wrap', hairColor: 0x2a1d14, side: 'south', start: [-44, 5.7] },
  { model: 'visitor', gait: 'stroll', top: '#e8c547', bottom: '#3a3f4c', print: 1, hair: 'puff', accessories: ['earrings'], side: 'south', start: [-58, 6.1] },
  { model: 'reader', gait: 'balanced', top: '#4b6b3a', bottom: '#46403a', hair: 'crop', accessories: ['glasses'], side: 'south', start: [-8, 5.5] },
  { model: 'customer', gait: 'quick', top: '#2b4a7c', bottom: '#3b3b3b', hair: 'cap', hairColor: 0x1f1f1f, accessories: ['satchel'], side: 'north', start: [-31, 20.4] },
  { model: 'browser', gait: 'stroll', top: '#d07a9a', bottom: '#40384a', print: 2, hair: 'braids', side: 'north', start: [-48, 20.7] },
  { model: 'neighbor', gait: 'balanced', top: '#6a5acd', bottom: '#2f3640', hair: 'crop', side: 'north', start: [-16, 20.9] },
  { model: 'customer', gait: 'stroll', top: '#b26742', bottom: '#3b4037', hair: 'braids', side: 'east', start: [47.25, 20.5] },
  { model: 'visitor', gait: 'measured', top: '#627873', bottom: '#3d3d44', hair: 'cap', side: 'east', start: [68.5, 20.6] },
  { model: 'reader', gait: 'stroll', top: '#c39560', bottom: '#4d4854', hair: 'wrap', side: 'square', start: [51.2, 57.4] },
  { model: 'neighbor', gait: 'balanced', top: '#5e7151', bottom: '#4e4236', hair: 'crop', side: 'square', start: [67.8, 57.3] },
  { model: 'customer', gait: 'measured', top: '#ae6d55', bottom: '#433c4b', hair: 'puff', side: 'east-south', start: [38.6, 5.7] },
  { model: 'browser', gait: 'balanced', top: '#576e86', bottom: '#364440', hair: 'crop', side: 'east-south', start: [55, 5.4] },
  { model: 'reader', gait: 'stroll', top: '#977c49', bottom: '#393d45', hair: 'wrap', side: 'east-south', start: [69.3, 5.6] },
  { model: 'visitor', gait: 'measured', top: '#5e7064', bottom: '#4b403e', hair: 'cap', side: 'east-south', start: [78.5, 5.5] },
  { model: 'neighbor', gait: 'balanced', top: '#87715b', bottom: '#454752', hair: 'crop', side: 'east-south', start: [26.1, 5.6] },
  { model: 'customer', gait: 'quick', top: '#696387', bottom: '#384444', hair: 'braids', side: 'east', start: [54, 36.8] },
  { model: 'visitor', gait: 'balanced', top: '#926140', bottom: '#49414c', hair: 'cap', side: 'east', start: [79.9, 41.9] },
  { model: 'browser', gait: 'measured', top: '#5a7164', bottom: '#4e403d', hair: 'crop', side: 'east', start: [58.7, 42.4] },
  { model: 'reader', gait: 'stroll', top: '#a56850', bottom: '#3d4743', hair: 'wrap', side: 'square', start: [43.5, 52.1] },
  { model: 'customer', gait: 'balanced', top: '#6d8791', bottom: '#443d45', hair: 'puff', side: 'lantern', start: [58.1, 79.9] },
  { model: 'neighbor', gait: 'measured', top: '#c07d53', bottom: '#49504c', hair: 'crop', side: 'lantern', start: [78.1, 79.7] },
  { model: 'visitor', gait: 'stroll', top: '#5f687b', bottom: '#383d45', hair: 'cap', side: 'lantern', start: [67.4, 87.4] },
  { model: 'reader', gait: 'balanced', top: '#9b7958', bottom: '#43414d', hair: 'braids', side: 'lantern', start: [74.8, 69.3] },
  { model:'visitor', gait:'stroll', top:'#eab25f', bottom:'#3d4a51', hair:'puff', side:'East Exchange', start:[112,43] },
  { model:'neighbor', gait:'balanced', top:'#457764', bottom:'#4a3f43', hair:'cap', side:'Park Exchange', start:[110,133] },
  { model:'reader', gait:'measured', top:'#994a3c', bottom:'#383955', hair:'braids', side:'Gallery Arcade', start:[25,192] },
];

// Pavement stops (shared ids so the route fields are computed once).
const pavement = {
  'East Exchange': [[101,42],[119,44],[112,55],[100,79],[120,79]].map((point,i)=>({id:'exchange-'+i,point})),
  'Park Exchange': [[101,132],[121,135],[113,149],[100,150]].map((point,i)=>({id:'parkside-'+i,point})),
  'Gallery Arcade': [7,17,28,40,46].map((x,i)=>({id:'gallery-walk-'+i,point:[x,191.4]})),
  south: [-61, -55, -48, -42, -35, -27, -20, -13, -8].map((x, i) => ({ id: 'hs-south-' + i, point: [x, 5.55 + (i % 3) * .35] })),
  north: [-61, -54, -47, -40, -33, -26, -19, -14].map((x, i) => ({ id: 'hs-north-' + i, point: [x, 20.45 + (i % 2) * .35] })),
  east: [[40, 20.4], [48, 20.65], [53.9, 29.6], [67, 20.5], [75.6, 23.0], [80.35, 35.2]]
    .map((point, i) => ({ id: 'hs-east-' + i, point })),
  'east-south': [[21.6, 5.45], [32.2, 5.3], [39.8, 5.2], [49.1, 5.4], [62.5, 5.45], [73.6, 5.35], [81.4, 5.25]]
    .map((point, i) => ({ id: 'hs-east-south-' + i, point })),
  lantern: [[53.1, 79.8], [61.5, 79.5], [66.4, 79.9], [69.5, 68.6], [75.4, 74.1], [82.2, 79.7], [70.8, 87.5], [51.3, 92.25]]
    .map((point, i) => ({ id: 'hs-lantern-' + i, point })),
  square: [[46.7, 56.4], [52, 63], [56.9, 56.6], [63.1, 55.7], [67.9, 63.1], [65.2, 43.3]]
    .map((point, i) => ({ id: 'hs-square-' + i, point })),
};
// What people carry out of each kind of shop.
const BAGS = { burger: 'paper', chicken: 'paper', bakery: 'paper', chopbar: 'rubber', grocery: 'rubber', pharmacy: 'rubber', phone: 'rubber', fashion: 'tote', books: 'paper', home: 'tote' };

// The queue forms beside the counter (the front of it stays free for the player) and runs
// away from the counter, one place every 0.8 m.
const counters = businesses.map(s => {
  const nearEntrance = s.kind === 'grocery' && !s.compact;
  const side = s.compact ? Math.min(.72, (s.width - 2.1) / 2) : nearEntrance ? -1.6 : 1.45;
  const point = s.at(s.counter.u + side, s.counter.v + (nearEntrance ? 1.05 : -1.22));
  const face = s.at(s.counter.u + side, s.counter.v);
  const ax = point[0] - face[0], az = point[1] - face[1], length = Math.hypot(ax, az) || 1;
  const places = [0, 1, 2].map(k => ({ id: `hs-shop-${s.id}-${k}`, point: [point[0] + ax / length * .8 * k, point[1] + az / length * .8 * k] }));
  return { shop: s, district: s.district ?? (s.dir > 0 ? 'south' : 'north'), places, face, queue: [] };
});

export async function highStreetCrowd(scene, speech) {
  let seed = 3307;
  const random = () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
  const npcs = await Promise.all(looks.map(async (look, i) => {
    const person = await actor(scene, look.model, 'Idle', { gait: look.gait, gestures: true });
    dressStreetPerson(person, look);
    person.group.position.set(look.start[0], .003, look.start[1]);
    person.group.rotation.y = i % 2 ? Math.PI / 2 : -Math.PI / 2;
    const phone = new Mesh(new BoxGeometry(.067, .017, .102), new MeshStandardMaterial({ color: 0x2c3335, roughness: .6 }));
    person.body.getObjectByName('RightHand').add(phone);
    phone.position.set(.011, .058, .019); phone.visible = false;
    return { look, person, p: person.group.position, vx: 0, vz: 0, grip: handGrip(person), bags: {}, carry: null, carryLeft: 0,
      path: [], index: 0, wait: .7 + (i % 8) * .42, goal: null, counter: null, place: -1, patience: 0, stuck: 0, visits: 0,
      pace: .9 + random()*.29, glanceUntil:0, browsing:null, nodAt:-10, voice: voiceOf(look), phone, hand: arm(person, 'Right'),
      // Everyone speaks a little higher or lower, so two people on one recorded voice still differ.
      pitch: [1, .95, 1.05, .92, 1.08, .97, 1.03][i % 7],
      // On the phone the elbow drops down and forward, as it does holding a handset to the ear.
      ear: arm(person, 'Right', new Vector3(.5, -1, -.35)), head: person.body.getObjectByName('Head'),
      chat: null, call: null, engaged: false, pointing: 0, pointAt: [0, 0], social: 8 + i * 3, nextCall: 5 + i * 4, barked: 0, grumbled: false, lift: 0 };
  }));
  const positions = npcs.map(n => n.p);
  // Names, so you can get to know people.
  const count = { f: 0, m: 0 };
  npcs.forEach((npc, i) => { npc.id = 'shopper-' + i; npc.name = nameFor(npc.voice, count[npc.voice]++); });
  let findRoute = null, isOpen = () => true;

  function route(npc, goal) {
    const path = findRoute([npc.p.x, npc.p.z], goal, true);
    if (path.length < 2) return false;
    npc.path = path; npc.index = 1; npc.stuck = 0;
    return true;
  }

  function leaveQueue(npc) {
    const { counter } = npc;
    const place=counter?.queue.indexOf(npc);
    if(place>=0)counter.queue.splice(place,1);
    npc.counter = null; npc.place = -1;
  }

  function plan(npc) {
    const here = npc.p.x;
    const newDistrict = npc.look.side !== 'south' && npc.look.side !== 'north';
    const choices = counters.filter(c => npc.look.side === c.district && isOpen(c.shop.id)
      && c.queue.length < 3 && c.shop.id !== npc.lastShop);
    if (choices.length && random() < (newDistrict ? .62 : .35)) {
      // Prefer a business near where they are, as people do.
      const distance = ({ places }) => Math.hypot(places[0].point[0] - here, places[0].point[1] - npc.p.z);
      const near = choices.sort((a, b) => distance(a) - distance(b)).slice(0, 3);
      const counter = near[Math.floor(random() * near.length)];
      counter.queue.push(npc);
      npc.counter = counter; npc.place = counter.queue.length - 1; npc.patience = 0;
      npc.goal = { kind: 'shop' };
      if (!route(npc, counter.places[npc.place])) { leaveQueue(npc); npc.goal = null; npc.wait = 2; }
      return;
    }
    const taken = new Set(npcs.map(n => n.goal?.id));
    const stops = pavement[npc.look.side].filter(stop => Math.hypot(stop.point[0] - here, stop.point[1] - npc.p.z) > 4 && !taken.has(stop.id));
    const stop = stops[Math.floor(random() * stops.length)];
    if (!stop) { npc.wait = 2; return; }
    npc.goal = { kind: 'stroll', id: stop.id };
    if (!route(npc, stop)) { npc.goal = null; npc.wait = 2; return; }
    if (!npc.call) startCall(npc);
  }

  // Served: take the bag that goes with the shop (if any) and head back to the pavement.
  function served(npc) {
    const { shop } = npc.counter;
    npc.visits++; npc.lastShop = shop.id;
    const kind = BAGS[shop.kind] ?? null;
    if (kind) {
      if (!npc.bags[kind]) {
        const bag = shoppingBag(kind); bag.shape(0, .82); bag.group.visible = false; scene.add(bag.group);
        npc.bags[kind] = bag;
      }
      npc.carry = kind; npc.carryLeft = 2 + Math.floor(random() * 2);
    }
    leaveQueue(npc);
    npc.goal = null;
  }

  function move(npc, dt) {
    const next = npc.body.move(npc.vx, npc.vz);
    const distance = Math.hypot(next.x - npc.p.x, next.z - npc.p.z);
    npc.p.set(next.x, next.y, next.z);
    return distance / dt;
  }

  function stand(npc, dt) {
    npc.vx = damp(npc.vx, 0, 12, dt); npc.vz = damp(npc.vz, 0, 12, dt);
    return move(npc, dt);
  }

  const faceCounter = (npc, dt) => turnToward(npc.person, npc.counter.face[0] - npc.p.x, npc.counter.face[1] - npc.p.z, dt, 3);

  // --- Talk ---------------------------------------------------------------------------------
  // Only what the player could overhear is worth running.
  let player = null, playerSpeed = 0, lastPlayer = null, lastBark = 0, lastHello = 0, clock = 0;
  const near = (npc, reach) => player && Math.hypot(npc.p.x - player.x, npc.p.z - player.z) < reach;
  const say = (npc, text, cast = 'crowd1') => speech?.say(npc.person, text, { voice: npc.voice, cast, rate: npc.pitch });
  const strolling = npc => !npc.counter && !npc.chat && !npc.call && !npc.engaged && npc.goal?.kind === 'stroll';

  // Two strollers on the same pavement who pass close stop for a few words.
  function startChats() {
    if (npcs.filter(n => n.chat).length >= 4) return;
    for (const a of npcs) {
      if (!strolling(a) || a.social > 0 || !near(a, 18)) continue;
      const b = npcs.find(o => o !== a && strolling(o) && o.social <= 0 && o.look.side === a.look.side
        && Math.hypot(o.p.x - a.p.x, o.p.z - a.p.z) < 2.2);
      if (!b) continue;
      const lines = [...speech.pick(CHATS)];
      if (speech.random() < .6) lines.push(speech.pick(PARTINGS));
      a.chat = { partner: b, lines, step: 0, timer: .4, lead: true, time: 0 };
      b.chat = { partner: a, lead: false, time: 0 };
      return;
    }
  }
  function endChat(npc) {
    for (const n of [npc, npc.chat.partner]) {
      n.chat = null; n.browsing=null; n.social = 40 + speech.random() * 30; n.wait = .3 + speech.random(); n.goal = null;
    }
  }
  function chatting(npc, dt) {
    const { chat } = npc, other = chat.partner.p;
    chat.time += dt;
    turnToward(npc.person, other.x - npc.p.x, other.z - npc.p.z, dt, 3.2);
    if (!chat.lead) return;
    chat.timer -= dt;
    if (chat.timer > 0) return;
    if (chat.step >= chat.lines.length) return endChat(npc);
    const reply = chat.step % 2;
    chat.timer = (say(reply ? chat.partner : npc, chat.lines[chat.step], reply ? 'crowd2' : 'crowd1') ?? 2.5) + .3;
    // The listener acknowledges the end of a sentence.
    (reply ? npc : chat.partner).nodAt=clock+chat.timer-.55;
    chat.step++;
  }

  // Some strolls are spent on the phone: slower, hand to the ear, one side of the conversation.
  function startCall(npc) {
    if (npc.carry || !speech || clock < npc.nextCall || speech.random() > .22 || !near(npc, 22)) return;
    npc.call = { lines: speech.pick(CALLS), step: 0, timer: 1.2 };
  }
  function onCall(npc, dt) {
    const { call } = npc;
    call.timer -= dt;
    if (call.timer > 0) return;
    if (call.step >= call.lines.length) { npc.call = null; npc.nextCall = clock + 40 + speech.random() * 40; return; }
    call.timer = (say(npc, call.lines[call.step++]) ?? 2.5) + 1.4 + speech.random() * 2.2;
  }
  const ear = new Vector3(), gesture = new Vector3(), aim = new Vector3();
  function hands(npc, dt) {
    // Ease the phone up to the ear, and back down after the call.
    npc.lift = damp(npc.lift, npc.call ? 1 : 0, 5, dt);
    npc.phone.visible = npc.lift > .2;
    if (npc.pointing > 0) {
      // Arm out toward the place they're describing.
      npc.pointing -= dt;
      const [x, z] = npc.pointAt;
      npc.head.getWorldPosition(aim);
      const dx = x - aim.x, dz = z - aim.z, d = Math.hypot(dx, dz) || 1;
      aim.set(aim.x + dx / d * .62, aim.y - .12, aim.z + dz / d * .62);
      npc.hand(aim, smoothstep(npc.pointing, 0, .4) * (1 - smoothstep(npc.pointing, 2.6, 3)));
    } else if (npc.lift > .01) {
      const y = npc.person.group.rotation.y, fx = -Math.sin(y), fz = -Math.cos(y);
      npc.head.getWorldPosition(ear);
      // The wrist sits under the ear with the phone running up the cheek.
      ear.x += -fz * .13 + fx * .03; ear.z += fx * .13 + fz * .03; ear.y -= .06;
      npc.ear(ear, smoothstep(npc.lift, 0, 1));
    } else if (npc.chat && speech.talking(npc.person) && !npc.carry) {
      // A little hand movement while making a point.
      npc.person.group.localToWorld(gesture.set(.24, 1.2, -.3));
      npc.hand(gesture, Math.max(0, Math.sin(npc.chat.time * 2.1 + npc.pace * 9)) * .4);
    }
  }

  // Walking into someone gets a word; so, now and then, does walking past them.
  function react(npc) {
    if (!player || clock - npc.barked < 9) return;
    const d = Math.hypot(npc.p.x - player.x, npc.p.z - player.z);
    if (d < .62 && playerSpeed > 1.5 && clock - lastBark > 2.5) {
      npc.barked = lastBark = clock; say(npc, speech.pick(BUMPS));
    } else if (d < 2.3 && playerSpeed > .3 && strolling(npc) && clock - lastHello > 14 && speech.random() < .02) {
      npc.barked = lastHello = clock;
      npc.glanceUntil=clock+1.4;
      if(!npc.carry)npc.person.playEmote('wave');
      say(npc, speech.pick(HELLOS[timeOfDay(speech.hour ?? 12)]));
    }
  }

  // At the front of the queue: the clerk calls them up, they order, the clerk thanks them.
  function order(npc, seconds) {
    if (!speech || !near(npc, 20)) return;
    const { counter } = npc, clerk = speech.staff[counter.shop.id];
    const still = () => npc.counter === counter && npc.place === 0;
    let delay = 0;
    if (clerk && speech.random() < .7) { clerk.next(); delay = 1.6; }
    speech.after(delay, () => still() && say(npc, orderFor(counter.shop, speech.pick)));
    if (clerk) speech.after(Math.max(delay + 2.6, seconds - 1.2), () => still() && clerk.thanks());
  }

  return {
    positions,
    start(physics, routeFinder, openCheck = () => true) {
      findRoute = routeFinder; isOpen = openCheck;
      for (const npc of npcs) npc.body = physics.character(npc.p.x, npc.p.z, .035, .21, true);
    },
    update(dt, visitor, neighbors) {
      if (!findRoute) return;
      const nearby = [visitor, ...positions, ...neighbors];
      clock += dt; player = visitor;
      if (lastPlayer) playerSpeed = damp(playerSpeed, Math.hypot(visitor.x - lastPlayer[0], visitor.z - lastPlayer[1]) / Math.max(dt, 1e-3), 8, dt);
      lastPlayer = [visitor.x, visitor.z];
      if (speech) startChats();
      for (const npc of npcs) {
        let speed = 0;
        npc.social -= dt;
        if (speech && !npc.engaged) react(npc);
        if (npc.engaged) {
          // Talking to you: stand still and face you, or turn to where they're pointing.
          speed = stand(npc, dt);
          const [x, z] = npc.pointing > .8 ? npc.pointAt : [visitor.x, visitor.z];
          turnToward(npc.person, x - npc.p.x, z - npc.p.z, dt, 4);
        } else if (npc.chat) {
          speed = stand(npc, dt);
          chatting(npc, dt);
        } else {
        // The shop shut while they were waiting: give up and go.
        if (npc.counter && !isOpen(npc.counter.shop.id)) { leaveQueue(npc); npc.goal = null; npc.wait = .5; }
        // Someone ahead left: step up one place.
        if (npc.counter && npc.counter.queue.indexOf(npc) !== npc.place) {
          npc.place = npc.counter.queue.indexOf(npc);
          const place = npc.counter.places[npc.place];
          // Already standing in line: a short step forward. Still on the way: re-route.
          if (npc.index >= npc.path.length) { npc.path = [[npc.p.x, npc.p.z], place.point]; npc.index = 1; }
          else route(npc, place);
          npc.wait = 0;
        }
        if (npc.wait > 0) {
          npc.wait -= dt;
          speed = stand(npc, dt);
          if (npc.counter) faceCounter(npc, dt);
          else if(npc.browsing)turnToward(npc.person,npc.browsing[0]-npc.p.x,npc.browsing[1]-npc.p.z,dt,2.6);
          if (npc.wait <= 0) {
            if (npc.counter) served(npc);
            else { npc.browsing=null; npc.goal = null; if (npc.carry && --npc.carryLeft <= 0) npc.carry = null; }
          }
        } else if (!npc.goal) {
          plan(npc);
        } else if (npc.index >= npc.path.length) {
          // In the queue: the person at the front is served; the rest wait, facing the counter,
          // with limited patience.
          speed = stand(npc, dt);
          faceCounter(npc, dt);
          npc.patience += dt;
          if (npc.place === 0) { npc.wait = 4 + random() * 6; npc.grumbled = false; order(npc, npc.wait); }
          else if (npc.patience > 35) { leaveQueue(npc); npc.goal = null; }
          else if (npc.patience > 14 && !npc.grumbled && speech && near(npc, 16)) {
            npc.grumbled = true; if (speech.random() < .5) say(npc, speech.pick(QUEUE));
          }
        } else {
          const [x, z] = npc.path[npc.index];
          const last = npc.index === npc.path.length - 1;
          const distance = Math.hypot(x - npc.p.x, z - npc.p.z);
          if (distance < (last ? .3 : .45)) {
            npc.index++;
            if (last && !npc.counter) {
              npc.wait=.6+random()*2.4;
              // Pause at a nearby open shop window. Keep the pavement route clear.
              if(!npc.call&&random()<.48){
                const distance=c=>Math.hypot(c.face[0]-x,c.face[1]-z);
                const shop=counters.filter(c=>c.district===npc.look.side&&isOpen(c.shop.id)&&distance(c)<12)
                  .sort((a,b)=>distance(a)-distance(b))[0];
                if(shop){npc.browsing=shop.face;npc.wait=2.4+random()*3.5;}
              }
            }
          } else {
            // People in the same queue stand close together, so they don't steer around each other.
            const others = nearby.filter(o => o !== npc.p && !npc.counter?.queue.some(q => q.p === o));
            if (npc.call) onCall(npc, dt);
            walkVelocity(npc, npc.p, x, z, npc.pace * (npc.call ? .72 : npc.carry ? .88 : npc.glanceUntil>clock ? .8 : 1), dt, others, last,
              { person: npc.person, next: npc.path[Math.min(npc.index + 1, npc.path.length - 1)], freedom: .3 });
          }
          speed = move(npc, dt);
          // Give up on a waypoint that someone or something keeps blocking.
          npc.stuck = speed < .12 ? npc.stuck + dt : 0;
          if (npc.stuck > 3.5) { npc.stuck = 0; npc.index++; if (npc.index >= npc.path.length && !npc.counter) npc.wait = 1; }
        }
        }
        const p = npc.p;
        const visible = Math.abs(p.x - visitor.x) < 34 && Math.abs(p.z - visitor.z) < 30;
        npc.person.group.visible = visible;
        if(visible){
          const angle=Math.atan2(p.x-visitor.x,p.z-visitor.z)-npc.person.group.rotation.y;
          const glance=npc.glanceUntil>clock?Math.atan2(Math.sin(angle),Math.cos(angle)):0;
          const nod=Math.sin(Math.PI*MathUtils.clamp((clock-npc.nodAt)/.55,0,1));
          npc.person.animate(dt,speed,Math.abs(glance)<1.7?glance:0,0,nod*.16,Boolean(npc.carry));
          if(speech)hands(npc,dt);
        }
        for (const [kind, bag] of Object.entries(npc.bags)) {
          bag.group.visible = visible && npc.carry === kind;
          if (bag.group.visible) bag.carry(npc.grip(bag.group.position), npc.person.group.rotation.y, dt);
        }
      }
    },
    // Who you could talk to right now (not in a queue, a chat or on the phone).
    people: () => npcs.filter(n => n.person.group.visible && !n.counter && !n.chat && !n.call)
      .map(n => ({ id: n.id, name: n.name, voice: n.voice, person: n.person, p: n.p, pitch: n.pitch })),
    engage(id) {
      const npc = npcs.find(n => n.id === id);
      if (npc) { npc.engaged = true; npc.call = null; }
    },
    release(id) {
      const npc = npcs.find(n => n.id === id);
      if (!npc?.engaged) return;
      npc.engaged = false; npc.pointing = 0; npc.goal = null; npc.wait = .6; npc.social = 25;
    },
    point(id, x, z) {
      const npc = npcs.find(n => n.id === id);
      if (npc) { npc.pointAt = [x, z]; npc.pointing = 3; }
    },
    state: () => npcs.map(n => ({ at: [+n.p.x.toFixed(1), +n.p.z.toFixed(1)], goal: n.counter ? n.counter.shop.id + '#' + n.place : n.goal?.id ?? null,
      waiting: n.wait > 0, visits: n.visits, carry: n.carry, chat: Boolean(n.chat), call: Boolean(n.call), engaged: n.engaged, pointing: +n.pointing.toFixed(1) })),
  };
}
