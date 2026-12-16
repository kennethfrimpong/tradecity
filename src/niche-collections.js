// Keep the address of each original Garden Court unit for existing links and leases.
export const niches={
  0:{id:'fashion',name:'Sélune',title:'Sélune',line:'Couture',category:'Fashion',color:'#582134',stone:'#e4bdb4',display:'fashion',
    pieces:[['dress','Solstice','Carmine silk · pleated skirt','#ac1637'],['dress','Vesper','Black satin · evening length','#251927'],['dress','Paloma','Champagne silk · gold belt','#f1cda8']]},
  1:{id:'clothing',name:'Reed & Loom',title:'Reed & Loom',line:'Clothing',category:'Clothing',color:'#233d42',stone:'#b1c6ba',display:'fabric',
    pieces:[['knit','Harbour','Sea pine · ribbed cardigan','#307467'],['knit','Malt','Oatmeal · brass buttons','#e6c49b'],['knit','Ink','Midnight · contrast trim','#263951']]},
  2:{id:'shoes',name:'Velor',title:'Velor',line:'Footwear',category:'Shoes',color:'#82361d',stone:'#e6b78e',display:'sport',
    pieces:[['shoe','Rally 01','Clay suede · gum outsole','#ce5736'],['shoe','Circuit 02','Olive mesh · ivory laces','#63714d'],['shoe','Coast 03','Lagoon blue · panelled upper','#4686aa']]},
  3:{id:'jewellery',name:'Oréva',title:'Oréva',line:'Fine jewellery',category:'Jewellery & accessories',color:'#143f38',stone:'#b9cdb9',display:'fashion',
    pieces:[['ring','The Canopy','Emerald centre · gold pavé band','#098355'],['bag','Fold','Cognac leather · brass hardware','#9e4524'],['pendant','Blue hour','Sapphire pendant · gold chain','#325cca']]},
  5:{id:'furniture',name:'Casa Sola',title:'Casa Sola',line:'Interiors',category:'Furniture',color:'#4a3024',stone:'#dcc9ae',display:'home',
    pieces:[['chair','Cove','Rust velvet · walnut frame','#bc582b'],['sofa','Terrace','Olive weave · modular sofa','#76804f'],['lamp','Dune','Pleated linen · travertine base','#ead4b3']]}
};
// Identifier-only product studies. No merchant SKU, price or checkout.
const featured = {
  fashion:[
    ['moon','Moon Bag','STAUD · Saddle leather','#934318',0],
    ['pliage','Le Pliage L','Longchamp · Navy canvas','#16223d',5]
  ],
  clothing:[
    ['beanie','Wool Beanie','Colorful Standard · Burned orange','#e36b28',1],
    ['polo','Mesh Polo','Polo Ralph Lauren · Forest green','#164737',6]
  ],
  shoes:[
    ['slide','Adilette','adidas · Adiblue and white','#203854',2],
    ['sandal','Arizona','Birkenstock · Tobacco brown','#94634b',7]
  ],
  jewellery:[
    ['fluted','Charlotte Bold','Mejuri · Gold vermeil','#dba958',3],
    ['bracelet','LOVE Bracelet','Cartier · Classic yellow gold','#ad7c31',8]
  ],
  furniture:[
    ['cabinet','Componibili','Kartell · Three modules in red','#e8000b',4],
    ['table','LACK','IKEA · White side table','#ddd9d1',9]
  ]
};
for(const niche of Object.values(niches))niche.pieces.push(...featured[niche.id]);

// The display locations come from the meshes in the active floor plan.
export function displayIndex(shop,x,z){
  let best=1.95**2,index=3;
  for(const e of shop.exhibits??[]){
    const distance=(e.x-x)**2+(e.z-z)**2;
    if(distance<best){best=distance;index=e.index;}
  }
  return index;
}
