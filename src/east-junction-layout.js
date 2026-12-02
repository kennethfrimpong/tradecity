// Coordinates shared by geometry, walking routes, and the two in-game maps.
export const eastJunction = { left: 34, right: 83.6, front: -7.5, back: 65 };
export const eastEntry = { front: 7.75, back: 19.05 };
export const eastBlocks = [
  [eastJunction.left, eastJunction.front, eastJunction.right, 22.5],
  [37.3, 22.5, eastJunction.right, eastJunction.back],
];

export const eastRoads = [
  [eastJunction.left, 7.55, eastJunction.right, 19.05],
  [55, 19.05, 63.8, 45.7],
  [71.6, 19.05, 79.6, 45.7],
  [44, 45.7, eastJunction.right, 53.7],
];
export const eastCrossings = [45.5, 58.9, 75.6];

export const eastSquare = { left: 45, right: 71.3, front: 54.2, back: 64.8 };
export const eastPlaces = [
  { id: 'east-junction', name: 'East Junction', category: 'Main road', location: 'Junction Road', point: [50.4, 20.65],
    look: [57, 23.7], keywords: 'junction road east street veranda shops',
    purpose: 'Follow Junction Road east under the verandas and across to the side streets.', mapPoint: [47.1, 12.7] },
  { id: 'agoo-lane', name: 'Agoo Lane', category: 'Side street', location: 'East Junction', point: [54.15, 41.35],
    look: [58, 51], keywords: 'side street east lane courtyard square',
    purpose: 'Walk the side streets between the market block and the square.', mapPoint: [58.7, 38.45] },
  { id: 'agoo-square', name: 'Agoo Square', category: 'Public square', location: 'East Junction', point: [60.4, 56.6],
    look: [60.4, 60.2], keywords: 'square east bench shade meetup plaza',
    purpose: 'Meet friends by the shade trees and benches at the end of Agoo Lane.', mapPoint: [59.2, 61.6] },
];

// x, z, width, depth, storeys, street-facing side, wall color, frontage, optional sign.
export const eastBuildings = [
  [39.2, -.5, 8.5, 8.2, 2, 1, '#d9bc90', 'veranda', 'Junction Provisions'],
  [49.2, -1.0, 10.0, 8.8, 3, 1, '#b98265', 'balcony'],
  [60.1, -.8, 10.2, 8.2, 2, 1, '#d3c2a3', 'veranda', 'Kasa Printworks'],
  [70.4, -1.5, 8.5, 9, 3, 1, '#979b87', 'studio'],
  [79.2, -.4, 7.3, 8.4, 2, 1, '#b87b61', 'balcony'],
  [43.7, 27.4, 10.7, 8.5, 3, -1, '#ceae8b', 'veranda', 'Junction House'],
  [51.6, 28.2, 4.5, 9.2, 2, -1, '#879d85', 'balcony'],
  [67.7, 27.2, 6.4, 8.6, 2, -1, '#cb9b78', 'studio', 'Agoo Books'],
  [67.6, 38.0, 6.1, 8.2, 3, 1, '#d3c29a', 'balcony'],
  [45.5, 37.7, 12.5, 8.3, 2, 1, '#b29780', 'veranda', 'Sika House'],
  [81.65, 28.2, 3.5, 8.8, 2, -1, '#cbc0a0', 'balcony'],
  [81.65, 38.6, 3.5, 9.1, 3, 1, '#8b9c94', 'studio'],
  [41.1, 55.0, 6.1, 12.2, 2, -1, '#b48b75', 'veranda'],
  [77.7, 59.5, 10.4, 8.3, 3, -1, '#c7ba94', 'studio', 'Agoo Courtyard'],
];

export const eastBenches = [[54.0, 61.1], [64.7, 61.1]];
export const eastTrees = [[49.4, 61.6], [55.35, 63.04], [69.3, 61.6], [48.2, 43.3], [67.6, 43.5], [47.5, 5.1]];
export const eastLamps = [
  [37, 7.6, 5.1], [50, 7.6, 5.1], [66.4, 7.6, 5.1], [79.8, 7.6, 5.1],
  [46.7, 19.6, 5.0], [67, 19.6, 5.0], [53.9, 32, 4.1], [63.9, 43.6, 4.1], [80.9, 43.3, 4.1],
  [47, 54.3, 4.0], [59.6, 55.2, 4.0], [70.1, 54.3, 4.0], [54.9, 63.8, 3.6], [65.5, 63.8, 3.6],
];

export function inEastJunction(x, z, margin = 0) {
  if (x < eastJunction.left || x > eastJunction.right - margin) return false;
  const [main, side] = eastBlocks;
  return (z >= main[1] + margin && z <= main[3] + (x >= side[0] + margin ? margin : -margin))
    || (x >= side[0] + margin && z >= side[1] - margin && z <= side[3] - margin);
}

export function eastLocation(x, z) {
  if (!inEastJunction(x, z)) return null;
  if (x >= eastSquare.left && x <= eastSquare.right && z >= eastSquare.front) return 'Agoo Square';
  return z >= 22.5 ? 'Agoo Lane' : 'East Junction';
}
