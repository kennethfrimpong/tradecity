import * as THREE from 'three';
import { stalls } from './district.js';

// Repeating woven designs follow the folds of both the stock and the shade cloth.
function weave(dark, light, motif, pattern) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle=dark;ctx.fillRect(0,0,128,128);
  for(let row=-1;row<5;row++) for(let col=-1;col<5;col++){
    const x=col*32+row%2*16,y=row*32;
    ctx.fillStyle=light;
    if(pattern==='rings'){
      ctx.beginPath();ctx.arc(x,y,11,0,Math.PI*2);ctx.fill();
      ctx.fillStyle=dark;ctx.beginPath();ctx.arc(x,y,7,0,Math.PI*2);ctx.fill();
    }else if(pattern==='stripes'){
      ctx.fillRect(x-13,y-13,20,3);ctx.fillRect(x-13,y+1,27,4);ctx.fillRect(x-4,y+9,20,2);
    }else{
      ctx.beginPath();ctx.moveTo(x,y-12);ctx.lineTo(x+11,y);ctx.lineTo(x,y+12);ctx.lineTo(x-11,y);ctx.fill();
    }
    ctx.fillStyle=motif;ctx.fillRect(x-3,y-5,6,10);
  }
  for(let y=0;y<128;y+=2){ctx.fillStyle='rgba(255,246,213,.11)';ctx.fillRect(0,y,128,1);}
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({map:texture,roughness:.94,side:THREE.DoubleSide});
}

export function buildMarketLane(b,m,sign){
  const flat={shadow:false};
  const prints=[weave('#334c4b','#d2a14f','#884635','rings'),weave('#943c33','#f0c278','#382f40','stripes'),weave('#31375b','#c3d3bf','#bc8354','diamonds')];
  const label=(text,x,y,z,w,h,bg,fg='#fff2d4',family='"Barlow Condensed", sans-serif')=>{
    const mat=sign([{text,y:84,size:88,color:fg,family,weight:700}],bg,Math.round(160*w/h),160);
    b.mesh(new THREE.PlaneGeometry(w,h),mat,x,y,z,{rotation:[0,Math.PI,0],shadow:false});
  };
  b.box(24,-.09,29.8,19.8,.18,22,m.paver[2],flat);
  b.wall(14.1,1.35,38.02,.35,2.7,5.76,m.peach);
  b.wall(19.15,1.65,40.65,10.3,3.3,.32,m.yellow);
  b.wall(30.95,1.65,40.65,5.9,3.3,.32,m.yellow);
  b.box(26.15,3.23,40.62,3.75,.61,.30,m.darkGreen);
  b.mesh(new THREE.PlaneGeometry(3.55,.47),sign.wayfinding('PALM COURT',1360,180),26.15,3.23,40.455,{rotation:[0,Math.PI,0],shadow:false});
  const returnSign=sign.wayfinding('MARKET LANE',1360,180);
  b.mesh(new THREE.PlaneGeometry(3.53,.47),returnSign,26.15,3.23,40.778,{shadow:false});
  b.wall(33.7,1.6,35.4,.32,3.2,10.4,m.cream);
  for(const x of [16.3,19.7,22.65,30.3,32.7]){
    b.box(x,1.33,40.41,2.1,2.58,.16,m.green);
    for(let k=0;k<15;k++) b.box(x,.21+k*.16,40.314,2.07,.026,.02,m.zinc);
    b.box(x,2.85,39.94,2.9,.10,1.5,m.rust,{rotation:[-.08,0,0]});
  }
  // Family-run businesses behind the vendors break up the line of metal shutters.
  for(const [x,width,wall,title,ink,lettering] of [
    [17.7,6.7,m.peach,'Naa’s Alterations','#653c32','Fraunces, Georgia, serif'],
    [22.35,3.85,m.chalk,'JUNCTION HARDWARE','#334d4a','"Barlow Condensed", sans-serif'],
    [30.95,5.7,m.green,'Prints & Cloth','#48364d','"DM Sans", sans-serif'],
  ]){
    b.wall(x,2.55,41.4,width,5.1,1.6,wall);
    b.box(x,3.34,40.39,width-.25,.68,.07,m.oak);
    label(title,x,3.34,40.34,width-.38,.56,ink,'#fff2d4',lettering);
    for(const dx of [-width*.24,width*.23]){
      b.box(x+dx,4.39,40.55,1.32,1.05,.095,m.window);
      for(const v of [-.46,-.14,.18,.50])b.box(x+dx+v,4.4,40.47,.036,1.1,.035,m.iron);
      b.box(x+dx,3.84,40.42,1.56,.10,.34,m.curb);
    }
    b.box(x,5.16,41.25,width+.3,.16,2.48,m.zinc,{rotation:[-.055,0,0]});
  }
  b.cylinder(17.65,5.91,41.15,.72,.71,1.35,m.shade,{},24);
  for(let i=0;i<6;i++)b.cylinder(17.65,5.38+i*.19,41.15,.73,.73,.025,m.zinc,{},24);
  for(let i=0;i<4;i++){
    const x=29.2+i*.78;
    b.box(x,1.37,40.07,.76,2.34,.06,prints[i%3],{rotation:[.045,0,.035*Math.sin(i)]});
  }
  b.line([28.65,2.62,40.1],[32.42,2.62,40.1],.036,m.oak);

  label('CITY HUNTER',25.75,1.96,33.37,1.31,.39,'#294337');
  label('MEET HERE',25.75,1.59,33.37,1.12,.27,'#63452f');
  b.box(25.75,.99,33.43,.08,1.98,.08,m.iron);
  b.block(25.75,33.43,.12,.12,0,2);

  // The frontage is also used for work and stock, with the aisle kept clear.
  b.box(22.35,.52,39.88,2.24,.085,.63,m.oak);
  b.block(22.35,39.88,2.24,.63,0,.75);
  for(const x of [21.43,23.27])b.box(x,.24,39.85,.10,.48,.43,m.iron);
  for(const [x,r,h,mat] of [[21.59,.18,.31,m.chalk],[22.04,.155,.22,m.blue],[22.42,.13,.25,m.peach],[22.78,.19,.32,m.cream],[23.18,.12,.19,m.pot]]){
    b.cylinder(x,.565+h/2,39.8,r+.015,r,h,mat,{},14);
    b.cylinder(x,.565+h+.007,39.8,r+.021,r+.021,.02,m.silver,{},14);
    b.cylinder(x,.57+h*.62,39.8,r+.012,r+.012,.07,m.paper,{},14);
  }
  for(const [x,length,angle] of [[23.55,1.63,.09],[23.75,1.25,.17],[23.92,1.88,.11]]){
    b.cylinder(x,length*.49,40.01,.043,.043,length,m.cream,{rotation:[-.18,0,angle]},10);
  }
  label('KEYS CUT HERE',23.25,1.63,40.207,.97,.32,'#dfbb70','#392c21','"DM Sans", sans-serif');
  label('ZIP REPAIRS',17.19,1.37,40.201,.77,.27,'#ecdec3','#5c3e35','Fraunces, Georgia, serif');
  for(const [x,z,width,depth,angle] of [[16.7,33.5,1.1,.62,.13],[24.5,38.1,.76,.5,-.2],[30.8,38.7,1.23,.59,.07],[23.9,27.2,1.04,.65,-.11]]){
    b.box(x,.004,z,width,.008,depth,m.paver[3],{rotation:[0,angle,0],shadow:false});
  }
  for(const side of [-1,1]){
    const x=24+side*4;
    b.line([x,3.85,40.37],[x+side*1.6,3.2,36.9],.015,m.iron);
    b.line([x+side*1.6,3.2,36.9],[x+side*2,3.41,32.2],.015,m.iron);
  }
  for(const x of [15.6,32.7]){
    b.cylinder(x,1.68,40.06,.047,.047,3.36,m.zinc);
    b.box(x,.045,35.7,.31,.06,9.2,m.gutter,flat);
    for(let i=0;i<30;i++)b.box(x,.082,31.37+i*.30,.33,.026,.09,m.zinc,flat);
  }
  b.cylinder(23.16,1.25,19.96,.045,.05,2.5,m.iron);
  b.box(23.16,2.2,19.96,1.18,.44,.065,m.yellow);
  label('TAXI RANK',23.16,2.2,19.92,1.12,.39,'#c78b29','#232d26');
  label('MARKET LANE',24,3.0,21.15,3.85,.55,'#21453a');
  for(const x of [21.99,26.02])b.cylinder(x,1.54,21.23,.052,.066,3.08,m.zinc);
  b.box(24,3,21.22,4.1,.64,.09,m.darkGreen);
  for(const [x,z,side] of [[20.2,35.8,0],[28.65,35.8,1]]){
    // A low folding stall and a floor spread leave the aisle between them clear.
    if(!side){
      const oz=z+.12;
      b.cylinder(x,1.54,oz,.035,.047,3.08,m.iron);
      b.block(x,oz,.10,.10,0,3);
      const profile=[[2.27,2.29],[2.27,2.43],[1.50,2.80],[.53,3.01],[.016,3.065]].map(([r,h])=>new THREE.Vector2(r,h));
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;
        b.mesh(new THREE.LatheGeometry(profile,1,a,Math.PI/4),i%2?m.yellow:m.green,x,0,oz);
        b.line([x,2.94,oz],[x+2.245*Math.sin(a),2.41,oz+2.245*Math.cos(a)],.015,m.zinc);
      }
      b.cylinder(x,3.09,oz,.047,.066,.075,m.shade);
    }else{
      for(const dx of [-1.85,1.85]){
        for(const dz of [-1.3,1.3]){
          b.cylinder(x+dx,1.28,z+dz,.032,.04,2.56,m.iron);
          b.block(x+dx,z+dz,.095,.095,0,2.5);
        }
        b.line([x+dx,2.5,z-1.35],[x+dx,3.1,z],.035,m.oak);
        b.line([x+dx,3.1,z],[x+dx,2.5,z+1.35],.035,m.oak);
      }
      for(const s of [-1,1]){
        b.box(x,2.8,z+s*.73,4.12,.037,1.64,m.red,{rotation:[s*.37,0,0]});
        b.box(x,2.42,z+s*1.49,4.12,.21,.027,m.red);
        for(let i=0;i<4;i++)b.box(x-1.60+i*1.04,2.82,z+s*.73,.082,.038,1.64,m.cloth,{rotation:[s*.37,0,0]});
      }
    }
    b.box(x,.046,z-.6,3.56,.065,1.55,prints[2]);
    b.block(x,z-.59,3.55,1.55,0,.28);
    if(!side){
      const skins=[m.food[0],m.food[1],m.leaf[3],m.yellow];
      for(let bin=0;bin<4;bin++){
        const px=x-1.30+bin*.86;
        const baseZ=z-.62+.084*Math.cos(bin*1.8);
        b.cylinder(px,.139,baseZ,.347+bin*.009,.24,.14,bin===2?m.oak:m.silver,{},24);
        for(let row=0;row<3;row++)for(let col=0;col<3;col++){
          const a=row*3+col;
          const r=.084+.022*Math.cos(a*6.2+bin);
          b.ellipsoid(px+(col-1)*.157+.028*Math.sin(a*3),.229+.028*Math.cos(a),baseZ+(row-1)*.14,r,bin===2?.068:.106,r*.94,skins[bin]);
        }
        b.ellipsoid(px+.02*Math.sin(bin),.331,baseZ+.06*Math.cos(bin),.10,.085,.087,skins[bin]);
      }
    }else{
      for(let i=0;i<6;i++)for(let j=0;j<2+i%3;j++){
        const px=x-1.15+(i%3)*1.08,pz=z-.95+Math.floor(i/3)*.68;
        b.box(px,.104+j*.065,pz,.90,.062,.57,prints[(i+j)%3],{rotation:[0,.06*Math.sin(i+j),0]});
      }
    }
    const packingX=side?x-.17:x+.83,packingZ=z+(side?.53:.86);
    b.box(packingX,.48,packingZ,1.07,.09,.6,m.oak);
    for(const a of [-.41,.41])for(const d of [-.22,.22])b.box(packingX+a,.25,packingZ+d,.06,.5,.06,m.rust);
    b.box(x-1.17,.72,z-.95,.73,.44,.045,m.cream);
    // A real store on this mat names what it actually sells; otherwise the stall's own sign.
    const stall=stalls.find(item=>item.id===(side?'cotton-mat':'produce-mat'));
    const sells=stall?.real?(stall.real.products?.[0]?.name??stall.name):(side?'Cotton Prints':'Garden Eggs');
    label(sells,x-1.17,.72,z-.978,.69,.38,'#e9d6a8','#342e25',side?'Fraunces, Georgia, serif':'"DM Sans", sans-serif');
  }
}
