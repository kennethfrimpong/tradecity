// Talk for people outside Junction Road's own crowd (Palm Court, the mall, the Garden Exchange):
// any walker can be stopped for a conversation, points the way, and reacts when you bump into
// them or pass by. Each people module keeps its own routine and asks `hold()` first each frame.
import { MathUtils, Vector3 } from 'three';
import { BUMPS, HELLOS, timeOfDay } from './chatter.js';
import { turnToward } from './pedestrian-motion.js';

const { smoothstep } = MathUtils;
// Wraps, braids, puffs and earrings read as women's looks; the voice follows.
export const voiceOf = look => ['wrap', 'braids', 'puff'].includes(look.hair) || look.accessories?.includes('earrings') ? 'f' : 'm';
export const PITCHES = [1, .95, 1.05, .92, 1.08, .97, 1.03];

// One walker you can talk to. `hand` is the right arm's IK (character-poses `arm`).
export function talker(person, hand) {
  const head = person.body.getObjectByName('Head'), aim = new Vector3();
  const state = { engaged: false, pointing: 0, at: [0, 0] };
  return {
    state,
    engage() { state.engaged = true; },
    release() { state.engaged = false; state.pointing = 0; },
    point(x, z) { state.at = [x, z]; state.pointing = 3; },
    // While engaged: stand, face the visitor (or the place being pointed at) and point.
    // Returns true when it took the frame, so the module skips its own routine.
    hold(dt, visitor) {
      if (!state.engaged) return false;
      const p = person.group.position;
      const [x, z] = state.pointing > .8 ? state.at : [visitor.x, visitor.z];
      turnToward(person, x - p.x, z - p.z, dt, 4);
      person.animate(dt, 0);
      if (state.pointing > 0) {
        state.pointing -= dt;
        head.getWorldPosition(aim);
        const dx = state.at[0] - aim.x, dz = state.at[1] - aim.z, d = Math.hypot(dx, dz) || 1;
        aim.set(aim.x + dx / d * .62, aim.y - .12, aim.z + dz / d * .62);
        hand(aim, smoothstep(state.pointing, 0, .4) * (1 - smoothstep(state.pointing, 2.6, 3)));
      }
      return true;
    },
  };
}

// Walking into someone gets a word; so, now and then, does walking past them.
// people: [{ person, p, voice, pitch, busy }]
export function crowdReactions(speech) {
  let clock = 0, lastBark = -9, lastHello = -9, speed = 0, last = null;
  const barked = new Map();
  return (dt, visitor, people) => {
    clock += dt;
    if (last) speed = MathUtils.damp(speed, Math.hypot(visitor.x - last[0], visitor.z - last[1]) / Math.max(dt, 1e-3), 8, dt);
    last = [visitor.x, visitor.z];
    for (const npc of people) {
      if (npc.busy || !npc.person.group.visible || clock - (barked.get(npc) ?? -99) < 9) continue;
      if (Math.abs((npc.p.y ?? 0) - (visitor.y ?? 0)) > 1.5) continue;
      const d = Math.hypot(npc.p.x - visitor.x, npc.p.z - visitor.z);
      const say = text => { barked.set(npc, clock); speech.say(npc.person, text, { voice: npc.voice, rate: npc.pitch }); };
      if (d < .62 && speed > 1.5 && clock - lastBark > 2.5) { lastBark = clock; say(speech.pick(BUMPS)); }
      else if (d < 2.3 && speed > .3 && clock - lastHello > 14 && speech.random() < .02) { lastHello = clock; say(speech.pick(HELLOS[timeOfDay(speech.hour ?? 12)])); }
    }
  };
}
