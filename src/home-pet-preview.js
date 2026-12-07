import * as THREE from 'three';
import { createDressedPlayer, playerLooks } from './player-looks.js';
import { petOutfits } from './pet-avatar.js';

// The lobby's "Play as a pet" tile: a live, dressed pet strolling on the spot, taking turns through
// all eight. Its own small renderer, built only once the tile is on screen and paused whenever the
// tile is out of view, the tab is hidden or a dialog is open. Reduced motion gets one still pose.

const petLooks = playerLooks.map((entry, look) => entry?.[2]?.pet ? look : -1).filter(look => look >= 0);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const TURN = 6.5; // seconds per pet

let preview = null;

export function mountPetPreview(tile, { paused = () => false } = {}) {
  if (!tile || !petLooks.length) return;
  preview ??= createPreview(paused);
  preview.attach(tile);
}

export function stopPetPreview() { preview?.detach(); }

function createPreview(paused) {
  const canvas = document.createElement('canvas');
  canvas.className = 'home-pet-stage';
  canvas.setAttribute('aria-hidden', 'true');
  let renderer, scene, camera, tile, caption, observer, frame = 0, last = 0, onScreen = false, failed = false;
  const avatars = new Map(); // look -> avatar (kept, so each pet loads once)
  let order = shuffle(petLooks), index = 0, current = null, clock = 0, loading = false;
  // Max first: he is the pet the profile card shows off.
  order = [13, ...order.filter(look => look !== 13)].filter(look => petLooks.includes(look));

  function build() {
    if (renderer || failed) return Boolean(renderer);
    try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' }); }
    catch { failed = true; return false; }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#fff3e6', '#5b3d8f', 2.1));
    const key = new THREE.DirectionalLight('#ffffff', 2.4);
    key.position.set(2, 4, 5);
    const rim = new THREE.DirectionalLight('#ff8fc4', 1.6);
    rim.position.set(-3, 2.5, -3);
    scene.add(key, rim);
    camera = new THREE.PerspectiveCamera(28, 1, .05, 40);
    return true;
  }

  async function show(look) {
    if (loading) return;
    loading = true;
    try {
      let avatar = avatars.get(look);
      if (!avatar) {
        avatar = await createDressedPlayer(scene, look);
        avatar.treadmill = true;
        avatar.group.rotation.y = -Math.PI + .55; // three-quarters towards the camera
        avatars.set(look, avatar);
      }
      for (const [other, item] of avatars) item.group.visible = other === look;
      current = { look, avatar, height: null };
      clock = 0;
      if (caption) {
        const name = avatar.pet ?? '';
        caption.textContent = petOutfits[name] ? `${name} · ${petOutfits[name].label}` : name;
      }
      canvas.classList.add('is-ready');
    } catch {
      // A pet that fails to load is skipped next time round.
      order = order.filter(item => item !== look);
    } finally { loading = false; }
  }

  // Fit the camera to the pet once it has its walking pose (heights differ a lot: Rocky vs Max).
  // Measured from the visible, posed vertices: the plain bounding box counts hidden outfit pieces.
  const point = new THREE.Vector3();
  function measure(group) {
    const box = new THREE.Box3();
    group.updateMatrixWorld(true);
    group.traverseVisible(node => {
      if (!node.isMesh) return;
      const position = node.geometry.attributes.position;
      const step = Math.max(1, Math.floor(position.count / 400));
      for (let i = 0; i < position.count; i += step) {
        point.fromBufferAttribute(position, i);
        if (node.isSkinnedMesh) node.applyBoneTransform(i, point);
        box.expandByPoint(point.applyMatrix4(node.matrixWorld));
      }
    });
    return box;
  }
  function frameCamera() {
    const box = measure(current.avatar.group);
    if (box.isEmpty()) return;
    const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
    current.height = size.y;
    const narrow = canvas.clientWidth < 120;
    const fit = size.y * (narrow ? 1.25 : 1.22) / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    // On the wide tile the pet stands to the right, clear of the words: shift the view by about a
    // third of the tile's width, whatever its shape.
    const across = narrow ? 0 : fit * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect * .52;
    camera.position.set(center.x - across, center.y + size.y * .06, center.z + fit);
    camera.lookAt(center.x - across, center.y + size.y * .06, center.z);
  }

  function resize() {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (width < 2 || height < 2) return false;
    const ratio = Math.min(devicePixelRatio || 1, 1.5);
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      if (current) current.height = null;
    }
    return true;
  }

  function loop(time) {
    frame = 0;
    if (!onScreen || document.hidden || !canvas.isConnected) return;
    frame = requestAnimationFrame(loop);
    if (time - last < 33 || paused()) return;
    const dt = Math.min(.08, (time - last) / 1000);
    last = time;
    if (!resize()) return;
    if (!current) { if (!loading) show(order[index % order.length]); return; }
    const still = reducedMotion.matches;
    current.avatar.animate(still ? 0 : dt, still ? 0 : 1.15);
    if (current.height === null) frameCamera();
    renderer.render(scene, camera);
    if (still) { cancelAnimationFrame(frame); frame = 0; return; }
    clock += dt;
    if (clock > TURN && !loading && order.length > 1) {
      index = (index + 1) % order.length;
      canvas.classList.remove('is-ready');
      setTimeout(() => show(order[index]), 220);
      clock = -1;
    }
  }

  function wake() {
    if (!frame && onScreen && !document.hidden && build()) { last = performance.now(); frame = requestAnimationFrame(loop); }
  }

  if (import.meta.env.DEV) globalThis.__petPreview = { get current() { return current; }, get camera() { return camera; }, canvas };
  document.addEventListener('visibilitychange', wake);
  reducedMotion.addEventListener('change', wake);

  return {
    attach(next) {
      if (tile !== next) {
        tile = next;
        tile.classList.add('has-live-pet');
        tile.prepend(canvas);
        caption = tile.querySelector('.home-pet-caption');
        if (current && caption) caption.textContent = `${current.avatar.pet} · ${petOutfits[current.avatar.pet]?.label ?? ''}`;
        observer?.disconnect();
        observer = new IntersectionObserver(entries => { onScreen = entries.some(entry => entry.isIntersecting); wake(); });
        observer.observe(tile);
        if (current) current.height = null;
      }
    },
    detach() {
      observer?.disconnect();
      onScreen = false;
      tile = null;
      canvas.remove();
    },
  };
}

function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
