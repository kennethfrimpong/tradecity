// Draw less of what's far away, without changing what's near.
//  1. Painted signs, labels and small props each carry their own texture, so each is a draw
//     call. Beyond reading distance (60 m) they move to a layer the cameras don't draw.
//  2. Shadows: small things and people farther than 20 m stop casting (the shadow map only
//     covers about 40 m around you, so these are the faint ones at its edge).
//  3. Faces: eyes, brows, lashes and teeth are separate meshes on every person; beyond 24 m
//     they are a pixel or two, so they are skipped.
// Layers rather than `visible`, and remembered flags, so code that shows, hides or shadows
// something on purpose is never overridden: everything returns exactly as it was.
const HIDDEN_LAYER = 31;
const SIGN_REACH = 60, SHADOW_REACH = 20, FACE_REACH = 24;
const MAX_RADIUS = 3, MAX_VERTICES = 500;
const FACE_PARTS = /^(eyes?|brows?|eyebrows?|eyelash(es)?|lashes|teeth|tongue)$/i;

export function installDistanceCull(scene) {
  let signs = [], casters = [], faces = [], frame = 0, lastX = Infinity, lastZ = Infinity;
  const point = new (scene.position.constructor)();

  function release() {
    for (const item of [...signs, ...faces]) if (item.hidden) { item.object.layers.mask = item.mask; item.hidden = false; }
    for (const item of casters) if (item.off) { item.object.castShadow = true; item.off = false; }
  }

  function scan() {
    release();
    signs = []; casters = []; faces = [];
    for (const object of scene.children) {
      if (!object.isMesh || object.isSkinnedMesh || object.isInstancedMesh) continue;
      const geometry = object.geometry, count = geometry?.attributes?.position?.count ?? Infinity;
      if (count > MAX_VERTICES) continue;
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      const sphere = geometry.boundingSphere;
      if (!sphere || sphere.radius > MAX_RADIUS) continue;
      signs.push({ object, x: sphere.center.x + object.position.x, z: sphere.center.z + object.position.z,
        reach: SIGN_REACH + sphere.radius * 6, hidden: false, mask: object.layers.mask });
    }
    scene.traverse(object => {
      if (!object.isMesh || object.isInstancedMesh) return;
      if (object.isSkinnedMesh && FACE_PARTS.test(object.name)) faces.push({ object, hidden: false, mask: object.layers.mask });
      if (!object.castShadow) return;
      const geometry = object.geometry;
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      if (object.isSkinnedMesh || (geometry.boundingSphere?.radius ?? Infinity) <= MAX_RADIUS) casters.push({ object, off: false });
    });
  }

  const far = (object, x, z, reach) => {
    object.getWorldPosition(point);
    return Math.hypot(point.x - x, point.z - z) > reach;
  };

  function update(camera) {
    const x = camera.position.x, z = camera.position.z;
    for (const item of signs) {
      const away = Math.hypot(item.x - x, item.z - z) > item.reach;
      if (away === item.hidden) continue;
      if (away) { item.mask = item.object.layers.mask; item.object.layers.set(HIDDEN_LAYER); }
      else item.object.layers.mask = item.mask;
      item.hidden = away;
    }
    for (const item of casters) {
      const away = far(item.object, x, z, SHADOW_REACH);
      if (away === item.off) continue;
      // Only switch off what we switched; if other code turned the shadow off, leave it.
      if (away) { if (!item.object.castShadow) continue; item.object.castShadow = false; }
      else item.object.castShadow = true;
      item.off = away;
    }
    for (const item of faces) {
      const away = far(item.object, x, z, FACE_REACH);
      if (away === item.hidden) continue;
      if (away) { item.mask = item.object.layers.mask; item.object.layers.set(HIDDEN_LAYER); }
      else item.object.layers.mask = item.mask;
      item.hidden = away;
    }
    lastX = x; lastZ = z;
  }

  const previous = scene.onBeforeRender;
  scene.onBeforeRender = function (renderer, sceneArg, camera, ...rest) {
    previous?.call(this, renderer, sceneArg, camera, ...rest);
    if (!camera?.isPerspectiveCamera) return;
    frame++;
    // New signs, people and bikes appear as the street fills in; pick them up now and then.
    if (frame % 240 === 1) scan();
    // Re-sort every 10 frames, or at once after a jump (lift, map route, arrival).
    if (frame % 10 === 0 || Math.hypot(camera.position.x - lastX, camera.position.z - lastZ) > 8) update(camera);
  };
  return {
    rescan: scan,
    restoreAll: release,
    counts: () => ({ signs: signs.length, casters: casters.length, faces: faces.length,
      hidden: signs.filter(i => i.hidden).length, shadowsOff: casters.filter(i => i.off).length, facesHidden: faces.filter(i => i.hidden).length }),
  };
}
