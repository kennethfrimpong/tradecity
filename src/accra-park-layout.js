// The same geometry drives visuals, collision, wayfinding and validation on the room worker.
export const accraPark = { left:4, right:81, front:100.2, back:177 };
export const parkGate = { x:25.8, width:9 };
export const parkArrival = {id:'accra-park',name:'Accra Park',description:'Great Lawn, waterside walk and hedge maze',x:25.8,z:111,yaw:Math.PI,pitch:.15};
export const mazeStart = [26, 113.1];
export const mazeArrival = {id:'hedge-maze',name:'Hedge Maze',description:'Hedge maze entrance',x:mazeStart[0],z:mazeStart[1]-1,yaw:Math.PI,pitch:.15};
export const mazeCourse = 'accra-hedge-1';
const left=8, front=116, size=4, width=9, depth=10;
const count=width*depth;
const start=4, finish=width*(depth-1)+7;
const walls=Array.from({length:count},()=>[true,true,true,true]);
const visited=new Set([start]);
const stack=[start];
const directions=[[0,-1],[1,0],[0,1],[-1,0]];
let seed=0x281189;
function random(max) {
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return Math.floor(seed/4294967296*max);
}
function neighbor(index,direction) {
  const [dx,dz]=directions[direction], x=index%width+dx, z=Math.floor(index/width)+dz;
  return x>=0&&x<width&&z>=0&&z<depth ? z*width+x : -1;
}
function open(index,direction,next) {
  walls[index][direction]=walls[next][(direction+2)%4]=false;
}
while(stack.length){
  const index=stack.at(-1), options=directions.map((_,d)=>[d,neighbor(index,d)]).filter(([,next])=>next>=0&&!visited.has(next));
  if(!options.length){stack.pop();continue;}
  const [d,next]=options[random(options.length)];
  open(index,d,next); visited.add(next); stack.push(next);
}
// A few links create route choices and make the return leg less predictable.
for(const [index,d] of [[4,1],[16,2],[28,2],[39,1],[49,2],[68,1],[72,1],[78,2]])open(index,d,neighbor(index,d));
walls[start][0]=false;
walls[finish][2]=false;
const center = index => [left+((index%width)+.5)*size, front+(Math.floor(index/width)+.5)*size];
const near = (a,b,distance) => Math.hypot(a[0]-b[0],a[1]-b[1])<=distance;
export const mazeFinish = [center(finish)[0],front+depth*size+2.3];
export const mazeCheckpoints = [18, 43, 82].map(center);
export const mazeCheckpointCount=mazeCheckpoints.length;
export function mazeWaymarks(at=Date.now()) {
  const week=Math.floor((at+3*86_400_000)/(7*86_400_000));
  const pools=[[10,14,18,20,24,30],[34,41,43,47,50,53],[61,66,71,76,82,86]];
  return pools.map((cells,index)=>center(cells[(week*(index+1)+index)%cells.length]));
}
export const mazeBounds = { left:left-1.3, right:left+width*size+1.3, front:110.4, back:160.7 };
export const hedgeHeight = 2.45;
export const hedgeThickness = .52;
export const mazeWalls=[];
for(let index=0;index<count;index++){
  const [x,z]=center(index), [north,east,south,west]=walls[index];
  if(north)mazeWalls.push({x,z:z-size/2,w:size+hedgeThickness,d:hedgeThickness});
  if(west)mazeWalls.push({x:x-size/2,z,w:hedgeThickness,d:size+hedgeThickness});
  if(east&&index%width===width-1)mazeWalls.push({x:x+size/2,z,w:hedgeThickness,d:size+hedgeThickness});
  if(south&&index>=count-width)mazeWalls.push({x,z:z+size/2,w:size+hedgeThickness,d:hedgeThickness});
}

export const parkPaths = [
  [[25.8,100.1],[25.8,110.6],[47.7,110.6],[51.6,117.6],[51.6,136.4],[50.3,146.1],[46.6,157.8],[47.7,166],[60.4,171.2],[75.4,165.9],[76.2,143.4],[76.4,126.3],[70.4,113.8],[59.8,110.7],[47.7,110.6]],
  [[25.8,110.6],mazeStart,[26,118]],
  [[38,153],mazeFinish,[46.6,157.8]],
  [[51.6,136.4],[60.2,138],[69.2,136.4],[76.2,133.6]],
  [[62,107.51],[62,110.65]],
  [[47.7,166],[57.2,163.4],[63.6,163.4],[69.9,159.6],[75.4,159.5]],
];
export const parkStepSurface = (x,z) => {
  if(x>8&&x<44&&z>116&&z<156)return 'trail';
  if(x>54.1&&x<73.9&&Math.abs(z-163.4)<1.04)return 'stone';
  for(const [index,path] of parkPaths.entries()){
    const width=index===0?1.61:index===3?1.47:1.10;
    for(let i=1;i<path.length;i++){
      const [ax,az]=path[i-1], [bx,bz]=path[i], dx=bx-ax,dz=bz-az;
      const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
      if(Math.hypot(x-ax-t*dx,z-az-t*dz)<=width)return 'trail';
    }
  }
  return 'grass';
};
export const parkLamps = [[22.2,103],[30,109],[43.2,110.5],[50,117],[50,127],[51.5,138],[46.3,152],[43.9,159],[49,166],[56,169],[72,168],[75.8,155],[75,142],[74,126],[70,115],[62.1,108.47],[77.2,108.37],[21.4,113.4],[33,113.3],[55.6,137.7],[66.5,136.9]];
export const insidePark = (x,z) => x>accraPark.left && x<accraPark.right && z>=accraPark.front && z<accraPark.back;
export const atMazeStart = (x,z) => near([x,z],mazeStart,2.55);
export const atMazeFinish = (x,z) => near([x,z],mazeFinish,1.45);
export const inMazeCourse = (x,z) => x>mazeBounds.left && x<mazeBounds.right && z>mazeBounds.front && z<mazeBounds.back;
export const mazeMarkerAt = (x,z,points=mazeCheckpoints) => points.findIndex(point=>near([x,z],point,1.13));

export const parkPlace = {id:parkArrival.id,name:parkArrival.name,category:'Park & recreation',point:mazeStart,look:[26,131],
  keywords:'park hedge maze friends solo race leaderboard landscape lawn pond palm gardens exchange'};

export const parkTrees = [
  [18,103,6,1],[22,106,6.3,1],[30,104,6.7,1],[35,107,6.8,1],[40,104,7.1],[6.8,109,6],[12.7,110,5],
  [17,114,5.4,1],[31,114,6,1],[37,112.4,5.6,1],[43,113,6],[47.2,117,6.4],[48.5,124,7.2],[48.1,131,6],
  [47.2,139,7],[47.5,147,6.5],[45.8,151.5,6],[42,160,6.8],[45.6,164,7],[51,168.9,8],[57,172.6,7],
  [65,173.3,8.7],[70,171.8,7.6],[77.3,170.4,8.2],[78.6,159.5,6.2],[78,152.7,7.4],[79,144,8.4],[77.8,135.8,7.1],
  [78.7,128.1,7.8],[71.5,111,6.8],[67.1,109.2,6.4],[61.6,106.6,7.2],[56.4,107.5,6.7,1],[52.3,107.1,5.6,1],
  [48.75,120.2,7.2],[69.2,119,6.8],[54.8,134.8,6.8],[72.9,131.5,6.9],[63.6,144,7.5],[71.5,144,6.8],
  [57.8,145,6.4],[52.8,151,6.4],[50.6,160.9,7.2],[66.6,168.6,7],[75.4,161.1,6.4],
  [6.3,119,6.1],[6.4,130,5.8],[6.3,138.7,7.3],[6.3,148.8,7.4],[7.1,157.5,7.2],[18.3,166.4,7.8],
  [19,161.4,6.8],[26,166.2,7.7],[28.7,164,7.3],[10.1,171,7.8],[23.7,172.6,8.0],[35.8,172.7,8.0],
];
export const pondCenter=[64.6,158];
export const pondOutline=Array.from({length:52},(_,i)=>{
  const angle=i/52*Math.PI*2;
  const ripple=1+.085*Math.cos(angle*3-.56)+.048*Math.sin(angle*5);
  return [pondCenter[0]+10.1*ripple*Math.cos(angle),pondCenter[1]+10.0*ripple*Math.sin(angle)];
});
export const pondBands=Array.from({length:44},(_,index)=>{
  const d=.5,z=147.3+d*(index+.5);
  const intersections=pondOutline.flatMap(([x0,z0],i)=>{
    const [x1,z1]=pondOutline[(i+1)%pondOutline.length];
    return (z0<=z&&z1>z)||(z1<=z&&z0>z)?[x0+(x1-x0)*(z-z0)/(z1-z0)]:[];
  }).sort((a,b)=>a-b);
  if(intersections.length<2)return null;
  const first=intersections[0],last=intersections.at(-1);
  return {x:(first+last)/2,z,w:last-first,d};
}).filter(Boolean);
export const parkBackdropTrees=Array.from({length:23},(_,i)=>{
  if(i<12)return [3+i*7.4,180+(i%3)*4.3,7.9+i%5*1.1];
  return [85+(i%3)*3.8,103+(i-12)*7.2,8.5+i%4*1.37];
});

// The terrace is beside the lawn pavilion, outside the main walking lanes.
export const gamesTerrace={left:52.37,right:67.26,front:112.4,back:134.65};
export const gamesPlace={
  id:'park-games',name:'Games Terrace',category:'Park recreation',location:'Accra Park',
  point:[62.7,113.2],look:[64.6,115.4],keywords:'chess oware ludo dominoes checkers board games table terrace courtyard recreation',
};
export const wallOfFamePlace={
  id:'park-wall-of-fame',name:'Wall of Fame',category:'Park recreation',location:'Games Terrace',
  point:[62.65,113.9],look:[62.65,112.4],activity:'Open weekly standings',keywords:'leaderboard rankings scores games winners',
};
export const wallOfFameArrival={
  id:wallOfFamePlace.id,name:wallOfFamePlace.name,description:'Weekly game rankings',
  x:wallOfFamePlace.point[0],z:wallOfFamePlace.point[1],yaw:0,pitch:.09,
};
export const parkGameSections=[
  {id:'chess',name:'Chess',z:115.4,color:'#415575',seats:2},
  {id:'oware',name:'Mancala',z:120.3,color:'#79583c',seats:2},
  {id:'ludo',name:'Ludo',z:124.5,color:'#436b60',seats:4},
  {id:'dame',name:'Checkers',z:128.7,color:'#675468',seats:2},
  {id:'dominoes',name:'Dominoes',z:132.7,color:'#76534c',seats:4},
];
export const parkPavilionGames=[
  {id:'kite-calabash',name:'Kite & Calabash',color:'#9e7239',seats:4,spots:[[31.95,104.7],[37.25,105.10]]},
  {id:'dots',name:'Dots and Boxes',color:'#625c83',seats:2,spots:[[41.55,107.5],[46.1,107.5]]},
  {id:'eight-ball',name:'8-Ball',color:'#4c7a6a',seats:2,spots:[[8.4,104.9],[14.65,104.9]]},
];
export const parkGameTables=[...parkGameSections.flatMap(section=>[64.6,60.65,56.7,53.75].map((x,index)=>({
  ...section,x,station:'ABCD'[index],tableId:`${section.id}-${'abcd'[index]}`,
}))), ...parkPavilionGames.flatMap(({spots,...game})=>spots.map(([x,z],index)=>({
  ...game,x,z,station:'AB'[index],tableId:`${game.id}-${'ab'[index]}`,annex:true,
})))];

export function parkGameSeat(table,side) {
  const across=Math.abs(side)===2;
  return {x:table.x+(across?Math.sign(side)*1.02:0),y:.04,z:table.z+(across?0:side*(table.id==='eight-ball'?1.4:.77)),
    facing:across?-Math.sign(side)*Math.PI/2:side<0?Math.PI:0,label:table.name+' seat'};
}

export function parkGamePlace(tableId, index) {
  const table = parkGameTables.find(table => table.tableId === tableId);
  const side = [-1, 1, -2, 2][index];
  if (!table || !side || index >= table.seats) return null;
  const spot = parkGameSeat(table, side);
  const dx = Math.sin(spot.facing), dz = -Math.cos(spot.facing);
  return { ...spot, tableId, index, approaches: [-1, 1].map(sign =>
    [spot.x - dx * .24 + dz * .59 * sign, spot.z - dz * .24 - dx * .59 * sign]) };
}

export function nearestParkTable(x,z,y,radius=2.12,match=()=>true){
  if(Math.abs(y)>=.65)return null;
  let closest=null;
  for(const table of parkGameTables){
    if(!match(table))continue;
    const distance=Math.hypot(x-table.x,z-table.z);
    if(distance<radius){radius=distance;closest=table;}
  }
  return closest;
}

export function nearParkTable(id,x,z,y,radius=2.12){
  return Boolean(nearestParkTable(x,z,y,radius,table=>table.id===id||table.tableId===id));
}
export const terraceArrival = { id:'games-terrace', name:'Games Terrace', description:'Chess, Mancala, Ludo, Checkers and Dominoes',
  x:62.9,z:120.3,yaw:Math.PI/2,pitch:.15 };
export const parkTableArrivalId=tableId=>'terrace-'+tableId;
export const parkTableArrivals=parkGameTables.map(table=>{
  // Pool is played standing: arrive square to the middle of the long rail, with the
  // camera behind you on the Park Walk rather than over a hedge.
  const pool=table.id==='eight-ball'&&parkGamePlace(table.tableId,0);
  const [x,z]=pool?[table.x,pool.approaches[0][1]]:table.annex?parkGamePlace(table.tableId,0).approaches[0]:[
    table.x+{A:-1.6,B:1.6,C:0,D:0}[table.station],table.z+('CD'.includes(table.station)?-1.62:0),
  ];
  return {id:parkTableArrivalId(table.tableId),name:`${table.name} · Table ${table.station}`,
    description:table.annex?'Accra Park':'Games Terrace',x,z,yaw:Math.atan2(table.x-x,z-table.z),pitch:.15,
    ...(table.annex ? {} : { boardTable:{ tableId:table.tableId, x:table.x, z:table.z } })};
});

export const parkAccess = {
  approach:[69.24,87.5,73.70,96.46],
  lot:[61.3,96.46,80.15,107.62],
  bays:[63.0,66.3,68.9,71.5,74.1,76.7,79.3],
  crossingX:62,
};
export const parkParkingPlace = {id:'park-parking',name:'Accra Park parking',category:'Transport',location:'Lantern Row',
  point:[62.1,109.6],look:[66.7,104.3],keywords:'car park parking park road lot drop off lantern row access'};

export const parkBenches = [
  [33.3,108.8,0],[41,108.8,0],[49.4,119.3,0],[72.9,125.1,Math.PI/2],
  [57.2,141.3,0],[65.8,141.3,0],[49.1,153.8,Math.PI/2],[49.6,165.4,0],
  [76.6,157.5,Math.PI/2],[36,159.8,Math.PI],[68.2,123.2,Math.PI],[71.1,123.2,Math.PI],
];
export function parkBenchSeat([x,z,rotation], side) {
  return {x:x+side*.45*Math.cos(rotation),z:z-side*.45*Math.sin(rotation),y:.04,facing:Math.PI-rotation};
}
