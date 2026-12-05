const step=1/240;
const limit=1700;
const quiet=.029;

export function aimInput(move,minimum,maximum){
  if(!Number.isFinite(move.angle)||!Number.isFinite(move.power)||move.angle < -360||move.angle>360||
    move.power<minimum||move.power>maximum)return null;
  return {angle:Math.round(move.angle*10)/10,power:Math.round(move.power)};
}

export function simulateBalls({surface,balls,index=0,angle,speed,record=false}){
  const {width,height,radius,holes,drag,friction,rail,barriers=[],slope}=surface;
  const radians=angle*Math.PI/180;
  const moving=balls.map(ball=>ball&&[...ball,0,0]);
  const shot=moving[index];
  shot[2]=Math.cos(radians)*speed;shot[3]=Math.sin(radians)*speed;
  const frames=[],potted=[],rails=new Set();
  let first=-1,railAfter=false;
  const capture=()=>{if(record)frames.push(moving.map(ball=>ball&&ball.slice(0,2)));};
  const rebound=(ball,axis,inward)=>{
    if(ball[axis+2]*inward<0)ball[axis+2]*=-rail;
  };
  capture();
  for(let tick=0;tick<limit;tick++){
    let still=true;
    for(let i=0;i<moving.length;i++){
      const ball=moving[i];
      if(!ball)continue;
      if(slope&&ball[0]>=slope.x&&ball[0]<=slope.x+slope.w&&ball[1]>=slope.y&&ball[1]<=slope.y+slope.h){
        ball[2]+=slope.ax*step;ball[3]+=slope.ay*step;
      }
      const velocity=Math.hypot(ball[2],ball[3]);
      if(velocity<quiet){ball[2]=ball[3]=0;continue;}
      still=false;
      const resistance=Math.max(0,(1-drag*step)-friction*step/velocity);
      ball[2]*=resistance;ball[3]*=resistance;
      const x=ball[0],y=ball[1];
      ball[0]+=ball[2]*step;ball[1]+=ball[3]*step;
      const pocket=holes.findIndex(hole=>velocity<=hole.max&&Math.hypot(ball[0]-hole.x,ball[1]-hole.y)<=hole.r);
      if(pocket!==-1){potted.push([i,pocket]);moving[i]=null;continue;}
      for(let axis=0;axis<2;axis++){
        const dimension=axis===0?width:height;
        if(ball[axis]<radius||ball[axis]>dimension-radius){
          const inward=ball[axis]<radius?1:-1;
          ball[axis]=inward>0?radius:dimension-radius;
          rebound(ball,axis,inward);
          rails.add(i);if(first>=0)railAfter=true;
        }
      }
      for(const wall of barriers){
        const left=wall.x-radius,right=wall.x+wall.w+radius,top=wall.y-radius,bottom=wall.y+wall.h+radius;
        if(ball[0]<=left||ball[0]>=right||ball[1]<=top||ball[1]>=bottom)continue;
        if(x<=left){ball[0]=left;rebound(ball,0,-1);}
        else if(x>=right){ball[0]=right;rebound(ball,0,1);}
        else if(y<=top){ball[1]=top;rebound(ball,1,-1);}
        else {ball[1]=bottom;rebound(ball,1,1);}
      }
    }
    if(still)break;
    for(let i=0;i<moving.length;i++)for(let j=i+1;j<moving.length;j++){
      const a=moving[i],b=moving[j];
      if(!a||!b)continue;
      const dx=b[0]-a[0],dy=b[1]-a[1],square=dx*dx+dy*dy;
      if(square>=(2*radius)**2||square<1e-12)continue;
      const distance=Math.sqrt(square),nx=dx/distance,ny=dy/distance,overlap=(2*radius-distance)/2;
      a[0]-=nx*overlap;a[1]-=ny*overlap;
      b[0]+=nx*overlap;b[1]+=ny*overlap;
      const approach=(a[2]-b[2])*nx+(a[3]-b[3])*ny;
      if(approach<=0)continue;
      if(i===index&&first<0)first=j;
      const impulse=approach*.965;
      a[2]-=nx*impulse;a[3]-=ny*impulse;
      b[2]+=nx*impulse;b[3]+=ny*impulse;
    }
    if(record&&tick%6===0)capture();
  }
  capture();
  return {balls:moving.map(ball=>ball&&ball.slice(0,2)),potted,first,railAfter,rails:[...rails],frames};
}

// ── Pool ──────────────────────────────────────────────────────────────────────
// Real-unit billiards (metres, seconds) for the 8-ball tables. The server runs the
// same code to decide every shot, so the maths sticks to + - * / and sqrt, which
// IEEE-754 rounds the same way in every JavaScript engine: replays match exactly.
//
// Table frame: x runs along the table (0..width), y across it (0..height), and z
// points down into the cloth, which makes (x, y, z) right-handed for the cross
// products below. "Up" for draw and follow is therefore -z.

const PI=3.141592653589793;
function sinCosRad(r){
  const turns=Math.round(r/(PI/2));
  const x=r-turns*(PI/2),x2=x*x;
  const s=x*(1-x2/6*(1-x2/20*(1-x2/42*(1-x2/72*(1-x2/110*(1-x2/156))))));
  const c=1-x2/2*(1-x2/12*(1-x2/30*(1-x2/56*(1-x2/90*(1-x2/132*(1-x2/182))))));
  const q=((turns%4)+4)%4;
  return q===0?[s,c]:q===1?[c,-s]:q===2?[-s,-c]:[-c,s];
}
/** Deterministic [sin, cos] of an angle in degrees. */
export const sinCos=degrees=>sinCosRad(degrees*PI/180);

const G=9.81;
export const poolBall={radius:.028575};
const R=poolBall.radius;
const slideFriction=.2, rollFriction=.0125, spinDecay=26, ballRestitution=.95, cushionFriction=.18;
const noseLift=.27, noseFlat=Math.sqrt(1-noseLift*noseLift);
const cushionRestitution=speed=>Math.max(.62,.88-.036*speed);
// Ball-on-ball friction falls as the surfaces slide faster (cut and spin-induced throw).
const ballFriction=slip=>.01+.108/(1+slip*(1.088+slip*.59));

/**
 * Cushion noses, pocket jaws and pocket drop zones for a pool table whose cushion
 * noses form the rectangle 0..width × 0..height.
 */
export function poolTableGeometry(width,height,{cornerMouth=.118,sideMouth=.132,cornerJaw=142,sideJaw=104,jaw=.062,sideJawLength=.036}={}){
  const corner=cornerMouth/Math.SQRT2, side=sideMouth/2;
  const [cs,cc]=sinCos(180-cornerJaw), [ss,sc]=sinCos(180-sideJaw);
  const segments=[];
  const add=(ax,ay,bx,by)=>segments.push([ax,ay,bx,by]);
  for(const [top,sy] of [[0,1],[height,-1]]){
    add(corner,top,width/2-side,top);add(width/2+side,top,width-corner,top);
    // Corner jaws, angled back into the pocket.
    add(corner,top,corner-cc*jaw,top-sy*cs*jaw);
    add(width-corner,top,width-corner+cc*jaw,top-sy*cs*jaw);
    // Side pocket jaws.
    add(width/2-side,top,width/2-side+sc*sideJawLength,top-sy*ss*sideJawLength);
    add(width/2+side,top,width/2+side-sc*sideJawLength,top-sy*ss*sideJawLength);
  }
  for(const [edge,sx] of [[0,1],[width,-1]]){
    add(edge,corner,edge,height-corner);
    add(edge,corner,edge-sx*cs*jaw,corner-cc*jaw);
    add(edge,height-corner,edge-sx*cs*jaw,height-corner+cc*jaw);
  }
  const drop=.031,cornerDrop=.066,sideDrop=.058,sideBack=.047;
  // Pocket order matches the rules: the y=0 rail left to right, then the y=height rail.
  const pockets=[0,height].flatMap(y=>{
    const sy=y?1:-1;
    return [
      {x:-drop,y:y+sy*drop,r:cornerDrop,aim:[corner*.42,y-sy*corner*.42],mouth:cornerMouth,corner:true},
      {x:width/2,y:y+sy*sideBack,r:sideDrop,aim:[width/2,y-sy*.012],mouth:sideMouth,corner:false},
      {x:width+drop,y:y+sy*drop,r:cornerDrop,aim:[width-corner*.42,y-sy*corner*.42],mouth:cornerMouth,corner:true},
    ];
  });
  // Cushion rubber outlines for drawing: each nose plus the jaws at its ends, out to the rail.
  const back=.052,cushions=[];
  const jawEnd=(i,j)=>[segments[i][2],segments[i][3],segments[j][2],segments[j][3]];
  for(let r=0;r<2;r++){
    const base=r*6,top=r?height:0,out=r?height+back:-back;
    const [lx,ly,sx,sy]=jawEnd(base+2,base+4),[tx,ty,rx,ry]=jawEnd(base+5,base+3);
    cushions.push([[corner,top],[width/2-side,top],[sx,sy],[sx,out],[lx,out],[lx,ly]]);
    cushions.push([[width/2+side,top],[width-corner,top],[rx,ry],[rx,out],[tx,out],[tx,ty]]);
  }
  for(let r=0;r<2;r++){
    const base=12+r*3,edge=r?width:0,out=r?width+back:-back;
    const a=segments[base+1],b=segments[base+2];
    cushions.push([[edge,corner],[edge,height-corner],[b[2],b[3]],[out,b[3]],[out,a[3]],[a[2],a[3]]]);
  }
  return {width,height,radius:R,segments,pockets,cushions};
}

/** Cue ball speed, spin and squirt for a stroke; spin is [side, height] with side>0 = right English, height>0 = follow. */
export function poolStrike(angle,speed,spin=[0,0]){
  let [side,lift]=spin;
  const reach=Math.sqrt(side*side+lift*lift);
  if(reach>1){side/=reach;lift/=reach;}
  const a=side*.5*R, b=lift*.5*R;
  // Squirt: the cue ball leaves a little away from the side it was struck on.
  const [s,c]=sinCos(angle-side*1.35);
  const dx=c,dy=s;
  const back=Math.sqrt(R*R-a*a-b*b);
  // Contact point relative to the centre: behind the ball, a to the right, b up (-z).
  const rx=-dx*back-dy*a, ry=-dy*back+dx*a, rz=-b;
  const k=2.5/(R*R)*speed;
  // ω = (5 / 2R²) · r × (V d)
  return {vx:dx*speed,vy:dy*speed,wx:k*(ry*0-rz*dy),wy:k*(rz*dx-rx*0),wz:k*(rx*dy-ry*dx)};
}

function segmentHit(px,py,vx,vy,seg,limit){
  const [ax,ay,bx,by]=seg;
  const ex=bx-ax,ey=by-ay,length=Math.sqrt(ex*ex+ey*ey);
  const tx=ex/length,ty=ey/length;
  let nx=-ty,ny=tx;
  let d=(px-ax)*nx+(py-ay)*ny;
  if(d<0){nx=-nx;ny=-ny;d=-d;}
  const rate=vx*nx+vy*ny;
  let best=Infinity,hitNx=0,hitNy=0;
  if(rate<0){
    const t=d<=R?0:(d-R)/-rate;
    if(t<=limit){
      const along=(px+vx*t-ax)*tx+(py+vy*t-ay)*ty;
      if(along>=0&&along<=length&&d>R-.012){best=t;hitNx=nx;hitNy=ny;}
    }
  }
  for(const [cx,cy] of [[ax,ay],[bx,by]]){
    const t=pointHit(px-cx,py-cy,vx,vy,R,limit);
    if(t<best){best=t;const qx=px+vx*t-cx,qy=py+vy*t-cy,l=Math.sqrt(qx*qx+qy*qy)||1;hitNx=qx/l;hitNy=qy/l;}
  }
  return best<=limit?[best,hitNx,hitNy]:null;
}
// Earliest t in [0, limit] at which |p + v t| = reach while closing; Infinity if none.
function pointHit(px,py,vx,vy,reach,limit){
  const b=px*vx+py*vy;
  if(b>=0)return Infinity;
  const a=vx*vx+vy*vy,c=px*px+py*py-reach*reach;
  if(c<=0)return c>-.004?0:Infinity;
  const disc=b*b-a*c;
  if(disc<0)return Infinity;
  const t=(-b-Math.sqrt(disc))/a;
  return t<=limit?t:Infinity;
}

const STEP=1/360, MAX_TIME=40, FRAME=1/60;
const round5=v=>Math.round(v*1e5)/1e5;

/**
 * Plays one stroke. balls: [[x,y]|null] with the cue ball at index 0.
 * Returns where every ball ends, what dropped where, the cue ball's first contact,
 * which balls reached a cushion, and (with record) 60 fps frames plus timed sound events.
 */
export function simulatePool({table,balls,angle,speed,spin=[0,0],record=false,maxTime=MAX_TIME}){
  const n=balls.length;
  const X=new Float64Array(n),Y=new Float64Array(n),VX=new Float64Array(n),VY=new Float64Array(n);
  const WX=new Float64Array(n),WY=new Float64Array(n),WZ=new Float64Array(n);
  const live=balls.map(Boolean), moving=new Uint8Array(n);
  for(let i=0;i<n;i++)if(balls[i]){X[i]=balls[i][0];Y[i]=balls[i][1];}
  const strike=poolStrike(angle,speed,spin);
  VX[0]=strike.vx;VY[0]=strike.vy;WX[0]=strike.wx;WY[0]=strike.wy;WZ[0]=strike.wz;moving[0]=1;
  const {segments,pockets,width,height}=table;
  const potted=[],rails=new Set(),events=[],frames=[];
  let first=-1,railAfter=false,time=0,nextFrame=0;
  const event=record?(kind,a,b,strength)=>events.push({t:Math.round(time*1000)/1000,kind,a,b,strength:Math.round(strength*100)/100}):()=>{};
  event('cue',0,-1,speed);
  const capture=()=>{
    const frame=new Array(n);
    for(let i=0;i<n;i++)frame[i]=live[i]?[round5(X[i]),round5(Y[i]),Math.round(WX[i]*100)/100,Math.round(WY[i]*100)/100,Math.round(WZ[i]*100)/100]:null;
    frames.push(frame);
  };
  if(record){capture();nextFrame=FRAME;}

  function cloth(i,dt){
    // Contact-point velocity on the cloth: u = v + ω × (0,0,R)
    const ux=VX[i]+R*WY[i], uy=VY[i]-R*WX[i];
    const slip=Math.sqrt(ux*ux+uy*uy);
    const spinStep=spinDecay*dt;
    WZ[i]=WZ[i]>spinStep?WZ[i]-spinStep:WZ[i]<-spinStep?WZ[i]+spinStep:0;
    if(slip>1e-6){
      const cut=3.5*slideFriction*G*dt;
      if(slip>cut){
        const f=slideFriction*G*dt/slip;
        VX[i]-=f*ux;VY[i]-=f*uy;
        WX[i]+=2.5*f*uy/R;WY[i]-=2.5*f*ux/R;
        return;
      }
      const f=slideFriction*G*dt*(slip/cut)/slip;
      VX[i]-=f*ux;VY[i]-=f*uy;
    }
    const speed=Math.sqrt(VX[i]*VX[i]+VY[i]*VY[i]);
    const loss=rollFriction*G*dt;
    if(speed<=loss){VX[i]=VY[i]=WX[i]=WY[i]=WZ[i]=0;moving[i]=0;return;}
    const keep=(speed-loss)/speed;
    VX[i]*=keep;VY[i]*=keep;
    WX[i]=VY[i]/R;WY[i]=-VX[i]/R;
  }

  function collideBalls(i,j){
    let nx=X[j]-X[i],ny=Y[j]-Y[i];
    const l=Math.sqrt(nx*nx+ny*ny)||1;nx/=l;ny/=l;
    const approach=(VX[i]-VX[j])*nx+(VY[i]-VY[j])*ny;
    if(approach<=0)return;
    const jn=(1+ballRestitution)*approach/2;
    VX[i]-=jn*nx;VY[i]-=jn*ny;VX[j]+=jn*nx;VY[j]+=jn*ny;
    // Surface velocities at the contact: v + ω × (±R n)
    const rx=R*nx,ry=R*ny;
    const ci=[VX[i]+(-WZ[i]*ry),VY[i]+(WZ[i]*rx),WX[i]*ry-WY[i]*rx];
    const cj=[VX[j]-(-WZ[j]*ry),VY[j]-(WZ[j]*rx),-(WX[j]*ry-WY[j]*rx)];
    let sx=ci[0]-cj[0],sy=ci[1]-cj[1];const sz=ci[2]-cj[2];
    const along=sx*nx+sy*ny;sx-=along*nx;sy-=along*ny;
    const slip=Math.sqrt(sx*sx+sy*sy+sz*sz);
    if(slip>1e-9){
      const p=Math.min(ballFriction(slip)*jn,slip/7)/slip;
      const px=-sx*p,py=-sy*p,pz=-sz*p;
      VX[i]+=px;VY[i]+=py;VX[j]-=px;VY[j]-=py;
      // Δω = (5 / 2R²) (R n) × P, the same for both balls.
      const k=2.5/(R*R);
      const tx=k*(ry*pz),ty=k*(-rx*pz),tz=k*(rx*py-ry*px);
      WX[i]+=tx;WY[i]+=ty;WZ[i]+=tz;WX[j]+=tx;WY[j]+=ty;WZ[j]+=tz;
    }
    moving[i]=moving[j]=1;
    if(i===0&&first<0)first=j;else if(j===0&&first<0)first=i;
    event('ball',i,j,approach);
  }

  function collideCushion(i,nx,ny){
    const vn=VX[i]*nx+VY[i]*ny;
    if(vn>=0)return;
    const jn=-(1+cushionRestitution(-vn))*vn;
    VX[i]+=jn*nx;VY[i]+=jn*ny;
    // The nose meets the ball a little above its centre.
    const rx=-R*noseFlat*nx,ry=-R*noseFlat*ny,rz=-R*noseLift;
    let sx=VX[i]+(WY[i]*rz-WZ[i]*ry), sy=VY[i]+(WZ[i]*rx-WX[i]*rz), sz=WX[i]*ry-WY[i]*rx;
    const cnx=noseFlat*nx,cny=noseFlat*ny,cnz=noseLift;
    const along=sx*cnx+sy*cny+sz*cnz;sx-=along*cnx;sy-=along*cny;sz-=along*cnz;
    const slip=Math.sqrt(sx*sx+sy*sy+sz*sz);
    if(slip>1e-9){
      const p=Math.min(cushionFriction*jn,slip/3.5)/slip;
      const px=-sx*p,py=-sy*p,pz=-sz*p;
      VX[i]+=px;VY[i]+=py;
      const k=2.5/(R*R);
      WX[i]+=k*(ry*pz-rz*py);WY[i]+=k*(rz*px-rx*pz);WZ[i]+=k*(rx*py-ry*px);
    }
    moving[i]=1;
    rails.add(i);if(first>=0)railAfter=true;
    event('rail',i,-1,-vn);
  }

  // Racked or frozen balls meet several neighbours at once. One-pair-at-a-time
  // impulses funnel all the energy down a single row, so a touching cluster is
  // solved as soft Hertzian contacts over a few hundred microseconds instead.
  const contactGap=.0015, hertz=1.2e8/.17, microStep=4e-6, unloading=ballRestitution*ballRestitution;
  function cluster(i,j){
    const members=[i,j],seen=new Uint8Array(n);seen[i]=seen[j]=1;
    for(let k=0;k<members.length;k++){
      const a=members[k];
      for(let b=0;b<n;b++){
        if(seen[b]||!live[b])continue;
        const dx=X[b]-X[a],dy=Y[b]-Y[a];
        if(dx*dx+dy*dy<(2*R+contactGap)*(2*R+contactGap)){seen[b]=1;members.push(b);}
      }
    }
    return members;
  }
  function solveCluster(members){
    const m=members.length,ax=new Float64Array(m),ay=new Float64Array(m);
    const strongest=new Float64Array(m*m);
    let elapsed=0;
    for(let step=0;step<1500;step++){
      ax.fill(0);ay.fill(0);
      let touching=false;
      for(let p=0;p<m;p++)for(let q=p+1;q<m;q++){
        const i=members[p],j=members[q];
        let nx=X[j]-X[i],ny=Y[j]-Y[i];
        const d2=nx*nx+ny*ny;
        if(d2>=4*R*R)continue;
        const d=Math.sqrt(d2);nx/=d;ny/=d;
        const overlap=2*R-d;
        const closing=(VX[i]-VX[j])*nx+(VY[i]-VY[j])*ny;
        if(closing>strongest[p*m+q])strongest[p*m+q]=closing;
        const force=hertz*overlap*Math.sqrt(overlap)*(closing>0?1:unloading);
        ax[p]-=force*nx;ay[p]-=force*ny;ax[q]+=force*nx;ay[q]+=force*ny;
        touching=true;
      }
      if(!touching&&step>0)break;
      for(let p=0;p<m;p++){
        const i=members[p];
        VX[i]+=ax[p]*microStep;VY[i]+=ay[p]*microStep;
        X[i]+=VX[i]*microStep;Y[i]+=VY[i]*microStep;
      }
      elapsed+=microStep;
    }
    for(let p=0;p<m;p++){
      const i=members[p];
      if(VX[i]!==0||VY[i]!==0)moving[i]=1;
      for(let q=p+1;q<m;q++){
        const j=members[q],hit=strongest[p*m+q];
        if(hit<=0)continue;
        if(first<0&&(i===0||j===0))first=i===0?j:i;
        event('ball',i,j,hit);
      }
    }
    // Everything else on the table kept rolling during those microseconds.
    const inside=new Uint8Array(n);for(const i of members)inside[i]=1;
    for(let i=0;i<n;i++)if(live[i]&&moving[i]&&!inside[i]){X[i]+=VX[i]*elapsed;Y[i]+=VY[i]*elapsed;}
    return elapsed;
  }

  function advance(dt){
    for(let i=0;i<n;i++)if(live[i]&&moving[i]){X[i]+=VX[i]*dt;Y[i]+=VY[i]*dt;}
  }

  function sink(i){
    for(let p=0;p<pockets.length;p++){
      const pocket=pockets[p],dx=X[i]-pocket.x,dy=Y[i]-pocket.y;
      if(dx*dx+dy*dy<pocket.r*pocket.r)return p;
    }
    if(X[i]<-.09||X[i]>width+.09||Y[i]<-.09||Y[i]>height+.09){
      let best=0,distance=Infinity;
      for(let p=0;p<pockets.length;p++){
        const dx=X[i]-pockets[p].x,dy=Y[i]-pockets[p].y,d=dx*dx+dy*dy;
        if(d<distance){distance=d;best=p;}
      }
      return best;
    }
    return -1;
  }

  const nearRail=.24;
  while(time<maxTime){
    let any=false;
    for(let i=0;i<n;i++)if(live[i]&&moving[i]){any=true;cloth(i,STEP);}
    if(!any)break;
    let remaining=STEP,guard=0;
    while(remaining>0&&guard++<600){
      let best=remaining,kind=0,a=-1,b=-1,hx=0,hy=0;
      for(let i=0;i<n;i++){
        if(!live[i])continue;
        const mi=moving[i];
        for(let j=i+1;j<n;j++){
          if(!live[j]||!(mi||moving[j]))continue;
          const t=pointHit(X[j]-X[i],Y[j]-Y[i],VX[j]-VX[i],VY[j]-VY[i],2*R,best);
          if(t<best){best=t;kind=1;a=i;b=j;}
        }
        if(!mi)continue;
        if(X[i]>nearRail&&X[i]<width-nearRail&&Y[i]>nearRail&&Y[i]<height-nearRail)continue;
        for(const seg of segments){
          const hit=segmentHit(X[i],Y[i],VX[i],VY[i],seg,best);
          if(hit&&hit[0]<best){best=hit[0];kind=2;a=i;hx=hit[1];hy=hit[2];}
        }
      }
      advance(best);
      remaining-=best;
      if(kind===1){
        const members=cluster(a,b);
        if(members.length>2)remaining=Math.max(0,remaining-solveCluster(members));
        else collideBalls(a,b);
      }
      else if(kind===2)collideCushion(a,hx,hy);
      else break;
    }
    if(remaining>0)advance(remaining);
    time+=STEP;
    for(let i=0;i<n;i++){
      if(!live[i]||!moving[i])continue;
      const pocket=sink(i);
      if(pocket>=0){
        live[i]=false;moving[i]=0;potted.push([i,pocket]);
        event('pocket',i,pocket,Math.sqrt(VX[i]*VX[i]+VY[i]*VY[i]));
      }
    }
    if(record&&time>=nextFrame){capture();nextFrame+=FRAME;}
  }
  if(record)capture();
  return {balls:balls.map((ball,i)=>live[i]?[round5(X[i]),round5(Y[i])]:null),potted,first,railAfter,
    rails:[...rails],frames,events,duration:Math.round(time*1000)/1000};
}
