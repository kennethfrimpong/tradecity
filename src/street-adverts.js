import * as THREE from 'three';
import { adBoards } from './ad-board-layout.js';

// Only the physical frame belongs to the static scene. The live advertising
// manager owns the single visible screen and any fallback for that placement.
export function buildStreetAdverts(builder) {
  const steel = new THREE.MeshStandardMaterial({ color: '#253039', roughness: .62, metalness: .44 });
  for (const {x,y,z,width,face,id} of adBoards) {
    const height = width / 2;
    builder.box(x, y, z - face * .08, width + .19, height + .19, .16, steel);
    if(id==='mall-garden-gallery'||id.startsWith('city-'))continue;
    for (const side of [-1, 1]) {
      builder.box(x + side * width * .31, y - height * .21, z - face * .21, .16, height * .93, .30, steel);
    }
  }
}
