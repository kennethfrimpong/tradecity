import { AnimationClip, Group, MathUtils, Quaternion, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { leg } from './character-poses.js';

const styles = {
  quick:    { stride: .74, lift: .72, width: .009, sway: .64, rebound: .74, lean: .105, swing: .59, bias: .10 },
  measured: { stride: .91, lift: .62, width: .029, sway: .76, rebound: .72, lean: -.045, swing: .69, bias: -.15 },
  stroll:   { stride: 1.10, lift: .82, width: .018, sway: 1.58, rebound: .94, lean: -.079, swing: .87, bias: .20 },
  long:     { stride: 1.22, lift: .98, width: .012, sway: 1.16, rebound: 1.07, lean: .045, swing: 1.10, bias: -.06 },
  balanced: { stride: .78, lift: .54, width: .043, sway: .31, rebound: .44, lean: -.025, swing: .37, bias: -.08 },
};

const frames = 48;
const cache = new WeakMap();
const { lerp, smoothstep } = MathUtils;

function makeSampler(clip, body) {
  const bindings = clip.tracks.map(track => {
    const [joint, property] = track.name.split('.');
    return { value: body.getObjectByName(joint)[property], interpolant: track.createInterpolant() };
  });
  return (time) => {
    for (const { value, interpolant } of bindings) value.fromArray(interpolant.evaluate(time));
  };
}

// Bake the different strides on the rig once. Every NPC that shares the rig and
// style uses the same clip, then plays it at the speed of their own footsteps.
export function npcWalk(source, name) {
  let variants = cache.get(source);
  if (!variants) {
    variants = new Map();
    cache.set(source, variants);
  }
  if (variants.has(name)) return variants.get(name);

  const style = styles[name];
  const body = clone(source.scene);
  const walk = source.animations.find(clip => clip.name === 'Walk');
  const idle = source.animations.find(clip => clip.name === 'Idle');
  makeSampler(idle, body)(0);
  const sample = makeSampler(walk, body);
  const hips = body.getObjectByName('Hips');
  const chest = body.getObjectByName('Spine1');
  const head = body.getObjectByName('Head');
  const hipRest = hips.position.clone();
  // The sampled rig faces +Z. Rotate the IK reference in the same direction so
  // both knees aim forward in skeleton space through takeoff and landing.
  const group = new Group();
  group.rotation.y = Math.PI;
  body.rotation.y = -Math.PI;
  group.add(body);
  const feet = ['Left', 'Right'].map((side, index) => {
    const foot = body.getObjectByName(side + 'Foot');
    const upper = body.getObjectByName(side + 'UpLeg');
    const knee = body.getObjectByName(side + 'Leg');
    const arm = body.getObjectByName(side + 'Arm');
    const elbow = body.getObjectByName(side + 'ForeArm');
    return {
      foot, upper, knee, arm, elbow, armRest: arm.quaternion.clone(), elbowRest: elbow.quaternion.clone(),
      sign: index ? -1 : 1, rest: foot.getWorldPosition(new Vector3()),
      goal: new Vector3(), rotation: new Quaternion(), solve: leg({ group, body }, side), depth: [],
    };
  });

  const times = Array.from({ length: frames + 1 }, (_, frame) => walk.duration * frame / frames);
  const rotations = new Map([hips, chest, head, ...feet.flatMap(({ foot, upper, knee, arm, elbow }) =>
    [foot, upper, knee, arm, elbow])].map(joint => [joint, []]));
  const translations = [];
  const turn = new Quaternion();
  for (let frame = 0; frame < times.length; frame++) {
    const phase = (frame % frames) / frames;
    sample(frame === frames ? 0 : times[frame]);
    for (const [index, limb] of feet.entries()) {
      const { foot, goal, rest, sign, rotation } = limb;
      foot.getWorldPosition(goal);
      foot.getWorldQuaternion(rotation);
      const flight = (phase + (index ? .75 : .25)) % 1;
      const aerial = smoothstep(flight, .035, .15) * (1 - smoothstep(flight, .30, .43));
      goal.x += sign * style.width;
      goal.y = lerp(goal.y, rest.y, (1 - style.lift) * aerial);
      goal.z = .012 + (goal.z - .012) * style.stride;
    }

    const rock = Math.sin(phase * Math.PI * 2 + .75);
    const standingHeight = hipRest.y - .032;
    hips.position.x = hipRest.x + (hips.position.x - hipRest.x) * style.sway + rock * .013 * style.sway;
    hips.position.y = lerp(standingHeight, hips.position.y, style.rebound) - Math.max(0, style.stride - 1) * .055;
    hips.rotation.z += rock * .032 * style.sway;
    chest.rotation.z -= rock * .038 * style.sway;
    chest.rotation.y += rock * .031 * style.swing;
    chest.rotation.x += style.lean;
    head.rotation.x -= style.lean * .46;

    for (const { arm, armRest, elbow, elbowRest, sign, foot, goal, rotation, solve, depth } of feet) {
      const swing = style.swing + style.bias * sign;
      arm.quaternion.slerp(armRest, 1 - swing);
      elbow.quaternion.slerp(elbowRest, 1 - swing * .95);
      solve(goal);
      foot.parent.getWorldQuaternion(turn).invert();
      foot.quaternion.copy(rotation).premultiply(turn);
      depth.push(foot.getWorldPosition(goal).z);
    }
    translations.push(...hips.position.toArray());
    for (const [joint, values] of rotations) values.push(...joint.quaternion.toArray());
  }

  const tracks = walk.tracks.filter(track => {
    const [joint, property] = track.name.split('.');
    return track.name !== 'Hips.position' && (property !== 'quaternion' || !rotations.has(body.getObjectByName(joint)));
  }).map(track => track.clone());
  for (const [joint, values] of rotations) tracks.push(new QuaternionKeyframeTrack(joint.name + '.quaternion', times, values));
  tracks.push(new VectorKeyframeTrack('Hips.position', times, translations));
  // Measure the backward sweep over the flat-foot portion of the cycle.
  const metres = ((feet[0].depth[17] - feet[0].depth[31]) + (feet[1].depth[40] - feet[1].depth[6])) / (2 * 14 / frames);
  const right = feet[1];
  const baked = {
    clip: new AnimationClip('Walk', walk.duration, tracks), distance: Math.max(.7, metres),
    holdingArm: right.armRest.slerp(right.arm.quaternion, .12),
    holdingElbow: right.elbowRest.slerp(right.elbow.quaternion, .16),
  };
  variants.set(name, baked);
  body.traverse(node => { if (node.isSkinnedMesh) node.skeleton.dispose(); });
  return baked;
}
