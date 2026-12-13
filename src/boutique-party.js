import { MathUtils } from 'three';
import { boutiquePerson, boutiquePet } from './boutique-models.js';
import { gazeAt, turnToward } from './pedestrian-motion.js';
import { floorNumber, insideMall } from './mall-layout.js';

const { clamp, damp, smoothstep } = MathUtils;
const separation = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const offset = (point, forward, side) => ({
  x: point.x + point.fx * forward - point.fz * side,
  y: point.y,
  z: point.z + point.fz * forward + point.fx * side,
});
const petSizes = {
  'clementine-tabby': [.17,.49],
  'biscuit-pug': [.19,.47],
  'pip-capuchin': [.19,.57],
  'koko-beagle': [.18, .47],
  'miso-calico': [.14, .34],
  'lop-eared-rabbit': [.12, .27],
  'red-squirrel': [.10, .24],
  'guinea-pig': [.11, .22],
};

export function createBoutiqueParty(scene, physics, player, findRoute) {
  let members = [], revision = 0;
  let trail = [];
  let head = rememberFacing();
  let speed = 0, direction = { fx: head.fx, fz: head.fz }, straightFor = 0;
  let level = currentFloor();

  function rememberFacing() {
    return { x: player.x, y: player.y, z: player.z, fx: Math.sin(player.facing), fz: -Math.cos(player.facing) };
  }

  function currentFloor() {
    return insideMall(player.x, player.z) ? floorNumber(player.y) : 0;
  }

  function discard(party) {
    for (const { actor, capsule } of party) {
      actor.dispose();
      capsule?.dispose();
    }
  }

  function resetTrail() {
    head = rememberFacing();
    trail = [head];
    speed = straightFor = 0;
    direction = { fx: head.fx, fz: head.fz };
  }
  resetTrail();

  async function set({ pet, escort } = {}) {
    const version = ++revision;
    const choices = [];
    if (petSizes[pet]) choices.push({ id: pet, pet: true, lag: 1.30, side: .79 });
    if (escort === 'street-assistant') choices.push({ id: escort, lag: 1.18, side: -.80 });
    if (escort === 'venue-bouncer' || escort === 'vip-detail') choices.push({ id: escort, lag: .56, side: -.88, leads: true });
    if (escort === 'vip-detail') choices.push({ id: 'vip-trailing', lag: 2.25, side: -.39 });
    const results = await Promise.allSettled(choices.map(async choice => {
      const actor = await (choice.pet ? boutiquePet(scene, choice.id) : boutiquePerson(scene, choice.id, undefined, undefined, true));
      actor.group.visible = false;
      const [radius, height] = petSizes[choice.id] ?? [.23, 1.68];
      return { ...choice, actor, radius, height, vx: 0, vz: 0, pace: 0, ahead: 0, retry: 0, stalled: 0, route: [] };
    }));
    const next = results.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
    if (version !== revision) {
      discard(next);
      return;
    }
    discard(members);
    members = next;
    resetTrail();
    level = currentFloor();
    for (const member of members) place(member);
  }

  function place(member) {
    const { actor, radius, height, lag, side } = member;
    member.retry = .45;
    for (const [fore, lateral] of [[-lag, side], [-lag-.25, 0], [-.90, side], [-.90, -side], [.88, side], [.88, -side]]) {
      const candidate = offset(head, fore, lateral);
      if (members.some(other => other !== member && other.actor.group.visible &&
        Math.abs(other.actor.group.position.y - candidate.y) < 1 &&
        separation(other.actor.group.position, candidate) < .65)) continue;
      const spot = physics.followerSpawn(candidate, radius, height);
      if (!spot || !physics.clearFollowerPath(head, spot, radius, height)) continue;
      if (member.capsule) member.capsule.place(spot.x, spot.y, spot.z);
      else member.capsule = physics.character(spot.x, spot.z, spot.y + .025, radius, true, { height, follower: true });
      actor.group.position.set(spot.x, spot.y, spot.z);
      actor.group.rotation.y = Math.atan2(head.fx * actor.direction, head.fz * actor.direction);
      actor.group.visible = true;
      member.vx = member.vz = member.pace = member.ahead = 0;
      member.stalled = 0;
      member.route = [];
      return;
    }
    actor.group.visible = false;
  }

  function sampleTrail(lag) {
    let point = head;
    for (let i = trail.length - 1; i >= 0; i--) {
      const earlier = trail[i], length = separation(point, earlier);
      if (length >= lag && length > 0) {
        const t = lag / length;
        return { x: MathUtils.lerp(point.x, earlier.x, t), y: MathUtils.lerp(point.y, earlier.y, t),
          z: MathUtils.lerp(point.z, earlier.z, t), fx: (point.x - earlier.x) / length, fz: (point.z - earlier.z) / length };
      }
      lag -= length;
      point = earlier;
    }
    return { ...offset(point, -lag, 0), fx: point.fx, fz: point.fz };
  }

  function destination(member, from, dt) {
    const { radius, height, lag, side } = member;
    const clear = (a, b) => physics.clearFollowerPath(a, b, radius, height);
    if (member.leads) {
      const leadPoint = offset({ ...head, ...direction }, 1.26, side);
      const canLead = straightFor > .65 && speed > .85 && clear(head, leadPoint) && clear(from, leadPoint);
      member.ahead = damp(member.ahead, canLead ? 1 : 0, canLead ? 1.7 : 4.4, dt);
    }
    const pivot = member.ahead > .02 ? sampleTrail(lag * (1 - member.ahead)) : sampleTrail(lag);
    const outside = offset(pivot, 1.26 * member.ahead, side);
    if (member.stalled > .36 && member.retry <= 0) {
      // The offset can put a follower on the far side of a bench while the
      // player walks past it. Use the same routes as street pedestrians.
      const path = findRoute([from.x,from.z], { point: [pivot.x,pivot.z] }, true, level);
      member.route = path.slice(1).map(([x,z]) => ({ x, y:from.y, z }));
      member.retry = .60;
    }
    while (member.route.length && separation(from, member.route[0]) < .40) member.route.shift();
    if (member.route.length && clear(from, member.route[0])) return member.route[0];
    if (clear(pivot, outside) && clear(from, outside)) return outside;
    if (clear(from, pivot)) return pivot;
    // A follower that cannot take the direct line uses the most recent
    // reachable part of the footpath. This also keeps them outside corners.
    for (let i = trail.length - 1; i >= 0; i--) {
      const point = trail[i];
      if (separation(head, point) < lag || separation(from, point) < .25) continue;
      if (clear(from, point)) return point;
    }
    return from;
  }

  function stepMember(member, dt) {
    const { actor, capsule } = member;
    if (!actor.group.visible) {
      member.retry -= dt;
      if (member.retry <= 0) place(member);
      return;
    }
    const from = actor.group.position;
    member.retry -= dt;
    const target = destination(member, from, dt);
    const dx = target.x - from.x, dz = target.z - from.z, distance = Math.hypot(dx, dz);
    let ux = distance ? dx / distance : 0, uz = distance ? dz / distance : 0;
    const slack = member.pet ? .16 : .25;
    let wanted = clamp((distance - slack) * 2.15, 0, member.pet ? 4.15 : 3.65);
    // Use shoulder and personal-space clearance for other followers as well
    // as the player. Bias the detour toward the follower's own side.
    for (const other of [head, ...members.filter(m => m !== member && m.actor.group.visible).map(m => m.actor.group.position)]) {
      if (Math.abs(other.y - from.y) > .65) continue;
      const ox = other.x - from.x, oz = other.z - from.z;
      const forward = ox * ux + oz * uz, lateral = ox * -uz + oz * ux;
      if (forward <= 0 || forward > 1.22 || Math.abs(lateral) > .65) continue;
      const avoidance = Math.sign(Math.abs(lateral) > .12 ? -lateral : member.side) *
        (1 - smoothstep(Math.abs(lateral), .13, .65)) * (1 - smoothstep(forward, .30, 1.22));
      [ux, uz] = [ux - uz * avoidance, uz + ux * avoidance];
      if (Math.hypot(ox, oz) < .66) wanted *= .42;
    }
    const length = Math.hypot(ux, uz) || 1;
    ux /= length;
    uz /= length;
    const aim = Math.atan2(ux * actor.direction, uz * actor.direction);
    const facing = actor.group.rotation.y;
    const angle = Math.atan2(Math.sin(aim - facing), Math.cos(aim - facing));
    if (wanted > .08) {
      if (member.pet) actor.group.rotation.y += clamp(angle * 7.5, -5.5, 5.5) * dt;
      else turnToward(actor, ux, uz, dt, 4.9, member.pace > .35);
      wanted *= 1 - .86 * smoothstep(Math.abs(angle), .46, 2.0);
    }
    const response = wanted > member.pace ? 4.9 : 8.2;
    member.vx = damp(member.vx, ux * wanted, response, dt);
    member.vz = damp(member.vz, uz * wanted, response, dt);
    const next = capsule.move(member.vx, member.vz);
    member.pace = separation(from, next) / dt;
    const behind = separation(head, next) > member.lag + .70;
    member.stalled = behind && member.pace < .23 ? member.stalled + dt : 0;
    from.set(next.x, next.y, next.z);
    actor.animate(dt, member.pace, member.pet ? false : gazeAt(actor, player) * (1 - smoothstep(member.pace, .15, 1.65)));
  }

  function tick(dt) {
    if (!members.length) return;
    const distance = separation(player, head);
    const floor = currentFloor();
    // Explicit relocation and lift arrival start a new trail and use ground
    // and wall clearance for the new formation.
    if (distance > 3 || (floor !== level && Math.abs(player.y - head.y) > .55) || Math.abs(player.y - head.y) > 1.35) {
      resetTrail();
      for (const member of members) member.actor.group.visible = false;
      for (const member of members) place(member);
    } else {
      speed = damp(speed, distance / dt, 7, dt);
      if (distance > .0035) {
        const fx = (player.x - head.x) / distance, fz = (player.z - head.z) / distance;
        straightFor = fx * direction.fx + fz * direction.fz > .91 ? straightFor + dt : 0;
        const x = damp(direction.fx, fx, 7, dt), z = damp(direction.fz, fz, 7, dt);
        const length = Math.hypot(x,z) || 1;
        direction = { fx:x/length, fz:z/length };
        head = { x: player.x, y: player.y, z: player.z, fx, fz };
        if (separation(head, trail.at(-1)) > .24) {
          trail.push(head);
          if (trail.length > 56) trail.shift();
        }
      }
    }
    level = floor;
    for (const member of members) stepMember(member, dt);
  }

  return { set, tick, leaders: () => members.filter(m => m.ahead > .72 && m.actor.group.visible && m.pace > .45)
    .map(m => m.actor.group.position) };
}
