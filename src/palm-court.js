import * as THREE from 'three';
import { courtyard, courtyardBounds } from './district.js';
import { gardenGate } from './garden-layout.js';

export function buildPalmCourt(b,m,sign) {
  const flat={shadow:false};
  const {left,right,front,back}=courtyardBounds;
  const center=(left+right)/2, length=back-front;
  b.box(center,-.095,(front+back)/2,right-left,.19,length,m.paver[0],flat);
  b.box(26.15,.004,43.1,3.55,.012,4.52,m.paver[3],flat);
  b.wall(left,1.56,(front+back)/2,.32,3.12,length,m.peach);
  b.wall(right,1.56,(front+back)/2,.32,3.12,length,m.chalk);
  for(const [a,end] of [[left,gardenGate.x-gardenGate.width/2],[gardenGate.x+gardenGate.width/2,right]]){
    b.wall((a+end)/2,1.54,back,end-a,3.08,.34,m.blue);
    b.box((a+end)/2,3.12,back,end-a+.25,.10,.44,m.zinc);
  }
  b.box(gardenGate.x,2.95,back,gardenGate.width,.41,.32,m.darkGreen,flat);
  const gardenSign=sign([{text:'GARDEN EXCHANGE  ·  PALM GARDENS',y:63,size:76,color:'#fff2cc',family:'"Barlow Condensed"',weight:700}],'#344e40',1440,128);
  for(const direction of [-1,1])b.mesh(new THREE.PlaneGeometry(gardenGate.width-.15,.31),gardenSign,gardenGate.x,2.96,back+direction*.167,
    {rotation:[0,direction===1?0:Math.PI,0],shadow:false});
  for(const side of [left+.6,right-.6]){
    b.box(side,.019,(front+back)/2,.32,.035,length,m.gutter,flat);
    for(let z=front+.28;z<back;z+=.43)b.box(side,.045,z,.29,.025,.12,m.zinc,flat);
  }
  for(const x of [24.65,26.9]){
    for(let z=44;z<64;z+=1.1)b.box(x,.01,z,.06,.011,.85,m.paver[3],flat);
  }

  const facades=[m.peach,m.green,m.yellow,m.blue,m.cream];
  const rooftops=[m.zinc,m.rust,m.shade,m.green,m.zinc];
  const sizes=[2.9,3.25,2.77,3.05,2.77];
  for(const [i,shop] of courtyard.entries()){
    const {x,z,side,span}=shop,h=sizes[i], face=x+side*2.90;
    const frontColor=facades[i], roof=rooftops[i], kitchen=shop.food;
    b.box(x,.013,z,5.8,.055,span,m.insideTile,flat);
    b.wall(x-side*2.88,h/2,z,.27,h,span,frontColor);
    for(const dz of [-span/2,span/2])b.wall(x,h/2,z+dz,5.8,h,.19,frontColor);
    b.wall(face,h-.36,z,.22,.74,span,frontColor);
    b.box(x,h+.035,z,6.2,.135,span+.39,roof);
    b.box(x-side*.83,h+.22,z-span*.29,1.25,.39,1.01,m.zinc);
    for(const wing of [-1,1]){
      b.wall(face,1.14,z+wing*(span/2-.48),.21,2.28,.96,frontColor);
    }
    b.wall(face,.46,z,.22,.92,span-1.90,kitchen?m.wallTile:m.green);
    b.box(face+side*.02,.954,z,.59,.075,span-1.24,kitchen?m.laminate:m.oak);
    b.box(face-side*.59,2.25,z,1.65,.066,span-.52,roof,{rotation:[0,0,-side*.075]});
    for(let stripe=0;stripe<5;stripe++){
      b.box(face+side*.4,2.165,z+(stripe-2)*(span-.6)/5,1.20,.063,(span-.6)/5-.012,stripe%2?m.cloth:frontColor,{rotation:[0,0,-side*.09]});
    }
    b.box(face+side*.05,2.16,z,.10,.18,span-.52,frontColor);
    const plate=sign([
      {text:shop.sign,y:69,size:70,color:'#fff1d9',family:i===1?'Fraunces':'"Barlow Condensed"',weight:700},
      {text:shop.tagline,y:145,size:33,color:'#efc777',family:'"DM Sans"',weight:700},
    ],shop.color,1040,190);
    b.mesh(new THREE.PlaneGeometry(span-.50,.64),plate,face+side*.122,h-.30,z,{rotation:[0,side*Math.PI/2,0],shadow:false});
    b.box(x-side*1.88,.63,z,.90,.065,span-1.24,m.oak);
    if(kitchen){
      for(let i=0;i<4;i++){
        const zz=z-1.72+i*1.04,xx=face-side*.29;
        b.cylinder(xx,1.05,zz,.32,.28,.15,m.silver,{},18);
        for(let portion=0;portion<4;portion++)b.ellipsoid(xx+.10*Math.sin(portion*1.4),1.145,zz+.13*Math.cos(portion*1.7),.105,.077,.088,m.food[(i+portion)%4]);
        b.box(x-side*1.85,.80,zz,.42,.23,.41,i%2?m.cream:m.red,{rotation:[0,.21*i,0]});
      }
      b.box(x-side*1.7,1.9,z-.2,.11,.67,1.72,m.darkGreen);
    }else if(shop.id==='abla-tailor'){
      for(let i=0;i<7;i++)b.box(face-side*.28,.99+i*.059,z-1.15+(i%2)*.27,.39,.052,.28,facades[i%5],{rotation:[0,.14*i,0]});
      for(let i=0;i<5;i++)b.box(x-side*2.69,1.41,z-1.57+i*.66,.09,1.46,.48,facades[(i+2)%5]);
      b.box(face-side*.42,1.13,z+1.04,.36,.31,.45,m.iron);
      b.box(face-side*.35,1.32,z+.93,.38,.08,.54,m.cream);
    }else if(shop.id==='cedi-barber'){
      for(const dz of [-1.34,1.18]){
        b.box(x-side*2.69,1.51,z+dz,.081,1.22,1.03,m.silver);
        b.box(x-side*.85,.46,z+dz,.62,.12,.69,m.red);
        b.box(x-side*.53,.77,z+dz,.103,.60,.66,m.red);
      }
      for(let i=0;i<8;i++)b.cylinder(face+side*.14,.72+i*.17,z+span*.40,.082,.082,.17,i%3===0?m.red:i%3===1?m.cloth:m.blue,{},12);
    }else{
      for(let i=0;i<7;i++)b.box(face-side*.14,.994,z-1.30+i*.42,.17,.021,.28,i%2?m.blue:m.iron,{rotation:[0,.21*Math.sin(i),0]});
      for(let i=0;i<3;i++)b.box(x-side*2.68,1.25+i*.25,z,.19,.07,2.7,m.oak);
      for(let i=0;i<6;i++)b.box(x-side*2.52,1.35+Math.floor(i/3)*.25,z-.8+i%3*.67,.17,.14,.24,facades[i%5]);
    }
  }
  for(const [x,z] of [[16.15,42.6],[35.4,53.4],[33.75,64.1]]){
    b.cylinder(x,.22,z,.59,.48,.41,m.pot,{},18);
    b.block(x,z,1,1,0,.51);
  }
  for(const [x,z] of [[25.2,55.5],[26.8,62.4]]){
    b.box(x,.49,z,1.10,.105,.59,m.oak);
    for(const dx of [-.43,.43])b.box(x+dx,.235,z,.095,.48,.51,m.iron);
    b.block(x,z,1.13,.61,0,.62);
  }
  for(const [x,z] of [[25.08,43.9],[26.87,54.1],[25.40,63.95]]){
    b.cylinder(x,2.70,z,.036,.042,5.44,m.iron);
    b.box(x,.089,z,.24,.17,.23,m.curb,flat);
    b.block(x,z,.14,.14,0,3);
  }
  const streetWire=[[25.08,5.21,43.9],[25.48,4.75,48.1],[26.87,5.17,54.1],[26.26,4.67,59.4],[25.4,5.20,63.95]];
  for(let i=1;i<streetWire.length;i++)b.line(streetWire[i-1],streetWire[i],.013,m.iron);
  for(let z=44.0;z<64.1;z+=2.28){
    const x=25.8+.34*Math.sin(z);
    b.line([x,4.98,z],[x,4.68,z],.008,m.iron);
    b.ellipsoid(x,4.61,z,.035,.069,.035,m.lamp,{shadow:false});
  }
}
