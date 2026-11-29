// Shoppers on Junction Road's high street. Each one strolls their own pavement, and now and
// then walks into one of the businesses that is open, joins the queue at the counter, gets
// served and comes back out carrying what they bought.
import { MathUtils } from 'three';
import { turnToward, walkVelocity } from './pedestrian-motion.js';
import { businesses } from './high-street.js';
import { handGrip, shoppingBag } from './street-props.js';
import { dressStreetPerson } from './street-wardrobe.js';
import { actor } from './visit-people.js';

const { damp } = MathUtils;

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
];

// Pavement stops (shared ids so the route fields are computed once).
const pavement = {
  south: [-61, -55, -48, -42, -35, -27, -20, -13, -8].map((x, i) => ({ id: 'hs-south-' + i, point: [x, 5.55 + (i % 3) * .35] })),
  north: [-61, -54, -47, -40, -33, -26, -19, -14].map((x, i) => ({ id: 'hs-north-' + i, point: [x, 20.45 + (i % 2) * .35] })),
};
// What people carry out of each kind of shop.
const BAGS = { burger: 'paper', chicken: 'paper', bakery: 'paper', chopbar: 'rubber', grocery: 'rubber', pharmacy: 'rubber', phone: 'rubber', fashion: 'tote' };

// The queue forms beside the counter (the front of it stays free for the player) and runs
// away from the counter, one place every 0.8 m.
const counters = businesses.map(s => {
  const side = s.kind === 'grocery' ? -1.6 : 1.45;
  const point = s.at(s.counter.u + side, s.counter.v + (s.kind === 'grocery' ? 1.05 : -1.05));
  const face = s.at(s.counter.u + side, s.counter.v);
  const ax = point[0] - face[0], az = point[1] - face[1], length = Math.hypot(ax, az) || 1;
  const places = [0, 1, 2].map(k => ({ id: `hs-shop-${s.id}-${k}`, point: [point[0] + ax / length * .8 * k, point[1] + az / length * .8 * k] }));
  return { shop: s, places, face, queue: [] };
});

export async function highStreetCrowd(scene) {
  let seed = 3307;
  const random = () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
  const npcs = await Promise.all(looks.map(async (look, i) => {
    const person = await actor(scene, look.model, 'Idle', { gait: look.gait });
    dressStreetPerson(person, look);
    person.group.position.set(look.start[0], .003, look.start[1]);
    person.group.rotation.y = i % 2 ? Math.PI / 2 : -Math.PI / 2;
    return { look, person, p: person.group.position, vx: 0, vz: 0, grip: handGrip(person), bags: {}, carry: null, carryLeft: 0,
      path: [], index: 0, wait: 1 + i * .5, goal: null, counter: null, place: -1, patience: 0, stuck: 0, visits: 0,
      pace: .92 + (i % 4) * .08 };
  }));
  const positions = npcs.map(n => n.p);
  let findRoute = null, isOpen = () => true;

  function route(npc, goal) {
    const path = findRoute([npc.p.x, npc.p.z], goal, true);
    if (path.length < 2) return false;
    npc.path = path; npc.index = 1; npc.stuck = 0;
    return true;
  }

  function leaveQueue(npc) {
    const { counter } = npc;
    if (counter) counter.queue.splice(counter.queue.indexOf(npc), 1);
    npc.counter = null; npc.place = -1;
  }

  function plan(npc) {
    const here = npc.p.x;
    const choices = counters.filter(c => (c.shop.dir > 0) === (npc.look.side === 'south') && isOpen(c.shop.id)
      && c.queue.length < 3 && c.shop.id !== npc.lastShop);
    if (random() < .35 && choices.length) {
      // Prefer a business near where they are, as people do.
      const near = choices.sort((a, b) => Math.abs(a.places[0].point[0] - here) - Math.abs(b.places[0].point[0] - here)).slice(0, 3);
      const counter = near[Math.floor(random() * near.length)];
      counter.queue.push(npc);
      npc.counter = counter; npc.place = counter.queue.length - 1; npc.patience = 0;
      npc.goal = { kind: 'shop' };
      if (!route(npc, counter.places[npc.place])) { leaveQueue(npc); npc.goal = null; npc.wait = 2; }
      return;
    }
    const taken = new Set(npcs.map(n => n.goal?.id));
    const stops = pavement[npc.look.side].filter(stop => Math.abs(stop.point[0] - here) > 4 && !taken.has(stop.id));
    const stop = stops[Math.floor(random() * stops.length)];
    npc.goal = { kind: 'stroll', id: stop.id };
    if (!route(npc, stop)) { npc.goal = null; npc.wait = 2; }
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

  return {
    positions,
    start(physics, routeFinder, openCheck = () => true) {
      findRoute = routeFinder; isOpen = openCheck;
      for (const npc of npcs) npc.body = physics.character(npc.p.x, npc.p.z, .035, .21, true);
    },
    update(dt, visitor, neighbors) {
      if (!findRoute) return;
      const nearby = [visitor, ...positions, ...neighbors];
      for (const npc of npcs) {
        let speed = 0;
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
          if (npc.wait <= 0) {
            if (npc.counter) served(npc);
            else { npc.goal = null; if (npc.carry && --npc.carryLeft <= 0) npc.carry = null; }
          }
        } else if (!npc.goal) {
          plan(npc);
        } else if (npc.index >= npc.path.length) {
          // In the queue: the person at the front is served; the rest wait, facing the counter,
          // with limited patience.
          speed = stand(npc, dt);
          faceCounter(npc, dt);
          npc.patience += dt;
          if (npc.place === 0) npc.wait = 4 + random() * 6;
          else if (npc.patience > 35) { leaveQueue(npc); npc.goal = null; }
        } else {
          const [x, z] = npc.path[npc.index];
          const last = npc.index === npc.path.length - 1;
          const distance = Math.hypot(x - npc.p.x, z - npc.p.z);
          if (distance < (last ? .3 : .45)) {
            npc.index++;
            if (last && !npc.counter) npc.wait = .6 + random() * 2.4;
          } else {
            // People in the same queue stand close together, so they don't steer around each other.
            const others = nearby.filter(o => o !== npc.p && !npc.counter?.queue.some(q => q.p === o));
            walkVelocity(npc, npc.p, x, z, npc.pace, dt, others, last,
              { person: npc.person, next: npc.path[Math.min(npc.index + 1, npc.path.length - 1)], freedom: .3 });
          }
          speed = move(npc, dt);
          // Give up on a waypoint that someone or something keeps blocking.
          npc.stuck = speed < .12 ? npc.stuck + dt : 0;
          if (npc.stuck > 3.5) { npc.stuck = 0; npc.index++; if (npc.index >= npc.path.length && !npc.counter) npc.wait = 1; }
        }
        const p = npc.p;
        const visible = Math.abs(p.x - visitor.x) < 34 && Math.abs(p.z - visitor.z) < 30;
        npc.person.group.visible = visible;
        if (visible) npc.person.animate(dt, speed, 0, 0, 0, Boolean(npc.carry));
        for (const [kind, bag] of Object.entries(npc.bags)) {
          bag.group.visible = visible && npc.carry === kind;
          if (bag.group.visible) bag.carry(npc.grip(bag.group.position), npc.person.group.rotation.y, dt);
        }
      }
    },
    state: () => npcs.map(n => ({ at: [+n.p.x.toFixed(1), +n.p.z.toFixed(1)], goal: n.counter ? n.counter.shop.id + '#' + n.place : n.goal?.id ?? null,
      waiting: n.wait > 0, visits: n.visits, carry: n.carry })),
  };
}
