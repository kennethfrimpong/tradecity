// Coordinates shared by geometry, walking routes, and the two in-game maps.
export const eastJunction = { left: 34, right: 83.6, front: -7.5, back: 96.5 };
export const eastEntry = { front: 7.75, back: 19.05 };
export const eastBlocks = [
  [eastJunction.left, eastJunction.front, eastJunction.right, 22.5],
  [37.3, 22.5, eastJunction.right, 65],
  [49.2, 65, eastJunction.right, eastJunction.back],
];

export const eastRoads = [
  [eastJunction.left, 7.55, eastJunction.right, 19.05],
  [55, 19.05, 63.8, 45.7],
  [71.6, 19.05, 79.6, 45.7],
  [44, 45.7, eastJunction.right, 53.7],
];
export const lanternGate = { left: 68.3, right: 77.3, z: 65 };
export const gardenMarketGates = [
  { x: 49.2, z: 81, width: 7.4, path: 4.7 },
  { x: 49.2, z: 92.35, width: 5.1, path: 4.8 },
];
export const lanternRoads = [[69.1, 65, 76.7, 81], [52.1, 81, 83.6, 87.5]];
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
  { id: 'lantern-row', name: 'Lantern Row', category: 'Shopping street', point: [72.9, 80.0],
    look: [66, 85.1], keywords: 'lantern row shops cafes east junction garden exchange',
    purpose: 'Browse the shops under the lights or take the footpath into Palm Gardens.', mapPoint: [68, 84] },
];

// Site plan. The same stable business ID labels the storefront, navigation, and Studio slot.
// ID, x, z, width, depth, storeys, street-facing side, wall color, architectural treatment.
export const eastBuildings = [
  ['east-01', 39.2, -0.5, 8.5, 8.2, 2, 1, '#d9bc90', 'veranda'],
  ['east-02', 49.2, -1, 10, 8.8, 3, 1, '#b98265', 'balcony'],
  ['east-03', 60.1, -0.8, 10.2, 8.2, 2, 1, '#d3c2a3', 'veranda'],
  ['east-04', 70.4, -1.5, 8.5, 9, 3, 1, '#979b87', 'studio'],
  ['east-05', 79.2, -0.4, 7.3, 8.4, 2, 1, '#b87b61', 'balcony'],
  ['east-06', 43.7, 27.4, 10.7, 8.5, 3, -1, '#ceae8b', 'veranda'],
  ['east-07', 51.6, 28.2, 4.5, 9.2, 2, -1, '#879d85', 'balcony'],
  ['east-08', 67.7, 27.2, 6.4, 8.6, 2, -1, '#cb9b78', 'studio'],
  ['east-09', 67.6, 38, 6.1, 8.2, 3, 1, '#d3c29a', 'balcony'],
  ['east-10', 45.5, 37.7, 12.5, 8.3, 2, 1, '#b29780', 'veranda'],
  ['east-11', 81.65, 28.2, 3.5, 8.8, 2, -1, '#cbc0a0', 'balcony'],
  ['east-12', 81.65, 38.6, 3.5, 9.1, 3, 1, '#8b9c94', 'studio'],
  ['east-13', 41.1, 55, 6.1, 12.2, 2, -1, '#b48b75', 'veranda'],
  ['east-14', 77.7, 59.5, 10.4, 8.3, 3, -1, '#c7ba94', 'studio'],
  ['lantern-01', 54.45, 74, 8.45, 8.5, 2, 1, '#caaa94', 'veranda'],
  ['lantern-02', 64.2, 74, 8.65, 9, 3, 1, '#829b8a', 'balcony'],
  ['lantern-03', 80.25, 74, 6.0, 8.5, 2, 1, '#a58f7c', 'studio'],
  ['lantern-04', 56.0, 91.3, 7.25, 6.7, 2, -1, '#9d866d', 'studio'],
  ['lantern-05', 64.2, 91.65, 8.65, 7.8, 3, -1, '#bb9d8c', 'balcony'],
  ['lantern-06', 77.45, 91.65, 10.3, 7.8, 3, -1, '#aeb1a0', 'veranda'],
  ['plaza-01', 107, 36, 9.4, 8, 3, 1, '#b38971', 'veranda'],
  ['plaza-02', 118, 36, 9.4, 8, 3, 1, '#939a85', 'balcony'],
  ['plaza-03', 107, 60.5, 9.4, 8, 3, -1, '#d6c098', 'studio'],
  ['plaza-04', 118, 60.5, 9.4, 8, 3, -1, '#8d9fa4', 'veranda'],
  ['plaza-05', 107, 73.5, 9.4, 8, 3, 1, '#b38971', 'balcony'],
  ['plaza-06', 118, 73.5, 9.4, 8, 2, 1, '#939a85', 'studio'],
  ['plaza-07', 107, 125, 9.4, 8, 3, 1, '#d6c098', 'veranda'],
  ['plaza-08', 118, 125, 9.4, 8, 3, 1, '#8d9fa4', 'balcony'],
  ['plaza-09', 107, 156.5, 9.4, 8, 3, -1, '#b38971', 'studio'],
  ['plaza-10', 118, 156.5, 9.4, 8, 3, -1, '#939a85', 'veranda'],
  ['plaza-11', 10, 184, 9.4, 8, 3, 1, '#d6c098', 'balcony'],
  ['plaza-12', 20, 184, 9.4, 8, 3, 1, '#8d9fa4', 'studio'],
  ['plaza-13', 31, 184, 9.4, 8, 3, 1, '#b38971', 'veranda'],
  ['plaza-14', 41, 184, 9.4, 8, 3, 1, '#939a85', 'balcony'],
];

export const eastApproachBuildings = [
  ['junction-01', 21.9, -1.8, 8.9, 9.25, 1, 1, '#cfb18f', 'veranda'],
  ['junction-02', 30.4, -1.2, 7.0, 8.25, 2, 1, '#b5a18a', 'balcony'],
  ['junction-03', 28.27, 25.8, 5.62, 7.5, 1, -1, '#c3b293', 'studio'],
  ['junction-04', 34.18, 25.86, 6.0, 7.3, 1, -1, '#b29175', 'studio'],
];
export const eastShopHeight = 3.72;

export const eastBenches = [[54.0, 61.1], [64.7, 61.1]];
export const eastTrees = [[49.4, 61.6], [55.35, 63.04], [69.3, 61.6], [48.2, 43.3], [65, 43.85], [47.5, 5.1]];
export const eastLamps = [
  [37, 7.6, 5.1], [50, 7.6, 5.1], [66.4, 7.6, 5.1], [79.8, 7.6, 5.1],
  [46.7, 19.6, 5.0], [67, 19.6, 5.0], [53.9, 32, 4.1], [63.9, 43.6, 4.1], [80.9, 43.3, 4.1],
  [47, 54.3, 4.0], [59.6, 55.2, 4.0], [70.1, 54.3, 4.0], [54.9, 63.8, 3.6], [65.5, 63.8, 3.6],
  [68.4, 67.7, 4.1], [77.45, 76.8, 4.2], [59.6, 79.6, 4.0],
  [79.7, 79.4, 4.5], [58.7, 88, 4.0], [72.35, 88.1, 4.2],
];

export function inEastJunction(x, z, margin = 0) {
  if (x < eastJunction.left || x > eastJunction.right - margin) return false;
  const [main, side, lantern] = eastBlocks;
  if (z >= lantern[1]) return x >= lantern[0] + margin && z <= lantern[3] - margin;
  if (z >= side[1] && z < 29.6) return true;
  if (z >= side[1]) return x >= side[0] + margin;
  return z >= main[1] + margin && (x >= side[0] + margin || z <= main[3] - margin);
}

export function eastLocation(x, z) {
  if (!inEastJunction(x, z)) return null;
  if (z >= lanternGate.z) return 'Lantern Row';
  if (x >= eastSquare.left && x <= eastSquare.right && z >= eastSquare.front) return 'Agoo Square';
  return z >= 22.5 ? 'Agoo Lane' : 'East Junction';
}
