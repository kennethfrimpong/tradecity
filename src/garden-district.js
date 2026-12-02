import * as THREE from 'three';
import { exchangeBounds, exchangeShops, gardenBounds, gardenDistrict, gardenGate, gardenLamps, gardenWalk, grove } from './garden-layout.js';
import { parkGate } from './accra-park-layout.js';
import { gardenMarketGates } from './east-junction-layout.js';

const flat = { shadow: false };
const standard = (color, roughness = .72) => new THREE.MeshStandardMaterial({color,roughness});

export function buildGardenDistrict(b,m,paintedSign) {
  const { box, cylinder, ellipsoid, line, mesh, block, floor, wall } = b;
  const forest=standard(0x364839), bronze=standard(0xc0945c,.43);
  const cream=standard(0xe5cea8), zinc=standard(0x657168,.48);
  const grass=m.earth.clone();
  grass.color.set(0x7d9767);
  grass.normalScale.set(.14,.14);
  const amber=standard(0xc98759), pink=standard(0xcb8262), blue=standard(0x619392);
  const steel=standard(0x9a9f96,.47);
  const light=new THREE.MeshStandardMaterial({color:0xffedcd,emissive:0xffcd8e,emissiveIntensity:.63});
  const glass=m.glass.clone();
  const sidewalk=m.paver[3];
  const {left,right,front,back}=gardenDistrict;
  box((left+right)/2,-.205,(front+back)/2,75,.22,back-front+28,m.earth,flat);
  floor((left+right)/2,(front+back)/2,right-left,back-front,0,m.earth,.18);
  wall(left,.45,(front+back)/2,.18,.90,back-front,m.curb);
  let edge = front;
  for (const { z, width, path } of gardenMarketGates) {
    const gateFront = z - width / 2;
    wall(right,.45,(edge+gateFront)/2,.18,.90,gateFront-edge,m.curb);
    b.floor(right-2.1,z,4.2,path,.023,sidewalk,.12);
    edge = z + width / 2;
  }
  wall(right,.45,(edge+back)/2,.18,.90,back-edge,m.curb);
  for(const [a,b] of [[left,parkGate.x-parkGate.width/2],[parkGate.x+parkGate.width/2,right]]){
    wall((a+b)/2,.45,back,b-a,.90,.18,m.curb);
  }
  floor(parkGate.x,98.15,5.4,4.20,.017,sidewalk,.14);
  for(const [a,edge] of [[left,gardenGate.x-gardenGate.width/2],[gardenGate.x+gardenGate.width/2,right]]) {
    wall((a+edge)/2,.50,front,edge-a,1,.16,m.curb);
  }
  box(gardenGate.x,.017,(front+95)/2,4.62,.035,95-front,sidewalk,flat);
  box(30.18,.025,80.04,9.15,.04,5.06,sidewalk,flat);
  for(const edge of [-1,1])box(gardenGate.x+edge*2.21,.037,80.4,.041,.016,28.7,bronze,flat);

  function sign(title, subtitle, x,y,z,w,h,bg,yaw=0) {
    const text=subtitle
      ? [{text:title,y:58,size:97,color:'#fff3d1',family:'"Barlow Condensed"',weight:900},
        {text:subtitle,y:125,size:39,color:'#edbd83',family:'"Barlow Condensed"',weight:700}]
      : [{text:title,y:84,size:119,color:'#fff3d1',family:'"Barlow Condensed"',weight:900}];
    const mat=paintedSign(text,bg,Math.round(170*w/h),170);
    mat.emissive.set(0x78644d);mat.emissiveIntensity=.17;
    mesh(new THREE.PlaneGeometry(w,h),mat,x,y,z,{rotation:[0,yaw,0],shadow:false});
  }

  function post(x,z,height,finish=forest,base=0) {
    box(x,base+height/2,z,.154,height,.154,finish,flat);
    block(x,z,.18,.18,base,base+height);
  }
  function information(words,subtitle,x,z,w,bg,yaw=0) {
    for(const dir of [-1,1])post(x+dir*(w*.39)*Math.cos(yaw),z-dir*(w*.39)*Math.sin(yaw),1.62);
    box(x,1.57,z,w,subtitle?.60:.41,.093,forest,{rotation:[0,yaw,0],shadow:false});
    sign(words,subtitle,x+Math.sin(yaw)*.054,1.57,z+Math.cos(yaw)*.054,w-.07,subtitle?.54:.37,bg,yaw);
  }

  function bench(x,z,rotation=0) {
    const rotate=(a,d)=>[x+a*Math.cos(rotation)+d*Math.sin(rotation),z-a*Math.sin(rotation)+d*Math.cos(rotation)];
    const draw=(a,y,d,w,h,l,finish)=>{
      const [u,v]=rotate(a,d);
      box(u,y,v,w,h,l,finish,{rotation:[0,rotation,0],shadow:false});
    };
    for(const seat of [-.16,0,.16])draw(0,.44,seat,1.65,.066,.129,m.laminate);
    for(const side of [-.64,.64]){
      draw(side,.216,0,.08,.432,.40,forest);
      draw(side,.631,-.217,.065,.46,.082,forest);
    }
    for(const y of [.649,.776])draw(0,y,-.204,1.65,.088,.045,m.laminate);
    block(x,z,Math.abs(Math.sin(rotation))>.7 ? .45 : 1.65,Math.abs(Math.sin(rotation))>.7 ? 1.65 : .47,0,.83);
    for (const offset of [-.37, .37]) {
      const [sx, sz] = rotate(offset, .02);
      b.seat(sx, .04, sz, Math.PI - rotation, 'bench');
    }
  }

  // The park loop follows the lawn, then widens around the shaded tables.
  const g=gardenBounds;
  box((g.left+g.right)/2,.023,(g.front+g.back)/2,g.right-g.left,.041,g.back-g.front,grass,flat);
  const pathWidth=1.94;
  for(let i=1;i<gardenWalk.length;i++){
    const [x0,z0]=gardenWalk[i-1],[x1,z1]=gardenWalk[i];
    const dx=x1-x0,dz=z1-z0;
    box((x1+x0)/2,.053,(z1+z0)/2,pathWidth,.023,Math.hypot(dx,dz)+.96,sidewalk,{rotation:[0,Math.atan2(dx,dz),0],shadow:false});
  }
  box(23.35,.050,73.34,5.1,.020,1.63,sidewalk,flat);
  box(23.8,.048,89.92,3.7,.022,3.3,sidewalk,flat);
  for(const [x,z] of grove){
    cylinder(x,.050,z,.50,.53,.025,m.soil,flat);
    block(x,z,.40,.40,0,4);
  }
  for(const [x,z,rot] of [[20.55,79.8,Math.PI/2],[23.61,82.35,0],[21.3,89.24,0],[26.7,92.35,Math.PI/2]])bench(x,z,rot);
  for(let i=1;i<gardenWalk.length-1;i++){
    const [x,z]=gardenWalk[i];
    information(String(i),'GARDEN LOOP',x+.99,z+.22, .46,'#426052',i<3?Math.PI:0);
  }
  information('PALM GARDENS','GARDEN LOOP · MEET HERE',18.30,72.86,2.85,'#294a3d',Math.PI);
  for(const [x,z] of gardenLamps.slice(0,3)){
    cylinder(x,1.46,z,.035,.043,2.92,forest,flat);
    cylinder(x,2.91,z,.124,.088,.16,light,flat);
    cylinder(x,3.01,z,.082,.189,.10,forest,flat);
    block(x,z,.10,.10,0,2.9);
  }

  // Open shade pavilion leaves both sides of the path connected.
  const shelterX=35.70,shelterZ=94.35;
  box(shelterX,.031,shelterZ,7.34,.044,4.09,sidewalk,flat);
  for(const dx of [-3.41,3.41])for(const dz of [-1.62,1.62])post(shelterX+dx,shelterZ+dz,2.86);
  for(const dz of [-1.70,0,1.70])box(shelterX,2.87,shelterZ+dz,7.21,.23,.14,forest,flat);
  for(let i=-12;i<=12;i++)box(shelterX+i*.286,3.015,shelterZ,.089,.13,3.67,m.oak,flat);
  for(const x of [33.65,37.65]){
    cylinder(x,.434,shelterZ,.079,.114,.83,forest,flat);
    cylinder(x,.849,shelterZ,.486,.487,.061,m.laminate,flat);
    block(x,shelterZ,.95,.95,0,.90);
    for(const dz of [-1.08,1.08])bench(x,shelterZ+dz,dz<0?0:Math.PI);
    for(let a=0;a<8;a++)for(let d=0;d<8;d++){
      box(x+(a-3.5)*.048,.884,shelterZ+(d-3.5)*.048,.047,.008,.047,(a+d)%2?forest:cream,flat);
    }
  }
  information('SHADE PAVILION','SEATING & GAME TABLES',30.88,93.12,2.1,'#514d36',-Math.PI/2);

  const e=exchangeBounds, midX=(e.left+e.right)/2;
  floor(midX,80.03,e.right-e.left,e.back-e.front,.015,m.insideTile,.155);
  box(midX,.034,80.03,17.41,.024,1.88,m.laminate,flat);
  for(const z of [78.96,81.13])box(midX,.043,z,17.73,.015,.043,bronze,flat);
  for(const x of [30.02,38.72,47.32])for(const z of [77.34,82.72])post(x,z,3.65);
  for(const z of [77.35,82.70])box(midX,3.63,z,18.30,.20,.17,forest,flat);
  for(let i=0;i<31;i++){
    box(29.82+i*.595,3.78,80.02,.093,.123,5.58,m.oak,flat);
  }
  for(const x of [32.9,38.7,44.8]){
    line([x,3.79,80.03],[x,3.38,80.03],.018,forest,flat);
    cylinder(x,3.29,80.03,.133,.223,.17,bronze,flat);
    cylinder(x,3.194,80.03,.199,.199,.030,light,flat);
  }
  bench(38.72,78.16,0);
  bench(38.72,81.97,Math.PI);
  box(29.61,3.13,80.02,.175,.69,5.55,forest,flat);
  mesh(new THREE.PlaneGeometry(5.18,.57),paintedSign.wayfinding(['GARDEN EXCHANGE','SHOPS & WORKSHOPS'],Math.round(200*5.18/.57),200),29.51,3.15,80.02,{rotation:[0,-Math.PI/2,0],shadow:false});

  function tray(u,z,depth) {
    const v=1.23;
    box(u,.84,z,v,.084,depth,m.laminate,flat);
    for(const s of [-1,1])box(u+s*(v/2-.08),.41,z,.081,.82,depth*.86,forest,flat);
    block(u,z,v,depth,0,.88);
  }
  function pot(x,y,z,pick,scale=1) {
    const color=[m.clay,zinc,cream][pick%3];
    cylinder(x,y+.105*scale,z,.136*scale,.101*scale,.21*scale,color,flat);
    cylinder(x,y+.211*scale,z,.129*scale,.12*scale,.023*scale,m.soil,flat);
    for(let i=0;i<4+pick%3;i++){
      const angle=i*2.4+pick;
      ellipsoid(x+Math.sin(angle)*.056*scale,y+.345*scale+(i%3)*.038*scale,z+Math.cos(angle)*.053*scale,.036*scale,.165*scale,.051*scale,
        m.leaf[i%5],{rotation:[Math.cos(angle)*.51,angle,Math.sin(angle)*.58],shadow:false});
    }
  }
  function bicycle(x,y,z,color) {
    for(const d of [-.60,.60]){
      mesh(new THREE.TorusGeometry(.298,.032,8,22),standardTyre,x+d,y+.30,z,{shadow:false});
      mesh(new THREE.TorusGeometry(.270,.009,5,20),steel,x+d,y+.30,z,{shadow:false});
      for(let i=0;i<8;i++)line([x+d,y+.30,z],[x+d+Math.sin(i*Math.PI/4)*.266,y+.30+Math.cos(i*Math.PI/4)*.266,z],.004,steel,flat);
    }
    const at=(u,v)=>[x+u,y+v,z];
    const links=[[-.60,.31,-.20,.72],[-.20,.72,.39,.67],[.39,.67,.03,.31],[.03,.31,-.60,.31],[-.20,.72,.03,.31],[.39,.67,.60,.31]];
    for(const [a,c,f,g] of links)line(at(a,c),at(f,g),.021,color,flat);
    line(at(.60,.31),at(.37,.79),.019,steel,flat);
    line([x+.36,y+.811,z-.17],[x+.36,y+.811,z+.17],.019,standardTyre,flat);
    line(at(-.19,.70),at(-.23,.798),.019,steel,flat);
    box(x-.25,y+.805,z,.24,.049,.127,standardTyre,flat);
  }
  const standardTyre=standard(0x323833);
  for(const shop of exchangeShops){
    const {x,z,front:frontSide,display,color,name,category}=shop;
    const tint=standard(color), face=z+frontSide*3.29, rear=z-frontSide*3.29;
    const yaw=frontSide===1?0:Math.PI;
    floor(x,z,7.12,6.59,.026,display==='plants'?m.paver[0]:m.insideTile,.13);
    wall(x,1.61,rear,7.12,3.22,.15,display==='plants'?cream:m.cream);
    for(const side of [-1,1]){
      wall(x+side*3.50,1.61,z,.16,3.22,6.58,side<0?m.cream:m.chalk);
      box(x+side*2.57,1.51,face,1.76,2.72,.062,glass,flat);
      block(x+side*2.57,face,1.76,.11,.04,2.86);
      post(x+side*3.47,face,3.10);
      post(x+side*1.67,face,2.78,tint);
    }
    box(x,2.966,face,7.12,.63,.14,tint,flat);
    sign(name,category.toUpperCase(),x,2.976,face+frontSide*.075,6.71,.52,color,yaw);
    box(x,3.262,z,7.24,.155,6.72,zinc,flat);
    box(x,3.153,z,5.83,.032,.049,light,flat);
    box(x,2.629,face+frontSide*.07,6.82,.036,.045,light,flat);
    const counterZ=z-frontSide*1.28;
    box(x,.458,counterZ,2.42,.916,.62,tint,flat);
    box(x,.93,counterZ,2.52,.067,.73,m.laminate,flat);
    box(x-.62,1.065,counterZ,.29,.20,.067,forest,flat);
    box(x-.62,1.067,counterZ+frontSide*.037,.219,.14,.015,blue,flat);
    block(x,counterZ,2.52,.73,.026,.98);

    for(const side of [-1,1])tray(x+side*2.31,z+.32*frontSide,1.52);
    if(display==='bikes'){
      for(const [i,dx] of [-2.4,0,2.4].entries())bicycle(x+dx,1.15,rear+frontSide*.27,[amber,blue,cream][i]);
      box(x,.995,rear+frontSide*.31,6.66,.31,.31,forest,flat);
      for(const dx of [-2.35,2.35]){
        for(const d of [-.48,0,.48])ovalHelmet(x+dx,z+frontSide*.31+d);
      }
    } else if(display==='craft'){
      for(const h of [.45,.93,1.64,2.23]){
        box(x,h,rear+frontSide*.30,6.61,.072,.49,m.oak,flat);
        for(let i=0;i<12;i++){
          const xx=x-2.96+i*.54, pos=rear+frontSide*.29, color=[m.clay,amber,cream,blue][i%4];
          cylinder(xx,h+.13,pos,.174,.111,.19,color,flat);
          cylinder(xx,h+.228,pos,.175,.173,.029,color,flat);
        }
      }
      for(const side of [-1,1]){
        cylinder(x+side*2.32,.991,z+frontSide*.34,.30,.197,.224,amber,flat);
        cylinder(x+side*2.32,1.115,z+frontSide*.34,.302,.298,.028,m.oak,flat);
      }
    } else if(display==='prints'){
      for(const [i,dx] of [-2.34,0,2.34].entries()){
        const panels=[['JUNCTION','CITY ROUTES','#406c65'],['TRADECITY','MARKET SERIES','#9c543e'],['PALM COURT','STREET PRINTS','#59516d']];
        box(x+dx,1.94,rear+frontSide*.129,1.38,1.77,.102,m.oak,flat);
        sign(panels[i][0],panels[i][1],x+dx,1.94,rear+frontSide*.183,1.30,1.67,panels[i][2],yaw);
      }
      for(const side of [-1,1])for(let i=0;i<4;i++)box(x+side*2.31,.9+i*.022,z+frontSide*.30,.60,.027,.76,i%2?cream:m.peach,{rotation:[0,side*i*.097,0],shadow:false});
    } else if(display==='plants'){
      for(const y of [.41,1.01,1.61]){
        box(x,y,rear+frontSide*.34,6.66,.063,.63,m.oak,flat);
        for(let i=0;i<13;i++)pot(x-2.96+i*.49,y+.037,rear+frontSide*.34,i, .78+(i%3)*.13);
      }
      for(const side of [-1,1])for(const d of [-.45,0,.45])pot(x+side*2.31,.883,z+frontSide*.30+d,Math.round((d+1)*4),.95);
    }
    block(x,rear+frontSide*.30,6.58,.57,.03,2.00);
    function ovalHelmet(u,v) {
      ellipsoid(u,.973,v,.159,.129,.112,amber,flat);
      box(u,.928,v+.078,.221,.022,.125,standardTyre,flat);
    }
  }
  for (const [x,z] of [[29.78,76.50],[29.78,83.60],[46.94,80.05]]) {
    cylinder(x,.24,z,.33,.27,.48,m.clay,flat);
    pot(x,.42,z,2,1.6);
    block(x,z,.64,.64,0,.85);
  }
}
