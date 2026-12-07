export const terraceShops = [
  {id:'lawnside-refreshments',name:'Lawnside Refreshments',category:'Snacks and drinks',food:true,
    x:73.35,z:117.5,color:'#355b47',trim:'#dfb273',subtitle:'SOBOLO · JUICE · SNACKS',
    products:[['Hibiscus sobolo','Chilled bottle',12],['Tigernut juice','Chilled bottle',15],['Plantain chips','Sea salt pouch',7]]},
  {id:'table-and-token',name:'Table & Token',category:'Board games and accessories',
    x:73.8,z:129.25,color:'#443c61',trim:'#d8bc91',subtitle:'GAMES · PIECES · DICE',
    products:[['Mancala seeds','Set of 48 seeds',14],['Domino set','Double-six set',30],['Travel chess set','Folding board and pieces',55],['Ludo dice','Pair of dice',5]]},
].map(shop=>({...shop,street:true,location:'Games Terrace',point:[shop.x-1.3,shop.z],mapPoint:[shop.x,shop.z],look:[shop.x+.7,shop.z],
  summary:shop.food?'Pick up a drink or a snack between matches.':'Find board games, spare pieces and dice.',
  arrival:'Enter from the terrace and walk up to the counter.'}));

export function terraceShopAt(x,z,y) {
  if(Math.abs(y)>.45)return null;
  return terraceShops.find(shop=>x>shop.x-2&&x<shop.x+.57&&Math.abs(z-shop.z)<1.2);
}
