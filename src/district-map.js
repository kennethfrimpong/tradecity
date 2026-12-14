import {cityBlocks,commerceRoads,carParks,driveways,southRoads} from './city-roads.js';
import { gates,lapLength,trackAt } from './sports-layout.js';
import { marketStalls } from './range-market-layout.js';
import { courseWings, rangeMarks, fairwayCenter, golfWorldPoint, lakesideBounds, lakesideHoles, lakesidePath } from './lakeside-golf-rules.js';
import { golfHoles } from './park-golf-rules.js';
import { terraceShops } from './terrace-shops.js';
import { commonsBounds, commonsGate } from './park-commons.js';
import { parkWalkBounds, parkWalkTurn } from './park-link.js';
import { galleryFit, mallApproach, mallForecourt, mallGarden, mallMapCenter, mallWing } from './mall-wing-layout.js';
import { accraPark, gamesTerrace, parkGameTables, mazeWalls, parkAccess, parkPaths, pondOutline } from './accra-park-layout.js';
import { exchange, exchangeBounds, exchangeShops, garden, gardenBounds, gardenDistrict, gardenGate, gardenWalk, grove } from './garden-layout.js';
import { courtyard, courtyardBounds, courtyardName, districtRoad, shops, stalls } from './district.js';
import { atrium, bridge, lift, mall, mallLevels, mallName, mallShops, stairs } from './mall-layout.js';
import { businesses } from './high-street.js';
import { eastBlocks, eastCrossings, eastRoads, eastSquare, eastTrees, gardenMarketGates, lanternRoads } from './east-junction-layout.js';

export const districtMapView = { x:22,z:203,width:390,height:446 };

const festivalMapPaint = {
  ground: '#1E1A40',
  grid: '#262150',
  block: '#2A2552',
  pavement: '#3A3470',
  plaza: '#443D80',
  outline: '#14112B',
};

// Both travel screens use the same local geometry and world coordinates.
export function drawDistrictMap(canvas, size, camera, paint = festivalMapPaint) {
  const { width: w, height: h } = size ?? { width: canvas.clientWidth, height: canvas.clientHeight };
  if (!w || !h) return null;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  // The minimap bitmap (size given) spans the whole district, including Junction Road's west end.
  const scale = Math.min(w / districtMapView.width, h / districtMapView.height) * (camera?.zoom??1);
  const ox = w * .5 - (camera?.x??districtMapView.x) * scale, oy = h * .5 - (camera?.z??districtMapView.z) * scale;
  const X = x => ox + x * scale, Z = z => oy + z * scale;
  function rect(x,z,ww,hh,color){ctx.fillStyle=color;ctx.fillRect(X(x),Z(z),ww*scale,hh*scale);}
  function label(s,x,z,size,color='#FFFFFF'){ctx.textAlign='center';ctx.font='800 '+Math.round(size*.82)+'px Manrope, sans-serif';ctx.lineJoin='round';ctx.lineWidth=Math.max(3,size*.3);ctx.strokeStyle=paint.outline;ctx.strokeText(s,X(x),Z(z));ctx.fillStyle=color;ctx.fillText(s,X(x),Z(z));}
  function stroke(points,color,width){
    ctx.beginPath();
    points.forEach(([x,z],i)=>i?ctx.lineTo(X(x),Z(z)):ctx.moveTo(X(x),Z(z)));
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  function roof(x,z,ww,hh,color){
    rect(x+.36,z+.48,ww,hh,paint.outline);
    rect(x,z,ww,hh,paint.outline);
    rect(x+.22,z+.23,ww-.44,hh-.46,color);
    rect(x+.22,z+.25,(ww-.44)*.49,hh-.5,'#FFFFFF14');
    for(let row=.66;row<hh-.42;row+=.46)rect(x+.31,z+row,ww-.61,.025,paint.outline+'33');
    stroke([[x+.25,z+hh-.26],[x+ww*.50,z+.25],[x+ww-.25,z+hh-.26]],paint.outline+'66',Math.max(.55,scale*.075));
  }
  ctx.fillStyle=paint.ground;ctx.fillRect(0,0,w,h);
  for(let x=-72;x<90;x+=2.5)rect(x,-18,.025,198,paint.grid);
  for(let z=-17;z<180;z+=2.5)rect(-72,z,162,.025,paint.grid);
  rect(-68,3,102,19.2,paint.pavement);rect(-68,7.55,102,11.5,paint.outline);
  for(const [x,z,ww,hh] of [[-15.8,3.1,31.8,4.7],[-15.7,19.1,31.8,2.63]]){
    for(let row=z;row<z+hh;row+=.53){
      rect(x,row,ww,.03,'#FFFFFF1F');
      const stagger=Math.round((row-z)/.53)%2*.37;
      for(let col=x+stagger;col<x+ww;col+=.8)rect(col,row,.023,.53,'#FFFFFF17');
    }
  }
  for(let x=-66;x<34;x+=3.4)rect(x,13.4,1.45,.11,'#FFD43B');
  for(let z=8.55;z<18.9;z+=1.17)rect(-.72,z,2.23,.5,'#FFFFFF');
  rect(16.3,-7,10,9.6,paint.block);
  rect(-5.15,-7.87,10.8,10.65,paint.pavement);rect(-.82,2.5,2.55,.36,paint.pavement);
  rect(mallApproach.left,mallApproach.front,mallApproach.right-mallApproach.left,mallApproach.back-mallApproach.front,'#50526d');
  rect(mallForecourt.left,mallForecourt.front,mallForecourt.right-mallForecourt.left,mallForecourt.back-mallForecourt.front,'#50526d');
  rect(mallWing.left,mallWing.front,mallWing.right-mallWing.left,mallWing.back-mallWing.front,'#443974');
  rect(mallGarden.left,mallGarden.front,mallGarden.right-mallGarden.left,mallGarden.back-mallGarden.front,'#356456');
  rect(-12,22,24,mall.back-22,paint.outline);rect(-11.65,22.35,23.3,mall.back-22.7,'#6B5FD6');rect(-2.82,21.8,5.64,1,'#6B5FD6');
  rect(atrium.left,atrium.front,atrium.right-atrium.left,atrium.back-atrium.front,'#8B80E6');
  for(const shop of shops)rect(shop.x-2.54,shop.z-3.55,5.08,7.1,shop.color+'94');
  rect(-8.57,3.09,2.34,1.68,'#FFD43B');rect(7.09,4.39,1.32,1.44,'#2DD4E8');rect(-11.52,20.55,3.1,.62,'#FFFFFF');
  rect(21.8,21.9,4.7,10,paint.pavement);rect(14.2,30,19.5,10.7,paint.plaza);
  const {left,right,front,back}=courtyardBounds;
  rect(left,front,right-left,back-front,paint.plaza);
  rect(24.25,40.4,3.82,4,'#FFD43B');
  rect(24.9,front+3,2,back-front-4,'#5A5296');
  stroke([[left,front],[left,back],[right,back],[right,front]],'#FFFFFF55',Math.max(1,scale*.13));
  for(const shop of courtyard){
    roof(shop.x-2.9,shop.z-shop.span/2,5.8,shop.span,shop.color);
    rect(shop.x+shop.side*2.42,shop.z-shop.span*.4,.46,shop.span*.8,'#FFFFFF');
  }
  roof(31.18,22.21,6,7.3,'#6B5FD6');
  stroke([[14.3,30.1],[14.3,40.4],[33.5,40.4],[33.5,30.1]],'#FFFFFF55',Math.max(1,scale*.12));
  for(const [i,s] of stalls.entries()){
    const [x,z]=s.point;
    rect(x-1.78,z+.47,3.66,2.74,paint.outline);
    rect(x-1.72,z+.47,3.46,2.55,s.color);
    for(let col=0;col<7;col++)rect(x-1.70+col*.5,z+.5,.23,2.47,i?'#FF3D8B88':'#FFD43B88');
  }
  // Furniture and roof outlines correspond to visible landmarks on both pavements.
  rect(205,276,25,138,'#edce94');rect(230,276,13,138,'#338f9b');rect(204,309.25,34,3.5,'#976445');
  roof(25.46,22.05,5.62,7.5,'#5A5296');
  rect(12,22.54,10.98,12.58,'#6B5FD6');
  rect(-4.83,-7.52,10.07,9.82,'#FF3D8B');
  rect(-4.7,-5.65,9.63,.72,paint.outline);
  rect(-4.65,2.28,3.83,.38,paint.outline);rect(1.74,2.28,3.52,.38,paint.outline);
  for(const x of [-3.38,3.57])for(const z of [-2.25,.58]){
    rect(x-.68,z-.32,1.36,.64,'#FFD43B');
    rect(x-.25,z-.72,.5,.25,'#FFFFFF');rect(x-.25,z+.46,.5,.25,'#FFFFFF');
  }
  for(const z of [8.06,18.97])rect(-66,z,100,.12,'#FFFFFF66');
  for(const [x,z,r] of [[-10.5,5.85,1.25],[14.7,6.6,1.22],[5,20.11,.45],[11,20.8,.45],[-6.66,20.31,.45],[16.7,37.4,1.52],[33.2,38.7,1.34]]){
    ctx.beginPath();ctx.arc(X(x+.19),Z(z+.24),r*scale,0,Math.PI*2);ctx.fillStyle=paint.outline;ctx.fill();
    ctx.beginPath();ctx.arc(X(x),Z(z),r*scale,0,Math.PI*2);ctx.fillStyle='#38B27A';ctx.fill();ctx.lineWidth=1;ctx.strokeStyle=paint.outline;ctx.stroke();
    ctx.beginPath();ctx.arc(X(x-.16),Z(z-.11),r*scale*.7,0,Math.PI*2);ctx.fillStyle='#FFFFFF30';ctx.fill();
  }
  const e=exchangeBounds, g=gardenBounds, south=gardenDistrict;
  rect(south.left,south.front,south.right-south.left,south.back-south.front,paint.block);
  rect(g.left,g.front,g.right-g.left,g.back-g.front,'#2E9A6A');
  rect(gardenGate.x-2.31,south.front,4.62,95-south.front,'#5A5296');
  rect(25.6,77.51,9.15,5.06,'#5A5296');
  stroke(gardenWalk,'#FFFFFF88',Math.max(2,scale*1.7));
  rect(e.left,e.front,e.right-e.left,e.back-e.front,paint.plaza);
  rect(e.left,77.39,e.right-e.left,5.3,paint.pavement);
  for(const shop of exchangeShops) {
    roof(shop.x-3.55,shop.z-3.29,7.10,6.58,shop.color);
    rect(shop.x-1.2,shop.z+shop.front*3.19-.15,2.4,.3,'#FFD43B');
  }
  roof(32.11,92.55,7.21,3.64,'#FF3D8B');
  for(const [x,z] of grove){
    ctx.beginPath();ctx.arc(X(x),Z(z),.85*scale,0,Math.PI*2);ctx.fillStyle='#2E9A6A';ctx.fill();
    ctx.strokeStyle=paint.outline;ctx.lineWidth=.7;ctx.stroke();
  }
  for(const [left,front,right,back] of eastBlocks)rect(left,front,right-left,back-front,paint.pavement);
  for(const [left,front,right,back] of [...eastRoads,...lanternRoads])rect(left,front,right-left,back-front,paint.outline);
  for (const {x,z,path} of gardenMarketGates) rect(x-4.2,z-path/2,7.1,path,'#5A5296');
  rect(eastSquare.left,eastSquare.front,eastSquare.right-eastSquare.left,eastSquare.back-eastSquare.front,'#71614F');
  for(let x=36;x<82;x+=3.4){
    if(!eastCrossings.some(c=>Math.abs(c-x)<1.8))rect(x,13.4,1.45,.11,'#FFD43B');
  }
  for(const x of eastCrossings)for(let z=8.4;z<18.9;z+=1.17)rect(x-1.1,z,2.2,.45,'#FFFFFF');
  for(const [l,t,r,b] of cityBlocks)rect(l,t,r-l,b-t,paint.pavement);
  for(const [l,t,r,b] of [...commerceRoads,...driveways])rect(l,t,r-l,b-t,'#232938');
  for(const {left,top,spaces,depth=16} of carParks){
    rect(left,top,spaces*2.66,depth,'#484556');
    if(scale>1.1)label('P',left+spaces*1.33,top+depth/2,13);
  }
  for (const shop of businesses) {
    const {left,right,front,back}=shop.bounds;
    roof(left,front,right-left,back-front,shop.facade??shop.brand);
    rect(shop.at(shop.doorU,0)[0]-.79,shop.face-.15,1.58,.3,'#FFD43B');
  }
  for(const [x,z] of eastTrees){
    ctx.beginPath();ctx.arc(X(x),Z(z),1.06*scale,0,Math.PI*2);
    ctx.fillStyle='#38A477';ctx.fill();ctx.strokeStyle=paint.outline;ctx.stroke();
  }
  rect(-163,194,300,220,'#496640');
  rect(137,276,71,138,'#486f43');
  rect(151,301,42,86,'#84b456');
  rect(169,292,6,13,'#ddbe99');
  for(const n of [18,32,50,70])rect(153,305+n,38,.71,'#fffce3');
  for(const x of [155,163,172,181,189])rect(x-1,381,2,2,'#fff');
  label('Archery',172,345,13);
  for(const [l,t,r,b] of southRoads)rect(l,t,r-l,b-t,'#232938');
  rect(41,295,80,16,'#484556');
  for(const [l,t,r,b] of commerceRoads)if(b>194)rect(l,Math.max(194,t),r-l,b-Math.max(194,t),'#232938');
  rect(-141,215,24,16,'#484556');
  rect(49,332,68,62,'#469499');
  for(const x of gates)rect(x-2.6,182,5.2,39,'#c2ac92');
  const racingLine=Array.from({length:310},(_,i)=>{const p=trackAt(lapLength*i/309);return [p.x,p.z];});
  stroke(racingLine,'#f5c5a1',scale*13);stroke(racingLine,'#33343b',scale*10);
  roof(-115,222,55,8,'#b95d42');roof(-56,225,39,10,'#266769');
  roof(41,224,80,55,'#408583');
  if(scale>.94){
    label('Palm Motor Park',-68,338,14);
    label('Sunset Arena',81,241,14);
  }
  const course=lakesideBounds,path=lakesidePath;
  for(const b of courseWings)rect(b.left,b.front,b.right-b.left,b.back-b.front,'#687e57');
  stroke([[-155,183],[1,183]],'#b5a486',Math.max(1,scale*2));
  rect(-24.6,79,6.56,11.38,'#dfc6a0');
  for(const stall of marketStalls)rect(-21.5,stall.z-2.63,3.45,5.26,stall.color);
  for(const d of rangeMarks){ctx.beginPath();ctx.arc(X(-25-d),Z(80),3*scale,0,2*Math.PI);ctx.strokeStyle='#e7d396';ctx.stroke();}
  rect(course.left,course.front,course.right-course.left,course.back-course.front,'#355b42');
  rect(path.left,path.front,path.right-path.left,path.back-path.front,'#b5a486');
  for(const hole of lakesideHoles){
    const line=Array.from({length:11},(_,i)=>{
      const x=7+i*(hole.length-15)/10;
      return golfWorldPoint(hole,x,fairwayCenter(hole,x));
    });
    ctx.lineCap='round';
    stroke(line,'#689555',Math.max(1,scale*17));
    ctx.lineCap='butt';
    for(const hazard of hole.hazards){
      const [x,z]=golfWorldPoint(hole,hazard.x,hazard.z);
      ctx.beginPath();ctx.ellipse(X(x),Z(z),hazard.rx*scale,hazard.rz*scale,0,0,2*Math.PI);
      ctx.fillStyle=hazard.kind==='water'?'#4d8b9e':'#d6bd88';ctx.fill();
    }
  }
  rect(accraPark.left,accraPark.front,accraPark.right-accraPark.left,accraPark.back-accraPark.front,'#32544D');
  for(const {left,front,right,back} of [parkWalkBounds,parkWalkTurn])rect(left,front,right-left,back-front,'#b5a486');
  const commons=commonsBounds;
  rect(commons.left,commons.front,commons.right-commons.left,commons.back-commons.front,'#8d8068');
  rect(commons.right-.72,commonsGate.front,1.45,commonsGate.back-commonsGate.front,'#b5a486');
  roof(-15.1,77.3,6.9,5.45,'#44715e');
  ctx.beginPath();ctx.arc(X(-3.2),Z(80.1),Math.max(2,scale*2.13),0,Math.PI*2);ctx.fillStyle='#5697a3';ctx.fill();
  rect(51.5,112.7,23.2,27,'#528667');
  for(const [l,f,r,b] of [parkAccess.approach,parkAccess.lot])rect(l,f,r-l,b-f,'#252839');
  for(const x of parkAccess.bays)rect(x+.9,103.7,.14,3.8,'#c7b999');
  ctx.beginPath();
  pondOutline.forEach(([x,z],i)=>i?ctx.lineTo(X(x),Z(z)):ctx.moveTo(X(x),Z(z)));
  ctx.closePath();ctx.fillStyle='#42798B';ctx.fill();
  for(const path of parkPaths)stroke(path,'#A69C83',Math.max(1,scale*1.50));
  rect(gamesTerrace.left,gamesTerrace.front,gamesTerrace.right-gamesTerrace.left,gamesTerrace.back-gamesTerrace.front,'#A68161');
  for(const shop of terraceShops)rect(shop.x-2,shop.z-1.88,4,3.76,shop.color);
  rect(5.57,101.8,11.9,6.35,'#615944');
  for(const table of parkGameTables.filter(table=>table.annex))rect(table.x-.92,table.z-.60,1.84,1.2,table.color);
  for(const hole of golfHoles)rect(...hole.world,hole.width,hole.height,'#629469');
  rect(8,116,36,40,'#827A67');
  for(const {x,z,w,d} of mazeWalls)rect(x-w/2,z-d/2,w,d,'#243F33');
  if (size) return { ctx, X, Z, scale };
  if(camera) {
    label(districtRoad.toUpperCase(),11.6,14.9,Math.max(10,Math.min(14,scale*1.3)),'#FFFFFF');
    return {ctx,X,Z,scale};
  }
  label(garden.name.toUpperCase(),21.7,86.1,Math.max(9,scale*1.05),'#FFFFFF');
  label(exchange.name.toUpperCase(),(e.left+e.right)/2,81.5,Math.max(9,scale*1.05),'#FFFFFF');
  label('LAKESIDE GOLF',-77,121,Math.max(9,scale*1.07),'#FFFFFF');
  label('MARKET LANE',24.0,38.85,Math.max(9,scale*.96));
  label(courtyardName.toUpperCase(),25.8,64.2,Math.max(9,scale*.94));
  label(districtRoad.toUpperCase(),8.7,14.9,Math.max(9,scale*.96),'#FFFFFF');
  label(mallName.toUpperCase(),0,24.3,Math.max(9,scale*.96));
  label('3 LEVELS',0,30.5,Math.max(8,scale*.73),'#FFD43B');
  label('EAST JUNCTION',52.1,14.7,Math.max(9,scale*.96));
  label('AGOO SQUARE',59.2,61.2,Math.max(9,scale*.96));
  label('LANTERN ROW',68,84.8,Math.max(9,scale*.96));
  const barX = w - 16 - 5 * scale, barY = h - 14;
  ctx.strokeStyle = ctx.fillStyle = '#FFFFFF';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(barX, barY - 4);
  ctx.lineTo(barX, barY);
  ctx.lineTo(barX + 5 * scale, barY);
  ctx.lineTo(barX + 5 * scale, barY - 4);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = '800 10px Manrope, sans-serif';
  ctx.fillText('5 m', barX + 2.5 * scale, barY - 6);
  return { ctx, X, Z, scale };
}

export function drawMallMap(canvas,level,size,camera,paint=festivalMapPaint){
  const {width:w,height:h}=size??{width:canvas.clientWidth,height:canvas.clientHeight};
  if(!w||!h)return null;
  const ratio=Math.min(devicePixelRatio||1,2);
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  const ctx=canvas.getContext('2d');ctx.scale(ratio,ratio);
  const scale=Math.max(.1,Math.min((w-38)/74.5,(h-39)/49.5))*(camera?.zoom??1), plan=mallLevels[level];
  const X=x=>w/2+(x-(camera?.x??mallMapCenter.x))*scale,Z=z=>h/2+(z-(camera?.z??mallMapCenter.z))*scale;
  const shape=(x,z,endX,endZ,color,border)=>{
    ctx.fillStyle=color;ctx.fillRect(X(x),Z(z),(endX-x)*scale,(endZ-z)*scale);
    if(border){ctx.strokeStyle=border;ctx.lineWidth=1;ctx.strokeRect(X(x)+.5,Z(z)+.5,(endX-x)*scale-1,(endZ-z)*scale-1);}
  };
  const label=(word,x,z,color,fontSize)=>{
    if(size)return;
    ctx.font='800 '+Math.round(fontSize*.82)+'px Manrope, sans-serif';ctx.textAlign='center';ctx.lineJoin='round';ctx.lineWidth=Math.max(3,fontSize*.3);ctx.strokeStyle=paint.outline;ctx.strokeText(word,X(x),Z(z));ctx.fillStyle=color;ctx.fillText(word,X(x),Z(z));
  };
  ctx.fillStyle=paint.ground;ctx.fillRect(0,0,w,h);
  for(let x=-26;x<26;x++)shape(x,12,x+.02,58,'#FFFFFF10');
  for(let z=12;z<54;z++)shape(-27,z,27,z+.02,'#FFFFFF10');
  shape(mall.left,mall.front,mall.right,mall.back,paint.pavement,paint.outline);
  shape(mallWing.left,mallWing.front,mallWing.right,mallWing.back,paint.pavement,paint.outline);
  shape(mallGarden.left,mallGarden.front,mallGarden.right,mallGarden.back,level?paint.outline:'#317353','#FFFFFF66');
  label(level?'GARDEN BELOW':'GARDEN COURT',-36,51,'#FFE8A1',Math.max(10,scale));
  if(level)shape(atrium.left,atrium.front,atrium.right,atrium.back,paint.outline,'#FFFFFF55');
  else shape(-1.62,32.82,1.62,37.93,'#2E9A6A',paint.outline);
  label(level?'ATRIUM':'GARDEN',0,35.7,'#FFD43B',Math.max(9,scale*.88));
  if(level===bridge.level){
    shape(atrium.left,bridge.front,atrium.right,bridge.back,'#FFD43B',paint.outline);
    label('BRIDGE',0,(bridge.front+bridge.back)/2+.28,'#FFFFFF',Math.max(8,scale*.85));
  }
  shape(stairs.left,stairs.front,stairs.right,stairs.back,paint.outline,'#FFFFFF66');
  for(let x=stairs.left+.6;x<stairs.right-.3;x+=.47)shape(x,stairs.front+.39,x+.047,stairs.back-.39,'#FFFFFF44');
  label('STAIRS',(stairs.left+stairs.right)/2,46.01,'#FFFFFF',Math.max(8,scale*.80));
  shape(lift.left,lift.front,lift.right,lift.back,paint.outline,'#2DD4E8');
  label('LIFT',lift.x,46.81,'#FFFFFF',Math.max(8,scale*.76));
  for(const s of mallShops.filter(shop=>shop.level===level)){
    if(s.flagship){
      const {left,right,front,back}=s.bounds;
      shape(left,front,right,back,s.color,paint.outline);
      shape(left-.1,s.z-2.5,left+.1,s.z+2.5,'#FFD43B');
      if(!camera)label(s.name,s.x,s.z,'#FFFFFF',Math.max(8,scale*.85));
      continue;
    }
    if (s.gallery) {
      const {left,right,front,back}=s.bounds;
      shape(left,front,right,back,s.color,paint.outline);
      shape(s.x-galleryFit.door/2,s.face-.12,s.x+galleryFit.door/2,s.face+.12,'#FFD43B');
      if(!size)label(s.name,s.x,s.z+.45,'#FFFFFF',Math.max(8,scale*.66));
      continue;
    }
    const [a,b]=s.wing<0?[-11.87,-6.91]:[6.91,11.87];
    shape(a,s.z-3.58,b,s.z+3.58,s.color,paint.outline);
    shape(s.wing*6.93-.16,s.z-1.64,s.wing*6.93+.16,s.z+1.64,'#FFD43B');
    if(!camera)label(s.name.split(' ')[0].toUpperCase(),s.x,s.z+2.26,'#FFFFFF',Math.max(8,scale*.83));
  }
  if(level===2){
    shape(7.19,35.75,11.75,42.72,'#5A5296',paint.outline);
    label('SEATING',9.4,39.73,'#FFFFFF',Math.max(8,scale*.86));
  }
  if(!level)shape(-2.82,21.50,2.82,22.13,'#FFD43B');
  if(!camera)label(plan.mark+'  '+plan.name.toUpperCase(),0,23.30,'#FFFFFF',Math.max(11,scale*1.05));
  return {ctx,X,Z,scale};
}
