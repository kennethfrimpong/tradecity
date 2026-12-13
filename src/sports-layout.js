// One metre per unit. These coordinates are used by pedestrians, the atlas,
// collision geometry, race officials and both spectator and participant cameras.
export const district={left:-163,right:238,front:194,back:414};
export const arena={left:41,right:121,front:224,back:279};
export const inArena=(x,z)=>x>41&&x<121&&z>224&&z<279;
export const gates=[-103,-19];
export const pit=[-77,232];
export const laneCount=12;
export const laneX=i=>96.4-i*2.8;
export const foul=254.5;
export const laneAt=(x,z)=>Math.abs(z-248.7)<=3.6&&x>=64.9&&x<=97.8?Math.max(0,Math.min(laneCount-1,Math.round((96.4-x)/2.8))):-1;
export const laneSeat=i=>[laneX(i),foul-6.6];
export const sportsPlaces=[
 ['archery','East Field · Archery',172,302.56,'Take the east road past Sunset Arena. Three arrows at each of four distances.'],
 ['boat','East Beach · Speedboats',201,303.56,'Follow the eastern pier to race or cruise the coast.'],
 ['arena','Sunset Arena',81,221,'Enter the bowling hall, café and upstairs arcade.'],
 ['grandstand','Palm Grandstand',-40,225,'Watch live races from the main straight.'],
 ['boardwalk','Marina Gardens',84,321,'Follow the waterside walk past the food kiosks.'],
 ['garage','Pit Lane',-91,232,'Meet the drivers at the garages.'],
].map(([id,name,x,z,summary])=>({id:'park-'+id,name,point:[x,z],look:[x,z+6],location:'Entertainment District',category:'Park recreation',summary,activity:summary}));
export const sportsLocation=(x,z)=>z<194?null:inArena(x,z)?'Sunset Arena':z<215?'Entertainment Boulevard':x>196&&z>276?'East Beach':x>137&&z>276?'East Field · Archery':x<19?'Palm Motor Park':z>306?'Marina Gardens':'Arena Plaza';

const nodes=[
 [-58,248],[-26,248],[-6,253],[4,271],[0,288],[-19,295],[-39,286],[-61,283],
 [-72,295],[-63,311],[-39,325],[-27,348],[-11,349],[0,336],
 [12,334],[14,359],[4,387],[-29,395],[-53,387],[-75,369],
 [-97,365],[-113,378],[-129,390],[-145,381],[-146,355],[-131,340],[-111,337],
 [-96,326],[-101,310],[-119,302],[-142,296],[-149,287],[-146,279],[-129,257],[-108,249],[-86,248],
];
const line=[],spacing=0.65;
let length=0;
function add(x,z){
  const last=line.at(-1);
  if(last)length+=Math.hypot(x-last.x,z-last.z);
  line.push({x,z,s:length});
}
for(let i=0;i<nodes.length;i++)for(let k=0;k<48;k++){
  const t=k/48;
  const v=[-1,0,1,2].map(j=>nodes[(i+j+nodes.length)%nodes.length]);
  const coord=j=>{
    const [a,b,c,d]=v.map(p=>p[j]);
    return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(-a+3*b-3*c+d)));
  };
  add(coord(0),coord(1));
}
add(...nodes[0]);
export const lapLength=length;
const size=Math.ceil(length/spacing);
let cursor=1;
const track=Array.from({length:size},(_,i)=>{
  const s=i*length/size;
  while(line[cursor].s<s)cursor++;
  const b=line[cursor],a=line[cursor-1],f=(s-a.s)/(b.s-a.s);
  return {x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,s};
});
const at=i=>track[(i+size)%size];
for(const [i,p] of track.entries()){
  const x=at(i+1).x-at(i-1).x,z=at(i+1).z-at(i-1).z,d=Math.hypot(x,z);
  p.dx=x/d;p.dz=z/d;
}
track.forEach((p,i)=>p.bend=(p.dz*at(i+1).dx-p.dx*at(i+1).dz)*size/length);
export function trackAt(s,lane=0){
  const n=((s%length+length)%length)*size/length,i=Math.floor(n),a=at(i),b=at(i+1),t=n-i;
  const dx=a.dx+(b.dx-a.dx)*t,dz=a.dz+(b.dz-a.dz)*t;
  return {x:a.x+(b.x-a.x)*t-lane*dz,z:a.z+(b.z-a.z)*t+lane*dx,dx,dz,bend:a.bend};
}
// Track height is independent of arc position so crossing a seam or driving
// backwards cannot change the ground under the wheels.
export const trackY=(x,z)=>.064+Math.max(0,Math.min(1,(z-262)/40))*(.56+.55*Math.sin(x*.055+z*.04));
export function nearestTrack(x,z,hint){
  let best=Infinity,nearest;
  const all=hint==null,base=all?0:Math.round(hint*size/length);
  for(let j=all?0:-24;j<(all?size:25);j++){
    const p=at(base+j);
    const d=(p.x-x)**2+(p.z-z)**2;
    if(d<best){best=d;nearest=p;}
  }
  const {dx,dz,s}=nearest;
  return {s:s+(x-nearest.x)*dx+(z-nearest.z)*dz,lane:(z-nearest.z)*dx-(x-nearest.x)*dz,dx,dz};
}
export const districtTrees=[];
for(let j=0;j<12;j++){
  for(const x of [141,204])districtTrees.push([x+Math.sin(j*1.3),304+j*8.2,7+j%4,j%3===1]);
  districtTrees.push([143+5.4*j,397+j%2*4,7+j%5,false]);
}
for(let x=-155;x<133;x+=9){
  if(!gates.some(v=>Math.abs(v-x)<4)&&[30,81,94,128.5,-145,44].every(v=>Math.abs(v-x)>5) && (x< -142||x> -115)){
    districtTrees.push([x,198,7,true],[x,215,6.5,true]);
  }
  if(Math.abs(x-30)>8)districtTrees.push([x,410,8+Math.sin(x)*2,false]);
}
for(let z=222;z<405;z+=9){
  districtTrees.push([-160,z,8,false]);if(Math.abs(z-288)>7)districtTrees.push([135,z,9,false]);
  if(z>237&&Math.abs(z-287)>9&&Math.abs(z-303)>6)districtTrees.push([38,z,6.5,true]);
}
for(let i=0;i<145;i++){
  const x=-150+(i*73.391%160),z=260+(i*47.031%139);
  if(!(x>10&&x<24&&z>288&&z<321)&&Math.abs(nearestTrack(x,z).lane)>14)districtTrees.push([x,z,5+i%5,i%6===0]);
}
for(let i=0;i<54;i++){
  const a=i*Math.PI/27;
  const x=83+44*Math.cos(a),z=363+40*Math.sin(a);
  if(z>396&&x>55&&x<109||z<327&&[58,72,94,108].some(k=>Math.abs(x-k)<4.9))continue;
  districtTrees.push([x,z,6+i%5,i%4===0]);
}
