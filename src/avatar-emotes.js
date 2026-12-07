import * as THREE from 'three';
import { arm } from './character-poses.js';

const { smoothstep } = THREE.MathUtils;
const durations = { wave:1.85, laugh:1.65, clap:1.5, heart:1.9, dance:2.55, thumbs:1.65, call:.95 };

export function createAvatarEmotes(group, body, scale = 1) {
  const chest = body.getObjectByName('Spine1') ?? body.getObjectByName('Spine');
  const head = body.getObjectByName('Head');
  const jaw = body.getObjectByName('Jaw');
  const person = { group, body };
  const hands = ['Left', 'Right'].map(side => ({
    shoulder: body.getObjectByName(side + 'Arm'),
    wrist: body.getObjectByName(side + 'Hand'),
    fingers: body.getObjectByName(side + 'HandFinger1'),
    thumb: body.getObjectByName(side[0] + 'Thumb'),
    reach: arm(person, side, undefined, scale),
  }));
  const [left, right] = hands;
  const target = new THREE.Vector3(), direction = new THREE.Vector3(), finger = new THREE.Vector3();
  const parent = new THREE.Quaternion(), rotation = new THREE.Quaternion(), turn = new THREE.Quaternion();
  let id, elapsed = 0;

  function reach(hand, x, lift, depth, weight) {
    hand.shoulder.getWorldPosition(target);
    group.worldToLocal(target);
    group.localToWorld(target.set(x, target.y + lift, target.z - depth));
    hand.reach(target, weight);
  }

  function pointUp(hand, joint, x, y, z, weight) {
    if (!joint) return;
    direction.set(x, y, z).transformDirection(group.matrixWorld);
    joint.getWorldPosition(finger).sub(hand.wrist.getWorldPosition(target)).normalize();
    turn.setFromUnitVectors(finger, direction);
    hand.wrist.getWorldQuaternion(rotation).premultiply(turn);
    hand.wrist.parent.getWorldQuaternion(parent).invert();
    hand.wrist.quaternion.slerp(rotation.premultiply(parent), weight);
  }

  return {
    play(next) { if (Object.hasOwn(durations, next)) { id = next; elapsed = 0; } },
    tick(dt, speed, available) {
      if (!id) return;
      elapsed += dt;
      const duration = durations[id];
      if (elapsed >= duration || !available) { id = undefined; return; }
      const weight = smoothstep(elapsed, 0, .22) * (1 - smoothstep(elapsed, duration - .3, duration))
        * (1 - smoothstep(speed, .7, 3));
      if (weight < .001) return;
      switch (id) {
        case 'wave': {
          const sway = Math.sin(elapsed * 12);
          reach(right, .37 + sway * .10, .27, .16, weight);
          pointUp(right, right.fingers, sway * .58, 1, -.12, weight);
          head.rotation.z += .09 * weight;
          break;
        }
        case 'laugh': {
          const chuckle = Math.sin(elapsed * 22);
          chest.rotation.x += (.20 + .09 * chuckle) * weight;
          head.rotation.x -= (.19 + .11 * chuckle) * weight;
          reach(right, .08, -.32, .19, weight);
          if (jaw) jaw.rotation.x += (.20 + .10 * chuckle) * weight;
          break;
        }
        case 'clap': {
          const spread = .06 + .16 * (1 - Math.cos(elapsed * 18)) / 2;
          reach(left, -spread, -.09, .32, weight);
          reach(right, spread, -.09, .32, weight);
          pointUp(left, left.fingers, .45, .70, -.52, weight);
          pointUp(right, right.fingers, -.45, .70, -.52, weight);
          break;
        }
        case 'heart':
          reach(left, -.10, -.04, .29, weight);
          reach(right, .10, -.04, .29, weight);
          pointUp(left, left.fingers, .85, .45, -.13, weight);
          pointUp(right, right.fingers, -.85, .45, -.13, weight);
          head.rotation.x += .16 * weight;
          break;
        case 'dance': {
          const beat = Math.sin(elapsed * 8.5);
          chest.rotation.y += beat * .31 * weight;
          chest.rotation.z += beat * .23 * weight;
          head.rotation.z -= beat * .12 * weight;
          reach(left, -.36, .05 + beat * .20, .23, weight);
          reach(right, .36, .05 - beat * .20, .23, weight);
          break;
        }
        case 'thumbs':
          reach(right, .24, .05, .35, weight);
          pointUp(right, right.thumb ?? right.fingers, 0, 1, 0, weight);
          if (right.fingers) {
            right.fingers.parent.rotateX(.70 * weight);
            right.fingers.rotateX(1.1 * weight);
          }
          head.rotation.x += .15 * Math.sin(elapsed * 6) * weight;
          break;
        case 'call': {
          const pulse = Math.sin(Math.PI * Math.min(1, elapsed / .72));
          head.rotation.x -= pulse * .27 * weight;
          if (jaw) jaw.rotation.x += pulse * .30 * weight;
          break;
        }
      }
    },
  };
}
