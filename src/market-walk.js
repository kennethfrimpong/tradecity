// Branch counters share the original merchant's inventory and checkout.
export const marketWalk=[
  ['ama','Waakye Wura',58,317,1,0xc92a26],
  ['sweet-bread','Sweet Bread',72,317,1,0xb25125],
  ['skin-gourmet','Nkuto Haven',94,317,1,0x225640],
  ['sips-munchies','Sips & Munchies',108,317,1,0x096868],
  ['kasa-mobile','Kasa Mobile',52,217,1,0x563689],
  ['kente-threads','Kente Threads',63,217,1,0x8e381f],
  ['table-and-token','Table & Token',103,217,1,0x076c72],
  ['lawnside-refreshments','Lawnside',114,217,1,0x236446],
  ['glow-salon','Glow',61,402,-1,0xa74863],
  ['chale-chicken','Chale Chicken',75,402,-1,0xc5461d],
  ['everyday-supermarket','Everyday',89,402,-1,0x416224],
  ['akwaaba-burger','Akwaaba Burger',103,402,-1,0x025e67],
].map(([slot,name,x,z,face,color],i)=>({slot,x,z,face,color,name,id:'walk-'+slot,
  point:[x,z+face*3.59],look:[x,z],category:'Shopping centre',location:i<4?'Marina Market':i<8?'Arena Row':'Fountain Walk',
  summary:'Explore the '+name+' counter.',keywords:'shop shopping store counter '+name}));
