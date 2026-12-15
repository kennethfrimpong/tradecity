const nkutoOrigin = 'https://nkutohaven.com';
const nkutoUploads = nkutoOrigin + '/wp-content/uploads/';
const nkutoGalleries = {
  'big-jar-500g': ['2021/12/img_4063.png','2021/12/img_4047.png','2021/12/img_4049.png','2021/12/img_4053.png','2021/12/img_4065.png','2021/12/img_4054.png'],
  'nkuto-balance-350g': ['2022/01/img_4063.png','2022/01/img_4062.png','2022/01/img_4046.png','2022/01/img_4075.png'],
  'nkuto-glo-350g': ['2022/01/img_4064.png','2022/01/img_4044.png','2022/01/img_4047.png','2022/01/img_4074.png'],
  'nkuto-haven-box': ['2022/05/img_1522-scaled.jpeg','2022/05/img_1488-scaled.jpeg','2022/05/img_1406-scaled.jpeg','2022/05/img_1396-scaled.jpeg','2022/05/img_1480-scaled.jpeg','2021/12/c97515e0-9648-42c0-ba1f-689153dfd4ac.jpeg','2021/12/87a50d23-01e9-45ed-b240-d12d7c40a10a.jpeg'],
  'nkuto-haven-lip-therapy-set': ['2022/05/img_1520-scaled.jpeg','2022/05/img_1486-scaled.jpeg','2022/05/img_1513-scaled.jpeg','2022/05/img_1521-scaled.jpeg','2022/05/img_1518-scaled.jpeg','2022/01/img_6162.jpeg','2022/01/img_6157-scaled.jpeg','2022/01/img_1150.jpeg','2022/01/img_3547.jpeg'],
  'nkuto-haven-luxe-shimmer': ['2022/05/img_4050-2.png','2022/05/img_4050-1.png','2022/05/img_4050.png'],
  'nkuto-haven-mini-box': ['2024/12/img_7119.jpeg'],
  'nkuto-haven-oil-blends': ['2022/05/img_4070.png','2022/05/img_4056-1.png'],
  'nkuto-haven-sweet-almond-vitamin-e': ['2022/01/img_4068.png','2022/01/img_4066.png'],
  'nkuto-tea-tree-and-honey-350g': ['2022/01/img_4072.png','2022/01/img_4073.png','2022/01/img_4049.png'],
};
export const nkutoHaven = {
  name: 'Nkuto Haven', currency: 'GHS', category: 'Ghanaian shea skincare', color: '#71502e',
  serviceArea: { scope: 'global' },
  accent: '#f4c557', logo: 'nkuto-logo-light', logoWide: true, source: nkutoOrigin + '/shop/',
  catalog: [
    ['big-jar-500g', 'Big Jar 500g', 'Shea butter · 500 g', 130],
    ['nkuto-balance-350g', 'Nkuto Balance 350g', 'Shea skincare · 350 g', 100],
    ['nkuto-glo-350g', 'Nkuto Glo’ 350g', 'Shea skincare · 350 g', 100],
    ['nkuto-haven-box', 'Nkuto Haven Box', 'Gift set', 320, true],
    ['nkuto-haven-lip-therapy-set', 'Nkuto Haven lip therapy set', 'Lip care set', 45, true],
    ['nkuto-haven-luxe-shimmer', 'Nkuto Haven Luxe Shimmer', 'Body shimmer · 50 mL', 100],
    ['nkuto-haven-mini-box', 'Nkuto Haven Mini Box', 'Gift set', 200, true],
    ['nkuto-haven-oil-blends', 'Nkuto Haven Oil Blends', 'Body oil · 50 mL', 100],
    ['nkuto-haven-sweet-almond-vitamin-e', 'Nkuto Sweet Almond & Vitamin E 350g', 'Sweet almond & vitamin E · 350 g', 100],
    ['nkuto-tea-tree-and-honey-350g', 'Nkuto Tea Tree and Honey 350g', 'Tea tree & honey · 350 g', 100],
  ].map(([id, name, unit, price, unavailable]) => ({
    id, name, unit, price, unavailable: Boolean(unavailable), url: nkutoOrigin + '/product/' + id + '/',
    images: nkutoGalleries[id].map(path => nkutoUploads + path),
  })),
};

export const waakyeWura = {
  comingSoon:true,
  name: 'Waakye Wura', currency: 'GHS', category: 'Waakye & rice meals', color: '#c81025',
  serviceArea: { scope: 'city', name: 'Accra' },
  accent: '#ffffff', logo: 'waakye-wura-logo',
  catalog: [
    ['Waakye Custom Pack', 'Choose a protein with the kitchen', 20, 'da79a54d', true],
    ['Waakye Silver Pack', 'Wele, egg, gari & spaghetti', 36, '8c66a3a9'],
    ['Waakye Gold Pack', 'Egg, spaghetti, gari, vegetables & choice of protein', 70, 'a05cfe3f'],
    ['Waakye Diamond Pack', 'Choice of protein, sausage, wele, egg, spaghetti, gari & vegetables', 90, '8c66a3a9'],
    ['Waakye Platinum Pack', 'Mixed proteins, sausage, egg, wele, plantain, spaghetti, gari & vegetables', 115, '2e0281dd'],
    ['Plain Rice Custom Pack', 'Choose a protein with the kitchen', 20, 'e047f9f0', true],
    ['Plain Rice Bossu Pack', 'Tomato sauce, spaghetti, egg, turkey & vegetables', 73, 'ef0918e8'],
    ['Plain Rice Premium Pack', 'Cowfoot, chicken, sausage, plantain, vegetables, gari & spaghetti', 88, '2450b03a'],
    ['Jollof With Grilled Chicken', 'Served with chilli sauce & salad', 70, '2abc1d32'],
    ['Fried Rice With Grilled Chicken', 'Served with chilli sauce & salad', 70, '2142aa17'],
    ['Water', 'Purified water', 8, 'cb274045'],
  ].map(([name, unit, price, photo, sourceOnly]) => ({name, unit, price, photo:'wura-'+photo, sourceOnly})),
};

export const sipsAndMunchies = {
  comingSoon:true,
  name: 'Sips & Munchies', currency: 'GHS', category: 'Fresh drinks & yogurt', color: '#1b6153',
  accent: '#dbed79',
  catalog: [
    ['Tigernut Juice', 'Chilled bottle'],
    ['Pineapple Juice', 'Chilled bottle'],
    ['Strawberry Yogurt', 'Chilled cup'],
    ['Vanilla Yogurt', 'Chilled cup'],
    ['Brukina', 'Millet & cultured milk'],
  ].map(([name, unit]) => ({name, unit, price:null})),
};

export const accraBrands = {'skin-gourmet':nkutoHaven, ama:waakyeWura, 'sips-munchies':sipsAndMunchies};
export const openingSoon = slot => accraBrands[slot]?.comingSoon === true;
export const catalogProducts = brand => brand.catalog.map(({name, unit, price}) => [name, unit, price ?? 0]);
