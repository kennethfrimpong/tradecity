import { eastApproachBuildings, eastBuildings, eastShopHeight } from './east-junction-layout.js';

// Tenant names and products are sample data. The permanent slot belongs to the building.
// Store types are inspired by Accra's grocers, takeaway counters, electronics stores and bookshops.
const tenants = {
  'plaza-01': ['Grindhouse Coffee', 'bakery', 'Coffee & pastries', '#183a41', 'Abena', [['House blend', 'One', 30], ['Banana bread', 'One', 16]]],
  'plaza-02': ['Overtime', 'fashion', 'Streetwear', '#973f28', 'Yaw', [['Jersey', 'One', 32], ['Club cap', 'One', 17]]],
  'plaza-03': ['Paper Trail', 'books', 'Stationery', '#32563d', 'Ama', [['Sketch pad', 'One', 34], ['Field notes', 'One', 18]]],
  'plaza-04': ['Bay Audio', 'phone', 'Audio accessories', '#563254', 'Kwesi', [['Earbuds', 'One', 36], ['Braided cable', 'One', 19]]],
  'plaza-05': ['The Spice Room', 'chopbar', 'Local meals', '#183a41', 'Abena', [['Waakye bowl', 'One', 38], ['Jollof rice', 'One', 20]]],
  'plaza-06': ['Ribbon & Reed', 'home', 'Homewares', '#973f28', 'Yaw', [['Reed basket', 'One', 40], ['Clay vase', 'One', 21]]],
  'plaza-07': ['Parkside Provisions', 'grocery', 'Food & drink', '#32563d', 'Ama', [['Fruit basket', 'One', 42], ['Picnic box', 'One', 22]]],
  'plaza-08': ['Pace Club', 'fashion', 'Activewear', '#563254', 'Kwesi', [['Running top', 'One', 44], ['Visor', 'One', 23]]],
  'plaza-09': ['Courtside', 'burger', 'Burgers & lunch', '#183a41', 'Abena', [['Classic burger', 'One', 46], ['Grilled wrap', 'One', 24]]],
  'plaza-10': ['Green Shelf', 'books', 'Books & gifts', '#973f28', 'Yaw', [['Pocket guide', 'One', 48], ['Postcards', 'One', 25]]],
  'plaza-11': ['Caddie Club', 'fashion', 'Golf apparel', '#32563d', 'Ama', [['Polo shirt', 'One', 50], ['Golf glove', 'One', 26]]],
  'plaza-12': ['Mile Zero', 'phone', 'Travel accessories', '#563254', 'Kwesi', [['Battery pack', 'One', 52], ['Travel adaptor', 'One', 27]]],
  'plaza-13': ['Sourdough Social', 'bakery', 'Bakery', '#183a41', 'Abena', [['Rye loaf', 'One', 54], ['Croissant', 'One', 28]]],
  'plaza-14': ['Podium Goods', 'home', 'Gifts & design', '#973f28', 'Yaw', [['Travel mug', 'One', 56], ['Poster print', 'One', 29]]],
  'junction-01': ['Mango Basket', 'grocery', 'Neighbourhood grocer', '#465b3c', 'Adjoa', [['Fresh plantain','One bunch',18],['Tomatoes','Small basket',15],['Local eggs','Six',20]]],
  'junction-02': ['Ampere Mobile', 'phone', 'Phones & accessories', '#374c68', 'Emmanuel', [['Braided USB-C cable','Two metres',48],['Screen protector','Fitted',25],['Travel charger','One',65]]],
  'junction-03': ['Blue Tin Kitchen', 'chopbar', 'Ghanaian meals', '#20494b', 'Naa', [['Red red and plantain','One plate',35],['Jollof and grilled chicken','One plate',58],['Sobolo','Chilled bottle',12]]],
  'junction-04': ['Copper Trim', 'salon', 'Barber & grooming', '#59403a', 'Kwesi', [['Low fade','One appointment',40],['Beard trim','One appointment',22],['Hair wash','One service',24]]],
  'east-01': ['Junction House', 'grocery', 'Groceries & home goods', '#465e43', 'Akosua', [['Aromatic rice','5 kg',110],['Groundnut oil','1 litre',42],['Woven shopping basket','One',36]]],
  'east-02': ['Copper Pot Chicken', 'chicken', 'Chicken & rice', '#6e3526', 'Yaw', [['Grilled chicken and jollof','One meal',58],['Fried chicken and chips','One meal',52],['Shito','Small pot',8]]],
  'east-03': ['Common Page', 'books', 'Books & stationery', '#43516e', 'Emefa', [['Accra walking guide','Paperback',54],['Ruled notebook','A5',24],['Fine-point pens','Set of three',19]]],
  'east-04': ['Kite Circuit', 'phone', 'Electronics & accessories', '#2d5663', 'Kweku', [['Wireless earbuds','One pair',160],['Power bank','10,000 mAh',135],['USB-C hub','Four ports',92]]],
  'east-05': ['Weft & Palm', 'fashion', 'Printed fabrics & clothing', '#634765', 'Esi', [['Printed cotton','One yard',52],['Kente-trim shirt','One shirt',210],['Woven market tote','One bag',68]]],
  'east-06': ['Tamarind Coffee Room', 'bakery', 'Coffee & pastries', '#674637', 'Ama', [['Iced coffee','Medium cup',26],['Meat pie','One pie',18],['Coconut bread','One loaf',27]]],
  'east-07': ['Palm Care', 'pharmacy', 'Personal care', '#2e6260', 'Abena', [['Hand wash','250 mL',28],['Mosquito repellent','100 mL',42],['Sun cream','50 mL',63]]],
  'east-08': ['Pencil & Post', 'books', 'Books & gifts', '#66404d', 'Nana', [['Market postcard set','Set of four',26],['Pocket sketchbook','A6',29],['Children’s storybook','Paperback',48]]],
  'east-09': ['Kite Counter', 'burger', 'Burgers & fries', '#4e592b', 'Kofi', [['Shito chicken burger','One burger',44],['Beef burger','One burger',52],['Spiced fries','Medium',20]]],
  'east-10': ['Cane & Clay Home', 'home', 'Homewares & décor', '#735947', 'Efua', [['Handwoven tray','Medium',76],['Stoneware mug','One',48],['Cotton cushion','One',92]]],
  'east-11': ['Relay Fix', 'phone', 'Phone repair', '#494c72', 'Kojo', [['Battery check','One device',28],['Charging-port clean','One device',24],['Screen protector','Fitted',25]]],
  'east-12': ['Agoo Cut Room', 'salon', 'Barber & grooming', '#524239', 'Kwame', [['Lineup','One appointment',23],['Low fade','One appointment',42],['Beard tidy','One appointment',24]]],
  'east-13': ['Salt & Ember', 'chopbar', 'Ghanaian grill', '#793d2b', 'Akua', [['Banku and grilled tilapia','One plate',74],['Kelewele','One bowl',19],['Fresh pineapple juice','Chilled cup',18]]],
  'east-14': ['Laneway Department Store', 'home', 'Household & lifestyle', '#466258', 'Adwoa', [['Enamel kitchen set','Three pieces',105],['Laundry basket','One',78],['Desk lamp','One',115]]],
  'lantern-01': ['Hearth Bread', 'bakery', 'Bakery & café', '#654720', 'Dede', [['Tea bread','One loaf',20],['Cinnamon roll','One',18],['Ginger tea','One pot',16]]],
  'lantern-02': ['Market Loom', 'fashion', 'Fabrics & tailoring', '#563f61', 'Aba', [['Cotton yardage','One yard',49],['Trouser hem','One garment',30],['Lined shirt','One',170]]],
  'lantern-03': ['Nectar Mini Mart', 'grocery', 'Quick groceries', '#565d34', 'Sena', [['Pineapple','One',15],['Groundnuts','One pouch',10],['Cold water','One bottle',5]]],
  'lantern-04': ['Bright Palm', 'pharmacy', 'Personal care', '#356054', 'Ayele', [['Soap','Two bars',21],['Travel first-aid kit','One kit',64],['Hand sanitizer','100 mL',23]]],
  'lantern-05': ['Garden Fork', 'chopbar', 'Ghanaian meals', '#70472f', 'Mansa', [['Waakye and egg','One plate',35],['Yam and palava sauce','One plate',42],['Asaana','Chilled bottle',11]]],
  'lantern-06': ['Atlas Cycle & Home', 'home', 'Cycling & home goods', '#304968', 'Nii', [['Bike bell','One',35],['Bicycle basket','One',82],['Rechargeable lantern','One',89]]],
};
const foodKinds = new Set(['bakery', 'chicken', 'burger', 'chopbar']);

export const eastBusinessSpecs = [...eastApproachBuildings, ...eastBuildings].map(([id, x, z, width, depth, , dir, facade, frontage]) => {
  const [name, kind, category, brand, clerk, products] = tenants[id];
  const face = z + dir * depth / 2;
  const plaza=id.startsWith('plaza-');
  const location = plaza?(z>175?'Gallery Arcade':z>100?'Park Exchange':'East Exchange'):id.startsWith('lantern') ? 'Lantern Row' : id.startsWith('junction') ? 'Junction Road' : z > 29 ? 'Agoo Lane' : 'East Junction';
  const district = plaza?location:location === 'Lantern Row' ? 'lantern' : z < 4 ? 'east-south' : z > 44 ? 'square' : 'east';
  return {
    id, name, kind, category, tagline: category.toUpperCase(), brand, accent: '#f1c899', ink: '#fff7e7', clerk,
    products, food: foodKinds.has(kind), compact: true, row: { face, dir, depth },
    x0: x - width / 2, x1: x + width / 2, height: eastShopHeight, facade, frontage,
    location, district, hours: [0, 24],
  };
});
