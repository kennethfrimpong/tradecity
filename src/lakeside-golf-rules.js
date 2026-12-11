export const golfStrokeLimit = 10;
export const golfClubs = {
  driver: { name: 'Driver', carry: 180, loft: 24, roll: 22 },
  iron: { name: '7 Iron', carry: 115, loft: 34, roll: 12 },
  wedge: { name: 'Wedge', carry: 57, loft: 52, roll: 5 },
  putter: { name: 'Putter', carry: 0, loft: 0, roll: 25 },
};

const sand = (x,z,rx,rz) => ({ kind:'sand', x,z,rx,rz });
const water = (x,z,rx,rz) => ({ kind:'water', x,z,rx,rz });
const hole = (name,length,par,bend,rise,origin,direction,hazards) => ({
  name,length,par,bend,rise,origin,direction,hazards,tee:[7,0],cup:[length-8,bend],
});
export const lakesideBounds={left:-155,right:3,front:91,back:177};
export const lakesideEntrance=[-6,104.8];
export const lakesidePath={left:2.6,right:9.6,front:102.9,back:107.7};
export const onLakeside=(x,z)=>x>=lakesideBounds.left&&x<=lakesideBounds.right&&z>=lakesideBounds.front&&z<=lakesideBounds.back;
export const rangeBounds={left:-155,right:-17,front:69.6,back:91};
export const promenadeBounds={left:-155,right:3,front:177,back:194};
export const westWalk={left:-163,right:-155,front:69.6,back:194};
export const courseWings=[rangeBounds,promenadeBounds,westWalk];
export const inCourseWing=(x,z)=>courseWings.some(b=>x>=b.left&&x<=b.right&&z>=b.front&&z<=b.back);
export const golfRange=hole('Practice range',136,3,0,0,[-18,80],-1,[]);
golfRange.flat=true;
export const rangeMarks=[35,65,95];
export const wingPlaces=[
  {id:'park-driving-range',name:'Driving Range',point:[-25,80],look:[-65,80],summary:'Practise your carry and roll against three marked distances.'},
  {id:'park-golf-promenade',name:'Gallery Walk',point:[-116,183],look:[-126,166],summary:'Take a seat with friends overlooking the final green.'},
].map(p=>({...p,location:'Lakeside Golf',category:'Park recreation'}));
export const lakesideHoles = [
  hole('Heron’s Run',127,3,3,1.55,[1,105],-1,[sand(91,8,9,4),sand(111,-7,7,4)]),
  hole('Pond Crossing',146,4,-4,.85,[-151,134],1,[water(76,5,20,8),sand(123,-10,8,3)]),
  hole('Cedar Bend',138,3,4,2.3,[-2,162],-1,[sand(88,-8,12,5),sand(117,9,6,3)]),
];
export const golfWorldPoint=(h,x,z)=>[h.origin[0]+x*h.direction,h.origin[1]+z];
export const golfLocalPoint=(h,x,z)=>[(x-h.origin[0])*h.direction,z-h.origin[1]];

const clamp = (n,min,max) => Math.min(max,Math.max(min,n));
const circle = (x,z,cx,cz,rx,rz) => ((x-cx)/rx)**2+((z-cz)/rz)**2<=1;
export const fairwayCenter = (h,x) => h.bend*clamp(x/h.length,0,1)**1.4;
export function golfSurface(h,x,z) {
  if(x<0||x>h.length+4||Math.abs(z)>13.5)return 'out';
  const hazard=h.hazards.find(o=>circle(x,z,o.x,o.z,o.rx,o.rz));
  if(hazard)return hazard.kind;
  if(circle(x,z,...h.cup,10,7))return 'green';
  if(circle(x,z,...h.tee,5,3.2))return 'tee';
  return Math.abs(z-fairwayCenter(h,x))<7.5+Math.sin(x*.063)*2?'fairway':'rough';
}
export function golfHeight(h,x,z) {
  if(h.flat)return 0;
  const t=clamp(x/h.length,0,1);
  const side=clamp((14-Math.abs(z))/3,0,1),end=clamp(Math.min(x,h.length+4-x)/8,0,1);
  const natural=(h.rise*Math.sin(t*Math.PI)+.22*Math.sin(x*.13)*Math.cos(z*.22))*side*end;
  for(const hazard of h.hazards){
    const radius=Math.hypot((x-hazard.x)/hazard.rx,(z-hazard.z)/hazard.rz);
    if(hazard.kind==='water'&&radius<1.19){
      const blend=clamp((radius-1)/.19,0,1);
      return .32+(natural-.32)*blend*blend*(3-2*blend);
    }
    if(hazard.kind==='sand'&&radius<1)return natural-.56*(1-radius*radius)**2;
  }
  return natural;
}
// Irregular groves frame the landing corridors. Keep the entrance and cart lane clear.
export const courseTrees=[
  [-15,92,6],[-23,93.5,8],[-38,92.3,7],[-61,93,10],[-70,92.4,6],[-88,92,8],[-113,93.3,9],[-121,92,6],[-146,92,10],
  [-26,119,6],[-41,118,7],[-65,119.5,9],[-74,118,6],[-104,118,8],[-127,119,6],[-152,121,9],
  [-11,148,7],[-34,147,5],[-49,147.7,9],[-80,148,6],[-102,147,9],[-132,147,7],[-148,149,6],
  [-8,175,9],[-29,174.8,6],[-46,174.7,8],[-69,175,9],[-91,174,7],[-124,175,9],[-143,174.8,7],
];
export function groundAt(x,z){
  const hole=lakesideHoles.find(h=>Math.abs(h.origin[1]-z)<14);
  return hole?golfHeight(hole,...golfLocalPoint(hole,x,z)):0;
}


// Rounded bends, arc-length travel and a dwell at each boarding point.
export const cartStops=[[-7,96],[-136,96],[-146,142],[-12,149.1]];
const corners=[cartStops[0],[-70,95],cartStops[1],[-148,100],[-149,124],cartStops[2],[-80,149.1],cartStops[3],[-3,139],[-3,119],[-3,102]];
const edges=[],station=[],stationDistance=[];
let circuitLength=0,previous;
function addRoutePoint(x,z){
  if(previous){
    const dx=x-previous[0],dz=z-previous[1],length=Math.hypot(dx,dz);
    if(length>1e-5){edges.push({x:previous[0],z:previous[1],dx:dx/length,dz:dz/length,start:circuitLength});circuitLength+=length;}
  }
  previous=[x,z];
}
for(let i=0;i<=corners.length;i++){
  const n=corners.length,[x,z]=corners[i%n],[px,pz]=corners[(i+n-1)%n],[nx,nz]=corners[(i+1)%n];
  const t1=Math.min(.22,2.4/Math.hypot(px-x,pz-z)),t2=Math.min(.22,2.4/Math.hypot(nx-x,nz-z));
  const ax=x+(px-x)*t1,az=z+(pz-z)*t1,bx=x+(nx-x)*t2,bz=z+(nz-z)*t2;
  for(let j=(i===0?4:0);j<=(i===n?4:8);j++){
    const t=j/8,u=1-t;
    addRoutePoint(u*u*ax+2*u*t*x+t*t*bx,u*u*az+2*u*t*z+t*t*bz);
    if(j===4&&cartStops.includes(corners[i%n]))stationDistance.push(circuitLength);
  }
}
export function cartPoint(fraction){
  const dist=((fraction%1+1)%1)*circuitLength;
  let lo=0,hi=edges.length;
  while(lo+1<hi){const mid=(lo+hi)>>1;if(edges[mid].start<=dist)lo=mid;else hi=mid;}
  const edge=edges[lo],d=dist-edge.start;
  return {x:edge.x+edge.dx*d,z:edge.z+edge.dz*d,dx:edge.dx,dz:edge.dz};
}
let totalTime=0;
for(let i=0;i<cartStops.length;i++){
  const length=stationDistance[i+1]-stationDistance[i],travel=length/5+2;
  station.push({start:totalTime,travel,length});
  totalTime+=10+travel;
}
export function golfShuttleAt(timestamp){
  const t=((timestamp/1000)%totalTime+totalTime)%totalTime;
  const stop=station.findLastIndex(s=>s.start<=t),{start,travel,length}=station[stop];
  const moving=Math.max(0,t-start-10);
  // Two seconds of acceleration and braking at either end of each leg.
  const d=moving<2?1.25*moving*moving:moving>travel-2?length-1.25*(travel-moving)**2:5*(moving-1);
  return {...cartPoint((stationDistance[stop]+d)/circuitLength),stop,waiting:t-start<10};
}
export const parkedCarts=[[-13,98.3],[-10.9,98.3],[-141,138.8]];
export const courseStaff=[
  {id:'neighbor',x:-17.2,z:99.65,yaw:.55,shirt:'#375447'},
  {id:'customer',x:-29,z:111.5,yaw:-.18,shirt:'#925e56'},
  {id:'neighbor',x:-129,z:157,yaw:.45,shirt:'#6a7e97'},
];
export const courseObjects=[];
function solid(kind,x,z,w,d,bottom,top){
  courseObjects.push({kind,x,z,w,d,bottom,top});
}
for(const {x,z} of courseStaff){
  const y=groundAt(x,z);
  solid('golfer',x,z,.45,.34,y,y+1.7);
}
export const sideTrees=Array.from({length:36},(_,i)=>[
  -150+(i%18)*8.4,i<18?190+(i%3):71.6+Math.sin(i*1.8)*.8,4.5+(i%4)*.85,
]).filter(([x,z])=>z>180||x<-19);
for(const [x,z,h] of [...courseTrees,...sideTrees]){
  const y=groundAt(x,z);
  solid('trunk',x,z,h*.075,h*.075,y,y+h*.68);
}
for(const [x,z] of parkedCarts){
  const y=groundAt(x,z);
  solid('cart',x,z,1.26,2.28,y+.08,y+.83);
  solid('roof',x,z,1.39,2.42,y+1.70,y+1.82);
  solid('seat',x,z-.42,1.18,.16,y+.83,y+1.21);
}
for(const dx of [-3.5,3.5])for(const dz of [-1.38,1.38])
  solid('post',-20+dx,98.7+dz,.16,.16,groundAt(-20,98.7),groundAt(-20,98.7)+2.93);
for(const dx of [-1.72,1.72]) solid('bench',-20+dx,97.95,2.54,.54,groundAt(-20,98.7)+.12,groundAt(-20,98.7)+1.01);
solid('roof',-20,98.7,8.55,3.85,groundAt(-20,98.7)+2.81,groundAt(-20,98.7)+3.19);
for(const dx of [-.68,.04])solid('bag',-20+dx,99.65,.35,.36,groundAt(-20,98.7)+.1,groundAt(-20,98.7)+1.2);
for(const h of lakesideHoles){
  const [x,z]=golfWorldPoint(h,h.tee[0]-1,-3.4),y=groundAt(x,z);
  solid('post',x,z,.10,.10,y,y+1.1);
  solid('sign',x,z+.06,1.45,.08,y+.84,y+1.28);
}
const {left,right,front,back}=lakesideBounds;
export const courseFences=[];
function rail(x1,z1,x2,z2){
  courseFences.push([(x1+x2)/2,(z1+z2)/2,Math.abs(x2-x1)||.10,Math.abs(z2-z1)||.10]);
}
for(const [z,gate] of [[front,-26],[back,-116]]){
  rail(left,z,gate-2,z);rail(gate+2,z,right,z);
}
rail(left,front,left,130);rail(left,134,left,back);
rail(right,front,right,lakesidePath.front);rail(right,lakesidePath.back,right,back);
rail(westWalk.left,westWalk.front,rangeBounds.right,westWalk.front);
rail(rangeBounds.right,rangeBounds.front,rangeBounds.right,rangeBounds.back);
rail(westWalk.left,westWalk.front,westWalk.left,westWalk.back);
rail(westWalk.left,westWalk.back,promenadeBounds.right,westWalk.back);
rail(right,back,right,promenadeBounds.back);
for(const [x,z,w,d] of courseFences){
  for(const y of [.35,.73])solid('rail',x,z,w,d,y-.05,y+.05);
  const along=w>d,length=Math.max(w,d);
  for(let i=-length/2+.15;i<length/2;i+=3.2)solid('post',x+(along?i:0),z+(along?0:i),.14,.14,0,.96);
}
// Sweep the ball centre through radius-expanded solids. A spatial grid keeps
// replay, server validation and the solo opponent on the same cheap query.
const ballRadius=.045, cellSize=8;
const cells=new Map();
for(const obj of courseObjects){
  for(let x=Math.floor((obj.x-obj.w/2-ballRadius)/cellSize);x<=Math.floor((obj.x+obj.w/2+ballRadius)/cellSize);x++)
    for(let z=Math.floor((obj.z-obj.d/2-ballRadius)/cellSize);z<=Math.floor((obj.z+obj.d/2+ballRadius)/cellSize);z++){
      const key=x+','+z;
      if(!cells.has(key))cells.set(key,[]);
      cells.get(key).push(obj);
    }
}
function sweepBox(from,delta,obj){
  const low=[obj.x-obj.w/2-ballRadius,obj.bottom-ballRadius,obj.z-obj.d/2-ballRadius];
  const high=[obj.x+obj.w/2+ballRadius,obj.top+ballRadius,obj.z+obj.d/2+ballRadius];
  let enter=-Infinity,exit=1,axis=0;
  for(let i=0;i<3;i++){
    if(Math.abs(delta[i])<1e-8){
      if(from[i]<low[i]||from[i]>high[i]){exit=-Infinity;break;}
    }else{
      const a=(low[i]-from[i])/delta[i],b=(high[i]-from[i])/delta[i];
      if(Math.min(a,b)>enter){enter=Math.min(a,b);axis=i;}
      exit=Math.min(exit,Math.max(a,b));
    }
  }
  if(enter>=0&&enter<=exit)
    return {t:enter,axis,sign:-Math.sign(delta[axis]),kind:obj.kind};
}
export function golfContact(from,to,shuttle){
  const delta=to.map((n,i)=>n-from[i]);
  let nearest=null;
  for(let ix=Math.floor(Math.min(from[0],to[0])/cellSize);ix<=Math.floor(Math.max(from[0],to[0])/cellSize);ix++)
    for(let iz=Math.floor(Math.min(from[2],to[2])/cellSize);iz<=Math.floor(Math.max(from[2],to[2])/cellSize);iz++){
      for(const obj of cells.get(ix+','+iz)??[]){
        const hit=sweepBox(from,delta,obj);
        if(hit&&(!nearest||hit.t<nearest.t))nearest=hit;
      }
    }
  if(shuttle&&Math.abs(from[0]-shuttle.x)<3&&Math.abs(from[2]-shuttle.z)<3){
    const {x,z,dx,dz}=shuttle,offsetX=from[0]-x,offsetZ=from[2]-z;
    const origin=[offsetX*dz-offsetZ*dx,from[1]-groundAt(x,z),offsetX*dx+offsetZ*dz];
    const local=[delta[0]*dz-delta[2]*dx,delta[1],delta[0]*dx+delta[2]*dz];
    for(const [bottom,top] of [[.08,.83],[1.70,1.82]]){
      const hit=sweepBox(origin,local,{kind:'shuttle',x:0,z:0,w:1.36,d:2.37,bottom,top});
      if(hit&&(!nearest||hit.t<nearest.t)){
        hit.normal=(hit.axis===0?[dz,0,-dx]:hit.axis===2?[dx,0,dz]:[0,1,0]).map(n=>n*hit.sign);
        nearest=hit;
      }
    }
  }
  return nearest;
}
export function golfShotInput(move) {
  if(move.kind!=='swing'||!Object.hasOwn(golfClubs,move.club)||!Number.isFinite(move.angle)||
      Math.abs(move.angle)>180||!Number.isInteger(move.power)||move.power<1||move.power>100)return null;
  return {club:move.club,angle:Math.round(move.angle*10)/10,power:move.power};
}

// The server accepts a swing, not a position. The camera replays the same deterministic shot.
export function simulateGolfShot(h,start,shot,record=false) {
  const club=golfClubs[shot.club],angle=shot.angle*Math.PI/180,loft=club.loft*Math.PI/180;
  const power=shot.power/100, dt=1/60;
  let [x,z]=start, y=golfHeight(h,x,z),surface=golfSurface(h,x,z);
  let airborne=!!club.carry,holed=false,penalty=false,seconds=0;
  const grip=surface==='sand'?(shot.club==='wedge'?.79:.44):surface==='rough'?.78:1;
  const speed=(airborne?Math.sqrt(club.carry*9.81/Math.sin(2*loft)):Math.sqrt(2*club.roll))*Math.sqrt(power)*grip;
  let vx=speed*Math.cos(loft)*Math.cos(angle),vz=speed*Math.cos(loft)*Math.sin(angle),vy=speed*Math.sin(loft);
  const frames=record?[[x,y,z,0]]:[],contacts=[];
  const resistance={tee:1.5,green:.98,fairway:1.6,rough:3.4,sand:6.3};
  const bounce={tee:.28,green:.28,fairway:.31,rough:.14,sand:.06};
  for(let i=0;i<1200&&!holed&&!penalty;i++){
    const lastX=x,lastZ=z,lastY=y;
    if(airborne)vy-=9.81*dt;
    else{
      const slopeX=(golfHeight(h,x+.1,z)-golfHeight(h,x-.1,z))*5;
      const slopeZ=(golfHeight(h,x,z+.1)-golfHeight(h,x,z-.1))*5;
      vx-=7*slopeX*dt;vz-=7*slopeZ*dt;
      const flat=Math.hypot(vx,vz),retard=(resistance[surface]??4)*dt;
      if(flat<Math.max(.065,retard))break;
      vx*=1-retard/flat;vz*=1-retard/flat;
    }
    x+=vx*dt;z+=vz*dt;
    y=airborne?y+vy*dt:golfHeight(h,x,z);
    const [wx,wz]=golfWorldPoint(h,lastX,lastZ),[nx,nz]=golfWorldPoint(h,x,z);
    const shuttle=shot.startedAt?golfShuttleAt(shot.startedAt+seconds*520):null;
    const hit=golfContact([wx,lastY+ballRadius,wz],[nx,y+ballRadius,nz],shuttle);
    if(hit){
      x=lastX+(x-lastX)*hit.t;z=lastZ+(z-lastZ)*hit.t;y=lastY+(y-lastY)*hit.t;
      const e=hit.kind==='golfer'?.10:hit.kind==='trunk'?.33:.48;
      const normal=hit.normal??[0,1,2].map(i=>i===hit.axis?hit.sign:0);
      const nx=normal[0]*h.direction,ny=normal[1],nz=normal[2];
      const impulse=(1+e)*(vx*nx+vy*ny+vz*nz);
      vx-=impulse*nx;vy-=impulse*ny;vz-=impulse*nz;
      x+=.002*nx;y+=.002*ny;z+=.002*nz;
      if(record)contacts.push(hit.kind);
    }
    const ground=golfHeight(h,x,z);
    seconds+=dt;
    if(y<=ground+.001){
      y=ground;surface=golfSurface(h,x,z);penalty=surface==='out'||surface==='water';
      if(airborne){
        const rebound=-vy*(bounce[surface]??0);
        const retain=surface==='sand'?.18:surface==='rough'?.32:.42;
        vx*=retain;vz*=retain;vy=rebound;airborne=rebound>.65;
      }
      holed=!airborne&&surface==='green'&&Math.hypot(vx,vz)<4.2&&Math.hypot(x-h.cup[0],z-h.cup[1])<.30;
    }
    if(record&&(i%2===0||hit||holed||penalty))frames.push([x,y,z,seconds]);
  }
  if(record&&frames.at(-1)[3]!==seconds)frames.push([x,y,z,seconds]);
  return {position:penalty?[...start]:holed?[...h.cup]:[x,z],holed,penalty,surface,frames,contacts,
    duration:Math.round(clamp(seconds*520,650,4900))};
}
export function lakesideRound(seats) {
  return {hole:0,strokes:Array(seats).fill(0),cards:Array.from({length:seats},()=>[]),
    positions:Array.from({length:seats},()=>[...lakesideHoles[0].tee]),done:Array(seats).fill(false)};
}
export function playLakesideGolf(state,seat,move) {
  if(state.turn!==seat||state.done[seat])return false;
  const shot=golfShotInput(move);
  if(!shot)return false;
  shot.startedAt=Date.now();
  const h=lakesideHoles[state.hole], start=state.positions[seat];
  const {position,duration,holed,penalty,surface}=simulateGolfShot(h,start,shot);
  state.positions[seat]=position;
  state.strokes[seat]=Math.min(golfStrokeLimit,state.strokes[seat]+(penalty?2:1));
  const finished=holed||state.strokes[seat]===golfStrokeLimit;
  state.last={seat,start,hole:state.hole,...shot,duration,holed,penalty,surface,capped:finished&&!holed};
  if(finished){
    state.done[seat]=true;
    state.cards[seat].push(state.strokes[seat]);
    state.score[seat]+=state.strokes[seat];
  }
  if(state.done.every(Boolean)){
    if(state.hole===lakesideHoles.length-1){
      const low=Math.min(...state.score);
      state.winner=state.score.filter(score=>score===low).length===1?state.score.indexOf(low):-1;
    }else{
      state.hole++;
      state.strokes.fill(0); state.done.fill(false);
      state.positions=state.positions.map(()=>[...lakesideHoles[state.hole].tee]);
      state.turn=state.hole%state.positions.length;
    }
  }else{
    do {state.turn=(state.turn+1)%state.positions.length;}while(state.done[state.turn]);
  }
  return true;
}
export function golfClubFor(distance) {
  return distance>125?'driver':distance>62?'iron':distance>18?'wedge':'putter';
}
export function lakesideBot(state,seat,random,level) {
  const h=lakesideHoles[state.hole],start=state.positions[seat];
  const distance=Math.hypot(h.cup[0]-start[0],h.cup[1]-start[1]);
  const target=distance>155?[start[0]+145,fairwayCenter(h,start[0]+145)]:h.cup;
  const angle=Math.atan2(target[1]-start[1],target[0]-start[0])*180/Math.PI;
  const spread=level==='easy'?6:level==='advanced'?.15:1.2;
  let best,score=Infinity;
  for(const [club,details] of Object.entries(golfClubs)){
    const estimate=clamp(Math.round(distance/(details.carry+details.roll)*100),1,100);
    for(const delta of [-14,-7,-2,0,4,10]){
      const aim=(angle+(random()-.5)*spread+540)%360-180;
      const shot={kind:'swing',club,angle:Math.round(aim*10)/10,power:clamp(estimate+delta,1,100)};
      const result=simulateGolfShot(h,start,shot);
      const cost=result.holed?-10:result.penalty?1000:Math.hypot(result.position[0]-target[0],result.position[1]-target[1]);
      if(cost<score){best=shot;score=cost;}
    }
  }
  return best;
}
