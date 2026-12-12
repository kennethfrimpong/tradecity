export const hideGame='hide-seek';
export const hideRoles=['seeker','hider'];
export const hideTime=55_000;
export const seekTime=300_000;
export const seekCapacity=8;
export const crouchHeight=1.11;
export const crouchPose=4;
export const hideGate={id:'market-hide-seek',name:'Hide & Seek',description:'After Dark · Sunset Arena',x:92,z:218.25,yaw:Math.PI,pitch:.13};
export const hidePlace={id:hideGate.id,name:hideGate.name,location:'Sunset Arena',category:'Recreation',
  point:[hideGate.x,hideGate.z],look:[92,220],keywords:'hide and seek market game weekly leaderboard'};
export const seekerStart=[94,197.5];
export const groundSit=13,groundLie=14;
export const isRestPose=v=>v===groundSit||v===groundLie;
export const monsters={
  crab:{name:'Ironclaw',animal:'Giant crab',power:'Pincer',speed:8.1,duration:2600,cooldown:16500,delay:1100,reach:3.25,eye:2.77,
    tip:'Sprint and snap a longer tag. Best when a hider turns a corner.'},
  spider:{name:'Nightweaver',animal:'Giant spider',power:'Skitter',speed:10.7,duration:2250,cooldown:14500,delay:840,reach:2.35,eye:1.95,
    tip:'Close a gap with the fastest sprint. Save it for an open street.'},
  octopus:{name:'Undertow',animal:'Giant octopus',power:'Stretch',speed:7.1,duration:2900,cooldown:18000,delay:1250,reach:4.1,eye:1.73,
    tip:'Uncurl your arms for the longest tag. Hiders can still break sight behind walls.'}
};
export const hiderStarts=[[23,32.0],[24.15,32.1],[25.4,32.2],[26.6,32.1],[24.15,33.25],[23.03,33.15],[25.4,33.35]];
export const spectatorStart=[24.2,53.0];
export const nearHideGate=(x,z,y)=>Math.abs(y)<.65&&Math.min(Math.hypot(x-hideGate.x,z-hideGate.z),Math.hypot(x-24.2,z-31.3))<3.35;
export const inHideArena=(x,z)=>Number.isFinite(x)&&Number.isFinite(z)&&x>=-164&&x<=209&&!(x>137&&z<276)&&z>=-65&&z<=415;

// [x, z, width, depth, base, top]. The booth entrances stay open on both ends.
export const huntProps=[
  {kind:'crate',box:[17.6,28.95,1.55,1.31,0,1.25]},
  {kind:'crate',box:[21.2,28.2,1.16,1.58,0,1.08]},
  {kind:'stall',box:[27.7,28.5,2.08,1.08,1.15,1.32]},
  {kind:'leg',box:[26.76,28.5,.14,1.08,0,1.16]},
  {kind:'leg',box:[28.64,28.5,.14,1.08,0,1.16]},
  {kind:'screen',box:[29.45,31.94,2.9,.18,0,1.43]},
  {kind:'screen',box:[32.17,33.95,.18,3.0,0,1.62]},
  {kind:'crate',box:[16.2,37.3,1.45,1.32,0,1.14]},
  {kind:'crate',box:[31,38.4,1.24,1.12,0,1.34]},
  {kind:'screen',box:[22.12,45.75,2.68,.15,0,1.38]},
  {kind:'crate',box:[28.1,46.66,1.46,1.0,0,1.17]},
  {kind:'screen',box:[22.73,49.48,.15,2.51,0,1.59]},
  {kind:'crate',box:[27.2,50.35,1.95,.96,0,1.05]},
  {kind:'screen',box:[30.05,53.25,2.7,.16,0,1.71]},
  {kind:'crate',box:[20.6,52.9,1.08,1.4,0,1.12]},
];
export const huntBounds=[];
export const huntShutters=[[20.5,39.9],[29.2,39.7],[31.7,34.8]];
const marketCover=[
  [14.1,35.3,.35,11.2,0,2.7],[33.7,35.4,.32,10.4,0,3.2],
  [19.15,40.65,10.3,.32,0,3.3],[30.95,40.65,5.9,.32,0,3.3],
  [22.35,39.88,2.24,.63,0,.75],[20.2,35.21,3.55,1.55,0,.28],
  [28.65,35.21,3.55,1.55,0,.28],[20.2,35.92,.10,.10,0,3],
  [16.15,42.6,1,1,0,.51],[25.08,43.9,.14,.14,0,3],[26.87,54.1,.14,.14,0,3],
];
// Server sight tests include the lane walls and the closed Palm Court storefronts.
export function huntCover(courtyard=[]){
  return [...huntBounds,...huntProps.map(prop=>prop.box),...marketCover,...courtyard.flatMap(({x,z,side,span})=>{
    const face=x+side*2.9;
    return [[x-side*2.88,z,.27,span,0,3.3],[x,z-span/2,5.8,.19,0,3.3],
      [x,z+span/2,5.8,.19,0,3.3],[face,z,.22,span-1.90,0,.92],
      [face,z-span/2+.48,.21,.96,0,2.28],[face,z+span/2-.48,.21,.96,0,2.28]];
  })];
}
export function segmentBlocked(a,b,blocks,padding=0) {
  for(const [x,z,w,d,y,top] of blocks){
    const mins=[x-w/2+padding,y,z-d/2+padding],maxs=[x+w/2-padding,top,z+d/2-padding];
    if(mins[0]>maxs[0]||mins[2]>maxs[2])continue;
    let enter=.005,exit=.995;
    for(let axis=0;axis<3&&enter<exit;axis++){
      const delta=b[axis]-a[axis];
      if(Math.abs(delta)<.0001){
        if(a[axis]<=mins[axis]||a[axis]>=maxs[axis])enter=2;
        continue;
      }
      const t1=(mins[axis]-a[axis])/delta,t2=(maxs[axis]-a[axis])/delta;
      enter=Math.max(enter,Math.min(t1,t2));exit=Math.min(exit,Math.max(t1,t2));
    }
    if(enter<exit)return true;
  }
  return false;
}
