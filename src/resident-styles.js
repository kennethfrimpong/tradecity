// Adult silhouettes. Horizontal scale, height, depth, then extra fullness at
// waist, hip and chest. Gameplay collision bounds are shared by every player.
export const builds = {
  petite:  [.93,.91,.98, .04,.06,0],
  lean:    [.93,1.06,.93, -.05,0,0],
  tall:    [1.03,1.10,1.04, 0,.01,.03],
  athletic:[1.10,1.035,1.07, -.06,0,.12],
  broad:   [1.15,1.02,1.15, .09,.04,.11],
  compact: [1.06,.93,1.06, .12,.08,.02],
  curvy:   [1.04,.995,1.09, .05,.18,.06],
  fuller:  [1.14,.965,1.17, .31,.14,.08],
  solid:   [1.18,1.065,1.19, .2,.09,.12],
};

// Each outfit belongs to a particular adult, never to a geographic category.
// Fit uses the same skeleton under both the everyday and collected wardrobe.
export const citizens = [
  {name:'Iden',title:'Track jacket',id:'visitor',portrait:'iden',build:'athletic',top:'#9b3a29',bottom:'#2d3139',print:5},
  {name:'Keiko',title:'Court linen',id:'reader',portrait:'keiko',build:'petite',top:'#314956',bottom:'#343437',garment:'linen-court'},
  {name:'Flynn',title:'Harbour rugby',id:'browser',portrait:'flynn',build:'lean',top:'#30554b',bottom:'#b69f7f',print:6},
  {name:'Zadie',title:'Coral skirt set',id:'customer',portrait:'zadie',build:'curvy',top:'#ae4e49',bottom:'#673236',garment:'kaba-coral'},
  {name:'Rami',title:'Ochre overshirt',id:'browser',portrait:'rami',build:'broad',top:'#bf8243',bottom:'#393d43',print:7},
  {name:'Marisol',title:'Lilac cable knit',id:'reader',portrait:'marisol',build:'fuller',top:'#b99cbb',bottom:'#4c3e51',print:8},
  {name:'Prakash',title:'Ink tunic',id:'browser',portrait:'prakash',build:'compact',top:'#496b86',bottom:'#33435a',garment:'fugu-indigo'},
  {name:'Greta',title:'Poppy cardigan',id:'reader',portrait:'greta',build:'tall',top:'#a3343c',bottom:'#403831',print:9},
  {name:'Dani',title:'Forest checks',id:'browser',portrait:'dani',build:'solid',top:'#3c644e',bottom:'#303c49',print:10},
];

// Matched to previously empty pavement stops. Keep the original 42 IDs stable.
export const arrivals = [
  {name:'Tola',voice:'f',model:'customer',portrait:'tola',build:'fuller',gait:'stroll',top:'#bd7441',bottom:'#342642',print:9,side:'north',start:[-26,20.45]},
  {name:'Jin',voice:'m',model:'browser',portrait:'jin',build:'lean',gait:'quick',top:'#243445',bottom:'#7f796e',print:5,side:'east',start:[67,20.5]},
  {name:'Arthur',voice:'m',model:'browser',portrait:'arthur',build:'solid',gait:'measured',top:'#565244',bottom:'#4f4441',print:10,side:'square',start:[63.1,55.7]},
  {name:'Nila',voice:'f',model:'reader',portrait:'nila',build:'petite',gait:'long',top:'#806389',bottom:'#573d4f',print:8,side:'east-south',start:[49.1,5.4]},
  {name:'Bento',voice:'m',model:'browser',portrait:'bento',build:'athletic',gait:'balanced',top:'#7f3339',bottom:'#414346',print:6,side:'lantern',start:[69.5,68.6]},
  {name:'Maame',voice:'f',model:'customer',portrait:'maame',build:'compact',gait:'measured',top:'#356f67',bottom:'#403943',print:8,side:'south',start:[-61,5.55]},
  {name:'Cleo',voice:'f',model:'reader',portrait:'cleo',build:'tall',gait:'balanced',top:'#436c9a',bottom:'#524036',print:7,side:'Gallery Arcade',start:[17,191.4]},
  {name:'Benji',voice:'m',model:'visitor',portrait:'benji',build:'broad',gait:'stroll',top:'#573748',bottom:'#464a4d',print:3,side:'East Exchange',start:[119,44]},
  {name:'Moana',voice:'f',model:'reader',portrait:'moana',build:'curvy',gait:'quick',top:'#bd6546',bottom:'#334454',print:5,side:'east',start:[40,20.4]},
];

// Separate colour, weave and trouser cycles keep neighbouring seats distinct.
const tops=['#704056','#37687c','#bf7844','#384239','#bb4b46','#394368','#3c776b','#86718f','#d1b492','#673a32','#7a853b'];
const bottoms=['#252632','#5e4747','#2e4653','#453e39','#74614a'];
export function crowdOutfit(slot){
  return {top:tops[slot%tops.length],bottom:bottoms[slot%bottoms.length],print:slot%4===3?0:5+(slot%6)};
}
