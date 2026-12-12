export const golfStrokeLimit = 10;
export const golfClubs = {
  driver: { name: 'Driver', short: '1W', carry: 122, loft: 25, roll: 16, drag: 0.0026, lift: 0.28, spin: 0.12, kind: 'wood' },
  wood:   { name: '3 Wood', short: '3W', carry: 102, loft: 28, roll: 13, drag: 0.0028, lift: 0.30, spin: 0.22, kind: 'wood' },
  iron:   { name: '7 Iron', short: '7I', carry: 82, loft: 35, roll: 8, drag: 0.0030, lift: 0.36, spin: 0.56, kind: 'iron' },
  wedge:  { name: 'Wedge', short: 'SW', carry: 48, loft: 52, roll: 3, drag: 0.0034, lift: 0.42, spin: 0.85, kind: 'wedge' },
  putter: { name: 'Putter', short: 'PT', carry: 0, loft: 0, roll: 25, drag: 0, lift: 0, spin: 0, kind: 'putter' },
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
export const fairwayCenter = (h,x) => h.bend*clamp(x/h.length,0,1)**1.4 + (h.flat?0:Math.sin(Math.PI*clamp(x/(h.length-8),0,1))*(h.name==='Cedar Bend'?6:h.name==='Pond Crossing'?-4:1.4));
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
  const greenDx=x-h.cup[0],greenDz=z-h.cup[1];
  const greenDist=Math.hypot(greenDx/10,greenDz/7);
  const greenContour=greenDist<1.15?(1-clamp(greenDist/1.15,0,1))*(.26*Math.sin(greenDx*.28+h.bend*.4)+.18*Math.cos(greenDz*.42)):0;
  const teeRise=.22*(1-clamp((Math.hypot((x-h.tee[0])/5,(z-h.tee[1])/3.2)-.7)/.6,0,1));
  const natural=(teeRise+h.rise*Math.sin(t*Math.PI)+.28*Math.sin(x*.11)*Math.cos(z*.20)+greenContour)*side*end;
  for(const hazard of h.hazards){
    const radius=Math.hypot((x-hazard.x)/hazard.rx,(z-hazard.z)/hazard.rz);
    if(hazard.kind==='water'&&radius<1.19){
      const blend=clamp((radius-1)/.19,0,1);
      return .32+(natural-.32)*blend*blend*(3-2*blend);
    }
    if(hazard.kind==='sand'&&radius<1.13){
      const lip=.11*Math.max(0,1-Math.abs(radius-.96)/.17)**2;
      return natural+lip-.62*Math.max(0,1-radius*radius)**2;
    }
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
const edges=[];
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
  }
}
export function cartPoint(fraction){
  const dist=((fraction%1+1)%1)*circuitLength;
  let lo=0,hi=edges.length;
  while(lo+1<hi){const mid=(lo+hi)>>1;if(edges[mid].start<=dist)lo=mid;else hi=mid;}
  const edge=edges[lo],d=dist-edge.start;
  return {x:edge.x+edge.dx*d,z:edge.z+edge.dz*d,dx:edge.dx,dz:edge.dz};
}
export const parkedCarts=[[-13,98.3],[-10.9,98.3],[-141,138.8]];
export const initialGolfCarts=()=>parkedCarts.map(([x,z])=>({x,z,dx:0,dz:1}));
export function cartFromSeat(x,z,yaw){
  const r=Math.PI+yaw,dx=Math.sin(r),dz=Math.cos(r);
  return {x:x+.28*dz+.34*dx,z:z-.28*dx+.34*dz,dx,dz};
}
export const courseStaff=[
  {id:'neighbor',x:-17.2,z:99.65,yaw:.55,shirt:'#375447'},
  {id:'customer',x:-29,z:111.5,yaw:-.18,shirt:'#925e56'},
  {id:'neighbor',x:-129,z:157,yaw:.45,shirt:'#6a7e97'},
];
export const courseObjects=[];
function solid(kind,x,z,w,d,bottom,top){
  courseObjects.push({kind,x,z,w,d,bottom,top});
}
for(const {x,z} of [courseStaff[0],courseStaff[2]]){
  const y=groundAt(x,z);
  solid('golfer',x,z,.45,.34,y,y+1.7);
}
export const sideTrees=Array.from({length:36},(_,i)=>[
  -150+(i%18)*8.4,i<18?190+(i%3):71.6+Math.sin(i*1.8)*.8,4.5+(i%4)*.85,
]).filter(([x,z])=>z>180||x<-19);
for(const [x,z,h] of [...courseTrees,...sideTrees]){
  const y=groundAt(x,z);
  solid('trunk',x,z,h*.075,h*.075,y,y+h*.68);
  solid('canopy',x,z,h*.45,h*.45,y+h*.53,y+h*.96);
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
for(const [a,b] of [[westWalk.left,-106],[-100,-22],[-16,promenadeBounds.right]])rail(a,194,b,194);
rail(right,back,right,promenadeBounds.back);
for(const [x,z,w,d] of courseFences){
  for(const y of [.35,.73])solid('rail',x,z,w,d,y-.05,y+.05);
  const along=w>d,length=Math.max(w,d);
  for(let i=-length/2+.15;i<length/2;i+=3.2)solid('post',x+(along?i:0),z+(along?0:i),.14,.14,0,.96);
}
// Sweep the ball centre through radius-expanded solids. A spatial grid keeps
// replay, server validation and the solo opponent on the same cheap query.
export const ballRadius=.02135;
const cellSize=8;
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
export function golfContact(from,to,carts=[]){
  const delta=to.map((n,i)=>n-from[i]);
  let nearest=null;
  for(let ix=Math.floor(Math.min(from[0],to[0])/cellSize);ix<=Math.floor(Math.max(from[0],to[0])/cellSize);ix++)
    for(let iz=Math.floor(Math.min(from[2],to[2])/cellSize);iz<=Math.floor(Math.max(from[2],to[2])/cellSize);iz++){
      for(const obj of cells.get(ix+','+iz)??[]){
        const hit=sweepBox(from,delta,obj);
        if(hit&&(!nearest||hit.t<nearest.t))nearest=hit;
      }
    }
  for(const shuttle of carts){
    if(Math.abs(from[0]-shuttle.x)>4||Math.abs(from[2]-shuttle.z)>4)continue;
    const {x,z,dx,dz}=shuttle,offsetX=from[0]-x,offsetZ=from[2]-z;
    const origin=[offsetX*dz-offsetZ*dx,from[1]-groundAt(x,z),offsetX*dx+offsetZ*dz];
    const local=[delta[0]*dz-delta[2]*dx,delta[1],delta[0]*dx+delta[2]*dz];
    for(const [bottom,top] of [[.08,.83],[1.70,1.82]]){
      const hit=sweepBox(origin,local,{kind:'cart',x:0,z:0,w:1.36,d:2.37,bottom,top});
      if(hit&&(!nearest||hit.t<nearest.t)){
        hit.normal=(hit.axis===0?[dz,0,-dx]:hit.axis===2?[dx,0,dz]:[0,1,0]).map(n=>n*hit.sign);
        nearest=hit;
      }
    }
  }
  return nearest;
}
export const cupRadius = .054;
export const cupRimRadius = cupRadius+ballRadius;

export function golfShotInput(move) {
  if(move.kind!=='swing'||!Object.hasOwn(golfClubs,move.club)||!Number.isFinite(move.angle)||
      Math.abs(move.angle)>180||!Number.isInteger(move.power)||move.power<1||move.power>100)return null;
  const spin=move.spin===undefined?0:Number(move.spin);
  const curve=move.curve===undefined?0:Number(move.curve);
  if(!Number.isFinite(spin)||Math.abs(spin)>1||!Number.isFinite(curve)||Math.abs(curve)>1)return null;
  return {
    club:move.club,
    angle:Math.round(move.angle*10)/10,
    power:move.power,
    ...(spin?{spin:Math.round(spin*100)/100}:{}),
    ...(curve?{curve:Math.round(curve*100)/100}:{}),
  };
}

// The server accepts a swing, not a position. The camera replays the same deterministic shot.
export function simulateGolfShot(h,start,shot,record=false) {
  const club=golfClubs[shot.club],angle=shot.angle*Math.PI/180;
  const spin=clamp(shot.spin??0,-1,1),curve=clamp(shot.curve??0,-1,1);
  const power=shot.power/100, dt=1/60;
  let [x,z]=start, y=golfHeight(h,x,z),surface=golfSurface(h,x,z);
  let airborne=!!club.carry,holed=false,penalty=false,seconds=0,pinHit=false,lipOut=false;
  const lieSpeed=surface==='sand'?(shot.club==='wedge'?.84:.56):surface==='rough'?.82:1;
  const lieLoft=surface==='sand'&&shot.club!=='wedge'?.72:surface==='rough'?.90:1;
  const loftRad=clamp(club.loft*lieLoft+(airborne?spin*4.5:0),0,64)*Math.PI/180;
  const speed=(airborne?Math.sqrt(club.carry*9.81/Math.sin(2*Math.max(.14,loftRad)))*(shot.club==='iron'?.967:.975):Math.sqrt(2*club.roll))*Math.sqrt(power)*lieSpeed;
  let vx=speed*Math.cos(loftRad)*Math.cos(angle),vz=speed*Math.cos(loftRad)*Math.sin(angle),vy=speed*Math.sin(loftRad);
  const carts=shot.carts??initialGolfCarts();
  const wind=shot.wind;
  const windX=wind?Math.cos(wind.angle*Math.PI/180)*wind.speed*h.direction:0;
  const windZ=wind?Math.sin(wind.angle*Math.PI/180)*wind.speed:0;
  const frames=record?[[x,y,z,0]]:[],contacts=[],events=[];
  const resistance={tee:1.35,green:.88,fairway:1.45,rough:3.3,sand:6.5};
  const bounce={tee:.34,green:.30,fairway:.35,rough:.18,sand:.08};
  const pushEvent=(kind,ex,ey,ez)=>{
    if(!record)return;
    const [wx,wz]=golfWorldPoint(h,ex,ez);
    events.push({t:seconds,kind,x:wx,y:ey,z:wz});
  };
  const cupY=golfHeight(h,...h.cup);
  let bounces=0, relief=[...start];
  for(let i=0;i<1500&&!holed&&!penalty;i++){
    const lastX=x,lastZ=z,lastY=y;
    if(airborne){
      const rx=vx-windX,rz=vz-windZ,relSpeed=Math.hypot(rx,vy,rz);
      const drag=club.drag*relSpeed;
      vx-=rx*drag*dt;
      vz-=rz*drag*dt;
      vy-=vy*drag*dt;
      const lift=clamp(club.lift+spin*.14,0,.55)*9.81*clamp(relSpeed/36,0,1.15);
      vy+=(lift-9.81)*dt;
      const hSpeed=Math.hypot(vx,vz);
      if(curve&&hSpeed>2){
        const lat=curve*4.6*clamp(hSpeed/34,0,1.1);
        vx+=(-vz/hSpeed)*lat*dt;
        vz+=(vx/hSpeed)*lat*dt;
      }
    }else{
      const slopeX=(golfHeight(h,x+.1,z)-golfHeight(h,x-.1,z))*5;
      const slopeZ=(golfHeight(h,x,z+.1)-golfHeight(h,x,z-.1))*5;
      vx-=7.5*slopeX*dt;vz-=7.5*slopeZ*dt;
      const flat=Math.hypot(vx,vz),retard=(resistance[surface]??4)*dt;
      if(flat<Math.max(.05,retard))break;
      vx*=1-retard/flat;vz*=1-retard/flat;
    }
    x+=vx*dt;z+=vz*dt;
    y=airborne?y+vy*dt:golfHeight(h,x,z);
    const [wx,wz]=golfWorldPoint(h,lastX,lastZ),[nx,nz]=golfWorldPoint(h,x,z);
    const hit=golfContact([wx,lastY+ballRadius,wz],[nx,y+ballRadius,nz],carts);
    if(hit){
      x=lastX+(x-lastX)*hit.t;z=lastZ+(z-lastZ)*hit.t;y=lastY+(y-lastY)*hit.t;
      const e=hit.kind==='canopy'?.06:hit.kind==='golfer'?.12:hit.kind==='trunk'?.35:.50;
      const normal=hit.normal??[0,1,2].map(j=>j===hit.axis?hit.sign:0);
      const hnx=normal[0]*h.direction,hny=normal[1],hnz=normal[2];
      const impulse=(1+e)*(vx*hnx+vy*hny+vz*hnz);
      vx-=impulse*hnx;vy-=impulse*hny;vz-=impulse*hnz;
      if(hit.kind==='canopy'){vx*=.55;vz*=.55;vy*=.6;}
      x+=.002*hnx;y+=.002*hny;z+=.002*hnz;
      if(record)contacts.push(hit.kind);
      pushEvent(hit.kind,x,y,z);
    }
    // Flagstick deflection for shots striking the pin.
    const segX=x-lastX,segZ=z-lastZ;
    const near=clamp(((h.cup[0]-lastX)*segX+(h.cup[1]-lastZ)*segZ)/(segX**2+segZ**2||1),0,1);
    const rimX=lastX+segX*near-h.cup[0],rimZ=lastZ+segZ*near-h.cup[1];
    const pinDist=Math.hypot(rimX,rimZ),pinY=lastY+(y-lastY)*near;
    if(!pinHit&&pinDist<ballRadius+.011&&pinY>=cupY-.03&&pinY<=cupY+1.98&&(airborne||Math.hypot(vx,vz)>2.85)){
      const sp=Math.hypot(vx,vz);
      if(sp>1.6){
        pinHit=true;
        const rx=rimX/(pinDist||1),rz=rimZ/(pinDist||1);
        vx=(-vx*.38+rx*1.1);vz=(-vz*.38+rz*1.1);vy=Math.max(vy*.4,-.6);
        if(record)contacts.push('pin');
        pushEvent('pin',x,y,z);
      }
    }
    // Save the last playable point before crossing the shoreline, even while airborne.
    if(h.hazards.some(o=>o.kind==='water')&&!['water','out'].includes(golfSurface(h,x,z)))relief=[x,z];
    const ground=golfHeight(h,x,z);
    seconds+=dt;
    if(y<=ground+.001){
      y=ground;surface=golfSurface(h,x,z);penalty=surface==='out'||surface==='water';
      if(penalty){
        pushEvent(surface==='water'?'water':'out',x,y,z);
      }else if(airborne){
        const impactVy=Math.abs(vy);
        const rebound=-vy*(bounce[surface]??0);
        const spinCheck=bounces===0?clamp(club.spin+spin*.28,0,1.1)*(surface==='green'?1:surface==='fairway'?.55:.15):0;
        const baseRetain=surface==='sand'?.22:surface==='rough'?.40:surface==='green'?.57:shot.club==='wedge'?.43:.52;
        const retain=clamp(baseRetain*(1-spinCheck*.52),.14,.74);
        vx*=retain;vz*=retain;
        if(bounces===0&&surface==='green'&&spinCheck>.72&&Math.hypot(vx,vz)>1.2){
          // High-backspin wedges check back slightly on soft greens.
          const spd=Math.hypot(vx,vz);
          vx-=vx/spd*clamp((spinCheck-.72)*2.8,0,.9);
          vz-=vz/spd*clamp((spinCheck-.72)*2.8,0,.9);
        }
        vy=rebound;airborne=rebound>.24;bounces++;
        if(impactVy>.75)pushEvent(surface==='sand'?'sand':'bounce',x,y,z);
      }
      if(!penalty&&!airborne&&surface==='green'){
        const cupDx=x-h.cup[0],cupDz=z-h.cup[1],cupDist=Math.hypot(cupDx,cupDz),rollSpeed=Math.hypot(vx,vz);
        if(pinDist<cupRadius-ballRadius*.4&&rollSpeed<2.25){
          holed=true;
          pushEvent('cup',h.cup[0],cupY,h.cup[1]);
        }else if(!lipOut&&pinDist<cupRimRadius&&rollSpeed>=2.25){
          lipOut=true;
          const nx=cupDx/(cupDist||1),nz=cupDz/(cupDist||1);
          const tx=-nz,tz=nx;
          const side=(vx*tx+vz*tz)>=0?1:-1;
          const speedAfter=rollSpeed*.52;
          vx=(tx*side*.82+nx*.57)*speedAfter;
          vz=(tz*side*.82+nz*.57)*speedAfter;
          x=h.cup[0]+nx*(cupRimRadius+.01);
          z=h.cup[1]+nz*(cupRimRadius+.01);
          pushEvent('lip',x,y,z);
        }
      }
    }
    if(record&&(i%2===0||hit||holed||penalty))frames.push([x,y,z,seconds]);
  }
  if(record&&frames.at(-1)[3]!==seconds)frames.push([x,y,z,seconds]);
  if(holed){
    if(record)frames.push([h.cup[0],cupY-.12,h.cup[1],seconds+.17]);
    seconds+=.17;
  }
  if(surface==='water'){
    // Take a one-metre drop back along the line of play when the bank allows it.
    const dx=start[0]-relief[0],dz=start[1]-relief[1],dist=Math.hypot(dx,dz)||1;
    const drop=[relief[0]+dx/dist,relief[1]+dz/dist];
    if(!['water','out'].includes(golfSurface(h,...drop)))relief=drop;
  }
  return {position:penalty?(surface==='water'?relief:[...start]):holed?[...h.cup]:[x,z],holed,penalty,surface,frames,contacts,events,
    duration:Math.max(1,Math.round(seconds*1000))};
}
function teePosition(hole,seat){
  const [x,z]=hole.tee;
  return [x-(seat>=2?1.25:0),z+[0,1.35,-1.35,.65][seat]];
}
export function lakesideRound(seats,random=Math.random) {
  const wind=lakesideHoles.map(()=>({
    speed:Math.round((1.2+random()*3.4)*10)/10,
    angle:Math.round((random()*360-180)),
  }));
  return {hole:0,strokes:Array(seats).fill(0),cards:Array.from({length:seats},()=>[]),
    positions:Array.from({length:seats},(_,i)=>teePosition(lakesideHoles[0],i)),done:Array(seats).fill(false),wind};
}
export function playLakesideGolf(state,seat,move,carts) {
  if(state.turn!==seat||state.done[seat])return false;
  const shot=golfShotInput(move);
  if(!shot)return false;

  if(carts)shot.carts=carts.map(c=>({...c}));
  const holeWind=state.wind?.[state.hole]??null;
  if(holeWind)shot.wind=holeWind;
  const h=lakesideHoles[state.hole], start=state.positions[seat];
  const {position,duration,holed,penalty,surface}=simulateGolfShot(h,start,shot);
  state.positions[seat]=position;
  state.strokes[seat]=Math.min(golfStrokeLimit,state.strokes[seat]+(penalty?2:1));
  const finished=holed||state.strokes[seat]===golfStrokeLimit;
  state.last={seat,start,hole:state.hole,...shot,duration:duration+(state.mode==='npc'&&seat===1?1000:0),holed,penalty,surface,capped:finished&&!holed};
  if(state.mode==='npc'&&seat===1){
    const [wx,wz]=golfWorldPoint(h,...start);
    const from=state.npcAddress??golfWorldPoint(lakesideHoles[0],...lakesideHoles[0].tee);
    const now=Date.now();
    const walkMs=Math.max(0,Math.hypot(wx-from[0],wz-from[1])/3.1*1000-Math.max(0,now-(state.npcFreeAt??now)));
    state.last.approach=Math.ceil(walkMs);
    state.last.duration+=state.last.approach;
    state.npcAddress=[wx,wz];
    state.npcFreeAt=now+state.last.duration;
  }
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
      state.positions=state.positions.map((_,i)=>teePosition(lakesideHoles[state.hole],i));
      state.turn=state.hole%state.positions.length;
    }
  }else{
    do {state.turn=(state.turn+1)%state.positions.length;}while(state.done[state.turn]);
  }
  return true;
}
export function golfClubFor(distance,lie) {
  if(lie==='sand'||lie==='rough'&&distance<19)return 'wedge';
  return distance>125?'driver':distance>94?'wood':distance>56?'iron':distance>18?'wedge':'putter';
}
export function lakesideBot(state,seat,random,level) {
  const h=lakesideHoles[state.hole],start=state.positions[seat];
  const distance=Math.hypot(h.cup[0]-start[0],h.cup[1]-start[1]);
  const holeWind=state.wind?.[state.hole]??null;
  const aimPoint=distance>145?[start[0]+118,fairwayCenter(h,start[0]+118)]:h.cup;
  const baseAngle=Math.atan2(aimPoint[1]-start[1],aimPoint[0]-start[0])*180/Math.PI;
  let best,score=Infinity;
  for(const [club,details] of Object.entries(golfClubs)){
    const total=details.carry+details.roll||25;
    const estimate=clamp(Math.round(distance/total*100),2,100);
    for(const angleOff of (distance>25?[-12,-5,0,5,12]:[-6,0,6])){
      for(const delta of [-14,-7,-2,0,4,10]){
        const aim=((baseAngle+angleOff)+540)%360-180;
        const spin=club==='wedge'&&distance>20?.5:0;
        const shot={kind:'swing',club,angle:Math.round(aim*10)/10,power:clamp(estimate+delta,1,100),...(spin?{spin}:{})};
        const result=simulateGolfShot(h,start,{...shot,...(holeWind?{wind:holeWind}:{})});
        const distToPin=Math.hypot(result.position[0]-h.cup[0],result.position[1]-h.cup[1]);
        const liePenalty=result.surface==='sand'?22:result.surface==='rough'?6:0;
        const cost=result.holed?-25:result.penalty?1000:distToPin+liePenalty;
        if(cost<score){best=shot;score=cost;}
      }
    }
  }
  const short=distance<14?.45:1;
  const angleSpread=(level==='easy'?4.2:level==='advanced'?.7:1.9)*short;
  const powerSpread=(level==='easy'?6.5:level==='advanced'?1.8:3.5)*(distance<10?.4:1);
  const jitteredAngle=((best.angle+(random()-.5)*2*angleSpread)+540)%360-180;
  const jitteredPower=clamp(Math.round(best.power+(random()-.5)*2*powerSpread),1,100);
  return {...best,angle:Math.round(jitteredAngle*10)/10,power:jitteredPower};
}
