import * as THREE from 'three';
import { arm } from './character-poses.js';
import { gazeAt, turnToward, walkVelocity } from './pedestrian-motion.js';
import { dressStreetPerson } from './street-wardrobe.js';
import { actor } from './visit-people.js';

export const zebra = { x: .4, halfWidth: 1.125, firstStripe: 8.7, lastStripe: 18.8, spacing: 1.17 };
const roadwayHalfWidth = zebra.halfWidth + .35;
export const stopLineOffset = roadwayHalfWidth + .62;
const braking = 2.8;

export function distanceToStopLine(vehicle) {
  return (zebra.x - vehicle.x) * vehicle.dir - vehicle.length / 2 - stopLineOffset;
}

export function approachSpeed(vehicle, requested) {
  if (!requested) return Infinity;
  const gap = distanceToStopLine(vehicle);
  const stoppingDistance = vehicle.speed ** 2 / (2 * braking);
  // A driver already too close to stop finishes passing before anyone steps off.
  if (gap < -.06 || (!vehicle.yielding && gap < stoppingDistance - .05)) return Infinity;
  return Math.sqrt(2 * braking * Math.max(0, gap));
}

function safeToCross(traffic) {
  return traffic.every(vehicle => {
    const centre = (zebra.x - vehicle.x) * vehicle.dir;
    const rear = centre + vehicle.length / 2;
    if (rear < -roadwayHalfWidth) return true;
    const gap = distanceToStopLine(vehicle);
    return gap >= -.025 && (vehicle.yielding || gap >= vehicle.speed ** 2 / (2 * braking));
  });
}

const waitAtKerb = (x, z) => ({ x, z, action: 'looking' });
const acrossRoad = (x, z) => ({ x, z, action: 'crossing' });
const stop = (x, z, action) => ({ x, z, action });

const locals = [
  {
    name: 'Efua', model: 'reader', gait: 'stroll', pace: 1.03, start: [-3.65, 20.78], style: { top: '#d19044', bottom: '#493c53', print: 2, hair: 'puff' },
    route: [stop(-.34, 20.37), waitAtKerb(-.34, 19.53), acrossRoad(-.25, 7.40), stop(2.2, 6.68),
      stop(6.51, 6.46), stop(6.72, 5.63, 'fanmilk'), stop(6.01, 6.63), stop(2.04, 6.83),
      waitAtKerb(-.22, 7.45), acrossRoad(-.32, 19.59), stop(-.76, 20.33), stop(-3.65, 20.78, 'resting')],
  },
  {
    name: 'Mensah', model: 'visitor', gait: 'quick', pace: 1.17, start: [3.45, 6.85], style: { top: '#985052', bottom: '#484b4b', hair: 'cap', hairColor: 0xc1a37c },
    route: [waitAtKerb(.92, 7.47), acrossRoad(.96, 19.56), stop(.61, 21.08), stop(.80, 24.15, 'resting'),
      stop(.87, 21.01), waitAtKerb(.97, 19.55), acrossRoad(.93, 7.45), stop(-2.05, 6.74),
      stop(-6.31, 6.38), stop(-7.72, 5.49, 'momo'), stop(-6.44, 6.48), stop(3.45, 6.85, 'resting')],
  },
];

const { damp, smoothstep } = THREE.MathUtils;
const fanIceRest = new THREE.Vector3(7.24, 1.197, 5.49);
const momoWindow = new THREE.Vector3(-7.42, 1.16, 4.64);

function fanIce(scene) {
  const group = new THREE.Group();
  const colour = color => new THREE.MeshStandardMaterial({ color, roughness: .61 });
  const wrapper = new THREE.Mesh(new THREE.BoxGeometry(.086, .029, .149), colour(0x2a83b7));
  const label = new THREE.Mesh(new THREE.BoxGeometry(.087, .0295, .047), colour(0xece6ce));
  label.position.z = .04;
  group.add(wrapper, label);
  group.position.copy(fanIceRest);
  group.rotation.y = .18;
  scene.add(group);
  return group;
}

export async function streetCrossing(scene) {
  const people = await Promise.all(locals.map(async (spec, index) => {
    const person = await actor(scene, spec.model, 'Idle', { gait: spec.gait });
    dressStreetPerson(person, spec.style);
    person.group.position.set(spec.start[0], 0, spec.start[1]);
    person.group.rotation.y = index ? -1.65 : 1.69;
    person.group.scale.setScalar(index ? 1.02 : .97);
    return { person, spec, index: 0, activity: 'walking', elapsed: 0, crossings: 0, visits: 0,
      delay: index ? 4.35 : .8, strideOffset: .82 + index * 2.32, hand: arm(person, 'Right') };
  }));
  const [efua, mensah] = people;
  const positions = people.map(npc => npc.person.group.position);
  const packet = fanIce(scene);
  const phone = new THREE.Mesh(new THREE.BoxGeometry(.061, .013, .106), new THREE.MeshStandardMaterial({ color: 0x292b30, roughness: .63 }));
  mensah.person.body.getObjectByName('RightHand').add(phone);
  phone.position.set(.001, .061, .015);
  phone.visible = false;
  const hand = efua.person.body.getObjectByName('RightHand');
  const target = new THREE.Vector3(), grip = new THREE.Vector3();
  let carrying = false;

  function settle(npc, dt) {
    npc.vx = damp(npc.vx ?? 0, 0, 22, dt);
    npc.vz = damp(npc.vz ?? 0, 0, 22, dt);
    return move(npc, dt);
  }

  function move(npc, dt) {
    const p = npc.person.group.position;
    const result = npc.body.move(npc.vx, npc.vz);
    const speed = Math.hypot(result.x - p.x, result.z - p.z) / dt;
    p.set(result.x, result.y, result.z);
    return speed;
  }

  function advance(npc) {
    npc.index = (npc.index + 1) % npc.spec.route.length;
    npc.activity = npc.spec.route[npc.index].action === 'crossing' ? 'crossing' : 'walking';
    npc.elapsed = 0;
  }

  function update(dt, visitor, traffic, nearby) {
    const neighbors = [visitor, ...positions, ...nearby];
    for (const npc of people) {
      const { person, spec } = npc, p = person.group.position;
      const waypoint = spec.route[npc.index];
      npc.elapsed += dt;
      if (npc.delay > 0) {
        npc.delay -= dt;
        person.animate(dt, settle(npc, dt));
      } else if (npc.activity === 'looking') {
        const next = spec.route[npc.index + 1];
        turnToward(person, 0, next.z - p.z, dt, 4);
        const glance = Math.sin(Math.min(npc.elapsed, 1.31) * 4.8) * .86 + Math.sin(npc.elapsed * 2.1) * .23;
        person.animate(dt, settle(npc, dt), glance);
        if (npc.elapsed > 1.25 && safeToCross(traffic)) advance(npc);
      } else if (npc.activity === 'fanmilk' || npc.activity === 'momo') {
        const buysSnack = npc.activity === 'fanmilk';
        const counter = buysSnack ? fanIceRest : momoWindow;
        turnToward(person, counter.x - p.x, counter.z - p.z, dt, 3.5);
        person.animate(dt, settle(npc, dt), 0, 0, buysSnack ? .14 : .29);
        const elapsed = npc.elapsed;
        const reach = smoothstep(elapsed, .65, 1.43) * (1 - smoothstep(elapsed, 2.05, 3.24));
        if (buysSnack) {
          target.set(fanIceRest.x, fanIceRest.y + .035, fanIceRest.z + .025);
          npc.hand(target, reach);
          if (elapsed >= 1.52) carrying = true;
          if (carrying) {
            hand.localToWorld(grip.set(.007, .071, .022));
            packet.position.copy(fanIceRest).lerp(grip, smoothstep(elapsed, 1.50, 1.85));
            packet.rotation.y = person.group.rotation.y + .7;
          }
        } else {
          phone.visible = elapsed > .46;
          person.group.localToWorld(target.set(.17, 1.23, -.40));
          npc.hand(target, reach);
        }
        if (elapsed > 3.85) {
          phone.visible = false;
          npc.visits++;
          advance(npc);
        }
      } else if (npc.activity === 'resting') {
        person.animate(dt, settle(npc, dt), gazeAt(person, visitor));
        if (npc === efua && carrying && npc.elapsed > 2.6) {
          carrying = false;
          packet.position.copy(fanIceRest);
          packet.rotation.y = .18;
        }
        if (npc.elapsed > (npc === efua ? 7.2 : 4.3)) advance(npc);
      } else {
        const crossing = npc.activity === 'crossing';
        const stopDistance = waypoint.action === 'looking' ? .26 : .23;
        if (Math.hypot(waypoint.x - p.x, waypoint.z - p.z) < (waypoint.action && !crossing ? stopDistance : .33)) {
          if (crossing) npc.crossings++;
          if (waypoint.action && !crossing) {
            npc.activity = waypoint.action;
            npc.elapsed = 0;
          } else advance(npc);
          person.animate(dt, settle(npc, dt));
        } else {
          const next=spec.route[(npc.index+1)%spec.route.length];
          walkVelocity(npc,p,waypoint.x,waypoint.z,spec.pace*(crossing?1.20:1),dt,neighbors,Boolean(waypoint.action),
            {person,freedom:crossing?.03:.52,next:crossing?null:[next.x,next.z]});
          if (crossing) {
            // Keep the route inside the area drivers leave clear, even during a sidestep.
            npc.vx = THREE.MathUtils.clamp(npc.vx, (-.92 - p.x) * 4, (1.70 - p.x) * 4);
          }
          person.animate(dt, move(npc, dt), crossing ? 0 : gazeAt(person, visitor) * .65, 0, 0, npc === efua && carrying);
        }
      }
    }
    if (carrying && efua.activity !== 'fanmilk') {
      hand.localToWorld(packet.position.set(.007, .071, .022));
      packet.rotation.y = efua.person.group.rotation.y + .7;
    }
  }

  return {
    positions,
    start(physics) {
      for (const npc of people) {
        const p = npc.person.group.position;
        npc.body = physics.character(p.x, p.z, .035, .22, true);
      }
    },
    update,
    requested: () => people.some(npc => npc.activity === 'looking' || npc.activity === 'crossing'),
    vendorGuest: id => people.find(npc => npc.activity === id),
    state: () => people.map(npc => ({ name: npc.spec.name, activity: npc.activity, crossings: npc.crossings,
      stops: npc.visits, gait: npc.person.gaitState(), position: npc.person.group.position.toArray().map(n => +n.toFixed(2)) })),
  };
}
