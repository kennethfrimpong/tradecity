export const gardenDistrict = { left: 14.2, right: 49.2, front: 65.8, back: 100.2 };
export const gardenGate = { x: 25.8, width: 5.8 };
export const exchangeBounds = { left: 29.5, right: 47.9, front: 69.1, back: 91 };
export const gardenBounds = { left: 15.1, right: 27.7, front: 71.3, back: 96.5 };
export const grove = [
  [16.9,75.7],[16.8,84.15],[16.9,91.8],[25.9,75.5],[25.95,86.65],[26.1,92.1],
  [19.6,79.8],[24.2,80.7],[19.4,87.0],[23.4,90.3],[30.1,94.2],[42.6,95.25],
];
export const gardenLamps = [[27.8,74.1],[23.9,89.79],[31.9,90.10],[32.9,80.05],[44.8,80.05]];
export const gardenWalk = [[21.45,73.5],[18.25,80.1],[18.25,92.7],[25,94.35],[25,81.45],[21.45,73.5]];

export const exchange = {
  id: 'garden-exchange', name: 'Garden Exchange', category: 'Covered shopping centre',
  point: [31.1,80.05], look: [43.9,80.05], keywords: 'mall shops shopping pavilion retail garden exchange',
};
export const garden = {
  id: 'palm-gardens', name: 'Palm Gardens', category: 'Park & social space',
  point: gardenWalk[0], look: [21.45,85.2], keywords: 'park recreation walking loop benches pavilion meet palms garden',
};

const entries = [
  ['volt-cycle','Volt Cycle Works','Bikes & cycling','bikes','#24645e',34.2,73.75,1,[['City helmet','Adjustable',165],['Bike bell','Alloy',35],['Bottle cage','One mount',38]]],
  ['clay-cane','Clay & Cane','Ceramics & woven goods','craft','#925440',43.25,73.75,1,[['Woven fruit basket','Medium',115],['Glazed mug','One mug',68],['Incense dish','Stoneware',48]]],
  ['sankofa-print','Sankofa Print Lab','Prints & stationery','prints','#534b72',34.2,86.31,-1,[['Junction route print','A3',85],['Market postcards','Set of four',32],['Pocket sketchbook','A6',42]]],
  ['greenroom','Greenroom Plants','Plants & pots','plants','#5d6541',43.25,86.31,-1,[['Snake plant','Small pot',68],['Terracotta pot','15 cm',32],['Potting mix','2 L',26]]],
];
export const exchangeShops = entries.map(([id,name,category,display,color,x,z,front,products]) => ({
  id,name,category,display,color,x,z,front,products,centre:exchange.name,
  point:[x,z+front*1.07], look:[x,z-front*1.55],
  keywords:`Garden Exchange mall ${products.flat().join(' ')}`,
}));

function within(x,z,bounds) {
  return x > bounds.left && x < bounds.right && z >= bounds.front && z < bounds.back;
}
export const inExchange = (x,z) => within(x,z,exchangeBounds);
export const inGarden = (x,z) => within(x,z,gardenBounds);
export const inGardenDistrict = (x,z) => within(x,z,gardenDistrict);
export function exchangeShop(x,z) {
  return exchangeShops.find(shop => Math.abs(shop.x-x)<3.34 && Math.abs(shop.z-z)<2.95);
}
