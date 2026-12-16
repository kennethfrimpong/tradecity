import * as T from 'three';

// Only the transparent house marks need a canvas. The other materials are batched.
function paint(w,h,draw,alpha=false){
  if(typeof document==='undefined')return new T.MeshBasicMaterial();
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const ctx=c.getContext('2d');draw(ctx,w,h);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return new T.MeshBasicMaterial({map,toneMapped:false,transparent:alpha,depthWrite:!alpha});
}
export function houseMark(n){
  return paint(1024,416,(c,w)=>{
    const {id,title,line}=n,shoe=id==='shoes',home=id==='furniture',knit=id==='clothing';
    c.fillStyle=c.strokeStyle=shoe?'#faffdf':'#ffedc8';
    c.translate(w/2,0);c.textAlign='center';c.lineWidth=4;
    c.shadowColor='#3319069a';c.shadowBlur=9;c.shadowOffsetY=5;
    // Original house marks. Crescent, woven knot, sprint, marquise, sun.
    c.save();c.translate(0,88);
    if(id==='fashion'){
      c.beginPath();c.arc(0,0,57,-1,Math.PI+1);c.quadraticCurveTo(-8,57,31,-48);c.fill();
      c.rotate(.43);c.fillRect(-3,-57,6,60);c.fillRect(-23,-30,46,6);
    }else if(knit){
      c.rotate(.785);for(let i=-1;i<=1;i++)c.strokeRect(-41+i*17,-41-i*17,82,82);
    }else if(shoe){
      c.transform(1,0,-.55,1,0,0);
      for(let i=0;i<3;i++)c.fillRect(-76+i*52,37-i*31,86,19);
    }else if(home){
      c.beginPath();c.arc(0,14,41,Math.PI,2*Math.PI);c.fill();
      for(let j=0;j<4;j++)c.fillRect(-68+j*7,21+j*9,136-j*14,4);
      for(let i=0;i<13;i++){c.save();c.translate(0,14);c.rotate(i*Math.PI/12);c.fillRect(49,-2,22,4);c.restore();}
    }else{
      for(let i=0;i<8;i++){c.rotate(Math.PI/4);c.beginPath();c.ellipse(0,31,11,31,0,0,2*Math.PI);c.stroke();}
    }
    c.restore();
    c.font=shoe?'italic 900 155px Arial':knit?'italic 142px Georgia':home?'500 124px Georgia':'500 132px Georgia';
    c.letterSpacing=shoe?'-5px':knit?'0px':'9px';
    c.fillText(knit||home?title:title.toUpperCase(),0,286,955);
    c.font='500 31px Arial';c.letterSpacing='12px';c.fillText(line.toUpperCase(),0,365,875);
  },true);
}
export function roomFinishes(n){
  // Tags let the baker and renderer agree on material groups without allocating canvases.
  return {backdrop:{},alcove:{},floor:{},mark:houseMark(n)};
}
