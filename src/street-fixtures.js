import { playPrice } from '../commerce/src/lib/usd.ts';
import * as THREE from 'three';

// TradeCity's own street brands, painted on canvas so no real logos end up in the world.
const NIGHT='#14112B',MAGENTA='#FF3D8B',SUN='#FFD43B',CYAN='#2DD4E8',WHITE='#FFFFFF';
function canvasBoard(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const ctx=c.getContext('2d');ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
  draw(ctx,w,h);
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  return map;
}
function shaded(ctx,text,x,y,size,fill,maxWidth=ctx.canvas.width*.8,shade=NIGHT){
  ctx.font='900 '+size+'px Unbounded, sans-serif';
  ctx.lineWidth=size*.16;ctx.strokeStyle=NIGHT;
  ctx.fillStyle=shade;ctx.fillText(text,x+size*.07,y+size*.07,maxWidth);
  ctx.strokeText(text,x,y,maxWidth);ctx.fillStyle=fill;ctx.fillText(text,x,y,maxWidth);
}
// Frozy: the ice-cream cart brand. kind 'mark' is the round badge, 'band' the long strip.
function frozy(kind){
  if(kind==='mark')return canvasBoard(512,486,(ctx,w,h)=>{
    ctx.fillStyle=SUN;ctx.strokeStyle=NIGHT;ctx.lineWidth=18;
    ctx.beginPath();ctx.ellipse(w/2,h/2,w/2-14,h/2-14,0,0,Math.PI*2);ctx.fill();ctx.stroke();
    shaded(ctx,'FROZY',w/2,h/2-30,116,MAGENTA,w*.72);
    ctx.font='800 40px Manrope, sans-serif';ctx.fillStyle=NIGHT;ctx.fillText('ICE · YOGHURT',w/2,h/2+70);
    ctx.font='800 30px Manrope, sans-serif';ctx.fillText('KEEP IT COLD',w/2,h/2+120);
  });
  return canvasBoard(640,330,(ctx,w,h)=>{
    ctx.fillStyle=CYAN;ctx.fillRect(0,0,w,h);
    ctx.fillStyle=NIGHT;ctx.fillRect(0,h-78,w,78);
    ctx.lineWidth=14;ctx.strokeStyle=NIGHT;ctx.strokeRect(7,7,w-14,h-14);
    shaded(ctx,'FROZY',w/2,(h-78)/2+6,150,WHITE);
    ctx.font='800 40px Manrope, sans-serif';ctx.fillStyle=SUN;ctx.fillText('COLD ICE  ·  ' + playPrice(5),w/2,h-40);
  });
}
function cashMark(){
  return canvasBoard(512,256,(ctx,w,h)=>{
    ctx.fillStyle=NIGHT;ctx.beginPath();ctx.ellipse(w/2,h/2,w/2-8,h/2-8,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=WHITE;ctx.beginPath();ctx.ellipse(w/2,h/2,w/2-26,h/2-26,0,0,Math.PI*2);ctx.fill();
    shaded(ctx,'$',w/2,h/2+4,150,MAGENTA,w*.5);
  });
}

export function streetFixtures(b,m,paintedSign) {
  const {box,block,mesh,cylinder,line}=b;
  const finish=color=>new THREE.MeshStandardMaterial({color,roughness:.62});
  const yellow=finish(0x2dc6d8), navy=finish(0x143e60),white=finish(0xf2eee1);
  function picture(texture,x,y,z,w,h){
    const material=new THREE.MeshStandardMaterial({map:texture,transparent:true,roughness:.75});
    mesh(new THREE.PlaneGeometry(w,h),material,x,y,z,{shadow:false});
  }
  function lettering(text,x,y,z,w,h,bg,fg='black',family='Arial, sans-serif'){
    const mat=paintedSign([{text,y:90,size:100,weight:800,color:fg,family}],bg,Math.ceil(180*w/h),180);
    mesh(new THREE.PlaneGeometry(w,h),mat,x,y,z,{shadow:false});
  }
  // Rolled-steel kiosk, with an open front window and a counter at elbow height.
  const x=-7.4;
  block(x,3.93,2.33,1.67,0,2.68,true);
  box(x,1.19,3.11,2.32,2.38,.09,yellow);
  for(const side of [-1,1]){
    box(x+side*1.12,.58,3.94,.085,1.16,1.66,yellow);
    box(x+side*1.12,1.94,3.43,.085,1.56,.7,yellow);
    box(x+side*1.11,1.81,4.73,.07,1.55,.08,m.iron);
  }
  box(x,.5,4.70,2.29,.99,.07,yellow);
  box(x,1.01,4.62,2.44,.08,.62,m.laminate);
  box(x-.58,1.08,4.58,.25,.045,.16,m.iron);box(x+.56,1.077,4.55,.37,.028,.25,m.paper);
  for(const side of [-1,1])for(let i=0;i<11;i++)box(x+side*1.174,.56,3.2+i*.14,.019,1.02,.024,yellow);
  for(const dx of [-.99,-.86,.86,.99])box(x+dx,1.58,4.69,.023,1.08,.025,m.iron);
  lettering('AGENT SERVICES',x+.47,1.77,3.17,.83,.18,'#fff6cf','#171d23');
  lettering('Deposits  /  Withdrawals',x+.47,1.61,3.17,.83,.13,'#fff6cf','#171d23');
  for(let i=0;i<27;i++)box(x-1.22+i*.094,2.66,3.99,.097,.062+(i%2)*.04,2.04,m.zinc);
  box(x,2.59,5.24,2.51,.48,.10,yellow);
  picture(cashMark(),x-.76,2.59,5.30,.60,.30);
  lettering('CASH POINT',x+.27,2.59,5.30,1.32,.43,CYAN,NIGHT,'Unbounded, sans-serif');
  lettering('CASH IN  •  CASH OUT',x,.58,4.746,2.04,.36,CYAN,NIGHT,'Manrope, sans-serif');
  lettering("ABENA'S MOBILE MONEY",x,.25,4.747,1.79,.21,NIGHT,SUN,'Manrope, sans-serif');
  for(const xx of [x-.99,x+.99])line([xx,2.15,4.73],[xx,2.38,5.27],.018,m.iron);
  box(x,2.40,5.02,2.53,.055,.66,yellow,{rotation:[.13,0,0]});

  // Insulated Frozy handcart with spoke wheels and a hinged cooler lid.
  const cx=7.75,cz=5.07;
  const torus=(xx,y,z,r,tube,mat)=>mesh(new THREE.TorusGeometry(r,tube,8,28),mat,xx,y,z,{rotation:[0,Math.PI/2,0]});
  block(cx,cz,1.32,1.48,0,1.21,true);
  box(cx,.79,cz,1.12,.63,1.09,white);
  box(cx,.59,cz+.551,1.13,.11,.04,navy);
  box(cx,1.13,cz,1.19,.07,1.18,navy);
  for(const s of [-1,1]){
    const xx=cx+s*.636;
    torus(xx,.34,cz+.10,.302,.043,m.iron);torus(xx,.34,cz+.10,.275,.013,m.silver);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      line([xx,.34,cz+.10],[xx,.34+.274*Math.sin(a),cz+.10+.274*Math.cos(a)],.006,m.silver);
    }
    line([cx+s*.48,.51,cz-.43],[cx+s*.48,1.03,cz-1.02],.025,m.iron);
  }
  line([cx-.48,1.03,cz-1.02],[cx+.48,1.03,cz-1.02],.028,m.iron);
  picture(frozy('band'),cx,.846,cz+.553,1.08,.55);
  picture(frozy('mark'),cx-.45,1.45,2.645,1.16,1.10);
  picture(frozy('band'),10.14,2.22,2.652,2.0,1.19);

  const poleX=cx+.49;
  cylinder(poleX,1.54,cz-.25,.024,.024,2.35,m.silver);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,beta=(i+1)*Math.PI/6;
    const points=[poleX,2.91,cz-.25,poleX+1.08*Math.cos(beta),2.52,cz-.25+1.08*Math.sin(beta),poleX+1.08*Math.cos(a),2.52,cz-.25+1.08*Math.sin(a)];
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,1,0,1],2));geo.setIndex([0,1,2,2,1,0]);geo.computeVertexNormals();
    mesh(geo,i%2?navy:white,0,0,0);
    line([poleX,2.87,cz-.25],[points[6],2.51,points[8]],.009,m.silver);
  }
}
