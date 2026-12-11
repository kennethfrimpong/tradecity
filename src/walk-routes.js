import { westWalk, inCourseWing, lakesidePath, onLakeside } from './lakeside-golf-rules.js';
import { inParkCommons } from './park-commons.js';
import { onParkWalk } from './park-link.js';
import { inBounds, mallForecourt } from './mall-wing-layout.js';
// Sample the collision layout once. Each destination then has a shortest-path
// field, so an off-route player gets new directions from their current cell.
import { courtyardBounds } from './district.js';
import { accraPark, insidePark, parkAccess, parkGate } from './accra-park-layout.js';
import { gardenDistrict, gardenGate } from './garden-layout.js';
import { insideMall, mallLevels, mallWalkSurface } from './mall-layout.js';
import { eastCrossings, eastJunction, gardenMarketGates, inEastJunction } from './east-junction-layout.js';

const step=.5, left=westWalk.left, top=-7.5;
const cols=Math.ceil((eastJunction.right-left)/step)+1, rows=Math.ceil((Math.max(accraPark.back,westWalk.back)-top)/step)+1;
const point=i=>[left+(i%cols)*step,top+Math.floor(i/cols)*step];
const neighbors=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[-1,1],[1,-1]];
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const parkRoads=[parkAccess.approach,parkAccess.lot];
const junctionCrossings=[.4,...eastCrossings];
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

export function createRoutes(obstacles,level=0) {
  const count=cols*rows;
  const walkable=new Uint8Array(count);
  const y=mallLevels[level].y;
  const solid=obstacles.filter(b=>b.min.y<y+1.65&&b.max.y>y+.1);
  for(let i=0;i<count;i++) {
    const [x,z]=point(i);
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
      onLakeside(x,z)||inCourseWing(x,z)||inBounds(x,z,lakesidePath)||inParkCommons(x,z)||onParkWalk(x,z,.30)||insidePark(x,z)||parkLink||parkRoad||inBounds(x,z,mallForecourt)||inEastJunction(x,z,.35)||approach||gardenLink||!outside&&!(x>16&&z<19)&&!(z>33.8&&x<14.5);
    walkable[i]=allowed;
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
  const fields=new Map();
  function field(dest, origin) {
    if(dest.id && fields.has(dest.id))return fields.get(dest.id);
    const goal=closest(dest.point),next=new Int32Array(count).fill(-1);
    const cost=new Float64Array(count).fill(Infinity);
    const queue=[];
    function push(id,value) {
      let i=queue.length;queue.push([id,value]);
      while(i>0){const parent=(i-1)>>1;if(queue[parent][1]<=value)break;queue[i]=queue[parent];i=parent;}
      queue[i]=[id,value];
    }
    function pop() {
      const front=queue[0],tail=queue.pop();
      if(queue.length){let i=0;while(i*2+1<queue.length){let child=i*2+1;
        if(child+1<queue.length&&queue[child+1][1]<queue[child][1])child++;
        if(queue[child][1]>=tail[1])break;
        queue[i]=queue[child];i=child;
      }queue[i]=tail;}
      return front;
    }
    if(goal>=0){cost[goal]=0;push(goal,0);}
    while(queue.length){
      const [id,value]=pop();
      if(value>cost[id])continue;
      if(!dest.id && id===origin)break;
      for(const [dx,dy] of neighbors) {
        const col=id%cols+dx,row=Math.floor(id/cols)+dy,n=row*cols+col;
        if(col<0||col>=cols||row<0||row>=rows||!walkable[n])continue;
        if(dx&&dy&&(!walkable[id+dx]||!walkable[id+dy*cols]))continue;
        const [x,z]=point(n);
        const weight=betweenCrossings(x,z) ? 7 : 1;
        const d=value+Math.hypot(dx,dy)*weight;
        if(d<cost[n]){cost[n]=d;next[n]=id;push(n,d);}
      }
    }
    const result={next,goal};
    if(dest.id)fields.set(dest.id,result);
    return result;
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
    let id=closest(from);
    if(id<0)return [];
    const {next,goal}=field(dest,id);
    if(id!==goal&&next[id]<0)return [];
    const path=[from];let direction;
    while(id!==goal) {
      const n=next[id],d=n-id;
      if(d!==direction){path.push(point(id));direction=d;}
      id=n;
    }
    path.push(dest.point);
    const waypoints=path.filter((p,i)=>i===path.length-1||i===0||Math.hypot(p[0]-from[0],p[1]-from[1])>.52);
    return pedestrian&&waypoints.length>2?roundCorners(waypoints,clear):waypoints;
  };
}
