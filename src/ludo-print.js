import { ludoTrack, ludoSafeCells, ludoHomes } from './terrace-rules.js';

// The menu board and the physical tables use the same printed track.
export const corners=[[0,0],[9,0],[9,9],[0,9]];
export const inks=['#ed1532','#ffda00','#009654','#0081d4'];
export const cornerInset=.28;
export function printTrack(ctx,offset,unit,region){
  ctx.save();
  ctx.translate(offset,offset);
  ctx.scale(unit,unit);
  ctx.fillStyle='#fffefa';
  ctx.fillRect(0,0,15,15);
  ctx.strokeStyle='#101719';
  ctx.lineWidth=.047;
  ctx.fillStyle='#131b20';
  for(const [i,[x,y]] of corners.entries()){
    ctx.fillStyle=inks[i];
    ctx.fillRect(x,y,6,6);
    ctx.strokeRect(x,y,6,6);
  }
  for(const [index,lane] of ludoHomes.entries()){
    ctx.fillStyle=inks[index];
    for(const [x,y] of lane)ctx.fillRect(x,y,1,1);
  }
  for(const [x,y] of [...ludoTrack,...ludoHomes.flat()])ctx.strokeRect(x,y,1,1);
  ctx.fillStyle='#151b20';
  // Follow the actual clockwise circuit, including the four diagonal turns.
  ludoTrack.forEach(([x,y],i)=>{
    const [nx,ny]=ludoTrack[(i+1)%52];
    ctx.save();
    ctx.translate(x+.5,y+.5);
    if(region!=='NG'&&ludoSafeCells.some(([a,b])=>x===a&&y===b)){
      ctx.beginPath();
      for(let j=0;j<10;j++){
        const a=j*Math.PI/5,r=j%2?.125:.30;
        ctx.lineTo(r*Math.sin(a),-r*Math.cos(a));
      }
      ctx.fill();
    }else if([2,4,6,10,12].includes(i%13)){
      ctx.rotate(Math.atan2(ny-y,nx-x));
      ctx.beginPath();
      for(const [u,v] of [[-.32,-.035],[.04,-.035],[.01,-.14],[.34,0],[.01,.14],[.04,.035],[-.32,.035]])ctx.lineTo(u,v);
      ctx.fill();
    }
    ctx.restore();
  });
  ctx.fillRect(6,6,3,3);
  for(let i=0;i<4;i++){
    ctx.save();
    ctx.translate(7.5,7.5);
    ctx.rotate(i*Math.PI/2);
    ctx.fillStyle=inks[i];
    ctx.fillRect(-1.46,-1.46,.47,2.92);
    ctx.translate(-1.22,0);ctx.rotate(-Math.PI/2);
    ctx.fillStyle=i===1?'#171717':'white';
    ctx.textAlign='center';ctx.textBaseline='middle';
    // Draw at integral font size so browsers with a minimum text size agree.
    ctx.scale(.01,.01);ctx.font='900 31px sans-serif';ctx.fillText('HOME',0,0);
    ctx.restore();
  }
  ctx.fillStyle='#fff9e8';
  ctx.fillRect(6.5,6.5,2,2);
  ctx.strokeRect(6,6,3,3);
  ctx.strokeRect(0,0,15,15);
  ctx.restore();
}
