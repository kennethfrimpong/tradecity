import { MeshStandardMaterial } from 'three';
import { dressStreetPerson } from './street-wardrobe.js';
import { actor } from './visit-people.js';
import { turnToward } from './pedestrian-motion.js';

import { pavementTraders } from './pavement-layout.js';

export function buildPavementTraders(b, m) {
  for (const [index, stall] of pavementTraders.entries()) {
    const [x, z] = stall.point;
    const center = z + 1.07;
    const color = new MeshStandardMaterial({ color: stall.color, roughness: .86 });
    b.box(x, .54, center, 1.54, .91, .61, color);
    b.box(x, 1.01, center, 1.68, .079, .72, m.oak);
    b.block(x, center, 1.68, .72, 0, 1.08);
    for (const [i, dx] of [-.59, -.34, -.09, .16, .41].entries()) {
      const material = stall.food ? m.leaf[i % m.leaf.length] : i % 2 ? color : m.cloth;
      if (index === 2) b.box(x + dx, 1.115, center, .213, .13, .38, material);
      else b.ellipsoid(x + dx, 1.13, center, .112, .14 + i % 2 * .07, .104, material);
    }
    for (const dx of [-.75, .75]) b.cylinder(x + dx, 1.61, center + .18, .023, .029, 1.30, m.bark);
    for (let i = 0; i < 7; i++) b.box(x + (i - 3) * .26, 2.22, center, .26, .075, .93, i % 2 ? m.cloth : color);
    b.box(x, 2.16, center - .45, 1.85, .13, .048, color);
  }
}

export async function pavementVendors(scene) {
  const vendors = await Promise.all(pavementTraders.map(async (shop, index) => {
    const person = await actor(scene, ['reader', 'hawker', 'customer'][index], index === 1 ? 'Serve' : 'Idle');
    dressStreetPerson(person, { top: shop.color, bottom: '#454641', hair: index === 1 ? 'crop' : 'wrap', hairColor: 0x463b30 });
    person.group.position.set(shop.point[0], .025, shop.point[1] + 1.72);
    return { person, shop };
  }));
  return {
    start(physics) {
      for (const { person } of vendors) {
        const p = person.group.position;
        physics.movingObstacle(p.x, p.z, .46, .43, 1.5);
      }
    },
    update(dt, player) {
      for (const { person } of vendors) {
        const p = person.group.position;
        const near = Math.hypot(p.x - player.x, p.z - player.z);
        person.group.visible = near < 29;
        if (!person.group.visible) continue;
        const guest = near < 3 && Math.abs(player.y - p.y) < .7;
        turnToward(person, guest ? player.x - p.x : 0, guest ? player.z - p.z : -1, dt, 3);
        person.animate(dt, 0);
      }
    },
  };
}
