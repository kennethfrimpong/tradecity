import { exchange, exchangeBounds, exchangeShops, garden, gardenBounds, gardenDistrict, gardenGate, gardenWalk, grove } from './garden-layout.js';
import { courtyard, courtyardBounds, courtyardName, districtRoad, shops, stalls } from './district.js';
import { atrium, bridge, lift, mall, mallLevels, mallShops, stairs } from './mall-layout.js';

// Both travel screens use the same local geometry and world coordinates.
export function drawDistrictMap(canvas, size, camera) {
  const { width: w, height: h } = size ?? { width: canvas.clientWidth, height: canvas.clientHeight };
  if (!w || !h) return null;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  const scale = Math.min(w / (size ? 98 : 78), h / (size ? 127 : 118)) * (camera?.zoom??1);
  const ox = w * .5 - (camera?.x??14) * scale, oy = h * .5 - (camera?.z??45.5) * scale;
  const X = x => ox + x * scale, Z = z => oy + z * scale;
  function rect(x,z,ww,hh,color){ctx.fillStyle=color;ctx.fillRect(X(x),Z(z),ww*scale,hh*scale);}
  function label(s,x,z,size,color='#e6e9d1'){ctx.fillStyle=color;ctx.textAlign='center';ctx.font='700 '+size+'px "Barlow Condensed", sans-serif';ctx.fillText(s,X(x),Z(z));}
  function stroke(points,color,width){
    ctx.beginPath();
    points.forEach(([x,z],i)=>i?ctx.lineTo(X(x),Z(z)):ctx.moveTo(X(x),Z(z)));
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  function roof(x,z,ww,hh,color){
    rect(x+.36,z+.48,ww,hh,'#0a1d18a0');
    rect(x,z,ww,hh,'#2a4037');
    rect(x+.22,z+.23,ww-.44,hh-.46,color);
    rect(x+.22,z+.25,(ww-.44)*.49,hh-.5,'#c2c3a418');
    for(let row=.66;row<hh-.42;row+=.46)rect(x+.31,z+row,ww-.61,.025,'#223b354f');
    stroke([[x+.25,z+hh-.26],[x+ww*.50,z+.25],[x+ww-.25,z+hh-.26]],'#182f2a55',Math.max(.55,scale*.075));
  }
  ctx.fillStyle='#172b2a';ctx.fillRect(0,0,w,h);
  for(let x=-42;x<67;x+=2.5)rect(x,-18,.025,132,'#24403c');
  for(let z=-17;z<115;z+=2.5)rect(-42,z,109,.025,'#24403c');
  rect(-40,3,80,19.2,'#3b5249');rect(-38,8.1,76,10.85,'#587065');
  for(const [x,z,ww,hh] of [[-15.8,3.1,31.8,4.7],[-15.7,19.1,31.8,2.63]]){
    for(let row=z;row<z+hh;row+=.53){
      rect(x,row,ww,.03,'#9bb99b54');
      const stagger=Math.round((row-z)/.53)%2*.37;
      for(let col=x+stagger;col<x+ww;col+=.8)rect(col,row,.023,.53,'#7d99827a');
    }
  }
  for(let x=-38;x<38;x+=3.4)rect(x,13.4,1.45,.11,'#9ca28a');
  for(let z=8.55;z<18.9;z+=1.17)rect(-.72,z,2.23,.5,'#b8b39a');
  rect(-26,-7.9,20.6,10.5,'#33443b');rect(5.88,-7,20,9.6,'#33443b');
  rect(-5.15,-7.87,10.8,10.65,'#6b8272');rect(-.82,2.5,2.55,.36,'#3b5249');
  rect(-12,22,24,mall.back-22,'#202f2c');rect(-11.65,22.35,23.3,mall.back-22.7,'#536d60');rect(-2.82,21.8,5.64,1,'#536d60');
  rect(atrium.left,atrium.front,atrium.right-atrium.left,atrium.back-atrium.front,'#738b7c');
  for(const shop of shops)rect(shop.x-2.54,shop.z-3.55,5.08,7.1,shop.color+'94');
  rect(-8.57,3.09,2.34,1.68,'#daae4d');rect(7.09,4.39,1.32,1.44,'#83a2a1');rect(-11.52,20.55,3.1,.62,'#9a9f7a');
  rect(21.8,21.9,4.7,10,'#445c4d');rect(14.2,30,19.5,10.7,'#4c6757');
  const {left,right,front,back}=courtyardBounds;
  rect(left,front,right-left,back-front,'#526c5c');
  rect(24.25,40.4,3.82,4,'#9b9a78');
  rect(24.9,front+3,2,back-front-4,'#697f67');
  stroke([[left,front],[left,back],[right,back],[right,front]],'#9eaa8580',Math.max(1,scale*.13));
  for(const shop of courtyard){
    roof(shop.x-2.9,shop.z-shop.span/2,5.8,shop.span,shop.color);
    rect(shop.x+shop.side*2.42,shop.z-shop.span*.4,.46,shop.span*.8,'#b9ab88');
  }
  roof(26.5,22,7.1,7.5,'#5b7162');
  stroke([[14.3,30.1],[14.3,40.4],[33.5,40.4],[33.5,30.1]],'#9eaa856c',Math.max(1,scale*.12));
  for(const [i,s] of stalls.entries()){
    const x=s.point[0];
    rect(x-1.78,34.35,3.66,2.74,'#213a2e');
    rect(x-1.72,34.35,3.46,2.55,s.color);
    for(let col=0;col<7;col++)rect(x-1.70+col*.5,34.38,.23,2.47,i?'#bc9eb270':'#e4c38e70');
  }
  // Furniture and roof outlines correspond to visible landmarks on both pavements.
  for (const x of [-17,17]) {
    roof(x-4.8,22,9.6,7.5,x<0?'#647663':'#677f6b');
  }
  for (const x of [-21,-13,12.5,20]) {
    roof(x-3.15,-6.55,6.3,8.95,x<0?'#6d7b60':'#647663');
  }
  rect(-4.83,-7.52,10.07,9.82,'#759286');
  rect(-4.7,-5.65,9.63,.72,'#465c55');
  rect(-4.65,2.28,3.83,.38,'#2b3d36');rect(1.74,2.28,3.52,.38,'#2b3d36');
  for(const x of [-3.38,3.57])for(const z of [-2.25,.58]){
    rect(x-.68,z-.32,1.36,.64,'#535f4b');
    rect(x-.25,z-.72,.5,.25,'#8b9374');rect(x-.25,z+.46,.5,.25,'#8b9374');
  }
  for(const z of [8.06,18.97])rect(-38,z,76,.12,'#a5a78c');
  for(const [x,z,r] of [[-10.5,5.85,1.25],[14.7,6.6,1.22],[-17,1.8,1.3],[5,20.11,.45],[11,20.8,.45],[-6.66,20.31,.45],[16.7,37.4,1.52],[33.2,38.7,1.34]]){
    ctx.beginPath();ctx.arc(X(x+.19),Z(z+.24),r*scale,0,Math.PI*2);ctx.fillStyle='#0e1c18ad';ctx.fill();
    ctx.beginPath();ctx.arc(X(x),Z(z),r*scale,0,Math.PI*2);ctx.fillStyle='#517457';ctx.fill();ctx.lineWidth=1;ctx.strokeStyle='#81a48a';ctx.stroke();
    ctx.beginPath();ctx.arc(X(x-.16),Z(z-.11),r*scale*.7,0,Math.PI*2);ctx.fillStyle='#68946a87';ctx.fill();
  }
  const e=exchangeBounds, g=gardenBounds, south=gardenDistrict;
  rect(south.left,south.front,south.right-south.left,south.back-south.front,'#435a4b');
  rect(g.left,g.front,g.right-g.left,g.back-g.front,'#48694c');
  rect(gardenGate.x-2.31,south.front,4.62,95-south.front,'#7c8770');
  rect(25.6,77.51,9.15,5.06,'#7c8770');
  stroke(gardenWalk,'#9d9c7d',Math.max(2,scale*1.7));
  rect(e.left,e.front,e.right-e.left,e.back-e.front,'#789180');
  rect(e.left,77.39,e.right-e.left,5.3,'#708875');
  for(const shop of exchangeShops) {
    roof(shop.x-3.55,shop.z-3.29,7.10,6.58,shop.color);
    rect(shop.x-1.2,shop.z+shop.front*3.19-.15,2.4,.3,'#e2c390');
  }
  roof(32.11,92.55,7.21,3.64,'#987d58');
  for(const [x,z] of grove){
    ctx.beginPath();ctx.arc(X(x),Z(z),.85*scale,0,Math.PI*2);ctx.fillStyle='#334f38';ctx.fill();
    ctx.strokeStyle='#86a079';ctx.lineWidth=.7;ctx.stroke();
  }
  if (size) return { ctx, X, Z, scale };
  if(camera) {
    label(districtRoad.toUpperCase(),11.6,14.9,Math.max(10,Math.min(14,scale*1.3)),'#eef0d8');
    return {ctx,X,Z,scale};
  }
  label(garden.name.toUpperCase(),21.7,86.1,Math.max(9,scale*1.05),'#ede5bc');
  label(exchange.name.toUpperCase(),(e.left+e.right)/2,81.5,Math.max(9,scale*1.05),'#ede5bc');
  label('MARKET LANE',24.0,38.85,Math.max(9,scale*.96));
  label(courtyardName.toUpperCase(),25.8,64.2,Math.max(9,scale*.94));
  label(districtRoad.toUpperCase(),8.7,14.9,Math.max(9,scale*.96),'#eef0d8');
  label('OSU ARCADE',0,24.3,Math.max(9,scale*.96));
  label('3 LEVELS',0,30.5,Math.max(8,scale*.73),'#e2c899');
  const barX = w - 16 - 5 * scale, barY = h - 14;
  ctx.strokeStyle = ctx.fillStyle = '#a9bb9d';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(barX, barY - 4);
  ctx.lineTo(barX, barY);
  ctx.lineTo(barX + 5 * scale, barY);
  ctx.lineTo(barX + 5 * scale, barY - 4);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = '700 11px "Barlow Condensed", sans-serif';
  ctx.fillText('5 m', barX + 2.5 * scale, barY - 6);
  return { ctx, X, Z, scale };
}

export function drawMallMap(canvas,level,size,camera){
  const {width:w,height:h}=size??{width:canvas.clientWidth,height:canvas.clientHeight};
  if(!w||!h)return null;
  const ratio=Math.min(devicePixelRatio||1,2);
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  const ctx=canvas.getContext('2d');ctx.scale(ratio,ratio);
  const scale=Math.max(.1,Math.min((w-38)/24.9,(h-39)/27.3))*(camera?.zoom??1), plan=mallLevels[level];
  const X=x=>w/2+(x-(camera?.x??0))*scale,Z=z=>h/2+(z-(camera?.z??35.3))*scale;
  const shape=(x,z,endX,endZ,color,border)=>{
    ctx.fillStyle=color;ctx.fillRect(X(x),Z(z),(endX-x)*scale,(endZ-z)*scale);
    if(border){ctx.strokeStyle=border;ctx.lineWidth=1;ctx.strokeRect(X(x)+.5,Z(z)+.5,(endX-x)*scale-1,(endZ-z)*scale-1);}
  };
  const label=(word,x,z,color,fontSize)=>{
    if(size)return;
    ctx.font='700 '+fontSize+'px "Barlow Condensed", sans-serif';ctx.textAlign='center';ctx.fillStyle=color;ctx.fillText(word,X(x),Z(z));
  };
  ctx.fillStyle='#152825';ctx.fillRect(0,0,w,h);
  for(let x=-26;x<26;x++)shape(x,12,x+.02,58,'#829d8022');
  for(let z=12;z<54;z++)shape(-27,z,27,z+.02,'#829d8022');
  shape(mall.left,mall.front,mall.right,mall.back,'#4d6458','#baa676');
  if(level)shape(atrium.left,atrium.front,atrium.right,atrium.back,'#172e31','#a59e78');
  else shape(-1.62,32.82,1.62,37.93,'#354e35','#738867');
  label(level?'ATRIUM':'GARDEN',0,35.7,'#ddc994',Math.max(9,scale*.88));
  if(level===bridge.level){
    shape(atrium.left,bridge.front,atrium.right,bridge.back,'#8c6d53','#c8b37d');
    label('BRIDGE',0,(bridge.front+bridge.back)/2+.28,'#fff0ca',Math.max(8,scale*.85));
  }
  shape(stairs.left,stairs.front,stairs.right,stairs.back,'#403932','#bcaa7d');
  for(let x=stairs.left+.6;x<stairs.right-.3;x+=.47)shape(x,stairs.front+.39,x+.047,stairs.back-.39,'#b1a27777');
  label('STAIRS',(stairs.left+stairs.right)/2,46.01,'#ffedc4',Math.max(8,scale*.80));
  shape(lift.left,lift.front,lift.right,lift.back,'#263b33','#cbb98a');
  label('LIFT',lift.x,46.81,'#ffedc4',Math.max(8,scale*.76));
  for(const s of mallShops.filter(shop=>shop.level===level)){
    const [a,b]=s.wing<0?[-11.87,-6.91]:[6.91,11.87];
    shape(a,s.z-3.58,b,s.z+3.58,s.color,'#c0ad80');
    shape(s.wing*6.93-.16,s.z-1.64,s.wing*6.93+.16,s.z+1.64,'#e4c58a');
    if(!camera)label(s.name.split(' ')[0].toUpperCase(),s.x,s.z+2.26,'#fff1d5',Math.max(8,scale*.83));
  }
  if(level===2){
    shape(7.19,35.75,11.75,42.72,'#6b6c55','#ad9f79');
    label('SEATING',9.4,39.73,'#fff0ca',Math.max(8,scale*.86));
  }
  if(!level)shape(-2.82,21.50,2.82,22.13,'#d2ae77');
  if(!camera)label(plan.mark+'  '+plan.name.toUpperCase(),0,23.30,'#fff0d4',Math.max(11,scale*1.05));
  return {ctx,X,Z,scale};
}
