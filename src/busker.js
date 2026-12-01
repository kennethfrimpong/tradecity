// Fiifi plays guitar and joins the street ensemble outside Mango Junction Mall. The performers
// follow the audio clock. Players can ask for another song or tip Fiifi between conversations.
import * as THREE from 'three';
import { actor } from './visit-people.js';
import { arm } from './character-poses.js';
import { dressStreetPerson } from './street-wardrobe.js';
import { streetEnsemble } from './street-ensemble.js';

export const BUSKER = { x: 8.1, z: 21.05, hours: [10, 19] };
const SET = [
  { style: 'kumasi', track: 'kumasi-groove', band: 'percussion' },
  { style: 'highlife', variant: 3 },
  { style: 'kumasiHorn', track: 'kumasi-groove-plus-flugelhorn', band: 'horn' },
  { style: 'afrobeats', variant: 3 },
  { style: 'highlife', variant: 4 },
];
const SHOUTS = ['Mango Junction, how are you?', 'This one is for the lovers!', 'Dance small, it’s free!', 'Thank you, thank you!', 'Highlife never dies!'];
const LISTENERS = ['Chale, he can play!', 'Ei, this song!', 'Play it again!', 'This guy is good oo.'];

const wood = (color, roughness = .55) => new THREE.MeshStandardMaterial({ color, roughness });
function guitar() {
  const group = new THREE.Group(), top = wood(0xd59a5c, .5), side = wood(0x7a4420), dark = wood(0x2a1a10, .8);
  // Origin at the sound hole; the neck runs along +x and the face looks along +z.
  for (const [x, r] of [[-.13, .175], [.11, .135]]) {
    const bout = new THREE.Mesh(new THREE.CylinderGeometry(r, r, .095, 24).rotateX(Math.PI / 2), side);
    const face = new THREE.Mesh(new THREE.CircleGeometry(r - .004, 24), top);
    bout.position.x = face.position.x = x; face.position.z = .048;
    group.add(bout, face);
  }
  const hole = new THREE.Mesh(new THREE.CircleGeometry(.045, 20), dark); hole.position.z = .049;
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(.03, .1, .012), dark); bridge.position.set(-.17, 0, .052);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(.48, .05, .03), wood(0x4b2c18)); neck.position.set(.47, 0, .03);
  const head = new THREE.Mesh(new THREE.BoxGeometry(.16, .075, .025), dark); head.position.set(.77, 0, .025); head.rotation.z = -.12;
  const strings = new THREE.Mesh(new THREE.BoxGeometry(.86, .02, .002), new THREE.MeshStandardMaterial({ color: 0x8d8a82, metalness: .8, roughness: .35 }));
  strings.position.set(.27, 0, .055);
  group.add(hole, bridge, neck, head, strings);
  group.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return group;
}
function speakerBox() {
  const group = new THREE.Group(), shell = wood(0x1d1d22, .7), cone = wood(0x0c0c0e, .9), rim = new THREE.MeshStandardMaterial({ color: 0x8a8f98, metalness: .7, roughness: .35 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(.42, .62, .34), shell); box.position.y = .31;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(.08, .012, 6, 14, Math.PI), rim); handle.position.y = .62;
  const woofer = new THREE.Group(); woofer.position.set(0, .22, -.172);
  woofer.add(new THREE.Mesh(new THREE.TorusGeometry(.135, .012, 6, 24), rim), new THREE.Mesh(new THREE.CircleGeometry(.13, 24).rotateY(Math.PI), cone));
  const tweeter = new THREE.Mesh(new THREE.CircleGeometry(.045, 16).rotateY(Math.PI), rim); tweeter.position.set(0, .47, -.172);
  const light = new THREE.Mesh(new THREE.CircleGeometry(.012, 8).rotateY(Math.PI), new THREE.MeshBasicMaterial({ color: 0x3df5ff }));
  light.position.set(.15, .56, -.172);
  group.add(box, handle, woofer, tweeter, light);
  group.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  return { group, woofer };
}
function guitarCase() {
  const group = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.BoxGeometry(1.0, .07, .38), wood(0x16161a, .8)); shell.position.y = .035;
  const lining = new THREE.Mesh(new THREE.PlaneGeometry(.94, .32).rotateX(-Math.PI / 2), wood(0x7a1830, 1)); lining.position.y = .071;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.0, .38, .03), wood(0x16161a, .8)); lid.position.set(0, .2, .2); lid.rotation.x = -.18;
  group.add(shell, lining, lid);
  const coins = new THREE.Group(), gold = new THREE.MeshStandardMaterial({ color: 0xd8b04a, metalness: .85, roughness: .3 });
  const add = () => {
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(.013, .013, .003, 12), gold);
    coin.position.set((Math.random() - .5) * .8, .074 + coins.children.length * .0004, (Math.random() - .5) * .24);
    coins.add(coin);
  };
  for (let i = 0; i < 9; i++) add();
  group.add(coins);
  return { group, add };
}

export async function busker(scene, speech) {
  const [player, fanA, fanB] = await Promise.all([
    actor(scene, 'neighbor', 'Idle'), actor(scene, 'customer', 'Idle'), actor(scene, 'browser', 'Idle'),
  ]);
  dressStreetPerson(player, { top: '#e0b13a', bottom: '#2f3640', print: 1, hair: 'cap', hairColor: 0x2b2b2b });
  dressStreetPerson(fanA, { top: '#3c7d8c', bottom: '#3b3338', hair: 'braids' });
  dressStreetPerson(fanB, { top: '#9b4a3c', bottom: '#47483f', hair: 'crop', accessories: ['satchel'] });
  // Facing the road (south). A yaw of 0 looks along -z.
  player.group.position.set(BUSKER.x, .01, BUSKER.z);
  player.group.rotation.y = 0;
  const ensemble = await streetEnsemble(scene, player, BUSKER);
  const fans = [[fanA, 6.95, 19.35], [fanB, 9.55, 19.15]].map(([person, x, z]) => {
    person.group.position.set(x, .01, z);
    person.group.rotation.y = Math.atan2(-(BUSKER.x - x), -(BUSKER.z - z));
    return { person, x, z, head: person.body.getObjectByName('Head'), lean: Math.random() * 6, say: 8 + Math.random() * 20, voice: person === fanA ? 'f' : 'm' };
  });

  // The guitar hangs on his chest and moves with him.
  const instrument = guitar(), tilt = new THREE.Group();
  instrument.rotation.z = .42;
  tilt.add(instrument);
  tilt.rotation.y = Math.PI;
  tilt.position.set(.05, 1.1, -.15);
  player.group.add(tilt);
  player.group.updateMatrixWorld(true);
  player.body.getObjectByName('Spine1')?.attach(tilt);

  const speaker = speakerBox();
  speaker.group.position.set(BUSKER.x + 1.0, .005, BUSKER.z + .15);
  speaker.group.rotation.y = -.25;
  const box = guitarCase();
  box.group.position.set(BUSKER.x - .15, .005, BUSKER.z - .75);
  scene.add(speaker.group, box.group);

  const strum = arm(player, 'Right', new THREE.Vector3(.7, -.8, .45)), fret = arm(player, 'Left', new THREE.Vector3(-.75, -.9, .15));
  const head = player.body.getObjectByName('Head');
  const hand = new THREE.Vector3(), chord = new THREE.Vector3();
  let song = 0, clock = 0, shout = 12, engaged = false, playing = true, beatOf = () => null, keeps = [];
  const footprint = [[BUSKER.x + .45, BUSKER.z + .10, 1.75, .6], [BUSKER.x + 1.5, BUSKER.z + .05, .72, .7], [BUSKER.x - 1.08, BUSKER.z + .18, .60, .6], [BUSKER.x - 2.05, BUSKER.z + .27, .55, .55]];
  let lastStage;
  function moveObstacles() {
    const mode = playing ? SET[song].band ?? 'solo' : 'closed';
    if (mode === lastStage) return;
    lastStage = mode;
    for (const [i, keep] of keeps.entries()) {
      const [x,z] = footprint[i];
      const active = i === 0 ? playing : i === 3 ? mode === 'horn' : mode === 'percussion' || mode === 'horn';
      keep(x, active ? z : -500, true);
    }
  }
  function next() { song = (song + 1) % SET.length; moveObstacles(); return SET[song].style; }

  function update(dt, visitor, hour) {
    const now = hour >= BUSKER.hours[0] && hour < BUSKER.hours[1];
    if (now !== playing) {
      playing = now;
      for (const o of [player.group, speaker.group, box.group, ...fans.map(f => f.person.group)]) o.visible = playing;
      moveObstacles();
    }
    if (!playing) { ensemble.update(dt, null, 0); return; }
    // In time with the speaker when sound is on; at a steady 120 when it isn't.
    clock += dt;
    const heard = beatOf(), beats = heard ? heard.seconds * heard.bpm / 60 : clock * 2;
    const { style, band } = SET[song], strumming = style === 'afrobeats';
    player.animate(dt, 0, engaged && visitor ? THREE.MathUtils.clamp(Math.atan2(visitor.x - BUSKER.x, -(visitor.z - BUSKER.z)) * .6, -.7, .7) : 0);
    // Strumming hand sweeps across the strings; picking stays small and quick. The other hand
    // walks up and down the neck with the chords.
    tilt.visible = !band;
    ensemble.update(dt, band, beats);
    if (!band) {
      const sweep = strumming ? Math.sin(beats * Math.PI * 2) * .055 : Math.sin(beats * Math.PI * 4) * .018;
      instrument.localToWorld(hand.set(-.06, sweep, .085));
      strum(hand, 1);
      const bar = Math.floor(beats / 4) % 4;
      instrument.localToWorld(chord.set(.34 + [0, .06, 0, -.04][bar], 0, -.035));
      fret(chord, 1);
    }
    if (head) head.rotation.x += .07 * Math.max(0, Math.sin(beats * Math.PI * 2));
    speaker.woofer.scale.setScalar(1 + .06 * Math.max(0, Math.cos(beats * Math.PI * 2)) ** 6);
    for (const [i, fan] of fans.entries()) {
      const at = fan.person.group.position;
      const departure = i === 0 ? 0 : Math.max(0, Math.min(1, (Math.sin(clock / 27 + fan.lean) - .36) * 2.6));
      const x = fan.x + departure * 1.65, z = fan.z - departure * .58;
      const dx = x - at.x, dz = z - at.z;
      const amount = Math.min(1, dt * 1.6);
      const speed = Math.hypot(dx, dz) * amount / Math.max(dt, .001);
      if (speed > .045) fan.person.group.rotation.y = Math.atan2(-dx, -dz);
      else fan.person.group.rotation.y = Math.atan2(at.x - BUSKER.x, at.z - BUSKER.z);
      at.x += dx * amount; at.z += dz * amount;
      fan.person.animate(dt, speed, 0);
      fan.person.group.rotation.z = speed < .06 ? .025 * Math.sin(beats * Math.PI + fan.lean) : 0;
      if (fan.head) fan.head.rotation.x += .05 * Math.max(0, Math.sin(beats * Math.PI * 2 + fan.lean));
    }
    const near = visitor && Math.hypot(visitor.x - BUSKER.x, visitor.z - BUSKER.z) < 15;
    if (speech && near && !engaged) {
      shout -= dt;
      if (shout < 0 && !speech.talking(player)) { speech.say(player, speech.pick(SHOUTS), { voice: 'm' }); shout = 25 + Math.random() * 20; }
      for (const fan of fans) {
        fan.say -= dt;
        if (fan.say < 0) { if (!speech.talking(fan.person)) speech.say(fan.person, speech.pick(LISTENERS), { voice: fan.voice }); fan.say = 30 + Math.random() * 30; }
      }
    }
  }

  return {
    update,
    start(physics) { keeps = footprint.map(([x,z,w,d]) => physics.movingObstacle(x, z, w, d, 1.8)); lastStage = undefined; moveObstacles(); },
    positions: [player.group.position, ...fans.map(f => f.person.group.position)],
    // What the speaker is playing, for the sound engine.
    music: () => playing ? [{ key: 'busker', ...SET[song], recorded: false, onEnd: next, tone: SET[song].band ? 'performance' : 'speaker', x: BUSKER.x + .45, z: BUSKER.z, reach: 28, level: .75 }] : [],
    listen(fn) { beatOf = fn; },
    style: () => SET[song].style,
    next,
    tipped() { for (let i = 0; i < 3; i++) box.add(); },
    talkers: () => playing ? [{ id: 'busker', name: 'Fiifi', voice: 'm', person: player, p: player.group.position, who: 'busker' }] : [],
    engage() { engaged = true; },
    release() { engaged = false; },
    point() {},
  };
}
