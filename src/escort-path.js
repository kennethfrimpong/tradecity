// Plan a level, headroom-tested path on the current floor. Avoid crossing a
// wall or balcony edge even if there is a perfectly good landing beyond it.
export function escortPath(physics,player,level,{distance=2.8+1.4*level,straight=false}={}){
  const start=physics.followerSpawn(player,.26,1.74);
  if(!start)return;
  const height=2.45+.15*level;
  let best;
  for(const offset of straight?[0]:[0,1,-1,2,-2,3,-3,4,-4,5,-5,6]){
    const yaw=player.facing+Math.PI+offset*Math.PI/6,dx=Math.sin(yaw),dz=-Math.cos(yaw);
    const point=(d,s=0)=>({x:start.x+d*dx-s*dz,y:start.y,z:start.z+d*dz+s*dx});
    let length=0,end;
    for(let i=1,n=Math.ceil(distance/.55);i<=n;i++){
      const d=i*distance/n;
      const p=physics.followerSpawn(point(d),.29,height);
      if(!p||Math.abs(p.y-start.y)>.15)break;
      end=p;length=d;
    }
    if(length<1.2||length<=(best?.length??0)||!physics.clearFollowerPath(start,end,.29,height))continue;
    const walk=Math.min(2.2,length*.42);
    // Both guards need space to come alongside and walk to the release.
    const width=[.67,.53].find(w=>[-w,w].every(s=>{
      const a=physics.followerSpawn(point(.04,s),.27,2.12);
      const b=physics.followerSpawn(point(walk,s),.27,2.12);
      return a&&b&&Math.abs(a.y-start.y)<.16&&Math.abs(b.y-start.y)<.16&&physics.clearFollowerPath(a,b,.27,2.12);
    }));
    if(!width)continue;
    best={width,start,end,yaw,dx,dz,walk,length,level};
    if(length>=distance-.01)break;
  }
  return best;
}

const clamp=t=>Math.min(1,Math.max(0,t));
const ease=t=>t*t*(3-2*t);
export function exitPose({start,end,yaw,dx,dz,level,walk,length},t){
  const pace=clamp((t-.72)/1.45),lift=clamp((t-2.16)/.24);
  const duration=.72+.115*level;
  const flight=clamp((t-2.4)/duration);
  const skid=Math.min(.56,(length-walk)*.18);
  const after=Math.max(0,t-2.4-duration);
  // Save the last step for the heave. Match horizontal velocity at release
  // on short throws and cap the step to the available space in a tight aisle.
  const carry=length-walk-skid;
  const step=Math.min(.39,walk*.37,.12*carry/duration);
  const d=(walk-step)*ease(pace)+step*lift*lift+carry*flight+skid*(1-(1-clamp(after/.38))**3);
  const rise=.16*lift*lift*(1-flight)+(.68+.14*level)*4*flight*(1-flight);
  return {x:start.x+d*dx,z:start.z+d*dz,y:start.y+(end.y-start.y)*d/length+rise,
    facing:yaw,vx:0,vz:0,pose:rise>0?3:0,grounded:!rise,
    jumpVelocity:rise>0?(t<2.4?.32*lift/.24:((.68+.14*level)*4*(1-2*flight)-.16)/duration):0,
    gait:(walk-step)*6*pace*(1-pace)/1.45,done:t>3.92+duration};
}

// A chair may be wedged between a table and the next chair. Walk first
// into the aisle, then turn toward the nearer edge of the terrace.
export function venueRoute(physics,player,level,table,bounds){
  const start=physics.followerSpawn(player,.25,1.72);
  if(!start)return;
  const test=(point,origin=start)=>{
    const from=physics.followerSpawn(point,.25,1.74);
    if(!from||Math.abs(from.y-start.y)>.15||!physics.clearFollowerPath(origin,from,.25,1.74))return;
    return from;
  };
  if(table&&!table.annex){
    const sign=player.z<table.z?-1:1;
    const side=player.x<(bounds.left+bounds.right)/2?-1:1;
    const aisle=table.id==='chess'&&sign<0?1.81:2.18;
    // There may be a board or another chair directly behind this row.
    // When necessary, go around the chair to the cross aisle on the other side.
    const lane=(from,via)=>{
      if(!from)return;
      const toEdge=side>0?bounds.right-from.x:from.x-bounds.left;
      const target=Math.max(3.1,toEdge)+level*1.32;
      const path=escortPath(physics,{...from,facing:-side*Math.PI/2},level,{distance:target,straight:true});
      if(path&&path.length>toEdge)return {...path,via};
    };
    for(const dz of [aisle,aisle-.1,aisle+.12,1.78,2.38]){
      const path=lane(test({...start,z:table.z+sign*dz}));
      if(path)return path;
    }
    const around=player.x<table.x?-1:1;
    for(const width of [1.72,1.47,1.95]){
      const corner=test({...start,x:table.x+around*width});
      if(!corner)continue;
      for(const dz of [2.1,2.27,2.42]){
        const path=lane(test({...corner,z:table.z-sign*dz},corner),corner);
        if(path)return path;
      }
    }
  }
  let best=escortPath(physics,player,level);
  if(best?.length>=2.8+level*1.4-.01)return best;
  // Try clear approaches around either shoulder, including annex tables.
  for(let i=0;i<24;i++){
    if(best&&i>=8)break;
    const a=player.facing+i*Math.PI/4,step=[1.05,1.8,.55][Math.floor(i/8)];
    const from=test({x:start.x+Math.sin(a)*step,y:start.y,z:start.z-Math.cos(a)*step});
    if(!from)continue;
    const path=escortPath(physics,{...from,facing:a+Math.PI},level);
    if(path&&(!best||path.length>best.length))best=path;
    if(best?.length>=2.8+level*1.4-.01)break;
  }
  return best;
}
