const radius = .35;
const height = 1.68;

export function spreadArrival(spot, physics, random = Math.random) {
  const origin = { x: spot.x, y: spot.y ?? 0, z: spot.z };
  const start = physics.followerSpawn(origin, radius, height) ?? origin;
  const rotation = random() * Math.PI * 2;
  for (let attempt = 0; attempt < 24; attempt++) {
    const angle = rotation + attempt * Math.PI * (3 - Math.sqrt(5));
    const distance = attempt < 16 ? 1.4 + random() * 2.8 : .55 + random() * .85;
    const candidate = { x: start.x + Math.cos(angle) * distance, y: start.y, z: start.z + Math.sin(angle) * distance };
    const point = physics.followerSpawn(candidate, radius, height);
    if (point && Math.abs(point.y - start.y) <= .18 && physics.clearFollowerPath(start, point, radius, height)) return point;
  }
  return start;
}
