export const courtyardName = 'Palm Court';
export const courtyardBounds = { left: 14.2, right: 36.9, front: 40.82, back: 65.8 };
export const courtyard = [
  { id:'kojo-grill',name:'Kojo’s Grill', sign:'KOJO’S GRILL', tagline:'TILAPIA • BANKU • KELEWELE', category:'Grill & takeaway', food:true, x:19.0,z:47.2,span:6.6,side:1,point:[22.6,47.2],color:'#7b3626',products:[['Grilled tilapia & banku','One plate',52],['Kelewele','One bowl',16],['Sobolo','Chilled bottle',9]] },
  { id:'naa-kitchen',name:'Naa’s Kitchen', sign:'Naa’s Kitchen', tagline:'RICE • STEW • RED RED', category:'Chop bar', food:true, x:32.1,z:49.3,span:7.0,side:-1,point:[28.5,49.3],color:'#375d48',products:[['Red red & plantain','One plate',28],['Jollof with chicken','One plate',38],['Fresh pineapple juice','Chilled cup',12]] },
  { id:'abla-tailor',name:'Abla’s Alterations', sign:'ABLA’S ALTERATIONS', tagline:'HEMS • ZIPS • FITTINGS', category:'Tailoring service', x:19.0,z:55.8,span:6.2,side:1,point:[22.6,55.8],color:'#6e4b69',products:[['Hem a trouser','One garment',20],['Replace a zip','One garment',24],['Adjust a waist','One fitting',30]] },
  { id:'cedi-barber',name:'Cedi Barber Shop', sign:'CEDI BARBER SHOP', tagline:'FADES • LINEUPS • BEARDS', category:'Barber & grooming', x:32.1,z:58.8,span:6.4,side:-1,point:[28.5,58.8],color:'#2d586a',products:[['Low fade','One appointment',30],['Lineup','One appointment',18],['Beard trim','One appointment',15]] },
  { id:'kofi-repairs',name:'Kofi’s Phone Repair', sign:'KOFI’S PHONE REPAIR', tagline:'SCREENS • CHARGERS • CHECKS', category:'Electronics repair', x:19.0,z:62.5,span:5.3,side:1,point:[22.6,62.5],color:'#775b35',products:[['Battery diagnosis','One device check',25],['Screen protector','Fitted',20],['Charging port clean','One device',28]] },
];
export const inCourtyard = (x,z) => x>courtyardBounds.left && x<courtyardBounds.right && z>=courtyardBounds.front && z<courtyardBounds.back;
