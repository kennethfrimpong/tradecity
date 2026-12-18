// Time in seconds. One timeline drives both the real player and all observers.
// The chair is released at the second tug, while both hands are attached.
export const pullAt=1.56;
export const smooth=(a,b,x)=>{
  const v=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return v*v*(3-2*v);
};
export const angle=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
const apart=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const mix=(x,y,f)=>x+(y-x)*f;

export function pickupRoute(origin,exit,path){
  const points=[exit,path.via,path.start].filter(Boolean);
  const legs=[];
  let arrival=pullAt,previous=origin;
  for(const target of points){
    const d=apart(previous,target);
    if(d<.025)continue;
    const duration=previous===origin&&origin.seated ? .94 : Math.max(.33,d/1.88);
    const next=points[points.indexOf(target)+1];
    // Lead with the shoulders towards the aisle as the chair clears.
    const yaw=previous===origin&&origin.seated&&next?
      Math.atan2(next.x-target.x,target.z-next.z):Math.atan2(target.x-previous.x,previous.z-target.z);
    legs.push({from:previous,to:target,start:arrival,end:arrival+duration,yaw});
    previous=target;arrival+=duration;
  }
  return {legs,arrival,origin};
}

export function pickupPose({origin,legs},path,t){
  let pos=origin,heading=origin.facing;
  for(const leg of legs){
    if(t<leg.start)break;
    const f=smooth(leg.start,leg.end,t);
    const turn=leg.from===origin&&origin.seated?.3:0;
    heading=angle(heading,leg.yaw,smooth(leg.start+turn,leg.end,t));
    pos={x:mix(leg.from.x,leg.to.x,f),z:mix(leg.from.z,leg.to.z,f),y:mix(leg.from.y,leg.to.y,f)};
  }
  const seated=origin.seated&&t<pullAt;
  return {x:pos.x,y:pos.y,z:pos.z,facing:heading,vx:0,vz:0,pose:seated?1:0,grounded:true,jumpVelocity:0};
}

export function beats(t,arrival,level,seed){
  const elapsed=t-arrival;
  const thrown=elapsed-2.4,landed=thrown-(.72+.115*level);
  const grip=smooth(.68,1.03,t)*(1-smooth(.035,.185,thrown));
  const pull=smooth(1.28,pullAt+.15,t)*(1-smooth(1.71,2.17,t));
  const brace=smooth(-.62,-.26,thrown)*(1-smooth(-.26,-.02,thrown));
  const launch=smooth(-.28,.045,thrown)*(1-smooth(.045,.52,thrown));
  const air=smooth(-.12,.15,thrown)*(1-smooth(-.29,.025,landed));
  const drop=smooth(-.26,.035,landed)*(1-smooth(.62,1.39,landed));
  const hit=smooth(-.06,.075,landed)*(1-smooth(.075,.28,landed));
  const struggle=grip*(1-smooth(-.66,-.22,thrown));
  // A quick jerk away, a pause to regain footing, then one counter-pull.
  // Vary which shoulder leads without introducing per-client randomness.
  const lead=seed%2?1:-1;
  const effort=(at,peak,end)=>smooth(at,peak,t)*(1-smooth(peak,end,t));
  const twist=lead*struggle*(effort(.8,1.18,1.57)-.78*effort(1.37,1.86,2.45)
    +.82*effort(arrival+.21,arrival+.61,arrival+1.22)+.17*Math.sin(t*5.3+seed));
  const fold=smooth(.24,.63,landed)*(1-smooth(.73,1.27,landed));
  const follow=smooth(-.065,.16,thrown)*(1-smooth(.18,.72,thrown));
  return {elapsed,thrown,landed,grip,pull,brace,launch,air,drop,hit,struggle,twist,lead,fold,follow};
}
