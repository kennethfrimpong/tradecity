// Units are metres and seconds. Identical travelling waves drive the mesh and hull probes.
export const waves=[
  [.47,.137,.068,1.21],[.26,.081,-.263,1.66],[.142,-.315,.326,2.11],[.067,.853,.541,3.3]
];
export function waterY(x,z,t){
  let y=0;
  for(const [h,i,j,w] of waves)y+=h*Math.sin(x*i+z*j-w*t);
  return y;
}
export const gates=[[87,0],[213,-27],[332,-102],[461,-120],[543,-27],[512,112],
  [391,165],[267,138],[139,184],[21,118],[0,0]].map(([x,z])=>({x,z}));
export const islands=[[321,20,46],[120,-190,49],[670,203,67],[18,333,50],[830,-150,90],[585,-375,82],[341,452,68],[975,400,80]];
export const gateRadius=21;
export const gateAngle=i=>{
  const a=gates[(i+gates.length-1)%gates.length],b=gates[(i+1)%gates.length];
  return Math.atan2(b.z-a.z,b.x-a.x);
};
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
export function newRun(free=false){
  return {x:0,z:0,v:0,slip:0,heading:0,turn:0,grip:1,time:0,gate:0,end:null,coast:0,
    hunter:{active:false,next:8,side:-1},wounded:0,waveOffset:0,y:0,heave:0,pitch:0,roll:0,yawRate:0,rpm:0,free};
}
export function floatHull(s,dt,t){
  const c=Math.cos(s.heading),d=Math.sin(s.heading);
  const bow=waterY(s.x+1.84*c,s.z+1.84*d,t),stern=waterY(s.x-1.84*c,s.z-1.84*d,t);
  const port=waterY(s.x+d*.82,s.z-c*.82,t),starboard=waterY(s.x-d*.82,s.z+c*.82,t);
  const target=(bow+stern+port+starboard)*.25+.106+s.v*.004;
  const lift=clamp((target-s.y)*108-13*s.heave,-9.81,39);
  s.heave+=lift*dt;s.y+=s.heave*dt;
  const pitch=Math.atan2(bow-stern,3.68)+Math.min(.145,.007*s.v)+.068*s.rpm;
  s.pitch+=(pitch-s.pitch)*(1-Math.exp(-dt*7));
  const roll=clamp(Math.atan2(port-starboard,1.64)+s.turn*s.v*.014-.016*s.slip,-.57,.57);
  s.roll+=(roll-s.roll)*(1-Math.exp(-dt*6));
}
export function boatStep(s,dt,steer,gas,brake){
  s.time+=s.end?0:dt;
  if(s.end)s.coast+=dt;
  const t=s.time+s.coast+s.waveOffset;
  s.rpm+=((gas&&!brake&&!s.end?1:0)-s.rpm)*(1-Math.exp(-dt*3.3));
  s.turn+=((s.end?0:clamp(steer,-1,1))-s.turn)*(1-Math.exp(-dt*5.2));
  const wet=waterY(s.x,s.z,t)+.46>s.y;
  const drag=.012*s.v*s.v+.032*s.v+.21*Math.abs(s.slip);
  s.v=clamp(s.v+dt*(s.end?-(s.end==='fall'?8:4.8):wet?(brake?-8.6:9.2*s.rpm)-drag:-.12),0,28);
  const yaw=s.turn*Math.min(.83,.17*s.v,1.23-.016*s.v);
  s.yawRate+=((wet?yaw:0)-s.yawRate)*(1-Math.exp(-dt*6));
  s.heading+=s.yawRate*dt;
  s.slip=(s.slip-s.yawRate*s.v*dt)*Math.exp(-dt*(wet?2.8:.39));
  const c=Math.cos(s.heading),d=Math.sin(s.heading);
  s.x+=(c*s.v-d*s.slip)*dt;s.z+=(d*s.v+c*s.slip)*dt;
  floatHull(s,dt,t);
  if(s.end)return;
  const strain=Math.abs(s.yawRate*s.v)+Math.abs(s.roll)*3.4;
  s.grip=clamp(s.grip+dt*(strain>15?-(strain-15)*.083:s.time<s.wounded?(brake?.07:0):brake?.61:.165),0,1);
  for(const [x,z,r] of islands){
    const dx=s.x-x,dz=s.z-z;
    if(Math.hypot(dx,dz)>r+3)continue;
    const normal=Math.atan2(dz,dx);
    if(s.v>11)s.grip=0;
    s.x=x+(r+3.1)*Math.cos(normal);s.z=z+(r+3.1)*Math.sin(normal);
    s.heading=normal;s.slip=0;s.v*=.24;
  }
  if(s.x< -82||s.x>1270||Math.abs(s.z)>830){
    if(s.x< -82&&s.v>12)s.grip=0;
    s.x=clamp(s.x,-81.9,1269.9);s.z=clamp(s.z,-829.9,829.9);
    s.heading=Math.atan2(-s.z,390-s.x);s.slip=0;s.v*=.3;
  }
  wildlife(s,dt);
  if(s.grip<=0){s.end='fall';s.fallX=s.x;s.fallZ=s.z;s.fallYaw=s.heading;return;}
  if(!s.free){
    const g=gates[s.gate];
    if(Math.hypot(s.x-g.x,s.z-g.z)<=gateRadius&&++s.gate===gates.length)s.end=s.time<84?'win':'loss';
  }
}
export function rivalPath(){
  const path=[],points=[{x:0,z:0},...gates];
  let length=0;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],d=Math.hypot(a.x-b.x,a.z-b.z);
    path.push({a,b,d,at:length});length+=d;
  }
  return t=>{
    const v=clamp(t/84,0,1)*length;
    const {a,b,d,at}=path.find(p=>p.at+p.d>=v)??path.at(-1);
    return {x:a.x+(b.x-a.x)*(v-at)/d,z:a.z+(b.z-a.z)*(v-at)/d,heading:Math.atan2(b.z-a.z,b.x-a.x)};
  };
}

// After the initial pursuit the animal commits to a crossing point. A change of
// heading or speed lets the rider escape. No re-targeting during a charge.
function wildlife(s,dt){
  const a=s.hunter;
  if(s.time<a.next)return;
  const c=Math.cos(s.heading),d=Math.sin(s.heading);
  if(!a.active){
    const side=a.side;
    const distance=12+Math.min(s.v,20)*.55;
    const x=s.x+distance*c-side*18*d,z=s.z+distance*d+side*18*c;
    if(x< -80||islands.some(([u,v,r])=>Math.hypot(x-u,z-v)<r+4)){
      a.next=s.time+2;a.side=-a.side;return;
    }
    Object.assign(a,{x,z,active:true,phase:'stalk',since:s.time,hit:false,heading:s.heading});
  }
  const age=s.time-a.since;
  if(a.phase==='stalk'){
    const lead=9+s.v*.73;
    const x=s.x+lead*c-a.side*d*8,z=s.z+lead*d+a.side*c*8;
    const dx=x-a.x,dz=z-a.z;
    a.heading=Math.atan2(dz,dx);
    const u=Math.min(dt*1.8,dt*24/Math.max(.01,Math.hypot(dx,dz)));
    a.x+=dx*u;a.z+=dz*u;
    if(age>=2.9){
      const seconds=1.46;
      a.vx=(s.x-a.x)/seconds+c*s.v;a.vz=(s.z-a.z)/seconds+d*s.v;
      a.heading=Math.atan2(a.vz,a.vx);a.phase='charge';a.since=s.time;
    }
  }else{
    a.x+=dt*a.vx;a.z+=dt*a.vz;
    if(a.phase==='charge'&&Math.hypot(a.x-s.x,a.z-s.z)<2.42){
      a.hit=true;a.phase='dive';s.grip=Math.max(0,s.grip-.72);
      s.v*=.63;s.slip-=a.side*5.8;s.heave+=2.4;s.yawRate+=a.side*.66;
      s.wounded=s.time+12;
    }
    if(age>2.45){a.active=false;a.next=s.time+9+Math.sin(s.time)*3;a.side=-a.side;}
  }
  if(a.x< -85||islands.some(([x,z,r])=>Math.hypot(a.x-x,a.z-z)<r+1)){
    a.active=false;a.next=s.time+3;a.side=-a.side;
  }
}
