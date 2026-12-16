import {niches} from './niche-collections.js';
export const mallWing = { left: -65.2, right: -12, front: 33.2, back: 69.2 };
export const mallGarden = { left: -47, right: -25, front: 44, back: 58 };
export const mallConnector = { front: 43.1, back: 48.44 };
export const mallMapCenter = { x: -24.5, z: 45.6 };
export const gardenStage = { x: -35.8, z: 55.6, point: [-35.8, 53.5] };

const tenants = [
  [
    ['Palm Pantry', 'grocery', 'Groceries', '#3b7667', 'Local honey', 38],
    ['Origin Press', 'books', 'Books & stationery', '#8a5056', 'Accra sketchbook', 36],
    ['Baobab Florist', 'home', 'Florist', '#497956', 'Table bouquet', 95],
    ['Circuit Corner', 'tech', 'Electronics', '#42669a', 'USB-C cable', 45],
    ['Gold Coast Bread', 'coffee', 'Bakery', '#915232', 'Butter bread', 22],
    ['Aburi Home', 'home', 'Home & living', '#9b6940', 'Cane basket', 140],
  ],
  [
    ['Loom House', 'fashion', 'Fashion', '#704969', 'Woven cotton scarf', 110],
    ['Cocoa & Clay', 'beauty', 'Skincare', '#99594d', 'Shea hand cream', 52],
    ['Highlife Records', 'tech', 'Music shop', '#3d5e8b', 'Highlife record sleeve', 54],
    ['Cane & Grain', 'home', 'Furniture & décor', '#806246', 'Handwoven table mat', 90],
    ['Side Street Sport', 'sport', 'Sport & outdoors', '#3e6551', 'Training football', 105],
    ['Pattern Room', 'fabric', 'Textiles', '#a46143', 'Printed cotton', 85],
  ],
  [
    ['Pepper & Smoke', 'food', 'Grill', '#a64e36', 'Charcoal chicken', 72],
    ['Palm & Lime', 'coffee', 'Juice bar', '#536849', 'Fresh lime juice', 24],
    ['Coastal Bowl', 'food', 'Chop bar', '#865149', 'Banku & okro', 62],
    ['Terrace Kitchen', 'food', 'Restaurant', '#735b83', 'Red red & plantain', 54],
    ['Garden Roast', 'coffee', 'Coffee & pastries', '#815538', 'Iced coffee', 32],
    ['Dough & Fire', 'food', 'Pizza', '#a4693d', 'Garden vegetable pizza', 78],
  ],
];

const additionalItems = [
  ['Millet flour', 'Pencil set', 'Single stem', 'Phone stand', 'Rock bun', 'Indigo cushion'],
  ['Cotton tote', 'Black soap', 'Record adapter', 'Woven tray', 'Sports bottle', 'Wax-print remnant'],
  ['Charcoal wings', 'Pineapple juice', 'Grilled tilapia', 'Seasonal salad', 'Coconut cake', 'Garlic flatbread'],
];

export const galleryFit = { width: 16.9, depth: 7.65, door: 4.2 };
export const wingShops = tenants.flatMap((floor, level) => floor.map(([name, display, category, color, item, price], index) => {
  const side = index < 3 ? -1 : 1;
  const x = [-56, -39, -22][index % 3];
  const face = side < 0 ? 41.25 : 61.10;
  const back = face + side * galleryFit.depth;
  const niche=level===0?niches[index]:null;
  return {
    id: 'galleria-' + name.toLowerCase().replaceAll(/[^a-z]+/g, '-'), name, display, category, color, location: 'Mango Junction Mall · Garden Court',
    level, side, face, x, z: (face + back) / 2, mall: true, gallery: true,
    ...(niche?{niche,name:niche.name,category:niche.category,color:niche.color,display:niche.display}:{}),
    bounds: { left: x - galleryFit.width/2, right: x + galleryFit.width/2, front: Math.min(face, back), back: Math.max(face, back) },
    point: [x + .32, face + side * 4.27], look: [x + .32, face + side * 6.42],
    products: niche?niche.pieces.map(([,title,details])=>[title,details,null]):[[item, 'One item', price], [additionalItems[level][index], 'One item', Math.round(price * .6)]], food: display === 'food' || display === 'coffee',
  };
}));

export const inBounds = (x, z, {left, right, front, back}) => x >= left && x <= right && z >= front && z <= back;

export const mallForecourt = {left: -69.4, right: mallWing.left, front: 33.12, back: 69.2};
export const mallApproach = {left: mallWing.left - 3.2, right: -61, front: 31.8, back: mallForecourt.front};
