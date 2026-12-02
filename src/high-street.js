// Junction Road's high street: every building on the road is a real business you can walk into.
// South side faces north onto the road (front at z 2.6); north side faces south (front at z 22).
// The tenant catalog can be replaced by a vendor without changing the site plan.
import { eastBusinessSpecs } from './east-business-catalog.js';

export const streetWest = -64.3;   // the road runs on into the haze beyond this
const SOUTH = { face: 2.6, dir: 1, depth: 10.15 };
const NORTH = { face: 22.0, dir: -1, depth: 9.8 };

const list = [
  // Flagship quick-service restaurants either side of Aunty Ama's.
  { id:'akwaaba-burger', name:'Akwaaba Burger', kind:'burger', row:SOUTH, x0:-16.0, x1:-5.4, height:4.6,
    category:'Burgers & fries', tagline:'BURGERS • FRIES • SHAKES', brand:'#0FA3A3', accent:'#FF6B4A', ink:'#FFF6E4', food:true,
    products:[['Big Akwaaba burger','Double patty',55],['Spicy shito chicken burger','One burger',48],['Fries','Large',18],['Sobolo shake','Medium cup',22]] },
  { id:'chale-chicken', name:'Chale Chicken', kind:'chicken', row:SOUTH, x0:5.9, x1:16.25, height:4.4,
    category:'Fried chicken', tagline:'CRUNCHY • SPICY • SHARE', brand:'#FF7A1A', accent:'#26211F', ink:'#FFFFFF', food:true,
    products:[['2-piece chicken & fries','One meal',45],['Chale bucket','8 pieces',140],['Spicy wings','Six pieces',38],['Coleslaw','Regular',12]] },
  // West extension, south side.
  { id:'kasa-mobile', name:'Kasa Mobile', kind:'phone', row:SOUTH, x0:-28.0, x1:-16.0, height:4.3,
    category:'Phones & data', tagline:'PHONES • DATA • REPAIRS', brand:'#7B3FE4', accent:'#FFD43B', ink:'#FFFFFF',
    products:[['Kasa 4G smartphone','64 GB',890],['Data bundle','10 GB',20],['Phone case','Clear',35],['Power bank','10,000 mAh',120]] },
  { id:'nkwa-pharmacy', name:'Nkwa Pharmacy', kind:'pharmacy', row:SOUTH, x0:-40.0, x1:-28.0, height:5.2, upper:true,
    category:'Pharmacy & health', tagline:'MEDICINES • ADVICE • CARE', brand:'#1F9D55', accent:'#FFFFFF', ink:'#FFFFFF',
    products:[['Paracetamol','Pack of 20',12],['Oral rehydration salts','Five sachets',10],['Mosquito repellent','100 mL',38],['Vitamin C','30 tablets',45]] },
  { id:'sweet-bread', name:'Sweet Bread Bakery', kind:'bakery', row:SOUTH, x0:-52.0, x1:-40.0, height:4.4,
    category:'Bakery & café', tagline:'TEA BREAD • PASTRIES • COFFEE', brand:'#C2552D', accent:'#F6D7A7', ink:'#FFF4E0', food:true,
    products:[['Sugar bread','One loaf',15],['Meat pie','One pie',12],['Doughnut','Two pieces',8],['Hot chocolate','One mug',10]] },
  { id:'everyday-supermarket', name:'Everyday Supermarket', kind:'grocery', row:SOUTH, x0:-64.0, x1:-52.0, height:5.4, upper:true,
    category:'Supermarket', tagline:'FRESH • GROCERIES • HOUSEHOLD', brand:'#E2322F', accent:'#FFD43B', ink:'#FFFFFF',
    products:[['Long grain rice','5 kg bag',140],['Cooking oil','1.5 L',48],['Tin tomatoes','Six tins',36],['Bottled water','Pack of 12',30]] },
  // West extension, north side (the mall is east of x -12).
  { id:'cedi-trust', name:'Cedi Trust Bank', kind:'bank', row:NORTH, x0:-25.0, x1:-12.2, height:5.6, upper:true,
    category:'Bank', tagline:'SAVINGS • LOANS • TRANSFERS', brand:'#123A6B', accent:'#E8B33A', ink:'#FFFFFF',
    products:[['Open a savings account','Free',0],['Cash withdrawal','At the counter',0],['Card replacement','One card',25]] },
  { id:'kente-threads', name:'Kente Threads', kind:'fashion', row:NORTH, x0:-38.0, x1:-25.0, height:4.6,
    category:'Fashion boutique', tagline:'DRESSES • SHIRTS • KENTE', brand:'#D6336C', accent:'#14112B', ink:'#FFFFFF',
    products:[['Kente-trim shirt','One shirt',220],['Wax-print dress','One dress',340],['Woven sandals','One pair',150]] },
  { id:'mama-esi', name:'Mama Esi’s Chop Bar', kind:'chopbar', row:NORTH, x0:-51.0, x1:-38.0, height:4.2,
    category:'Chop bar', tagline:'FUFU • BANKU • LIGHT SOUP', brand:'#2E6B3F', accent:'#F2C14E', ink:'#FFF3D6', food:true,
    products:[['Fufu & light soup','With goat',55],['Banku & okro stew','With fish',45],['Waakye','With egg',30],['Asaana','Chilled bottle',8]] },
  { id:'glow-salon', name:'Glow Beauty Salon', kind:'salon', row:NORTH, x0:-64.0, x1:-51.0, height:4.4,
    category:'Hair & beauty', tagline:'BRAIDS • NAILS • CUTS', brand:'#9B4DCA', accent:'#FFC2E0', ink:'#FFFFFF',
    products:[['Box braids','One appointment',250],['Manicure','One appointment',60],['Wash & set','One appointment',80]] },
];

// Opening hours (24 h clock), close to what such shops keep in Accra. Fast food runs to midnight.
const HOURS = { burger: [8, 24], chicken: [9, 24], phone: [8, 20], pharmacy: [7, 22], bakery: [6, 21], grocery: [7, 22],
  bank: [8, 17], fashion: [9, 19], chopbar: [7, 21], salon: [8, 20] };
export const isOpenAt = (shop, hour) => hour >= shop.hours[0] && hour < shop.hours[1];
export const opensAt = shop => `${shop.hours[0]}:00`;

// Placement in world space. u runs along the street, v runs from the shopfront (0) to the back wall.
export const businesses = [...list, ...eastBusinessSpecs].map(spec => {
  const { row } = spec, width = spec.x1 - spec.x0, cx = (spec.x0 + spec.x1) / 2;
  const depth = row.depth, face = row.face, dir = row.dir;
  const at = (u, v) => [cx + u, face - dir * v];
  const nearEntrance = spec.kind === 'grocery' && !spec.compact;
  const counterV = spec.compact ? depth - 2.18 : nearEntrance ? 2.6 : spec.kind === 'bank' ? depth - 3.4 : depth - 3.0;
  const counterU = nearEntrance ? width / 2 - 2.6 : 0;
  const zs = [face, face - dir * depth];
  return {
    ...spec, width, depth, face, dir, cx, at, hours: spec.hours ?? HOURS[spec.kind],
    doorU: nearEntrance ? -width / 2 + 3.0 : 0,
    counter: { u: counterU, v: counterV },
    bounds: { left: spec.x0 + .14, right: spec.x1 - .14, front: Math.min(...zs), back: Math.max(...zs) },
    point: at(counterU, counterV + (nearEntrance ? 1.05 : -1.05)),
    look: at(counterU, counterV + (nearEntrance ? -1.2 : 1.2)),
    street: true,
  };
});

export function businessAt(x, z) {
  return businesses.find(({ bounds: b }) => x > b.left && x < b.right && z > b.front && z < b.back) ?? null;
}
// The counter you can order or pay at, when you are standing in front of it.
export function businessCounter(x, z) {
  const shop = businessAt(x, z);
  return shop && Math.hypot(shop.point[0] - x, shop.point[1] - z) < 1.6 ? shop : null;
}
