import { buildFameWall } from './wall-of-fame-world.js';
import { buildNewParkGames } from './park-new-game-world.js';
import { terraceAdBoard, terraceBoard } from './ad-board-layout.js';
import { buildTerraceShops } from './terrace-shop-world.js';
import { buildParkLink } from './park-link-world.js';
import { parkWalkBounds } from './park-link.js';
import { lakesidePath } from './lakeside-golf-rules.js';
import { parkBenchSeat, parkBenches } from './accra-park-layout.js';
import * as THREE from 'three';
import { buildParkEventSites } from './park-event-sites.js';
import { buildParkGameTables } from './park-game-tables.js';
import {
  accraPark, hedgeHeight, mazeCheckpoints, mazeFinish, mazeStart, mazeWalls, parkAccess, parkGate, parkLamps, parkPaths, parkTrees, pondBands, pondCenter, pondOutline,
} from './accra-park-layout.js';

const flat={shadow:false};
const tint=(color, roughness=.86)=>new THREE.MeshStandardMaterial({color,roughness});
export function buildAccraPark(builder, m, scene, paintedSign) {
  const {box, cylinder, ellipsoid, mesh, floor, block, line, seat}=builder;
  const {left,right,front,back}=accraPark;
  const soil=m.earth.clone();
  soil.color.set('#6b8752');
  const lawn=m.earth.clone();
  lawn.color.set('#789853');
  const walk=m.paver[3].clone();
  walk.color.set('#c8b99f');
  const castIron=tint('#263e35',.48), dark=tint('#254638'), red=tint('#a26a4f'), bronze=tint('#bc8a4a',.39);
  const stone=tint('#c2a688'), plinth=tint('#766a51');
  const greens=['#8ea482','#a0ac87','#a7b88d','#bec99b','#d3d9a6'].map(color=>tint(color));
  const flowers=['#ac6d42','#ae5c61','#c9a555','#ded49c'].map(color=>tint(color));
  const amber=new THREE.MeshStandardMaterial({color:'#fff0cb',emissive:'#ffbd65',emissiveIntensity:.8});
  const blue=new THREE.MeshStandardMaterial({color:'#aaddf0',emissive:'#5f9fc1',emissiveIntensity:.43});
  const water=new THREE.MeshStandardMaterial({color:'#316764',metalness:.14,roughness:.26,emissive:'#29484a',emissiveIntensity:.24});
  let seed=70412;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const foliage=document.createElement('canvas');
  foliage.width=foliage.height=256;
  const brush=foliage.getContext('2d');
  brush.fillStyle='#27422e';
  brush.fillRect(0,0,256,256);
  for(let i=0;i<4600;i++){
    const x=random()*256,y=random()*256,hue=83+random()*39,light=19+random()*22;
    brush.fillStyle=`hsl(${hue}, ${23+random()*26}%, ${light}%)`;
    brush.beginPath();
    brush.ellipse(x,y,1.2+random()*2.5,.7+random()*1.4,random()*Math.PI,0,Math.PI*2);
    brush.fill();
  }
  const foliageMap=new THREE.CanvasTexture(foliage);
  foliageMap.wrapS=foliageMap.wrapT=THREE.RepeatWrapping;
  foliageMap.colorSpace=THREE.SRGBColorSpace;
  foliageMap.anisotropy=4;
  for(const green of greens){green.map=foliageMap;green.userData.uvScale=.88;}
  buildParkLink(builder,m,paintedSign,greens);
  const sign=(title,subtitle,x,y,z,w,yaw=Math.PI)=>{
    const mat=paintedSign([
      {text:title,y:58,size:91,family:'"Barlow Condensed"',weight:850,color:'#fdedd1'},
      {text:subtitle,y:126,size:41,family:'"Barlow Condensed"',weight:750,color:'#efc78c'},
    ],'#254638',Math.round(w*170/.84),170);
    mat.emissive.set('#62705a');mat.emissiveIntensity=.21;
    mesh(new THREE.PlaneGeometry(w,.84),mat,x,y,z,{rotation:[0,yaw,0],shadow:false});
  };
  function path(points,width,material=walk){
    for(let i=1;i<points.length;i++){
      const [x1,z1]=points[i-1], [x2,z2]=points[i];
      box((x1+x2)/2,.033,(z1+z2)/2,width,.032,Math.hypot(x2-x1,z2-z1),material,{rotation:[0,Math.atan2(x2-x1,z2-z1),0],shadow:false});
      if(i<points.length-1)cylinder(x2,.031,z2,width/2,width/2,.033,material,flat,24);
    }
  }
  function bench(x,z,yaw){
    const point=(a,d)=>[x+a*Math.cos(yaw)+d*Math.sin(yaw),z-a*Math.sin(yaw)+d*Math.cos(yaw)];
    const part=(a,y,d,w,h,l,material)=>{
      const [px,pz]=point(a,d);
      box(px,y,pz,w,h,l,material,{rotation:[0,yaw,0],shadow:false});
    };
    for(const l of [-.15,0,.15])part(0,.45,l,1.86,.069,.135,m.laminate);
    for(const y of [.64,.80])part(0,y,-.208,1.86,.109,.049,m.laminate);
    for(const a of [-.69,.69]){
      part(a,.22,0,.12,.44,.43,castIron);
      part(a,.64,-.212,.077,.37,.063,castIron);
    }
    const turn=Math.abs(Math.sin(yaw))>.7;
    block(x,z,turn?.48:1.86,turn?1.86:.48,0,.82);
    for(const side of [-1,1]){
      const spot=parkBenchSeat([x,z,yaw],side);
      seat(spot.x,spot.y,spot.z,spot.facing,'park bench');
    }
  }
  box(43,-.24,154,132,.18,143,soil,flat);
  floor((left+right)/2,(front+back)/2,right-left,back-front,0,soil);
  box(63.1,.009,126.2,23.2,.015,27,lawn,flat);
  for(const z of [front+.35,back-.35]){
    const segments=z<front+1?[[left,parkWalkBounds.left],[parkWalkBounds.right,parkGate.x-parkGate.width/2],[parkGate.x+parkGate.width/2,parkAccess.lot[0]],[parkAccess.lot[2],right]]:[[left,22],[29,69],[75,right]];
    for(const [a,b] of segments) {
      box((a+b)/2,.35,z,b-a,.7,.28,stone);
      box((a+b)/2,.72,z,b-a,.12,.48,plinth);
      block((a+b)/2,z,b-a,.35,0,2.3,true);
    }
  }
  for(const x of [left+.35,right-.35]){
    const spans=x<parkWalkBounds.left?[[front,lakesidePath.front],[lakesidePath.back,back]]:[[front,122],[128,back]];
    for(const [start,end] of spans){
      const center=(start+end)/2,depth=end-start;
      box(x,.35,center,.28,.7,depth,stone);
      box(x,.72,center,.48,.12,depth,plinth);
      block(x,center,.35,depth,0,2.3,true);
    }
  }
  const asphalt=m.asphalt.clone();
  asphalt.color.set('#9a968c');
  for (const [l,f,r,b] of [parkAccess.approach,parkAccess.lot]) {
    floor((l+r)/2,(f+b)/2,r-l,b-f,.027,asphalt,.13);
  }
  const {bays,crossingX}=parkAccess;
  const [, , , lotBack]=parkAccess.lot;
  for(const [i,x] of bays.entries()){
    if(i===0)box(x,.035,105.42,2.85,.012,3.95,tint('#587584'),flat);
    box(x+1.17,.041,105.65,.10,.01,3.9,m.paint,flat);
    box(x,.047,107.05,1.4,.075,.22,plinth,flat);
    block(x,107.05,1.4,.22,0,.125);
  }
  for(let x=63.7;x<=79.4;x+=2.18){
    cylinder(x,.42,108.04,.07,.08,.84,castIron,flat,10);
    cylinder(x,.656,108.04,.073,.073,.10,bronze,flat,10);
    block(x,108.04,.17,.17,0,.84);
  }
  for(let z=97.86;z<105;z+=.47)box(crossingX,.045,z,1.2,.012,.22,m.paint,flat);
  box(62.06,.04,(lotBack+108.58)/2,2.05,.04,108.58-lotBack,walk,flat);
  for (const z of [89.7,93,95.8])box(71.47,.035,z,.088,.009,.9,m.paint,flat);
  for (const x of [68.91,74.02]) {
    box(x,1.18,96.56,.195,2.36,.19,castIron);
    cylinder(x,2.37,96.56,.1,.12,.14,amber,flat,12);
    block(x,96.56,.23,.23,0,2.42);
  }
  box(71.47,2.55,96.56,5.38,.90,.14,dark);
  sign('ACCRA PARK','PARKING  /  DROP-OFF',71.47,2.55,96.482,5.22);
  sign('LANTERN ROW','EXIT',71.47,2.55,96.64,5.22,0);

  // Entrance piers flank a broad path with a clear view of the maze and main lawn.
  for(const x of [22,29.6]){
    box(x,1.38,104.25,.94,2.76,.94,stone);box(x,2.82,104.25,1.12,.17,1.12,plinth);
    cylinder(x,3.02,104.25,.20,.27,.24,amber,flat);block(x,104.25,.96,.96,0,3.1,true);
  }
  box(25.8,2.79,104.25,6.6,1.03,.37,dark);
  sign('ACCRA PARK','HEDGE MAZE  /  GREAT LAWN  /  POND',25.8,2.78,104.057,6.48);
  sign('ACCRA PARK','GARDEN EXCHANGE',25.8,2.78,104.444,6.48,0);
  parkPaths.forEach((points,index)=>path(points,index===0?3.2:index===3?2.9:2.15));

  box(26,.019,136,36.95,.023,40.05,walk,flat);
  // Broad rounded crowns over darker foliage keep the wall readable from either direction.
  for(const {x,z,w,d} of mazeWalls){
    box(x,1.13,z,w*.995,2.11,d*.995,greens[Math.floor(random()*4)]);
    const long=w>d, round=long?w:d, count=Math.ceil(round/.64);
    for(let n=0;n<count;n++){
      const along=(n+.5)*round/count-round/2;
      const px=x+(long?along:(random()-.5)*.065), pz=z+(long?(random()-.5)*.065:along);
      ellipsoid(px,2.14+random()*.07,pz,long?.53:.32,.24+random()*.09,long?.32:.53,greens[2+Math.floor(random()*3)],flat);
    }
    block(x,z,w,d,0,hedgeHeight,true);
  }
  const gate=(point,title,subtitle,color,yaw)=>{
    const [x,z]=point;
    for(const dx of [-1.33,1.33]){
      box(x+dx,1.27,z,.40,2.54,.39,stone);
      box(x+dx,2.53,z,.48,.13,.49,plinth);
      block(x+dx,z,.43,.43,0,2.61,true);
      cylinder(x+dx,2.76,z,.10,.14,.26,color,flat);
    }
    box(x,2.58,z,2.46,.92,.14,dark);
    sign(title,subtitle,x,2.58,z+Math.cos(yaw)*.076,2.4,yaw);
  };
  gate([26,115.7],'HEDGE MAZE','FIND THREE WAYMARKS',amber,Math.PI);
  gate([38,156.21],'FINISH','THREE WAYMARKS TO COMPLETE',blue,Math.PI);
  const waymarkMeshes=mazeCheckpoints.map(([x,z],index)=>{
    const group=new THREE.Group();
    const add=(geometry,material,y)=>{
      const mesh=new THREE.Mesh(geometry,material);
      mesh.position.y=y;mesh.castShadow=true;group.add(mesh);return mesh;
    };
    add(new THREE.CylinderGeometry(.61,.67,.13,16),plinth,.075);
    add(new THREE.CylinderGeometry(.20,.31,.58,16),stone,.40);
    add(new THREE.BoxGeometry(.36,.40,.36),bronze,.91);
    const glow=(index===1?blue:amber).clone();
    glow.emissive.set(index===1?'#28cdee':'#ecaf43');glow.emissiveIntensity=.95;
    add(new THREE.CylinderGeometry(.12,.23,.13,12),glow,1.19);
    group.position.set(x,0,z);
    scene.add(group);
    return group;
  });
  let previousMarks, previousMask;
  function setMazeMarks(points,mask) {
    points??=mazeCheckpoints;
    if(points===previousMarks&&mask===previousMask)return;
    previousMarks=points;previousMask=mask;
    waymarkMeshes.forEach((mesh,index)=>{
      mesh.position.set(points[index][0],0,points[index][1]);
      mesh.visible=!(mask&(1<<index));
    });
  }

  for(const [i,[x,z]] of parkLamps.entries()){
    cylinder(x,1.55,z,.047,.08,3.1,castIron,flat);
    cylinder(x,3.07,z,.15,.103,.26,amber,flat,8);
    cylinder(x,3.26,z,.074,.223,.14,dark,flat,8);
    block(x,z,.15,.15,0,3.1,true);
  }
  for(const [i,[x,z,h]] of parkTrees.entries()){
    const radius=h*.051;
    block(x,z,radius*2,radius*2,0,h,true);
    cylinder(x,.012,z,radius+.32,radius+.34,.022,m.soil,flat);
    if(i%2)continue;
    for(let n=0;n<4;n++){
      const angle=n*2.39+i, rr=.6+random()*1.5;
      const cx=x+Math.sin(angle)*rr,cz=z+Math.cos(angle)*rr;
      ellipsoid(cx,.20,cz,.51,.29,.47,greens[Math.floor(random()*greens.length)],flat);
      if(i%4===0)for(let j=0;j<8;j++){
        const theta=j*2.399,radius=random()*.39;
        ellipsoid(cx+Math.sin(theta)*radius,.40+random()*.076,cz+Math.cos(theta)*radius,.047,.042,.045,flowers[i%flowers.length],flat);
      }
    }
  }
  // A formal terrace frames the pond. The accessible boardwalk crosses the water at grade.
  box(61.2,.036,138.5,12.4,.038,7.8,walk,flat);
  const [fx,fz]=[61.2,138.75];
  cylinder(fx,.19,fz,1.58,1.74,.37,stone,flat,32);
  cylinder(fx,.39,fz,1.46,1.46,.035,water,flat,32);
  cylinder(fx,.61,fz,.32,.45,.52,plinth,flat,16);
  cylinder(fx,.91,fz,.72,.21,.20,stone,flat,24);
  cylinder(fx,1.02,fz,.63,.63,.03,water,flat,24);
  block(fx,fz,2.58,2.58,0,1.1);
  const spray=new THREE.MeshStandardMaterial({color:'#b8ebe8',transparent:true,opacity:.6,roughness:.26,depthWrite:false});
  for(let i=0;i<12;i++){
    const angle=i*Math.PI/6;
    line([fx,1.11,fz],[fx+Math.sin(angle)*.38,1.24,fz+Math.cos(angle)*.38],.011,spray,flat);
    line([fx+Math.sin(angle)*.38,1.24,fz+Math.cos(angle)*.38],[fx+Math.sin(angle)*.49,1.03,fz+Math.cos(angle)*.49],.012,spray,flat);
  }

  function pondGeometry(points,scale=1){
    const [cx,cz]=pondCenter;
    const loop=points.map(([x,z])=>new THREE.Vector2((x-cx)*scale,(cz-z)*scale));
    return new THREE.ShapeGeometry(new THREE.Shape(loop));
  }
  const ripples=document.createElement('canvas');
  ripples.width=ripples.height=192;
  const rippleBrush=ripples.getContext('2d');
  const pattern=rippleBrush.createImageData(192,192);
  for(let z=0;z<192;z++)for(let x=0;x<192;x++){
    const a=x/192*Math.PI*2,b=z/192*Math.PI*2;
    const wave=Math.sin(b*4+a*2+.7*Math.sin(a*3))+Math.sin(b*9-a*3)*.34;
    const tone=.5+wave*.17, offset=(z*192+x)*4;
    pattern.data.set([79+35*tone,124+42*tone,127+48*tone,255],offset);
  }
  rippleBrush.putImageData(pattern,0,0);
  const waveTexture=new THREE.CanvasTexture(ripples);
  waveTexture.wrapS=waveTexture.wrapT=THREE.RepeatWrapping;
  waveTexture.colorSpace=THREE.SRGBColorSpace;
  const lake=water.clone();
  lake.color.set('#829e91');lake.emissive.set('#142a2a');lake.map=waveTexture;
  waveTexture.repeat.set(.29,.38);
  const bank=tint('#8c8667');
  const rotate={rotation:[-Math.PI/2,0,0],shadow:false};
  mesh(pondGeometry(pondOutline,1.04),bank,pondCenter[0],.025,pondCenter[1],rotate);
  mesh(pondGeometry(pondOutline),lake,pondCenter[0],.037,pondCenter[1],rotate);
  for(const {x,z,w,d} of pondBands){
    for(const [start,end] of [[z-d/2,162.29],[164.51,z+d/2]]){
      const a=Math.max(start,z-d/2),b=Math.min(end,z+d/2);
      if(b>a)block(x,(a+b)/2,Math.max(.08,w-.18),b-a,0,1.20);
    }
  }
  const reed=tint('#6d794f'), leaf=tint('#9a9568');
  for(const [i,[x,z]] of pondOutline.entries()){
    if(i%3!==0||Math.abs(z-163.4)<2.3||Math.abs(x-55)<1.3)continue;
    for(let k=0;k<5;k++){
      const xx=x+(random()-.5)*.6,zz=z+(random()-.5)*.50,height=.23+random()*.41;
      line([xx,0,zz],[xx+(random()-.5)*.25,height,zz+(random()-.5)*.3],.017,reed,flat);
      ellipsoid(xx,height,zz,.024,.059,.023,leaf,flat);
    }
  }
  const boardY=.103;
  floor(64,163.4,19.8,2.18,boardY,m.laminate,.12);
  for(const edge of [-1,1]){
    const z=163.4+edge*1.035;
    box(64,.67,z,19.6,.087,.079,castIron);
    box(64,.35,z,19.6,.047,.055,castIron);
    for(let x=54.4;x<74;x+=1.56)box(x,.38,z,.058,.55,.058,castIron);
    block(64,z,19.6,.07,.10,.72,true);
  }
  for(const spec of parkBenches)bench(...spec);
  // The lawn pavilion doubles as a shaded meeting point and leaves the lawn open.
  floor(69.7,123.9,6.2,4.9,.12,stone,.18);
  for(const dx of [-2.75,2.75])for(const dz of [-2,2]){
    box(69.7+dx,1.61,123.9+dz,.155,3,.155,dark);
    block(69.7+dx,123.9+dz,.18,.18,0,3.11);
  }
  for(const edge of [-1,1]){
    box(69.7,3.28,123.9+edge*1.32,6.22,.11,2.70,red,{rotation:[edge*.24,0,0]});
  }
  gate([51.7,114.7],'GREAT LAWN','GAMES & BOARDWALK',amber,Math.PI);
  buildParkGameTables(builder,m);
  const fameWall=buildFameWall(builder);
  buildNewParkGames(builder,m,paintedSign);
  buildTerraceShops(builder,m,paintedSign);
  box(terraceBoard.x+.085,terraceBoard.y,terraceBoard.z,.16,1.42,3.04,dark);
  box(terraceBoard.x+.19,1.12,terraceBoard.z,.17,2.24,.17,castIron);
  block(terraceBoard.x+.19,terraceBoard.z,.19,.19,0,2.25);
  box(terraceAdBoard.x,terraceAdBoard.y,terraceAdBoard.z+.065,3.44,1.78,.16,dark);
  block(terraceBoard.x+.085,terraceBoard.z,.16,3.04,terraceBoard.y-.71,terraceBoard.y+.71,true);
  block(terraceAdBoard.x,terraceAdBoard.z+.065,3.44,.16,terraceAdBoard.y-.89,terraceAdBoard.y+.89,true);
  for(const support of [-1.24,1.24]){
    box(terraceAdBoard.x+support,.88,terraceAdBoard.z+.16,.13,1.76,.16,castIron);
    block(terraceAdBoard.x+support,terraceAdBoard.z+.16,.16,.19,0,1.77);
  }
  buildParkEventSites(builder,m,paintedSign);

  const litPoints=[[-11.65,80],[-2,75.6],...parkLamps.filter((_,index)=>index%2===0),[26,115.4],[38,156.1],[63.2,124.8],[55.15,123],[71.1,117.5],[71.5,129.25],[11.3,104.8],[38.5,105.5],[23.2,164.1]];
  const lights=litPoints.map(([x,z])=>{
    const light=new THREE.PointLight('#ffd39b',0,13,1.85);
    light.position.set(x,3.0,z);scene.add(light);return light;
  });
  return {fameWall,setMazeMarks,setLight(strength){for(const light of lights)light.intensity=strength*31;}};
}
