// Shoppers on Junction Road's high street. Each one strolls their own pavement, and now and
// then walks into one of the businesses, waits at the counter, and comes back out.
import { MathUtils } from 'three';
import { turnToward, walkVelocity } from './pedestrian-motion.js';
import { businesses } from './high-street.js';
import { handGrip, shoppingBag } from './street-props.js';
import { dressStreetPerson } from './street-wardrobe.js';
import { actor } from './visit-people.js';

const { damp } = MathUtils;

const looks = [
  { model: 'reader', gait: 'stroll', top: '#b4573f', bottom: '#3f4a3c', hair: 'wrap', hairColor: 0x3b2a20, accessories: ['earrings'], side: 'south', start: [-20, 5.6], shopping: 'paper' },
  { model: 'browser', gait: 'measured', top: '#3f6c8a', bottom: '#45403b', hair: 'crop', accessories: ['glasses'], side: 'south', start: [-37, 5.9] },
  { model: 'customer', gait: 'quick', top: '#d9a441', bottom: '#2f3640', print: 1, hair: 'braids', accessories: ['satchel'], side: 'south', start: [-52, 5.4] },
  { model: 'visitor', gait: 'balanced', top: '#5a7d4f', bottom: '#2f3138', hair: 'cap', hairColor: 0x2d2a28, side: 'south', start: [-29, 6.3], shopping: 'tote' },
  { model: 'neighbor', gait: 'long', top: '#8a4f7d', bottom: '#3c4250', hair: 'crop', accessories: ['backpack'], side: 'south', start: [-12.5, 5.8] },
  { model: 'customer', gait: 'stroll', top: '#e0e0d8', bottom: '#5a3d52', print: 2, hair: 'puff', accessories: ['earrings'], side: 'north', start: [-22, 20.6], shopping: 'rubber' },
  { model: 'reader', gait: 'quick', top: '#2f5f6b', bottom: '#4a4038', hair: 'braids', side: 'north', start: [-41, 20.8] },
  { model: 'browser', gait: 'long', top: '#a6763c', bottom: '#33373e', hair: 'cap', hairColor: 0x2b2b2b, accessories: ['backpack'], side: 'north', start: [-56, 20.5] },
];

// Pavement stops (shared ids so the route fields are computed once).
const pavement = {
  south: [-61, -55, -48, -42, -35, -27, -20, -13, -8].map((x, i) => ({ id: 'hs-south-' + i, point: [x, 5.55 + (i % 3) * .35] })),
  north: [-61, -54, -47, -40, -33, -26, -19, -14].map((x, i) => ({ id: 'hs-north-' + i, point: [x, 20.45 + (i % 2) * .35] })),
};
// Where a shopper waits inside: to one side of the counter, leaving the front of it for the player.
const counters = businesses.map(s => {
  const side = s.kind === 'grocery' ? -1.6 : 1.45;
  return { shop: s, id: 'hs-shop-' + s.id, point: s.at(s.counter.u + side, s.counter.v + (s.kind === 'grocery' ? 1.05 : -1.05)), face: s.at(s.counter.u + side, s.counter.v) };
});

export async function highStreetCrowd(scene) {
  let seed = 3307;
  const random = () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
  const npcs = await Promise.all(looks.map(async (look, i) => {
    const person = await actor(scene, look.model, 'Idle', { gait: look.gait });
    dressStreetPerson(person, look);
    person.group.position.set(look.start[0], .003, look.start[1]);
    person.group.rotation.y = look.side === 'south' ? (i % 2 ? Math.PI / 2 : -Math.PI / 2) : (i % 2 ? -Math.PI / 2 : Math.PI / 2);
    person.body.traverse(node => { if (node.isMesh) node.castShadow = false; });
    const bag = look.shopping ? shoppingBag(look.shopping) : null;
    if (bag) { bag.shape(0, .82); bag.group.visible = false; scene.add(bag.group); }
    return { look, person, p: person.group.position, vx: 0, vz: 0, bag, grip: bag ? handGrip(person) : null,
      path: [], index: 0, wait: 1 + i * .7, goal: null, stuck: 0, last: [look.start[0], look.start[1]], visits: 0,
      pace: .92 + (i % 4) * .08 };
  }));
  const positions = npcs.map(n => n.p);
  let findRoute = null;

  function plan(npc) {
    const here = [npc.p.x, npc.p.z];
    const taken = new Set(npcs.map(n => n.goal?.id));
    const sideShops = counters.filter(c => (c.shop.dir > 0) === (npc.look.side === 'south') && !taken.has(c.id) && c.id !== npc.lastShop);
    let goal;
    if (random() < .42 && sideShops.length) {
      // Prefer a business near where they are, as people do.
      const near = sideShops.slice().sort((a, b) => Math.abs(a.point[0] - here[0]) - Math.abs(b.point[0] - here[0])).slice(0, 3);
      goal = { ...near[Math.floor(random() * near.length)], kind: 'shop' };
    } else {
      const stops = pavement[npc.look.side].filter(stop => Math.abs(stop.point[0] - here[0]) > 4 && !taken.has(stop.id));
      goal = { ...stops[Math.floor(random() * stops.length)], kind: 'stroll' };
    }
    const path = findRoute(here, goal, true);
    if (path.length < 2) { npc.wait = 2; return; }
    npc.goal = goal; npc.path = path; npc.index = 1; npc.stuck = 0;
  }

  function move(npc, dt) {
    const next = npc.body.move(npc.vx, npc.vz);
    const distance = Math.hypot(next.x - npc.p.x, next.z - npc.p.z);
    npc.p.set(next.x, next.y, next.z);
    return distance / dt;
  }

  return {
    positions,
    start(physics, route) {
      findRoute = route;
      for (const npc of npcs) npc.body = physics.character(npc.p.x, npc.p.z, .035, .21, true);
    },
    update(dt, visitor, neighbors) {
      if (!findRoute) return;
      const nearby = [visitor, ...positions, ...neighbors];
      for (const npc of npcs) {
        const others = nearby.filter(p => p !== npc.p);
        let speed = 0;
        if (npc.wait > 0) {
          npc.wait -= dt;
          npc.vx = damp(npc.vx, 0, 12, dt); npc.vz = damp(npc.vz, 0, 12, dt);
          speed = move(npc, dt);
          if (npc.goal?.kind === 'shop') turnToward(npc.person, npc.goal.face[0] - npc.p.x, npc.goal.face[1] - npc.p.z, dt, 3);
          if (npc.wait <= 0) {
            if (npc.goal?.kind === 'shop') { npc.visits++; npc.lastShop = npc.goal.id; if (npc.bag) npc.carrying = true; }
            npc.goal = null; plan(npc);
          }
        } else if (!npc.goal) {
          plan(npc);
        } else {
          const [x, z] = npc.path[npc.index];
          const last = npc.index === npc.path.length - 1;
          const distance = Math.hypot(x - npc.p.x, z - npc.p.z);
          if (distance < (last ? .32 : .45)) {
            if (last) { npc.wait = npc.goal.kind === 'shop' ? 5 + random() * 6 : .6 + random() * 2.4; }
            else npc.index++;
          } else {
            walkVelocity(npc, npc.p, x, z, npc.pace, dt, others, last,
              { person: npc.person, next: npc.path[Math.min(npc.index + 1, npc.path.length - 1)], freedom: .3 });
          }
          speed = move(npc, dt);
          // Give up on a waypoint that someone or something keeps blocking.
          npc.stuck = speed < .12 ? npc.stuck + dt : 0;
          if (npc.stuck > 3.5) { npc.stuck = 0; if (last) npc.wait = 1; else npc.index++; }
        }
        const p = npc.p;
        const visible = Math.abs(p.x - visitor.x) < 34 && Math.abs(p.z - visitor.z) < 30;
        npc.person.group.visible = visible;
        if (visible) npc.person.animate(dt, speed, 0, 0, 0, Boolean(npc.carrying));
        if (npc.bag) {
          npc.bag.group.visible = visible && Boolean(npc.carrying);
          if (npc.bag.group.visible) npc.bag.carry(npc.grip(npc.bag.group.position), npc.person.group.rotation.y, dt);
        }
      }
    },
    state: () => npcs.map(n => ({ at: [+n.p.x.toFixed(1), +n.p.z.toFixed(1)], goal: n.goal?.id ?? null, waiting: n.wait > 0, visits: n.visits })),
  };
}
