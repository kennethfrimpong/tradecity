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
