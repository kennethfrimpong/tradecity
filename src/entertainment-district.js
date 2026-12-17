import {seatFacing} from './seat-fit.js';
import {openingSoon} from './accra-brand-catalog.js';
import {openingFrontage} from './opening-frontage.js';
import {marketWalk} from './market-walk.js';
import {commerceRoads,southRoads,roadsideBoards} from './city-roads.js';
import {buildGallery} from './arena-gallery.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {eastBeach} from './east-beach.js';
import {maple,reservoir,trackEdge} from './venue-surfaces.js';
import * as T from 'three';
import { districtTrees,gates,lapLength,trackAt,trackY,laneX,laneCount,foul } from './sports-layout.js';
import { turfTexture } from './lakeside-grounds.js';

const paint=color=>new T.MeshStandardMaterial({color,roughness:.69});
const glow=color=>new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:1.05});
const night=paint(0x11252c),orange=paint(0xd44d24),teal=paint(0x007b77),amber=glow(0xffac45),aqua=glow(0x42dfed);
const signs=new Map();
function lettering(text,bg,ink){
  const key=text+bg+ink;
  if(signs.has(key))return signs.get(key);
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=128;
  const c=canvas.getContext('2d');c.fillStyle=bg;c.fillRect(0,0,1024,128);
  c.textAlign='center';c.font='900 89px system-ui';c.fillStyle=ink;c.fillText(text,512,95,976);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const mat=new T.MeshBasicMaterial({map});signs.set(key,mat);return mat;
}
function sign(b,text,x,y,z,w,h,bg='#10252b',ink='#ffdf92',flip=false){
  b.mesh(new T.PlaneGeometry(w,h),lettering(text,bg,ink),x,y,z,{shadow:false,rotation:[0,flip?0:Math.PI,0]});
}
const flat={shadow:false};
function tarmac(b,m){
  // Constant-width, bank-free ribbons with mutually shared joints through bends.
  const count=620;
  function strip(l,r,low,high,material,from=0,to=count){
    const vertices=[],uv=[],faces=[];
    for(let i=from;i<=to;i++){
      const s=i/count*lapLength;
      for(const [lane,h] of [[l,low],[r,high]]){
        const {x,z}=trackAt(s,lane);
        vertices.push(x,trackY(x,z)+h,z);uv.push(lane*.24,s*.24);
      }
      const j=(i-from)*2;
      if(j)faces.push(j-2,j-1,j,j,j-1,j+1);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(faces);g.computeVertexNormals();
    b.mesh(g,material,0,0,0,flat);
  }
  const asphalt=m.asphalt.clone();asphalt.color.set(0x797982);
  strip(-4.7,4.7,0,0,asphalt);
  for(const side of [-1,1]){
    const at=(d,w,h,mat,a,b)=>strip(side*d-w/2,side*d+w/2,h,h,mat,a,b);
    at(4.53,.14,.014,m.paint);
    at(6.4,2.8,-.014,m.earth);at(8.18,1.1,0,m.skirting);
    at(7.6,.09,.018,m.paint);
    strip(side*8.7,side*8.7,-1.35,.02,m.green);
    at(2.4,.27,.007,m.gutter);
    for(let i=0;i<count;i+=2){
      const {bend}=trackAt(i/count*lapLength);
      at(4.99,.59,.02,Math.abs(bend)<.009?m.skirting:i%4?m.paint:orange,i,i+2);
      const v=trackAt((i+1)/count*lapLength,side*8.11);
      if(side<0&&v.x>-101&&v.x< -55&&v.z<242)continue;
      const y=trackY(v.x,v.z),yaw=Math.atan2(-v.dz,v.dx);
      b.box(v.x,y+.46,v.z,2.61,.84,.44,i%12<6?night:m.paint,{rotation:[0,yaw,0],shadow:false});
      if(i%6===0){
        b.cylinder(v.x,y+1.22,v.z,.053,.055,2.44,m.zinc,flat,6);
        const end=trackAt((i+7)/count*lapLength,side*8.11);
        b.line([v.x,y+2.37,v.z],[end.x,trackY(end.x,end.z)+2.37,end.z],.027,m.zinc,flat);
      }
    }
  }
  for(let i=0;i<20;i++)for(let j=0;j<3;j++)b.box(-58+j*.45,.08,243.72+i*.45,.45,.012,.45,(i+j)%2?night:m.paint,flat);
  for(let i=0;i<8;i++){
    const x=-60-2.9*i,z=i%2?249.8:246.2;
    b.box(x,.08,z,.11,.01,2,m.paint,flat);
    for(const s of [-1,1])b.box(x-.95,.08,z+s,1.9,.01,.095,m.paint,flat);
  }
  for(const z of [239,257]){
    b.box(-58,3.36,z,.42,6.72,.48,night);
    b.box(-58,1.25,z,.48,2.5,.56,orange);
  }
  b.box(-58,6.59,248,.83,2,18.5,night);
  b.box(-58,7.66,248,.88,.12,18.7,amber);
  for(const side of [-1,1]){
    b.mesh(new T.PlaneGeometry(14.5,1.83),lettering('PALM  MOTOR  PARK','#132630','#fff1cd'),-58+side*.43,6.56,248,{rotation:[0,side*Math.PI/2,0]});
  }
  for(const z of [246,247,248,249,250])b.box(-58,5.18,z,.46,.52,.65,night);
  // Marshalling posts and floodlighting, kept clear of the run-off.
  for(let i=0;i<24;i++){
    const v=trackAt(lapLength*i/24,-10);
    b.cylinder(v.x,6,v.z,.09,.21,12,m.iron,flat,8);
    b.box(v.x,12,v.z,2.8,1,.25,m.iron);
    for(let k=-2;k<=2;k++)b.box(v.x+k*.51,12,v.z,.42,.82,.31,m.lamp,flat);
  }
}

function paddock(b,m){
  b.floor(-67,226.3,155,24,.055,m.curb,.08);
  b.floor(-80,235.5,89,6,.065,m.asphalt,.07);
  for(let i=0;i<8;i++){
    const x=-112+i*5;
    b.wall(x,2,222,5,4,.25,night);
    b.wall(x-2.48,2,225.5,.16,4,7,m.iron);
    b.box(x,4.06,225.9,5,.33,9.3,night);
    b.box(x,3.68,230.32,4.95,.54,.33,i%2?teal:orange);
    sign(b,'PIT   0'+(i+1),x,3.69,230.5,3.7,.45,'#122533','#fff6ce',true);
    b.box(x,3.82,226,3.7,.09,.11,m.lamp);
    b.box(x,.46,223.1,3.4,.9,1,teal);
    b.block(x,223.1,3.4,1,0,.96);
    for(let j=0;j<4;j++)b.cylinder(x-1.72,.13+j*.23,227,.4,.4,.21,night,flat,14);
    b.block(x-1.72,227,.8,.8,0,.9);
    for(const side of [-1,1])b.box(x+side*2.2,.062,231,.1,.009,4,m.paint,flat);
  }
  b.wall(-66,3.6,225,12,7.2,7,night);
  for(const z of [221.44,228.56]){
    b.box(-66,5.7,z,12.17,2.12,.16,m.window);
    for(let i=-5;i<=5;i++)b.box(-66+i,5.7,z,.08,2.4,.22,m.silver);
  }
  b.box(-66,7.5,225,14,.51,9,m.paint);
  sign(b,'PALM MOTOR PARK',-66,3.65,221.39,11.65,1.46);
  sign(b,'RACE CONTROL',-66,3.65,228.61,11.65,1.46,'#153238','#ffd077',true);
  // A central ramp rises to the public viewing deck.
  for(const x of [-47,-26]){
    for(let i=0;i<8;i++){
      const z=234-i*1.02,y=.46+i*.39;
      b.floor(x,z,17,1.05,y,m.skirting,.4);
      for(let j=0;j<21;j++){
        const sx=x-7.5+j*.75;
        b.box(sx,y+.39,z,.61,.11,.52,(j+i)%5?teal:orange,flat);
        b.box(sx,y+.68,z-.24,.61,.56,.1,(j+i)%5?teal:orange,flat);
      }
    }
    b.block(x,230.5,17,8.6,0,4.2,true);
    b.box(x,7.1,230,19,.36,12,night,{rotation:[.09,0,0]});
    b.box(x,6.59,236,19,.46,.24,orange);
    for(const sx of [x-8,x,x+8])b.box(sx,3.5,226.6,.24,7,.26,m.iron);
    sign(b,'TRADECITY   /   MOTORSPORT',x,6.6,236.14,13,.52,'#142938','#fff6eb',true);
  }
  b.floor(-36.5,231,3.6,11.5,3.5,m.curb);
  b.slope(-50,.055,-38.3,3.5,224.1,2.6);
  for(let i=0;i<20;i++)b.box(-50+(i+.5)*.585,.055+(i+.5)*.17225,224.1,.59,.18,2.6,m.curb);
  b.floor(-36.5,224.1,3.6,2.6,3.5,m.curb);
  for(const z of [222.84,225.35])b.line([-50,1.04,z],[-38.3,4.5,z],.052,m.iron);
  b.wall(-36.5,4,236.68,3.6,1,.1,m.glass);
  b.box(-36.5,4.54,236.68,3.6,.06,.12,m.iron);
  // Spectators can reach the perimeter, never walk across the racing line.
  for(const [x,z,w,d] of [[-70,238.25,178,.22],[-158.9,321,.24,166],[19,321,.24,166],[-70,404,178,.2]]){
    b.block(x,z,w,d,0,3);
    if(z===238.25){
      for(const y of [.28,.91,1.35])for(const [a,d] of [[-130,58],[-18,74]])b.box(a,y,z,d,.06,.22,m.iron,flat);
      continue;
    }
    for(const y of [.28,.91,1.35])b.box(x,y,z,w,.06,d,m.iron,flat);
    const n=Math.ceil(Math.max(w,d)/3);
    for(let i=0;i<n;i++)b.box(x+w*(i/n-.5),.7,z+d*(i/n-.5),.09,1.4,.09,m.iron,flat);
  }
}
function boulevard(b,m){
  const turf=turfTexture();turf.repeat.set(135,99);
  const grass=new T.MeshStandardMaterial({color:0x617e46,map:turf,roughness:1});
  b.floor(-13,304,300,220,.002,grass,.18);

  for(const [x,z,w,d] of [[-163,304,.3,220],[137,235,.3,82],[-13,414,300,.3],[-136,194,54,.24],[-61,194,72,.24],[-4.5,194,17,.24]]){
    b.block(x,z,w,d,0,4,true);
    b.box(x,.47,z,w,.93,d,m.green);
  }
  for(const x of gates)b.floor(x,199,5.2,32,.03,m.paver[1],.07);
  // Split the kerbs at side streets so driveways have usable entrances.
  for(const rect of southRoads){
    const [l,t,r,end]=rect,x=(l+r)/2,z=(t+end)/2,w=r-l,d=end-t,ew=w>d;
    b.floor(x,z,ew?w:16,ew?17:d,.042,m.paver[2],.07);
    b.floor(x,z,w,d,ew ? .049 : .051,m.asphalt,.055);
    const length=Math.max(w,d);
    const others=[...southRoads,...commerceRoads].filter(a=>a!==rect);
    for(const side of [-1,1]){
      const edge=ew?z+side*4.52:x+side*4.52;
      const cuts=others.map(([a,b,c,d])=>ew?[a,b,c,d]:[b,a,d,c])
        .filter(([,lo,,hi])=>edge>=lo-.1&&edge<=hi+.1)
        .map(([a,,b])=>[a-.15,b+.15]).sort((a,b)=>a[0]-b[0]);
      let start=ew?l:t;
      const finish=start+length;
      for(const [a,cutEnd] of [...cuts,[finish,finish]]){
        const len=Math.min(a,finish)-start,mid=start+len/2;
        if(len>0){
          b.box(ew?mid:edge,.075,ew?edge:mid,ew?len:.19,.065,ew?.19:len,m.curb,flat);
          const line=edge-side*.4;
          b.box(ew?mid:line,.06,ew?line:mid,ew?len:.069,.01,ew?.069:len,m.paint,flat);
        }
        start=Math.max(start,cutEnd);
      }
    }
    for(let i=5;i<length-2;i+=6){
      const X=ew?l+i:x,Z=ew?z:t+i;
      if(!others.some(([a,b,c,d])=>X>a-2&&X<c+2&&Z>b-2&&Z<d+2))
        b.box(X,.061,Z,ew?3:.095,.012,ew?.095:3,m.paint,flat);
    }
  }
  for(const x of [...gates,81])for(let j=-5;j<=5;j++)b.box(x,.064,206+j*.72,3.84,.014,.36,m.paint,flat);
  for(let i=0;i<16;i++){
    const x=-151+i*18;
    if([...gates,81,30,94,128.5,-145,44].some(a=>Math.abs(a-x)<4))continue;
    for(const z of [200.7,211.3]){
      // Leave a sightline to boards on the same side of the boulevard.
      if(roadsideBoards.some(board=>Math.abs(board.x-x)<board.width/2+1.2&&Math.abs(board.z-z)<6))continue;
      b.cylinder(x,3.5,z,.065,.11,7,m.iron,flat,8);
      b.block(x,z,.19,.19,0,7);
      b.box(x,6.96,z,.2,.15,2.3,m.iron);b.box(x,6.85,z,.21,.08,1.9,m.lamp,flat);
      b.box(x+.52,4.8,z,.88,2,.065,i%2?orange:teal,flat);
    }
  }
  for(const [x,z,h] of districtTrees)b.block(x,z,h*.068,h*.07,0,h*.68);
  for(const x of gates){
    for(const dx of [-3,3])b.wall(x+dx,2.28,194,.29,4.55,.29,night);
    b.box(x,4.45,194,7.4,1.26,.44,night);
    sign(b,'ENTERTAINMENT   /   SOUTH',x,4.48,193.76,7.1,1.01);
    sign(b,'GALLERY WALK   /   GOLF',x,4.48,194.24,7.1,1.01,'#10252b','#ffdf92',true);
  }
  // Marina green and perimeter promenade.
  b.floor(83,363,78,70,.033,m.paver[2],.06);
  b.floor(83,363,68,61,.055,reservoir(),.08);
  b.block(83,363,68,61,0,2);
  for(const z of [332.5,393.5])b.wall(83,.34,z,68,.64,.36,m.curb);
  for(const x of [49,117])b.wall(x,.34,363,.36,.64,61,m.curb);
  for(let j=0;j<3;j++){
    const x=65+j*18;
    b.cylinder(x,.19,363,4.5,4.72,.34,m.curb,flat,36);
    b.cylinder(x,.42,363,4.08,4.08,.2,m.tileGreen,flat,36);
    for(let i=0;i<12;i++){
      const t=i*Math.PI/6;
      const jet=new T.QuadraticBezierCurve3(new T.Vector3(x,.6,363),new T.Vector3(x+1.4*Math.sin(t),j===1?10:6,363+1.4*Math.cos(t)),new T.Vector3(x+Math.sin(t)*3.87,.5,363+Math.cos(t)*3.87));
      b.mesh(new T.TubeGeometry(jet,18,.034,6),m.glass,0,0,0,flat);
      b.cylinder(x+3.87*Math.sin(t),.535,363+3.87*Math.cos(t),.29,.21,.015,m.paint,flat);
    }
  }
  b.floor(81,303,80,15,.055,m.asphalt,.08);
  for(let i=0;i<28;i++){
    const x=43+i*2.78;
    for(const z of [298,308]){
      b.box(x,.064,z,.09,.01,4.9,m.paint,flat);
      if(i%3===1&&i!==13)b.block(x+1.39,z,1.86,4.55,0,1.6,true);
    }
  }
  const linen=paint(0xf7e0b2),ochre=paint(0xd68b39),jade=paint(0x3a7554);
  // The retail arcades meet the existing reservoir walk at both ends.
  for(const [mid,depth,row,dir,gaps] of [[319.25,17.5,317,1,[50,65,83,101,116]],[403,10,402,-1,[52,68,82,96,112]]]){
    b.floor(83,mid,78,depth,.041,m.paver[1],.055);
    for(const z of [row+dir*6.25,row+dir*6.5])b.box(83,.048,z,76,.009,.10,m.curb,flat);
    for(const x of gaps){
      const z=row+dir*2;
      b.wall(x,.31,z,1.83,.55,1.03,m.curb);
      b.box(x,.64,z,1.61,.28,.84,jade);
      for(const dx of [-.6,0,.6])b.cylinder(x+dx,.83,z,.21,.28,.18,dx?ochre:linen,flat,8);
      b.cylinder(x,2.16,z,.049,.078,3.91,m.iron,flat,10);
      b.cylinder(x,4.13,z,.34,.27,.22,m.lamp,flat,16);
      b.cylinder(x,4.28,z,.13,.42,.13,night,flat,16);
      for(const dx of [-.87,.87])b.box(x+dx,.28,z+dir*.81,.13,.4,.36,m.iron);
      for(let j=0;j<3;j++)b.box(x,.5,z+dir*(.66+.15*j),2.16,.065,.126,m.oak);
      b.block(x,z+dir*.81,2.16,.46,0,.53);
    }
  }
  for(const {x,z,color,face,name,slot} of marketWalk){
    const trim=paint(color),front=z+face*2;
    b.floor(x,z+face*1.7,10.4,8.6,.054,m.paver[2],.08);
    b.wall(x,1.29,z,9,2.58,4,trim);
    b.box(x,2.84,z,9.8,.65,5.4,night);
    b.box(x,1.64,front+face*.05,8.5,1.6,.075,m.window);
    b.box(x,1,front+face*.27,8.48,.13,.57,m.oak);
    for(let i=-4;i<=4;i++){
      b.box(x+i,2.43,front+face*.61,.997,.14,1.34,i%2?m.paint:trim,{rotation:[.15*face,0,0]});
      b.box(x+i,2.21,front+face*1.22,.997,.27,.05,i%2?m.paint:trim);
      if(openingSoon(slot))continue;
      const productX=x+i*.87,pz=front+face*.275;
      const pack=[ochre,linen,trim,jade][(i+4)%4];
      if(slot==='kente-threads'){
        for(let j=0;j<4;j++)b.box(productX,1.109+j*.078,pz,.61-j*.04,.076,.29,[linen,teal,ochre,trim][(j+i+4)%4]);
      }else if(slot==='kasa-mobile'){
        b.box(productX,1.11,pz,.38,.08,.29,m.silver);
        b.box(productX,1.31,pz,.216,.391,.048,night,{rotation:[-face*.25,0,0]});
        b.box(productX,1.321,pz+face*.033,.187,.323,.006,i%2?aqua:amber,{rotation:[-face*.25,0,0]});
      }else if(['skin-gourmet','glow-salon'].includes(slot)){
        const h=i%2?.16:.31;
        b.cylinder(productX,1.066+h*.5,pz,.126,.128,h,ochre,flat,16);
        b.cylinder(productX,1.066+h*.52,pz,.129,.13,h*.57,linen,flat,16);
        b.cylinder(productX,1.092+h,pz,.137,.137,.056,night,flat,16);
      }else if(['sweet-bread','ama','chale-chicken','akwaaba-burger'].includes(slot)){
        b.cylinder(productX,1.103,pz,.23,.18,.076,linen,flat,14);
        b.mesh(new T.SphereGeometry(.187,12,7,0,Math.PI*2,0,Math.PI/2),i%3?ochre:trim,productX,1.14,pz);
      }else if(slot==='table-and-token'||slot==='everyday-supermarket'){
        b.box(productX,1.257,pz,.38,.382,.22,pack);
        b.box(productX,1.29,pz+face*.115,.27,.121,.019,m.paint);
      }else{
        b.cylinder(productX,1.25,pz,.111,.081,.36,pack,flat,12);
        b.cylinder(productX,1.435,pz,.122,.122,.027,linen,flat,12);
        b.box(productX,1.49,pz,.023,.14,.023,orange);
      }
    }
    if(openingSoon(slot)){
      openingFrontage(b,{x,y:1.06,z:front+face*.11,width:8.42,height:1.32,base:1.06,yaw:face===1?0:Math.PI,
        colour:trim,trim:ochre,metal:night,brand:slot});
      sign(b,name.toUpperCase(),x,2.87,z+face*2.72,8.6,.68,'#11272b','#fff1af',face===1);
      continue;
    }
    for(const dx of [-4.2,-1.4,1.4,4.2])b.box(x+dx,1.63,front+face*.11,.075,1.62,.056,m.iron);
    b.box(x,1.91,front+face*.14,7.96,.042,.069,m.lamp);
    for(const dx of [-2.57,0,2.57]){
      b.box(x+dx,1.54,front+face*.11,1.9,.44,.016,night);
      for(let j=0;j<3;j++)b.box(x+dx-.12,1.41+j*.12,front+face*.128,1.46-j*.18,.022,.015,linen);
    }
    sign(b,name.toUpperCase(),x,2.87,z+face*2.72,8.6,.68,'#11272b','#fff1af',face===1);
  }
  // City Hunter meeting arch, clear path through to the arena.
  for(const dx of [-3,3]){
    b.wall(92+dx,2.26,220,.42,4.52,.65,night);
    b.box(92+dx,2.26,219.64,.104,4.4,.055,amber);
  }
  b.box(92,4.24,220,6.8,1.12,.75,night);
  sign(b,'CITY HUNTER   /   HIDE & SEEK',92,4.24,219.6,6.4,.84,'#231630','#ffac70');
  // Open the old kart enclosure sightline. East Field has a road entrance of its own.
  b.floor(172.5,345,71,138,.003,grass,.12);
  for(const [x,z,w,d] of [[172.5,276,71,.26],[172.5,414,71,.26],[219,276,22,.25],[219,414,22,.25]]){
    b.block(x,z,w,d,0,4,true);b.box(x,.52,z,w,1.02,d,m.green);
  }
  const meadow=new T.MeshStandardMaterial({color:0x799951,map:turf,roughness:1});
  for(let j=0;j<14;j++)b.floor(172,306+6*j,44,6,.027,j%2?meadow:grass,.04);
  b.floor(172,299.5,53,7,.078,m.paver[2],.078);
  b.floor(172,304,45,3,.085,m.oak,.09);
  for(let i=0;i<7;i++)b.box(172,.089,302.63+i*.45,45,.009,.017,night,flat);
  b.floor(172,294,11,5,.081,m.paver[2],.08);
  b.floor(201,305,6,21,.073,m.paver[1],.07);
  b.floor(199,300,11,4,.076,m.paver[1],.08);
  for(let i=-5;i<=5;i++)b.box(172,.082,288+i*.78,4.4,.016,.37,m.paint,flat);
  for(const s of [-1,1]){
    const x=172+s*21.5;
    for(let j=0;j<21;j++)b.box(x,.73,305+j*4,.135,1.45,.135,m.oak);
    for(const y of [.44,1.09])b.box(x,y,345,.08,.16,80,m.oak);
    b.block(x,345,.19,80,0,1.24);
    for(const z of [323,337,355,375]){
      const stripe=172+s*18.5;
      b.box(172,.047,z,42,.014,.07,m.paint,flat);
      b.box(stripe,.49,z,2.6,.85,.18,night);
      sign(b,(z-305)+' M',stripe,.5,z-.105,2.45,.64);
      b.cylinder(x,.95,z,.064,.075,4.97,m.iron,flat,8);
      b.box(x-s*.625,3.04,z,1.25,.61,.046,z%3?orange:teal);
    }
    for(const zz of [312,337,362,386]){
      b.cylinder(x+s*2,5,zz,.09,.178,10,m.iron,flat,10);
      b.box(x+s*2,10,zz,.34,1.17,3.21,night);
      for(let j=-1;j<=1;j++)b.box(x+s*1.8,10,zz+j,.12,.89,.81,m.lamp);
      b.block(x+s*2,zz,.36,.36,0,10);
    }
    b.wall(172+s*5.2,2.5,298,.34,5,.38,teal);
    for(const x of [172+s*11]){
      for(const z of [297,301])b.wall(x+s*4.5,1.88,z,.23,3.67,.23,m.oak);
      b.box(x,3.82,299.2,9.61,.16,5.54,night);
      b.box(x,3.66,296.5,9.6,.29,.16,teal);
      for(const z of [298,300])b.wall(x,.34,z,6.5,.5,.53,m.oak);
    }
  }
  b.box(172,4.54,298,11.5,1.42,.52,night);
  sign(b,'EAST FIELD    /    ARCHERY',172,4.54,297.722,10.98,1.27);
  sign(b,'EAST FIELD    /    ARCHERY',172,4.54,298.27,10.98,1.27,'#10252b','#ffdf92',true);
  for(const x of [155,163,181,189]){
    const z=305+({155:70,163:32,181:18,189:50})[x];
    for(const X of [x-.66,x+.66])b.box(X,.85,z+.25,.116,1.69,.13,m.oak);
    b.block(x,z+.2,2.6,.53,0,3.18);
    b.cylinder(x,1.7,z+.17,1.35,1.35,.24,night,{rotation:[Math.PI/2,0,0]},48);
    const bands=[m.paint,m.paint,night,night,teal,teal,orange,orange,amber,amber];
    bands.forEach((mat,j)=>b.mesh(new T.RingGeometry(.125*(9-j),.125*(10-j)-.008,48),mat,x,1.7,z,{rotation:[0,Math.PI,0]}));
  }
  for(const x of [159,167.5,176.5,185])b.box(x,.05,346,.076,.012,80,m.paint,flat);
  for(let j=0;j<22;j++)b.wall(151+j*2,1.8,387,1.996,3.6,.55,j%2?teal:night);
  b.box(172,.16,305,44,.145,.18,m.paint);
  b.box(172,3.21,387-.36,12,1.22,.2,night);
  sign(b,'EAST FIELD    /    70 M',172,3.21,386.51,11.9,1.19);
  b.box(83,.92,332.5,6.1,.72,.27,night);
  sign(b,'SPEEDBOATS   /   EAST BEACH  ›',83,.92,332.3,6,.67);
  for(const x of [116,144,192]){
    b.box(x,1.86,293.3,4.9,.84,.18,teal);
    sign(b,'EAST BEACH  →',x,1.86,293.18,4.7,.73);
    for(const side of [-1,1])b.box(x+side*1.77,.78,293.3,.087,1.55,.087,m.iron);
  }
  b.box(201,3.66,304,6.8,1.14,.46,night);
  for(const x of [198,204])b.wall(x,1.82,304,.23,3.61,.3,teal);
  sign(b,'EAST BEACH   /   BOATS',201,3.66,303.75,6.4,.94);
  b.floor(201,311,9,11,.075,paint(0xeec38b),.082);
  for(const x of [198,204]){
    b.cylinder(x,1.21,309,.048,.048,2.39,m.oak,flat,10);
    b.cylinder(x,2.5,309,.12,1.86,.67,x===198?orange:teal,flat,12);
  }

}

function arenaShell(b,m){
  b.floor(81,219.25,80,9.5,.071,m.curb,.08);
  b.floor(81,251.5,80,55,.078,m.insideTile,.14);
  const wall=(x,z,w,d)=>b.wall(x,6.6,z,w,13.2,d,night);
  wall(81,278.8,80,.4);
  for(const x of [41.2,120.8])wall(x,251.5,.4,55);
  const tinted=new T.MeshStandardMaterial({color:0x375464,metalness:.35,roughness:.14});
  for(const side of [-1,1]){
    const x=81+40*side;
    const face=(offset,y,z,w,h,d,mat)=>b.box(x+offset*side,y,z,w,h,d,mat,flat);
    face(.09,.51,251.5,.22,1,55,m.curb);
    face(.08,8,251.5,.18,5.25,55,tinted);
    for(let i=0;i<44;i++){
      const z=224.6+i*1.25;
      face(.24,8,z,.21,5.36,.077,m.iron);
      for(let j=0;j<3;j++)face(.08,2.93,z+j*.39-.38,.16,3.88,.065,m.zinc);
      if(i%4===0)face(.36,6.3,z,.38,12.6,.37,m.silver);
    }
    for(const y of [5.18,10.74,12.64]){
      face(.34,y,251.5,.78,.27,55,m.iron);
      face(.741,y,251.5,.045,.096,55,y===5.18?amber:aqua);
    }
    for(let i=0;i<11;i++){
      face(.14,11.7,226.5+5*i,.26,1.2,4.77,i%4===0?orange:m.iron);
      face(.335,4.45,226.5+5*i,.29,.14,1.4,m.lamp);
    }
    for(const z of [229,239,265,274]){
      face(.27,2,z,.18,3.99,3.19,night);
      for(let i=0;i<15;i++)face(.39,.25+i*.24,z,.12,.21,3,m.zinc);
    }
    face(.56,8,251.5,.53,3.95,26,night);
    b.mesh(new T.PlaneGeometry(25,3.4),lettering('SUNSET  /  ARENA','#10252b','#ffdb83'),x+side*.84,8,251.5,{rotation:[0,side*Math.PI/2,0]});
  }
  for(const x of [57,105]){
    b.wall(x,6.5,224.14,32,13,.4,m.skirting);
    for(let i=0;i<32;i++)b.box(x-15.5+i,6.1,223.79,.26,11.9,.54,i%5===0?orange:m.oak);
    b.box(x,6,223.46,27,5.52,.24,night);
    sign(b,x<80?'12    /    TEN PIN':'ARCADE    /    FOOD',x,6,223.31,25,3.8,'#10252b','#ffbb77');
  }
  for(let j=-4;j<=4;j++){
    const x=81+j*2;
    b.box(x,8.6,224,.14,8.5,.27,m.iron);
    if(Math.abs(j)>=2)b.box(x,2.25,224,.17,4.5,.36,m.iron);
  }
  for(const x of [75,87])b.wall(x,2.2,224,4,4.4,.1,m.glass);
  b.wall(81,8.7,224,16,8.6,.11,m.glass);
  for(const y of [4.4,8.4,12.4])b.box(81,y,224,16,.17,.25,night);
  for(const x of [73,89])b.wall(x,2.4,217.9,.44,4.8,.44,night);
  b.box(81,4.72,220.62,19,.49,8.3,night);
  b.box(81,4.47,216.5,19,.09,.11,amber,flat);
  b.box(81,9.77,223.15,25,3.35,1.28,night);
  sign(b,'SUNSET  ARENA',81,9.83,222.49,24.7,3.2,'#10252b','#ffdb83');
  b.box(81,13.24,251,82,.65,57,night);
  b.box(81,13.32,222.43,82,.23,.14,aqua);
  for(let i=0;i<9;i++)for(let j=0;j<4;j++){
    const x=47+i*8.5,z=230+j*13.45;
    b.box(x,13.65,z,8.38,.32,13.33,m.skirting,flat);
    b.box(x,13.88,z,6,.26,9,m.window,flat);
    for(const k of [-3,0,3])b.box(x,14.04,z+k,6,.07,.14,m.silver,flat);
  }
}
function arenaInterior(b,m){
  // Two upper galleries, connected over reception. Leave the atrium open.
  for(const x of [51,111]){
    b.floor(x,251.5,19.4,54,5.4,m.tileGreen,.38);
    for(let j=0;j<7;j++)b.wall(x+(x<81?8:-8),2.52,229+j*7.4,.49,5.04,.49,m.iron);
    const edge=x<81?60.68:101.32;
    b.wall(edge,5.99,261,.11,1.2,34,m.glass);
    b.box(edge,6.59,261,.18,.09,34,amber);
  }
  for(const side of [-1,1]){
    sign(b,side===1?'LOUNGE   /   UPSTAIRS':'ARCADE   /   UPSTAIRS',81+side*11,4.5,243.22,7.4,.94,'#10252b','#ffdb83',true);
  }
  b.floor(81,236,41,6,5.4,m.oak,.35);
  for(const z of [233,239]){b.wall(81,6,z,41,1.18,.09,m.glass);b.box(81,6.62,z,41,.09,.15,amber);}
  for(const side of [-1,1]){
    const x=81+side*20;
    const start=x-side*15;
    b.slope(start,.078,x,5.4,241.5,3.3);
    for(let j=0;j<30;j++){
      const tx=start+side*(j+.5)*.5,y=.078+(j+1)*5.322/30;
      b.box(tx,y-.105,241.5,.5,.21,3.29,m.laminate);
      for(const z of [239.91,243.09])if(j%3===0)b.box(tx,y+.47,z,.04,1.06,.04,m.iron);
    }
    for(const z of [239.91,243.09])b.line([start,1.11,z],[x,6.43,z],.055,m.silver);
    b.floor(x,241.5,.65,3.35,5.4,m.oak);
  }
  for(let j=0;j<13;j++){
    const z=226+j*4.24;
    b.box(81,12.6,z,79,.52,.28,m.iron);
    b.box(81,12.31,z,73,.07,.12,j%4===0?aqua:m.lamp,flat);
  }
  for(const x of [52,110]){
    b.wall(x,.62,232,12,1.14,1.1,teal);
    b.box(x,1.22,232,12.38,.12,1.37,m.oak);
    sign(b,x<81?'GUEST SERVICES':'SHOE RENTAL',x,2.91,231.86,10,1.1);
  }
  const varnish=maple();
  const colors=[0xb6321d,0x067582,0x503498,0x172440,0xb53065].map(color=>new T.MeshPhysicalMaterial({color,clearcoat:1,roughness:.22}));
  const rounded=(x,y,z,w,h,d,r,mat)=>b.mesh(new RoundedBoxGeometry(w,h,d,2,r),mat,x,y,z);
  for(let i=0;i<laneCount;i++){
    const x=laneX(i);
    b.box(x,.105,263,2.8,.07,28,m.oak,flat);
    b.mesh(new T.PlaneGeometry(1.07,21),varnish,x,.165,264.9,{shadow:false,rotation:[-Math.PI/2,0,0]});
    for(const side of [-1,1]){
      b.box(x+side*1.08,.155,264.85,.48,.03,21,night,flat);
      b.box(x+side*.99,1.45,274.65,.058,1.42,.14,m.zinc,flat);
      b.box(x+side*.86,3.09,257.5,.17,.04,.18,m.lamp,flat);
    }
    for(let j=-3;j<=3;j++)b.cylinder(x+j*.127,.145,252,.019,.019,.009,m.paint,flat);
    for(let k=0;k<5;k++)b.box(x,1.14+.23*k,274.77,2.75,.158,.16,k===1?orange:night,flat);
    for(const dx of [-.64,.64]){
      b.box(x+dx,.15,264.9,.21,.032,21,night,flat);
      b.box(x+dx*1.25,.211,264.9,.11,.1,21,m.zinc,flat);
      b.box(x+dx*1.25,.27,264.9,.061,.021,21,i%2?aqua:amber,flat);
    }
    b.box(x,.156,foul,1.63,.035,.083,night,flat);
    b.box(x,2.42,275.25,2.8,3.21,.86,teal);
    b.box(x,3.08,274.74,2.78,1.19,.18,night);
    sign(b,'LANE   '+String(i+1).padStart(2,'0'),x,3.12,274.633,2.48,.56);
    b.box(x,8.5,257.5,.084,8.3,.09,m.iron);
    rounded(x,3.64,257.5,2.56,1.22,.13,.062,night);
    for(let j=0;j<5;j++)b.box(x,7.5,255+j*4,2.78,.14,.14,i%2?amber:aqua,flat);
    const rx=x-1.33;
    rounded(rx,.43,250,.44,.59,2,.112,night);
    rounded(rx,.72,250.72,.49,.96,.72,.18,i%2?orange:teal);
    rounded(rx,.89,250.342,.326,.339,.046,.16,night);
    for(const a of [-1,1])b.line([rx+a*.095,.794,249.04],[rx+a*.095,.794,250.44],.027,m.silver);
    b.block(rx,250,.49,2,0,1);
    for(let j=0;j<5;j++){
      const z=249.2+j*.24;
      b.mesh(new T.SphereGeometry(.111,24,16),colors[(i+j)%5],rx,.895,z);
      for(const [a,d] of [[.027,0],[-.027,0],[.009,.062]])b.mesh(new T.SphereGeometry(.013,10,8),night,rx+a,.995,z+d-.027,flat);
    }
    rounded(x,.37,245.9,2.35,.29,.83,.12,i%2?teal:orange);
    rounded(x,.75,245.52,2.36,.78,.21,.093,i%2?teal:orange);
    for(const dx of [-.84,.84])b.box(x+dx,.15,245.9,.063,.18,.63,m.silver);
    b.block(x,245.9,2.35,.84,0,1.14);
    b.seat(x+.56,.08,245.97,Math.PI,'Bowling lounge');
  }
  b.block(81,266,34,23,0,2.6);
  sign(b,'S U N S E T     /     L A N E S',81,10.66,276,24,2.1);
  for(const x of [51,111])for(let i=0;i<4;i++){
    const z=249+i*6.7;
    b.cylinder(x,.84,z,1.31,1.31,.15,m.oak);
    b.cylinder(x,.43,z,.18,.41,.79,m.iron);
    b.block(x,z,2.12,2.12,0,.94);
    for(let j=0;j<4;j++){
      const a=j*Math.PI*.5,tx=x+1.83*Math.sin(a),tz=z+1.83*Math.cos(a);
      b.cylinder(tx,.295,tz,.36,.35,.43,teal);
      b.seat(tx,.08,tz,seatFacing(tx,tz,x,z),'Arena café');
    }
  }
}
export function buildEntertainment(b,m,scene,inside=b){
  const packEdges=trackEdge(scene,trackAt,lapLength,trackY);
  boulevard(b,m);tarmac(b,m);paddock(b,m);arenaShell(b,m);
  arenaInterior(inside,m);buildGallery(inside,m,sign);
  const packBeach=eastBeach(b,m,scene);
  return (camera,racing)=>{packBeach(camera);packEdges(camera,racing);};
}
