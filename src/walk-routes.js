import {onNewStreet,cityCrossings} from './city-roads.js';
import { district } from './sports-layout.js';
import { westWalk, inCourseWing, lakesidePath, onLakeside } from './lakeside-golf-rules.js';
import { inParkCommons } from './park-commons.js';
import { onParkWalk } from './park-link.js';
import { inBounds, mallApproach, mallForecourt } from './mall-wing-layout.js';
// Sample the collision layout once. Searches share a scratch grid across levels.
import { courtyardBounds } from './palm-court-layout.js';
import { accraPark, insidePark, parkAccess, parkGate } from './accra-park-layout.js';
import { gardenDistrict, gardenGate } from './garden-layout.js';
import { insideMall, mallLevels, mallWalkSurface } from './mall-layout.js';
import { eastCrossings, eastJunction, gardenMarketGates, inEastJunction } from './east-junction-layout.js';

const step=.5, left=westWalk.left, top=-7.5;
const cols=Math.ceil((district.right-left)/step)+1,rows=Math.ceil((district.back-top)/step)+1;
const point=i=>[left+(i%cols)*step,top+Math.floor(i/cols)*step];
const neighbors=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[-1,1],[1,-1]];
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const parkRoads=[parkAccess.approach,parkAccess.lot];
const junctionCrossings=[.4,...eastCrossings,...cityCrossings];
const betweenCrossings=(x,z)=>z>8.1 && z<18.9 && !junctionCrossings.some(at=>Math.abs(x-at)<1.04);

function roundCorners(path,clear) {
  const rounded=[path[0]];
  for(let i=1;i<path.length-1;i++){
    const before=path[i-1],corner=path[i],after=path[i+1];
    const approach=Math.hypot(corner[0]-before[0],corner[1]-before[1]);
    const departure=Math.hypot(after[0]-corner[0],after[1]-corner[1]);
    const radius=Math.min(1.05,approach*.41,departure*.41);
    const alignment=((corner[0]-before[0])*(after[0]-corner[0])+(corner[1]-before[1])*(after[1]-corner[1]))/(approach*departure||1);
    if(radius<.16||alignment>.965||alignment<-.91){rounded.push(corner);continue;}
    let arc;
    for(const size of [radius,radius*.58]){
      const entry=mix(corner,before,size/approach),exit=mix(corner,after,size/departure);
      const points=[entry,...[.33,.67,1].map(t=>mix(mix(entry,corner,t),mix(corner,exit,t),t))];
      if(points.every((p,j)=>clear(j?points[j-1]:rounded.at(-1),p))&&clear(points.at(-1),after)){
        arc=points;break;
      }
    }
    rounded.push(...(arc??[corner]));
  }
  return [...rounded,path.at(-1)];
}

const colsRows=cols*rows;
let scratch;
function workspace(){
  return scratch??={next:new Int32Array(colsRows),cost:new Float64Array(colsRows),seen:new Uint32Array(colsRows),stamp:0};
}

export function createRoutes(obstacles,level=0) {
  const count=cols*rows;
  const walkable=new Uint8Array(count);
  const y=mallLevels[level].y;
  const solid=obstacles.filter(b=>b.min.y<y+1.65&&b.max.y>y+.1);
  for(let i=0;i<count;i++) {
    const [x,z]=point(i);
    if(z>=194){
      walkable[i]=level===0&&x>district.left+.35&&x<district.right-.35&&(x<=229.8||Math.abs(z-311)<1.35)&&(x<136.65||z>276.35)&&z<district.back-.35&&!(x>-159&&x<19&&z>238&&z<404);
      continue;
    }
    const { left:west, right:east, front, back } = courtyardBounds;
    const gate=Math.abs(z-back)<.36&&Math.abs(x-gardenGate.x)<gardenGate.width/2-.35;
    const outside=z>=gardenDistrict.front
      ? x<gardenDistrict.left+.35 || x>gardenDistrict.right-.35 || z>gardenDistrict.back-.35
      : z>=front ? !gate&&(x<west+.35 || x>east-.35 || z>back-.25) : x>33.5 || x<-64.2;
    const mallGround=insideMall(x,z);
    const approach=x>=16 && x<eastJunction.left && z>=-7.4 && z<=18.8;
    const gardenLink=gardenMarketGates.some(gate => Math.abs(x-gate.x)<.75 && Math.abs(z-gate.z)<gate.width/2-.42);
    const parkLink=Math.abs(z-accraPark.front)<.45 && Math.abs(x-parkGate.x)<parkGate.width/2-.48;
    const parkRoad=parkRoads.some(([west,north,east,south])=>
      x>west+.35&&x<east-.35&&z>=north-.35&&z<=south+.35);
    const allowed=level||mallGround?mallWalkSurface(x,z,level):
      onNewStreet(x,z)||onLakeside(x,z)||inCourseWing(x,z)||inBounds(x,z,lakesidePath)||inParkCommons(x,z)||onParkWalk(x,z,.30)||insidePark(x,z)||parkLink||parkRoad||inBounds(x,z,mallForecourt)||inBounds(x,z,mallApproach)||inEastJunction(x,z,.35)||approach||gardenLink||!outside&&!(x>16&&z<19)&&!(z>33.8&&x<14.5);
    walkable[i]=allowed?(betweenCrossings(x,z)?7:1):0;
  }
  for(const {min,max} of solid){
    const x0=Math.max(0,Math.ceil((min.x-.34-left)/step)),x1=Math.min(cols-1,Math.floor((max.x+.34-left)/step));
    const z0=Math.max(0,Math.ceil((min.z-.34-top)/step)),z1=Math.min(rows-1,Math.floor((max.z+.34-top)/step));
    if(x1<x0)continue;
    for(let row=z0;row<=z1;row++)walkable.fill(0,row*cols+x0,row*cols+x1+1);
  }
  function closest([x,z]) {
    const col=Math.round((x-left)/step),row=Math.round((z-top)/step);
    for(let radius=0;radius<=6;radius++) {
      let best=-1,min=Infinity;
      for(let dy=-radius;dy<=radius;dy++) for(let dx=-radius;dx<=radius;dx++) {
        const cx=col+dx,cy=row+dy,i=cy*cols+cx;
        if(cx<0||cx>=cols||cy<0||cy>=rows||!walkable[i]) continue;
        const dist=(left+cx*step-x)**2+(top+cy*step-z)**2;
        if(dist<min){min=dist;best=i;}
      }
      if(best>=0) return best;
    }
    return -1;
  }
  // Mark connected regions once. A blocked entrance must not make an NPC
  // exhaust the whole city looking for a route to a different island.
  const region=new Uint32Array(count);
  const {next,cost,seen}=workspace();
  for(let start=0;start<count;start++){
    if(!walkable[start]||region[start])continue;
    let tail=0;
    next[tail++]=start;
    region[start]=start+1;
    for(let head=0;head<tail;head++){
      const id=next[head];
      for(const n of [id-1,id+1,id-cols,id+cols]){
        if(!walkable[n]||region[n]||Math.abs(id%cols-n%cols)>1)continue;
        next[tail++]=n;region[n]=start+1;
      }
    }
  }
  // Reverse A* retains the crossing penalty and the no-corner-cut rule.
  // A consistent octile lower bound lets us stop at the current pedestrian.
  const paths=new Map();
  function search(origin,goal){
    if(goal<0||region[origin]!==region[goal])return null;
    const key=goal*count+origin;
    if(paths.has(key))return paths.get(key);
    const stamp=++scratch.stamp;
    const tx=origin%cols,tz=Math.floor(origin/cols);
    const queue=[];
    function push(id,value){
      const dx=Math.abs(id%cols-tx),dz=Math.abs(Math.floor(id/cols)-tz);
      const f=value+Math.max(dx,dz)+(Math.SQRT2-1)*Math.min(dx,dz);
      let i=queue.length;
      while(i>0){
        const parent=(i-1)>>1;
        if(queue[parent].f<=f)break;
        queue[i]=queue[parent];i=parent;
      }
      queue[i]={id,value,f};
    }
    function pop(){
      const front=queue[0],tail=queue.pop();
      if(queue.length){
        let i=0;
        while(i*2+1<queue.length){
          let child=i*2+1;
          if(child+1<queue.length&&queue[child+1].f<queue[child].f)child++;
          if(queue[child].f>=tail.f)break;
          queue[i]=queue[child];i=child;
        }
        queue[i]=tail;
      }
      return front;
    }
    cost[goal]=0;seen[goal]=stamp;push(goal,0);
    while(queue.length){
      const {id,value}=pop();
      if(value>cost[id])continue;
      if(id===origin)break;
      const x=id%cols,z=Math.floor(id/cols);
      for(const [dx,dy] of neighbors){
        const col=x+dx,row=z+dy,n=row*cols+col;
        if(col<0||col>=cols||row<0||row>=rows||!walkable[n])continue;
        if(dx&&dy&&(!walkable[id+dx]||!walkable[id+dy*cols]))continue;
        const d=value+(dx&&dy?Math.SQRT2:1)*walkable[n];
        if(seen[n]===stamp&&d>=cost[n])continue;
        seen[n]=stamp;cost[n]=d;next[n]=id;push(n,d);
      }
    }
    if(seen[origin]!==stamp)return null;
    const cells=[];
    for(let id=origin;id!==goal;id=next[id])cells.push(id);
    // Reuse the remainder as the atlas follows the same route.
    cells.push(goal);
    for(let i=0;i<cells.length;i++){
      if(paths.size>=4096)paths.delete(paths.keys().next().value);
      paths.set(goal*count+cells[i],{cells,start:i});
    }
    return paths.get(key);
  }
  function clear(a,b){
    const samples=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.19));
    for(let i=0;i<=samples;i++){
      const [x,z]=mix(a,b,i/samples);
      const col=Math.round((x-left)/step),row=Math.round((z-top)/step);
      if(col<0||col>=cols||row<0||row>=rows||!walkable[row*cols+col])return false;
      if(betweenCrossings(x,z))return false;
    }
    return true;
  }
  return function route(from,dest,pedestrian=false) {
    const id=closest(from);
    if(id<0)return [];
    const result=search(id,closest(dest.point));
    if(!result)return [];
    const {cells,start}=result,path=[from];
    let direction;
    for(let i=start;i<cells.length-1;i++){
      const d=cells[i+1]-cells[i];
      if(d!==direction){path.push(point(cells[i]));direction=d;}
    }
    path.push(dest.point);
    const waypoints=path.filter((p,i)=>i===path.length-1||i===0||Math.hypot(p[0]-from[0],p[1]-from[1])>.52);
    return pedestrian&&waypoints.length>2?roundCorners(waypoints,clear):waypoints;
  };
}
