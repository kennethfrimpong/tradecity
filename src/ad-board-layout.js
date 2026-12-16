import {roadsideBoards} from './city-roads.js';
const houseCampaigns = [
  ['wura','Waakye Wura'],['haven','Nkuto Haven'],['drive','DriverGuide'],['pets','SI Pets']
];
export const adBoards = [
  { id: 'east-junction-roof', name: 'East Junction rooftop', x: 43.7, y: 8.62, z: 22.76, width: 9.15, face: -1, design: 'copper' },
  { id: 'junction-road-east-roof', name: 'Junction Road east rooftop', x: 70.4, y: 8.17, z: 3.33, width: 7.75, face: 1, design: 'weft' },
  { id: 'mall-north-facade', name: 'Mall north façade', x: -36.6, y: 10.15, z: 32.93, width: 8.4, face: -1, design: 'weft' },
  { id: 'mall-garden-gallery', name: 'Garden Court upper gallery', x: -36.1, y: 4.14, z: 57.79, width: 4.1, face: -1, design: 'copper', posterOnly: true },
  ...roadsideBoards,
  { id: 'palm-straight', name: 'Palm Circuit · grandstand', x: -26, y: 5.13, z: 236.18, width: 7, face: 1, design: 'weft', posterOnly: true },
  { id: 'sunset-cafe', name: 'Sunset Arena · café', x: 51, y: 3.1, z: 278.54, width: 6, face: -1, design: 'copper', posterOnly: true },
].map((board,i)=>{
  const [house,creative]=houseCampaigns[i%houseCampaigns.length];
  return {...board,house,creative};
});

export const junctionRoofBoards = [
  { id: 'west-roof-akwaaba', name: 'Junction Road west · south roof', x: -34, y: 7.6, z: -.6, face: 1, design: 'akwaaba' },
  { id: 'west-roof-kasa', name: 'West End · south roof', x: -58, y: 7.8, z: -.6, face: 1, design: 'kasa' },
  { id: 'west-roof-bank', name: 'Mall crossing · north roof', x: -18.6, y: 7.95, z: 24.8, face: -1, design: 'bank', width: 7.6 },
  { id: 'west-roof-chale', name: 'West End · north roof', x: -44.5, y: 6.6, z: 24.8, face: -1, design: 'chale' },
];
export const marketBoard = { id: 'market-lane-approach', name: 'Market Lane approach', x: 19.6, z: 3.6, y: 6.8, angle: -.95, width: 6.4, height: 3 };
export const junctionLightboxes = [
  { x: -25.2, z: 6.75, designs: ['chale', 'pharmacy'] },
  { x: -38.6, z: 6.75, designs: ['everyday', 'akwaaba'] },
  { x: -52.4, z: 6.75, designs: ['glow', 'kasa'] },
  { x: -12.8, z: 6.75, designs: ['akwaaba', 'chale'] },
  { x: -35.5, z: 20.6, designs: ['bank', 'frozy'] },
  { x: -50.2, z: 20.6, designs: ['mall', 'glow'] },
];

const creativeName = {
  akwaaba: 'Akwaaba Burger', kasa: 'Kasa Mobile', bank: 'Cedi Trust Bank', chale: 'Chale Chicken',
  mall: 'Mall food court', everyday: 'Everyday Supermarket', frozy: 'Frozy', glow: 'Glow Beauty Salon', pharmacy: 'Nkwa Pharmacy',
};
const creative = (board, design) => ({ ...board, creative: creativeName[design] });
const junctionFaces = junctionRoofBoards.flatMap(roof => {
  const { face, z, width = 7.2 } = roof;
  return [
    creative({ ...roof, z: z + face * .005, width, height: 3.4 }, roof.design),
    creative({ ...roof, id: roof.id + '-rear', name: roof.name + ' (rear)', z: z - face * .16, face: -face, width, height: 3.4 }, 'mall'),
  ];
});
const marketFaces = [
  creative(marketBoard, 'everyday'),
  creative({ ...marketBoard, id: marketBoard.id + '-rear', name: marketBoard.name + ' (rear)',
    x: marketBoard.x - Math.sin(marketBoard.angle) * .2, z: marketBoard.z - Math.cos(marketBoard.angle) * .2,
    angle: marketBoard.angle + Math.PI }, 'frozy'),
];
const pavementFaces = junctionLightboxes.flatMap(({ x, z, designs }, index) => designs.map((design, side) => {
  const direction = side ? -1 : 1;
  const label = direction > 0 ? 'east' : 'west';
  return creative({ id: 'junction-lightbox-' + (index + 1) + '-' + label,
    name: 'Junction Road lightbox ' + (index + 1) + ' (' + label + ')', x: x + direction * .085, z, y: 1.3,
    angle: direction * Math.PI / 2, width: 1.2, height: 2 }, design);
}));

export const measuredBoards = [...adBoards, ...junctionFaces, ...marketFaces, ...pavementFaces];

export const ludoPlacements = ['red','yellow','green','blue'].map(color=>({
  id:'ludo-yard-'+color,name:'Ludo · '+color+' corner'
}));
export const resultPlacement = {id:'park-game-results',name:'Games · Results sponsor strip'};
export const terraceBoard = {id:'terrace-board',name:'Games Terrace · Pavilion board',x:67.35,y:2.2,z:121.09,angle:-Math.PI/2,width:2.85,height:1.25};
export const studioAdPlacements = [...measuredBoards,terraceBoard,...ludoPlacements,resultPlacement];

export const terraceAdBoard={id:'terrace-scoreboard',name:'Games Terrace · promenade board',x:68.1,y:2.35,z:113.2,width:3.25,height:1.625,face:-1};
export const analyticsPlacements=[...studioAdPlacements,terraceAdBoard];
