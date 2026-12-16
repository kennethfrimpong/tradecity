import * as T from 'three';

// Painted light and grain stay local to the walls. No extra light passes on mobile.
function paint(w,h,draw,alpha=false){
  if(typeof document==='undefined')return new T.MeshBasicMaterial();
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const ctx=c.getContext('2d');draw(ctx,w,h);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return new T.MeshBasicMaterial({map,toneMapped:false,transparent:alpha,depthWrite:!alpha});
}
function wash(c,w,h,stops,across=false){
  const g=c.createLinearGradient(0,0,across?w:0,across?0:h);
  stops.forEach(([i,col])=>g.addColorStop(i,col));
  c.fillStyle=g;c.fillRect(0,0,w,h);
}
function bloom(c,x,y,w,h,color){
  c.save();c.translate(x,y);c.scale(w,h);
  const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,color);g.addColorStop(1,'#ffd09400');
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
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
  let seed=18467;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const {id,color}=n,knit=id==='clothing',home=id==='furniture',shoe=id==='shoes',gem=id==='jewellery';
  const backdrop=paint(512,512,(c,w,h)=>{
    c.fillStyle=home?'#70472f':color;c.fillRect(0,0,w,h);
    if(knit){
      for(let j=0;j<16;j++)for(let k=0;k<12;k++){
        c.fillStyle='rgba(188,213,156,'+rand()*.25+')';c.fillRect(k*43,j*32,41,31);
        c.fillStyle='#edfdea21';c.fillRect(k*43+1,j*32,39,2);
      }
    }else if(shoe){
      for(let j=-540;j<512;j+=22){
        c.fillStyle='#fc8b4f65';c.beginPath();c.moveTo(j,512);c.lineTo(j+385,0);c.lineTo(j+401,0);c.lineTo(j+16,512);c.fill();
      }
    }else if(gem){
      for(let j=0;j<14;j++){
        c.beginPath();c.moveTo(j*40,-1);
        for(let k=0;k<513;k++)c.lineTo(j*40+36*Math.sin(k*.021+j)+23*Math.sin(k*.008+j*4)+rand()*5,k);
        c.strokeStyle='#fce6a24d';c.lineWidth=rand()*3;c.stroke();
      }
    }else{
      for(let j=0;j<512;j++){
        c.fillStyle='rgba(255,197,146,'+(.1+.083*Math.cos(j*.246)+rand()*.043)+')';c.fillRect(j,0,1,512);
      }
    }
    for(let i=0;i<8000;i++){c.fillStyle=rand()<.5?'#fde6be13':'#00000016';c.fillRect(rand()*512,rand()*512,1,home?rand()*117:2);}
    wash(c,w,h,[[0,'#1608007d'],[.16,'#24070000'],[.74,'#230e0700'],[1,'#190900a8']],true);
    wash(c,w,h,[[0,'#ffe8b5b5'],[.14,'#ffe8b500'],[.59,'#30140618'],[1,'#19090090']]);
    bloom(c,256,74,198,228,'#ffdea040');
  });
  const alcove=paint(256,384,(c,w,h)=>{
    wash(c,w,h,[[0,'#fff2d1'],[.1,shoe?'#aca9a3':gem?'#d4a265':'#e4b687'],[.51,shoe?'#3a3736':gem?'#976541':'#c89264'],[1,'#442820']]);
    wash(c,w,h,[[0,'#1309019e'],[.22,'#21060000'],[.8,'#21060000'],[1,'#13090191']],true);
    bloom(c,128,110,132,280,shoe?'#fffefa73':'#fff5d8c5');
  });
  const floor=paint(768,384,(c,w,h)=>{
    c.fillStyle=home?'#a37b59':knit?'#be9169':shoe?'#544e48':gem?'#1f4840':'#cfaba0';c.fillRect(0,0,w,h);
    for(let i=0;i<16000;i++){
      c.fillStyle=rand()>.5?'#fffdf811':'#32190112';c.fillRect(rand()*w,rand()*h,home?rand()*54:2,1);
    }
    if(!gem)for(let j=0;j<384;j+=home?13:57){
      c.strokeStyle='#321c1826';c.lineWidth=.7;
      for(let i=home?rand()*-92:0;i<768;i+=home?138:57)c.strokeRect(i,j,home?138:57,home?13:57);
    }
    wash(c,w,h,[[0,'#241804ad'],[.17,'#24180410'],[.9,'#24180400'],[1,'#24180465']]);
    for(let i=0;i<5;i++)bloom(c,84+148*i,85,98,140,'#ffe7a65c');
    bloom(c,w/2,340,214,191,'#ffefd651');
  });
  return {backdrop,alcove,floor,mark:houseMark(n)};
}
