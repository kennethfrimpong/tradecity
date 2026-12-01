import * as THREE from 'three';
import { actor } from './visit-people.js';
import { arm } from './character-poses.js';
import { dressStreetPerson } from './street-wardrobe.js';

const material = (color, metalness = 0) => new THREE.MeshStandardMaterial({ color, metalness, roughness: .61 });
const timber = material(0x71412a), trim = material(0xd99b5f), skin = material(0xdbba89), brass = material(0xc49741, .7);
const vec = (x, y, z) => new THREE.Vector3(x, y, z);
function mesh(geometry, finish, x, y, z, parent) {
  const object = new THREE.Mesh(geometry, finish);
  object.position.set(x, y, z);
  object.castShadow = true;
  parent.add(object);
  return object;
}

function makeDrums(root) {
  for (const [x, height, radius] of [[-.23, .91, .18], [.23, .83, .16]]) {
    const profile = [[.10, 0], [.14, height * .32], [radius, height * .75], [radius, height - .025]];
    mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 20), timber, x, 0, 0, root);
    mesh(new THREE.CylinderGeometry(radius + .014, radius + .014, .035, 20), skin, x, height, 0, root);
    for (const [rx, rz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      mesh(new THREE.CylinderGeometry(.008, .008, .16, 6), brass, x + rx * radius, height - .086, rz * radius, root);
    }
  }
}

function makeMarimba(root) {
  mesh(new THREE.BoxGeometry(1.3, .055, .53), timber, 0, .84, 0, root);
  for (const x of [-.54, .54]) for (const z of [-.18, .18]) mesh(new THREE.BoxGeometry(.045, .84, .045), timber, x, .42, z, root);
  for (let i = 0; i < 12; i++) {
    const x = (i - 5.5) * .102, length = .47 - i * .018;
    mesh(new THREE.BoxGeometry(.091, .037, length), i % 3 ? trim : timber, x, .893, .04, root);
    mesh(new THREE.CylinderGeometry(.026, .026, length * .88, 10), brass, x, .82 - length * .46, .04, root);
  }
}

function pairedArms(person) {
  return [arm(person, 'Right', vec(.7, -.7, .12)), arm(person, 'Left', vec(-.7, -.7, .12))];
}

export async function streetEnsemble(scene, fiifi, origin) {
  const [keys, shaker, horn] = await Promise.all([actor(scene, 'browser', 'Idle'), actor(scene, 'reader', 'Idle'), actor(scene, 'customer', 'Idle')]);
  dressStreetPerson(keys, { top: '#215e71', bottom: '#364543', hair: 'crop' });
  dressStreetPerson(shaker, { top: '#c44f31', bottom: '#3b354e', print: 1, hair: 'puff', accessories: ['earrings'] });
  dressStreetPerson(horn, { top: '#787245', bottom: '#292f42', hair: 'cap', hairColor: 0x2c3029 });
  keys.group.position.set(origin.x + 1.49, .01, origin.z + .14);
  shaker.group.position.set(origin.x - 1.08, .01, origin.z + .22);
  horn.group.position.set(origin.x - 2.05, .01, origin.z + .30);
  const instruments = new THREE.Group();
  scene.add(instruments);
  const drums = new THREE.Group(), marimba = new THREE.Group();
  drums.position.set(origin.x, 0, origin.z - .42);
  marimba.position.copy(keys.group.position).add(vec(0, -.01, -.43));
  makeDrums(drums); makeMarimba(marimba); instruments.add(drums, marimba);

  const shakerProp = new THREE.Group();
  shakerProp.scale.set(.76, .85, .76);
  mesh(new THREE.SphereGeometry(.07, 14, 10), trim, 0, .03, 0, shakerProp);
  mesh(new THREE.CylinderGeometry(.016, .016, .14, 8), timber, 0, -.055, 0, shakerProp);
  const hornProp = new THREE.Group();
  const loop = new THREE.CatmullRomCurve3([vec(0, 0, 0), vec(.13, .01, -.13), vec(.19, -.08, -.22), vec(.10, -.17, -.13), vec(.035, -.14, -.22), vec(.05, -.10, -.35)]);
  mesh(new THREE.TubeGeometry(loop, 30, .015, 8, false), brass, 0, 0, 0, hornProp);
  const bell = mesh(new THREE.CylinderGeometry(.07, .020, .12, 18, 1, true), brass, .05, -.10, -.40, hornProp);
  bell.rotation.x = -Math.PI / 2;
  horn.group.add(hornProp);
  hornProp.position.set(0, 1.55, -.17);
  instruments.add(shakerProp);
  const mallets = Array.from({ length: 2 }, () => {
    const mallet = new THREE.Group();
    const shaft = mesh(new THREE.CylinderGeometry(.008, .009, .21, 8), trim, 0, -.076, -.067, mallet);
    shaft.rotation.x = Math.PI / 4;
    mesh(new THREE.SphereGeometry(.024, 10, 8), skin, 0, -.15, -.14, mallet);
    marimba.add(mallet);
    return mallet;
  });

  const drumArms = pairedArms(fiifi), keyArms = pairedArms(keys), shakerArms = pairedArms(shaker), hornArms = pairedArms(horn);
  const point = new THREE.Vector3();
  function place(ik, part, x, y, z) { ik(part.localToWorld(point.set(x, y, z)), 1); }

  return {
    positions: [keys.group.position, shaker.group.position, horn.group.position],
    update(dt, mode, beats) {
      const playing = Boolean(mode);
      instruments.visible = keys.group.visible = shaker.group.visible = playing;
      horn.group.visible = mode === 'horn';
      if (!playing) return;
      for (const person of [keys, shaker, horn]) if (person.group.visible) person.animate(dt, 0, 0);
      const pulse = offset => Math.max(0, Math.sin((beats + offset) * Math.PI * 2)) ** 2;
      place(drumArms[0], drums, .23, .86 + .19 * pulse(.5), -.012);
      place(drumArms[1], drums, -.23, .94 + .18 * pulse(0), -.012);
      mallets[0].position.set(.21 + Math.sin(beats * 1.73) * .26, 1.08 + .14 * pulse(0), .18);
      mallets[1].position.set(-.22 + Math.sin(beats * 1.29) * .23, 1.08 + .14 * pulse(.5), .22);
      for (const [i, mallet] of mallets.entries()) place(keyArms[i], mallet, 0, 0, 0);
      const shake = Math.sin(beats * Math.PI * 4) * .06;
      shakerProp.position.copy(shaker.group.position).add(vec(.28, 1.10 + shake, -.19));
      shakerProp.rotation.z = .62 + shake * 6;
      place(shakerArms[0], shakerProp, 0, -.07, .01);
      place(shakerArms[1], shaker.group, -.24, 1.02 - shake * .4, -.12);
      if (mode === 'horn') {
        place(hornArms[0], hornProp, .14, -.08, -.17);
        place(hornArms[1], hornProp, .08, -.16, -.17);
      }
    },
  };
}
