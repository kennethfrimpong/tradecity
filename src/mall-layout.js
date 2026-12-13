import { gardenStage, inBounds, mallGarden, mallWing, wingShops } from './mall-wing-layout.js';
import { catalogProducts, nkutoHaven, sipsAndMunchies } from './accra-brand-catalog.js';

export const mall = { left:-12, right:12, front:22, back:48.6 };
export const atrium = { left:-3.46, right:3.46, front:27.65, back:41.48 };
export const bridge = { level:1, front:33.93, back:36.37 };
export const stairs = { left:-5.75, right:.48, front:43.1, back:48.05, turn:-3.64, downLane:44.28, upLane:46.76, width:2.04 };
export const lift = { x:5.58, z:46.47, front:45.23, left:4.34, right:6.82, back:47.83, lobby:[5.58,44.43] };
// Named the way Ghanaian malls are: after the area, with plain floor names.
export const mallName = 'Mango Junction Mall';
export const mallLevels = [
  { number:0, mark:'G', name:'Ground Floor', y:0, shade:'#46746b' },
  { number:1, mark:'1', name:'First Floor', y:4.12, shade:'#a36649' },
  { number:2, mark:'2', name:'Food Court', y:8.24, shade:'#506f96' },
];

const entries = [
  [0,-1,0,'sips-munchies',sipsAndMunchies.name,sipsAndMunchies.category,sipsAndMunchies.color,'drinks',catalogProducts(sipsAndMunchies)],
  [0,1,0,'skin-gourmet',nkutoHaven.name,nkutoHaven.category,nkutoHaven.color,'beauty',catalogProducts(nkutoHaven)],
  [0,-1,1,'books','Page Turner Books','Books & stationery','#7B4FC9','books',[['Pocket notebook','Ruled pages',14],['Sketchbook','A5 paper',28],['Pencil set','Six pencils',12]]],
  [0,1,1,'tech','Ring Ring Mobile','Phone accessories','#138A9C','tech',[['Charging cable','USB-C',35],['Phone stand','Foldable',25],['Earphones','Wired',55]]],
  [1,-1,0,'kiki','Adjoa Studio','Fashion','#D6336C','fashion',[['Printed cotton dress','One garment',380],['Wrap skirt','One garment',210],['Printed headband','One accessory',45]]],
  [1,1,0,'cloth','Wax & Weave','Textiles','#D2492A','fabric',[['Wax print','One yard',38],['Woven scarf','Cotton',55],['Market tote','Lined cotton',45]]],
  [1,-1,1,'casa-trasacco','Casa Mango','Home & living','#C9601A','home',[['Woven side basket','One basket',260],['Ceramic bowl','One bowl',155],['Linen cushion cover','45 × 45 cm',195]]],
  [1,1,1,'decathlon','Stride Sports','Sport & outdoors','#1F7A4D','sport',[['Running shoes','One pair',440],['Training football','Size 5',125],['Sports bottle','650 mL',62]]],
  [2,-1,0,'papaye','Golden Fry','Grill & takeaway','#D9861A','food',[['Jollof & grilled chicken','One plate',64],['Fried rice & chicken','One plate',63],['Fresh juice','One cup',18]]],
  [2,1,0,'pizzaman','Slice & Wing','Pizza & chicken','#C42B3A','food',[['Chicken pizza','Medium',95],['Hot wings','Six pieces',54],['Kelewele','One bowl',24]]],
  [2,-1,1,'osu-coffee','Junction Coffee','Coffee & pastries','#6B3F26','coffee',[['Iced coffee','One glass',30],['Butter croissant','One pastry',22],['Sobolo','One bottle',18]]],
  [2,1,1,'provisions','Junction Mart','Groceries','#2F64C8','grocery',[['Local rice','1 kg bag',24],['Groundnut paste','350 g jar',22],['Hibiscus tea','20 bags',18]]],
];

// The east storefront opens directly onto the concourse. +Z in the fixture
// plan points back out to the mall, the opposite of city +X.
export const haven={left:5.38,right:22.98,front:22.54,back:35.12,x:14.18,z:28.83,
  scaleX:12.58/13,scaleZ:1};
export const havenLocal=(x,z)=>({x:(z-haven.z)/haven.scaleX,z:(haven.x-x)/haven.scaleZ});
export const havenPoint=(x,z)=>[haven.x-z*haven.scaleZ,haven.z+x*haven.scaleX];
export const arcadeShopfrontX = 6.88;
export const arcadeShops = entries.map(([level,wing,bay,id,name,category,color,display,products])=>{
  if(id==='skin-gourmet')return {id,name,category,level,wing,x:haven.x,z:haven.z,point:havenPoint(0,-5.28),
    look:havenPoint(0,-7.63),bounds:haven,color,display,products,food:false,mall:true,flagship:true};
  const z=bay===0?30.35:38.95;
  return { id,name,category,level,wing,x:wing*9.05,z,point:[wing*8.55,z],look:[wing*10.69,z],color,display,products,
    food:['food','coffee','drinks'].includes(display),mall:true };
});
export const mallShops = [...arcadeShops, ...wingShops];
export const mallEntrances = [
  {id:'mall-garden',name:'Garden Court',category:'Mall garden & seating',point:[-21.1,48.3],mall:true,level:0,keywords:'galleria park garden trees fountain benches festival west mall'},
  {id:'mall-stage',name:'Garden Stage',category:'Open-air performance space',point:gardenStage.point,mall:true,level:0,keywords:'mall stage plaza garden show live music fashion runway'},
  {id:'mall',name:mallName,category:'Shopping mall',point:[0,24.4],keywords:'mall entrance shopping centre shops food court ground floor arcade',level:0},
  ...mallLevels.map(floor=>({id:'mall-stairs-'+floor.number,mall:true,level:floor.number,name:'Stairs · '+floor.name,
    category:floor.number===2?'Down to the First Floor':floor.number===1?'Up to the Food Court':'Up to the First Floor',
    point:[1.48,floor.number===2?stairs.upLane:stairs.downLane],look:[-2.8,floor.number===2?stairs.upLane:stairs.downLane],
    keywords:'mall steps staircase stairs floor level '+floor.number})),
];

const within=(x,z,bounds)=>x>bounds.left&&x<bounds.right&&z>bounds.front&&z<bounds.back;
export const insideMall=(x,z)=>inBounds(x,z,mall)||inBounds(x,z,haven)||inBounds(x,z,mallWing);
export function floorNumber(height) {
  if(height>=6.18)return 2;
  return height>=2.06?1:0;
}
export function mallWalkSurface(x,z,level) {
  if(inBounds(x,z,mallWing))return !level||!within(x,z,mallGarden);
  if(level&&x>mall.right&&!inBounds(x,z,mallWing))return false;
  if(!insideMall(x,z)||within(x,z,lift)||within(x,z,stairs))return false;
  return !level||!within(x,z,atrium)||level===bridge.level&&z>bridge.front&&z<bridge.back;
}
export function floorShop(x,z,height) {
  const level=floorNumber(height);
  if(Math.abs(height-mallLevels[level].y)>.45)return null;
  const store=mallStoreAt(x,z,level);
  return store && (store.flagship || store.gallery || Math.abs(z-store.z)<2.65) ? store : null;
}

export function mallStoreAt(x,z,level) {
  if(inBounds(x,z,mallWing))return wingShops.find(store=>store.level===level&&inBounds(x,z,store.bounds))??null;
  return arcadeShops.find(store=>store.level===level&&(store.flagship?inBounds(x,z,haven):Math.abs(x)<=mall.right&&x*store.wing>7.38&&Math.abs(z-store.z)<3.58))??null;
}
