import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Models built from many small primitives (a bicycle is ~70 tubes, spokes and rims) cost one
// draw call per piece. Pieces that sit in the same parent, share a material and have no
// children of their own always move together, so they are merged into one mesh per material.
// Parents (wheels, forks, cranks) and anything with children (pedals carrying a foot marker)
// are left alone, so every animation and attachment point keeps working.
export function mergeLeafMeshes(root) {
  const parents = new Set();
  root.traverse(object => { if (object.isMesh && !object.children.length && object.parent) parents.add(object.parent); });
  let saved = 0;
  for (const parent of parents) {
    const groups = new Map();
    for (const child of parent.children) {
      if (!child.isMesh || child.isSkinnedMesh || child.isInstancedMesh || child.children.length) continue;
      if (Array.isArray(child.material) || !child.visible) continue;
      const geometry = child.geometry;
      const signature = [child.material.uuid, Object.keys(geometry.attributes).sort().join(','),
        geometry.index ? 'indexed' : 'flat', child.castShadow, child.receiveShadow, child.renderOrder].join('|');
      if (!groups.has(signature)) groups.set(signature, []);
      groups.get(signature).push(child);
    }
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      const pieces = list.map(child => { child.updateMatrix(); return child.geometry.clone().applyMatrix4(child.matrix); });
      const merged = mergeGeometries(pieces, false);
      for (const piece of pieces) piece.dispose();
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, list[0].material);
      mesh.castShadow = list[0].castShadow;
      mesh.receiveShadow = list[0].receiveShadow;
      mesh.renderOrder = list[0].renderOrder;
      for (const child of list) parent.remove(child);
      parent.add(mesh);
      saved += list.length - 1;
    }
  }
  return saved;
}
