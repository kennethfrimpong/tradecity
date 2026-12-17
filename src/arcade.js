import {openingFrontage} from './opening-frontage.js';
import {mallLighting} from './mall-lighting.js';
import { parkWalkBounds } from './park-link.js';
import * as THREE from 'three';
import { displayPhoto } from './district.js';
import { haven, arcadeShopfrontX, arcadeShops, atrium, bridge, lift, mall, mallLevels, mallName, stairs } from './mall-layout.js';
import { streetFixtures } from './street-fixtures.js';
import { zebra, stopLineOffset } from './street-crossing.js';
import { buildMallLift } from './mall-lift.js';
import { mallConnector } from './mall-wing-layout.js';
import { buildMallWing } from './mall-wing.js';
import { makeMallInteriors } from './mall-interiors.js';
import { accraBrands, nkutoHaven, sipsAndMunchies } from './accra-brand-catalog.js';
import { brandImage, catalogImage } from './accra-brand-media.js';

const flat={shadow:false};
const finish=color=>new THREE.MeshStandardMaterial({color,roughness:.72});

const floorBoards=[
  ['G   GROUND FLOOR','SIPS (OPENING SOON)  /  NKUTO HAVEN  /  BOOKS  /  TECH'],
  ['1   FIRST FLOOR','FASHION  /  TEXTILES  /  LIVING  /  SPORT'],
  ['2   FOOD COURT','GRILLS  /  PIZZA  /  COFFEE  /  GROCERIES'],
];

export function buildArcade(b,m,scene,paintedSign) {
  const lights=mallLighting(b,scene);
  const {box,wall,block,cylinder,ellipsoid,mesh,line,floor}=b;
  const bronze=finish(0xb19460), teal=finish(0x263e3b), ivory=finish(0xece4d2);
  const strips=mallLevels.map(level=>finish(level.shade));
  const loader=new THREE.TextureLoader();
  const photoTextures=new Map();
  const glass=m.glass.clone();
  glass.opacity=.28;
  const lightBar=new THREE.MeshStandardMaterial({color:0xffedcc,emissive:0xffc680,emissiveIntensity:.52});

  function plaque(lines,x,y,z,w,h,bg,rotation=0,family='"Barlow Condensed", sans-serif'){
    const c=new THREE.Color(bg),light=.2126*c.r+.7152*c.g+.0722*c.b>.42;
    const items=(typeof lines==='string'?[lines]:lines).map((text,i,all)=>({
      text,y:all.length===1?91:i===0?56:134,size:all.length===1?110:i===0?91:39,
      color:light?(i?'#3A3466':'#14112B'):(i?'#FFE89A':'#FFFFFF'),weight:i?700:850,family:i?'Manrope, sans-serif':family,
    }));
    const mat=paintedSign(items,bg,Math.round(180*w/h),180);
    lights.sign(mat);
    mesh(new THREE.PlaneGeometry(w,h),mat,x,y,z,{rotation:[0,rotation,0],shadow:false});
  }

  function wayfinding(lines,x,y,z,w,h,rotation=0){
    const mat=paintedSign.wayfinding(lines,Math.round(200*w/h),200);
    lights.sign(mat);
    mesh(new THREE.PlaneGeometry(w,h),mat,x,y,z,{rotation:[0,rotation,0],shadow:false});
  }

  function photo(url,x,y,z,w,h,rotation=0,masked=false) {
    if(!url)return;
    if(!photoTextures.has(url)){
      const texture=loader.load(url);
      texture.colorSpace=THREE.SRGBColorSpace;
      texture.anisotropy=4;
      photoTextures.set(url,texture);
    }
    const map=photoTextures.get(url);
    const material=new THREE.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.28,roughness:.72,alphaTest:masked ? .3 : 0});
    mesh(new THREE.PlaneGeometry(w,h),material,x,y,z,{rotation:[0,rotation,0],shadow:false});
  }

  function rail(x0,z0,x1,z1,y) {
    const span=Math.hypot(x1-x0,z1-z0);
    const x=(x0+x1)/2,z=(z0+z1)/2,across=Math.abs(x1-x0)>.01;
    box(x,y+.54,z,across?span:.056,.94,across?.056:span,glass,flat);
    block(x,z,across?span:.11,across?.11:span,y,y+1.10);
    line([x0,y+1.07,z0],[x1,y+1.07,z1],.029,bronze,flat);
    const count=Math.ceil(span/1.36);
    for(let i=0;i<=count;i++)box(THREE.MathUtils.lerp(x0,x1,i/count),y+.51,THREE.MathUtils.lerp(z0,z1,i/count),.048,1.02,.048,teal,flat);
  }

  function stairsFor(y) {
    const duration=4.12/2, steps=12;
    const flight=(x0,x1,z,base)=>{
      const run=(x1-x0)/steps, rise=duration/steps;
      b.slope(x0,base,x1,base+duration,z,stairs.width);
      for(let i=0;i<steps;i++){
        const x=x0+(i+.5)*run, n=base+rise*(i+.5);
        box(x,n-.105,z,Math.abs(run)+.012,.210,stairs.width,m.insideTile,flat);
        box(x-run*.44,n+.002,z,.036,.012,stairs.width-.04,bronze,flat);
        box(x-run*.53,n-.032,z,.013,.025,stairs.width-.16,lightBar,flat);
        for(const edge of [-1,1]){
          const side=z+edge*stairs.width/2;
          block(x,side,Math.abs(run)+.039,.092,n-.18,n+1.04);
          if(i%3===0)box(x,n+.50,side,.045,.96,.045,teal,flat);
        }
      }
      for(const edge of [-1,1]){
        const side=z+edge*stairs.width/2;
        line([x0,base+1.08,side],[x1,base+duration+1.08,side],.026,bronze,flat);
        line([x0,base+1.05,side],[x1,base+duration+1.05,side],.010,lightBar,flat);
        line([x0,base+.58,side],[x1,base+duration+.58,side],.021,teal,flat);
      }
    };
    const middle=y+duration;
    floor((stairs.left+stairs.turn)/2,(stairs.front+stairs.back)/2,stairs.turn-stairs.left,stairs.back-stairs.front,middle,m.insideTile,.215);
    flight(stairs.right,stairs.turn,stairs.downLane,y);
    flight(stairs.turn,stairs.right,stairs.upLane,middle);
    rail(stairs.left,stairs.front,stairs.left,stairs.back,middle);
    rail(stairs.left,stairs.front,stairs.turn,stairs.front,middle);
    rail(stairs.left,stairs.back,stairs.turn,stairs.back,middle);
  }

  function deck(level) {
    const y=level.y;
    const edgesX=[mall.left,stairs.left,atrium.left,stairs.right,atrium.right,lift.left,lift.right,mall.right].sort((a,b)=>a-b);
    const edgesZ=[mall.front,atrium.front,bridge.front,bridge.back,atrium.back,stairs.front,lift.front,lift.back,stairs.back,mall.back].sort((a,b)=>a-b);
    for(let i=1;i<edgesX.length;i++)for(let j=1;j<edgesZ.length;j++){
      const x=(edgesX[i-1]+edgesX[i])/2,z=(edgesZ[j-1]+edgesZ[j])/2;
      const hole=(r)=>x>r.left&&x<r.right&&z>r.front&&z<r.back;
      const onBridge=level.number===bridge.level&&hole(atrium)&&z>bridge.front&&z<bridge.back;
      if(hole(lift)||level.number&&(hole(stairs)||hole(atrium)&&!onBridge))continue;
      floor(x,z,edgesX[i]-edgesX[i-1],edgesZ[j]-edgesZ[j-1],y+.004,onBridge?m.laminate:m.insideTile);
    }
    if(level.number){
      for(const x of [atrium.left,atrium.right]){
        if(level.number===bridge.level){
          rail(x,atrium.front,x,bridge.front,y);
          rail(x,bridge.back,x,atrium.back,y);
        }else rail(x,atrium.front,x,atrium.back,y);
      }
      if(level.number===bridge.level){
        for(const z of [bridge.front,bridge.back]){
          rail(atrium.left,z,atrium.right,z,y);
          box(0,y-.166,z,atrium.right-atrium.left,.28,.11,bronze,flat);
          box(0,y-.307,z,atrium.right-atrium.left-.14,.023,.034,lightBar,flat);
        }
      }
      rail(atrium.left,atrium.front,atrium.right,atrium.front,y);
      rail(atrium.left,atrium.back,atrium.right,atrium.back,y);
      rail(stairs.left,stairs.front,stairs.left,stairs.back,y);
      rail(stairs.left,stairs.front,stairs.right,stairs.front,y);
      rail(stairs.left,stairs.back,stairs.right,stairs.back,y);
      rail(stairs.right,stairs.downLane+1.05,stairs.right,stairs.upLane-1.05,y);
      if(level.number===2)rail(stairs.right,stairs.front,stairs.right,stairs.downLane+1.03,y);
    }
    if(level.number<2)stairsFor(y);
    for(const side of [-1,1]){
      const x=side*5.05;
      box(x,y+.012,35.2,.058,.014,14.98,strips[level.number],flat);
      box(x+side*.18,y+.013,35.2,.021,.011,14.98,bronze,flat);
    }
    const stairSign=level.number<2?'STAIRS  /  UP TO '+(level.number+1):'STAIRS  /  DOWN TO 1';
    box(1.08,y+2.55,44.11,.11,.54,2.11,teal);
    wayfinding(stairSign,1.14,y+2.55,44.11,2.03,.47,Math.PI/2);
    wayfinding(floorBoards[level.number],0,y+3.05,24.56,5.80,.96,Math.PI);
    wayfinding(floorBoards[level.number],0,y+3.05,24.71,5.80,.96,0);
    box(0,y+3.05,24.64,5.84,.98,.11,teal);
    for(const x of [-2.26,2.26])line([x,y+3.51,24.64],[x,y+4.0,24.64],.011,teal,flat);
    box(2.53,y+2.77,42.35,4.82,.43,.112,teal);
    wayfinding('←   STAIRS             LIFT   →',2.53,y+2.77,42.284,4.69,.36,Math.PI);
    wayfinding([level.mark,level.name],-7.05,y+2.29,48.443,2.34,1.44,Math.PI);
  }

  for(const level of mallLevels)deck(level);

  // Three storeys read from the street. Keep the original crossing and entrance.
  // The upper facade spans the new ground-floor flagship.
  wall(mall.right,8.18,(mall.front+mall.back)/2,.29,8.56,mall.back-mall.front,ivory);
  for(const [start,end] of [[mall.front,haven.front],[haven.back,mall.back]])
    wall(mall.right,1.95,(start+end)/2,.29,3.90,end-start,ivory);
  const bay=(haven.right+mall.right)/2;
  floor(bay,haven.z,haven.right-mall.right,12.6,.007,m.insideTile,.15);
  box(bay,3.91,haven.z,haven.right-mall.right+.16,.25,12.98,teal);
  box(bay,3.76,haven.z,haven.right-mall.right+.16,.045,12.98,bronze,flat);
  wall(mall.left,6.23,(mall.front+mallConnector.front)/2,.29,12.46,mallConnector.front-mall.front,ivory);
  for(const {y} of mallLevels) {
    box(mall.left,y+3.69,(mallConnector.front+mallConnector.back)/2,.36,.53,mallConnector.back-mallConnector.front,teal);
    wayfinding('←  GARDEN COURT',mall.left+.19,y+3.69,45.78,4.68,.43,Math.PI/2);
  }
  buildMallWing(b,m,plaque);
  for(const [lo,hi] of [[mall.left-.13,parkWalkBounds.left],[parkWalkBounds.right,mall.right+.13]]) {
    wall((lo+hi)/2,6.23,mall.back,hi-lo,12.46,.24,m.chalk);
  }
  const passageWidth=parkWalkBounds.right-parkWalkBounds.left;
  wall((parkWalkBounds.left+parkWalkBounds.right)/2,7.83,mall.back,passageWidth,9.26,.24,m.chalk);
  for(const level of mallLevels){
    const y=level.y;
    box(0,y+.14,22,24.26,.34,.31,strips[level.number],flat);
    for(const sign of [-1,1]) {
      const x=sign*7.37;
      box(x,y+1.91,22,9.16,3.05,.061,glass,flat);
      block(x,22,9.16,.15,y,y+3.45,true);
      for(let post=0;post<6;post++){
        const px=sign*(2.89+post*1.81);
        box(px,y+1.90,21.95,.051,3.04,.11,bronze,flat);
      }
      box(x,y+3.43,21.95,9.23,.088,.13,teal,flat);
    }
    if(y>0){
      box(0,y+1.92,22,5.65,3.03,.061,glass,flat);
      block(0,22,5.65,.145,y,y+3.43,true);
      box(0,y+1.91,21.90,.056,3.1,.1,bronze,flat);
    }
    box(0,y+3.65,22.015,24.21,.43,.34,teal);
    box(0,y+3.91,21.83,24.21,.06,.31,bronze,flat);
  }
  for(const x of [-11.79,-2.85,2.85,11.79]){
    box(x,6.34,21.83,.21,12.7,.58,teal);
    for(const dx of [-.123,.123])box(x+dx,6.34,21.47,.032,12.7,.061,bronze,flat);
  }
  box(0,3.27,21.22,24.3,.15,1.92,teal);
  box(0,3.26,20.27,24.3,.115,.072,bronze);
  for(let i=-20;i<=20;i++)box(i*.57,3.171,21.22,.022,.093,1.82,m.oak,flat);
  // A fluted screen shades the glass, folding out from the central portal.
  const brass=new THREE.MeshStandardMaterial({color:0xd3a965,metalness:.33,roughness:.3});
  const stone=finish(0xdbcdb6);
  const pearl=new THREE.MeshStandardMaterial({color:0xfff3de,emissive:0xffd69c,emissiveIntensity:1.24});
  for(const s of [-1,1]){
    for(const edge of [2.92,11.65]){
      for(let i=0;i<8;i++)box(s*edge,3.93+i*1.13,21.35,.73,1.116,1.01,stone,flat);
      for(const off of [-.31,.31])box(s*edge+off,7.89,20.83,.036,9.02,.04,brass,flat);
      box(s*edge,7.89,20.832,.072,8.76,.05,lightBar,flat);
    }
    for(let i=0;i<23;i++){
      const t=i/22,x=s*(3.47+7.63*t),wave=Math.sin(Math.PI*t);
      const y=8.0+.62*Math.sin(Math.PI*2*t);
      const h=8.91-3.8*wave,depth=.26+.83*wave;
      box(x,y,21.81-depth/2,.106,h,depth,brass,flat);
      box(x,y,21.79-depth,.11,h,.035,lights.fin,flat);
      box(x,y-h/2+.25,21.766-depth,.085,.43,.02,lightBar,flat);
    }
    for(const y of [3.57,12.35])box(s*7.29,y,21.33,8.75,.39,.85,stone,flat);
    for(const y of [.18,2.98])box(s*2.89,y,21.72,.37,.24,.67,brass,flat);
  }
  box(0,12.64,21.44,24.25,.25,1.51,stone,flat);
  box(0,12.47,20.76,24.25,.08,.11,lightBar,flat);
  box(0,3.20,20.25,24.26,.048,.06,pearl,flat);
  for(let i=-8;i<=8;i++)cylinder(i*1.34,3.112,20.65,.093,.093,.028,pearl,flat,12);
  // Sign is proud of the deepest fins. Leave the centre of the glazing clear.
  box(0,5.61,20.53,10.15,1.63,.41,brass,flat);
  box(0,5.61,20.27,10.01,1.51,.13,teal,flat);
  const lettering=paintedSign([
    {text:'M A N G O   J U N C T I O N',y:100,size:109,family:'Georgia, serif',weight:500,color:'#fff1cc'},
    {text:'M   A   L   L',y:191,size:50,family:'Manrope, sans-serif',weight:600,color:'#efc987'}
  ],'#142f2d',1650,244);
  lights.sign(lettering);
  mesh(new THREE.PlaneGeometry(9.99,1.488),lettering,0,5.61,20.19,{rotation:[0,Math.PI,0],shadow:false});
  for (const [x, brand, note] of [[-5.8,sipsAndMunchies,'COMING SOON  ·  GROUND FLOOR'],[5.8,nkutoHaven,'SHEA SKINCARE  ·  GROUND FLOOR']]) {
    const frame=finish(brand.accent);
    box(x,2.47,21.82,4.86,.96,.17,frame,flat);
    plaque([brand.name,note],x,2.47,21.724,4.70,.81,brand.color,Math.PI,'Fraunces,serif');
    box(x,2.95,21.715,4.75,.025,.10,lightBar,flat);
  }
  // Seating hugs the display windows to keep the approach from the crossing clear.
  const frontageStone=finish(0x8c7960);
  const frontageInlay=[finish(0xb38850),finish(0x3e6359),finish(0xd1ac71)];
  for(const [x,brand] of [[-5.8,sipsAndMunchies],[5.8,nkutoHaven]]){
    const tint=finish(brand.color);
    box(x,.022,20.68,4.46,.018,.97,frontageStone,flat);
    for(let i=0;i<18;i++){
      const u=x-2.04+i*.24;
      for(const side of [-1,1])box(u,.036,20.68+side*.42,.215,.009,.059,frontageInlay[i%3],flat);
    }
    box(x,.46,21.24,1.67,.073,.40,m.oak,flat);
    for(const d of [-.61,.61]){
      box(x+d,.217,21.24,.108,.43,.32,tint,flat);
      b.seat(x+d*.61,.066,21.22,0,'mall bench');
    }
    box(x,.642,21.417,1.68,.201,.045,tint,flat);
    block(x,21.24,1.70,.44,0,.70);
    for(const side of [-1,1]){
      const u=x+side*1.58;
      cylinder(u,.21,21.27,.247,.207,.42,tint,flat,20);
      cylinder(u,.423,21.27,.228,.228,.02,m.soil,flat,20);
      for(let leaf=0;leaf<8;leaf++){
        const a=leaf*Math.PI/4;
        ellipsoid(u+.145*Math.cos(a),.545+(leaf%3)*.05,21.27+.135*Math.sin(a),.093,.135,.124,m.leaf[leaf%m.leaf.length]);
      }
      block(u,21.27,.47,.47,0,.63);
    }
  }
  box(0,12.47,22,24.39,.39,.31,teal);
  floor(0,24.23,24.2,4.72,12.72,ivory);
  floor(0,47.07,24.2,3.2,12.72,ivory);
  for(const side of [-1,1])floor(side*8.3,35.30,7.62,19.2,12.72,ivory);
  const skyGlass=new THREE.MeshStandardMaterial({color:0xb2d5d7,opacity:.17,transparent:true,depthWrite:false,side:THREE.DoubleSide});
  box(0,12.75,35.35,9.1,.028,19.12,skyGlass,flat);
  for(let z=25.96;z<=44.94;z+=1.72){
    box(0,12.72,z,9.47,.093,.070,teal);
    box(0,12.63,z,9.42,.028,.030,bronze,flat);
  }
  for(const x of [-4.47,-2.25,0,2.25,4.47])box(x,12.73,35.41,.051,.080,19.18,teal);
  for(const [x,z] of [[-4.8,25.8],[4.8,25.8],[-4.77,42.5],[4.82,42.5]]){
    wall(x,6.29,z,.31,12.58,.31,ivory);
    for(const level of mallLevels)box(x,level.y+.20,z,.42,.38,.42,bronze,flat);
  }
  for(const level of mallLevels)for(const x of [-5.23,5.23])for(let z=28.1;z<43;z+=3.5){
    box(x,level.y+3.75,z,.048,.030,2.42,lightBar,flat);
  }

  // The pendant and terrazzo rosette share the same axis in the open light well.
  // Keep the bridge, stairs and ground level completely walkable.
  const axis=30.36;
  const hoop=(radius,y,tube,mat)=>mesh(new THREE.TorusGeometry(radius,tube,6,64),mat,0,y,axis,
    {rotation:[Math.PI/2,0,0],shadow:false});
  for(const [radius,y,n] of [[2.17,8.92,30],[1.55,7.49,21],[.99,6.15,14],[.49,5.02,8]]){
    hoop(radius,y,.051,brass);
    hoop(radius,y-.052,.027,pearl);
    for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n,x=radius*Math.sin(a),z=axis+radius*Math.cos(a);
      if(i%3===0)line([x,y,z],[x,12.68,z],.008,bronze,flat);
      const length=.27+.48*(.5+.5*Math.cos(a*3+y));
      cylinder(x,y-length/2,z,.018,.029,length,brass,flat,8);
      ellipsoid(x,y-length,z,.069,.17,.069,pearl,flat);
      lights.glow(x,y-length,z,.77,.99,0,a);
    }
  }
  const jade=new THREE.MeshStandardMaterial({color:0x183f39,roughness:.24});
  for(const [i,[r,mat]] of [[2.37,brass],[2.30,jade],[2.14,brass],[2.10,ivory],[.51,brass],[.42,jade]].entries()){
    mesh(new THREE.CircleGeometry(r,80),mat,0,.014+i*.0018,axis,{rotation:[-Math.PI/2,0,0],shadow:false});
  }
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12,r=i%2?1.35:1.88;
    const diamond=new THREE.Shape();
    diamond.moveTo(0,.5);diamond.lineTo(.124,.89);diamond.lineTo(0,r);diamond.lineTo(-.124,.89);diamond.closePath();
    mesh(new THREE.ShapeGeometry(diamond).rotateZ(a),i%2?brass:jade,0,.027,axis,{rotation:[-Math.PI/2,0,0],shadow:false});
  }
  for(const s of [-1,1]){
    for(const x of [2.41,2.51])box(s*x,.016,26.17,.029,.008,8.5,brass,flat);
    for(const y of [4.12,8.24]){
      box(s*3.46,y-.124,34.56,.085,.26,13.84,jade,flat);
      box(s*3.46,y-.264,34.56,.09,.034,13.84,lightBar,flat);
      box(s*3.46,y-.008,34.56,.096,.04,13.84,brass,flat);
    }
  }

  const shopLight=new THREE.MeshStandardMaterial({color:0xffe8c3,emissive:0xe8b477,emissiveIntensity:.56});
  const buildInterior=makeMallInteriors(b,m,plaque,photo);
  for(const shop of arcadeShops){
    if(shop.flagship){
      const {left,right,x,z,front,back}=haven;
      const cacao=finish(0x42251c);
      // Shop fittings use the same obstacles as city movement and the camera.
      for(const s of [-1,1]){
        block(x,z+s*5.57,right-left-.06,1.55,0,3.8,true);
      }
      block(x,z,2.25,3.32,0,1.18,true);
      block(x,z,1.49,4.44,0,1.18,true);
      block(x,z,.52,.6,1.18,3.18,true);
      block(x+6.56,z,1.03,5.12,0,1.02,true);
      for(const end of [front,back])wall(x,1.89,end,right-left+.04,3.78,.12,ivory);
      wall(right,1.89,z,.15,3.78,12.68,cacao);
      // The extension now fronts Junction Road. Continue the bronze fascia
      // around the corner and recess the illuminated display panels.
      box(bay,2.98,front-.36,right-mall.right,.14,.94,cacao,flat);
      box(bay,2.89,front-.72,right-mall.right,.04,.06,shopLight,flat);
      box(bay,1.43,front-.07,right-mall.right,2.88,.1,cacao,flat);
      for(const side of [-1,1]){
        const cx=bay+side*3.96;
        box(cx,1.52,front-.14,2.22,2.25,.05,bronze,flat);
        photo(catalogImage(nkutoHaven.catalog[side<0?1:5].images[0]),cx,1.52,front-.18,2.12,2.15,Math.PI,true);
        for(let j=0;j<7;j++)box(bay+side*(2.13+j*.093),1.44,front-.16,.046,2.8,.13,m.oak,flat);
      }
      plaque(['NKUTO HAVEN','INSIDE MANGO JUNCTION MALL'],bay,1.62,front-.15,4.06,1.07,'#42251c',Math.PI,'Fraunces, serif');
      for(const s of [-1,1]){
        const p=z+s*4.44;
        box(left,1.5,p,.074,2.96,3.75,glass,flat);block(left,p,.12,3.75,0,3);
        for(const d of [2.51,4.93,6.26]){
          box(left,1.53,z+s*d,.21,3.06,.105,cacao);
          box(left-.112,1.53,z+s*d,.02,3.06,.032,bronze,flat);
        }
        box(left,1.5,p,.11,.035,3.72,bronze,flat);
        box(left,.09,p,.21,.18,3.72,cacao);
        for(let j=0;j<8;j++)box(left-.04,1.5,z+s*(5.05+j*.155),.17,3,.062,m.oak,flat);
      }
      box(left,3.4,z,.25,.91,12.64,cacao);
      box(left-.135,2.976,z,.046,.041,12.6,shopLight,flat);
      plaque('NKUTO HAVEN',left-.133,3.4,z,5.2,.66,'#42251c',-Math.PI/2,'Fraunces, serif');
      for(let j=0;j<30;j++)box(right+.09,1.91,z+(j-14.5)*.416,.06,3.72,.046,bronze,flat);
      box(right+.14,2.38,z,.08,.94,6,cacao);
      plaque('NKUTO HAVEN',right+.19,2.38,z,5.8,.79,'#42251c',Math.PI/2,'Fraunces, serif');
      continue;
    }
    const {wing,z,color,name,category,level,display}=shop;
    const y=mallLevels[level].y, face=wing*arcadeShopfrontX, sign=-wing*Math.PI/2, tint=finish(color);
    const brand=accraBrands[shop.id];
    const shopFloor={
      home:m.oak, fabric:m.laminate, books:m.laminate,
      fashion:m.laminate, coffee:m.tileGreen, drinks:m.tileGreen,
    }[display]??m.insideTile;
    box(wing*9.4,y+.013,z,4.99,.023,7.19,shopFloor,flat);
    for(const s of [-1,1]){
      wall(wing*9.42,y+1.63,z+s*3.61,5.0,3.26,.101,ivory);
      box(wing*9.36,y+.079,z+s*3.544,4.86,.13,.036,m.skirting,flat);
      const panel=z+s*2.63;
      box(face,y+1.38,panel,.065,2.64,1.57,glass,flat);
      block(face,panel,.104,1.57,y+.18,y+2.72);
      box(face,y+.05,panel,.14,.10,1.63,bronze,flat);
      for(const border of [-1,1])box(face,y+1.37,panel+border*.77,.125,2.73,.066,teal);
    }
    box(face,y+3.11,z,.18,.72,7.19,tint);
    const type=brand||display==='fashion'||display==='home'||display==='coffee'?'Fraunces,serif':display==='tech'||display==='beauty'?'"DM Sans",sans-serif':'"Barlow Condensed",sans-serif';
    plaque([name,category],face-wing*.097,y+3.11,z,6.89,.59,color,sign,type);
    box(face-wing*.03,y+2.735,z,.13,.018,7.05,shopLight,flat);
    if(brand?.comingSoon){
      openingFrontage(b,{x:face-wing*.05,y,z,width:3.72,height:2.72,yaw:sign,
        colour:tint,trim:brass,metal:bronze,brand:shop.id});
      for(const side of [-1,1])box(face+wing*.07,y+1.37,z+side*2.65,.03,2.74,1.65,tint,flat);
      continue;
    }
    if(brand){
      const trim=finish(brand.accent);
      for(const s of [-1,1]) {
        const jamb=z+s*1.61;
        box(face-wing*.02,y+1.42,jamb,.23,2.80,.10,trim,flat);
        box(face-wing*.14,y+1.91,jamb+s*1.10,.061,.71,1.43,tint,flat);
        if(display==='beauty'&&s<0)photo(brandImage('nkuto-logo-dark'),face-wing*.182,y+1.92,jamb+s*1.10,1.24,.69,sign,true);
        else if(display==='beauty')photo(catalogImage(nkutoHaven.catalog[2].images[0]),face-wing*.182,y+1.92,jamb+s*1.10,1.30,.62,sign,true);
        else plaque(s<0?'CHILLED DRINKS':'YOGURT & BRUKINA',face-wing*.182,y+1.91,jamb+s*1.10,1.34,.48,color,sign,'Fraunces,serif');
      }
      if(shop.real&&!shop.real.preview)plaque('REAL SHOP',face-wing*.16,y+.48,z+2.66,1.18,.33,'#194f3d',sign);
    }
    const poster=displayPhoto(shop.id);
    if(poster){
      box(face+wing*.17,y+1.48,z+2.63,.07,1.97,1.34,teal);
      photo(poster,face+wing*.13,y+1.48,z+2.63,1.25,1.85,sign);
    }
    buildInterior(shop);
  }

  function planter(x,y,z,w,d){
    box(x,y+.22,z,w,.44,d,jade);
    box(x,y+.06,z,w+.026,.068,d+.026,brass,flat);
    box(x,y+.448,z,w+.07,.048,d+.07,bronze,flat);
    box(x,y+.473,z,w-.13,.022,d-.13,m.soil,flat);
    block(x,z,w,d,y,y+.48);
    for(const s of [-1,1])box(x+s*w*.5,y+.39,z,.024,.026,d,lightBar,flat);
    for(let i=0;i<Math.ceil(d*7);i++){
      const angle=i*2.399, xx=x+Math.sin(angle)*w*.31, zz=z-d*.41+(i+.5)*d/Math.ceil(d*7)*.80;
      const tall=.14+(i%7)*.047;
      ellipsoid(xx,y+.52+tall*.48,zz,.088,tall,.024,m.leaf[i%5],{rotation:[.78*Math.sin(angle),angle,.77*Math.cos(angle)],shadow:false});
    }
  }
  planter(0,0,35.37,2.18,5.12);
  for(const x of [-1.30,1.30]){
    box(x,.465,35.37,.45,.087,4.76,m.oak,flat);
    block(x,35.37,.45,4.76,0,.51);
  }
  for(const x of [-3.30,3.3])planter(x,4.12,25.91,.66,1.11);
  for(const x of [-10.37,10.37])planter(x,8.24,44.97,1.16,1.82);

  function terraceTable(x,z,count){
    const y=8.24;
    cylinder(x,y+.389,z,.057,.074,.75,teal,flat,12);
    cylinder(x,y+.775,z,.405,.408,.068,m.oak,flat,22);
    block(x,z,.75,.75,y,y+.80);
    box(x+.12,y+.825,z-.08,.109,.031,.101,m.cream,flat);
    for(let i=0;i<count;i++){
      const a=i*Math.PI*2/count, px=x+Math.sin(a)*.68,pz=z+Math.cos(a)*.68;
      box(px,y+.453,pz,.344,.058,.345,m.clay,{rotation:[0,a,0],shadow:false});
      box(px+Math.sin(a)*.153,y+.668,pz+Math.cos(a)*.153,.334,.414,.039,tintForSeat,{rotation:[0,a,0],shadow:false});
      for(const off of [-.12,.12])box(px+off,y+.209,pz,.025,.43,.31,teal,{rotation:[0,a,0],shadow:false});
    }
  }
  const tintForSeat=finish(0xa06642);
  for(const [x,z] of [[8.25,37.05],[10.18,37.13],[8.25,39.18],[10.18,39.26],[8.28,41.11],[10.21,41.18]])terraceTable(x,z,3);
  wayfinding(['FOOD COURT','OPEN SEATING'],7.12,10.93,38.38,5.62,.74,-Math.PI/2);
  box(7.21,10.93,38.38,.117,.78,5.69,teal);
  for(const z of [37.55,40.93]){
    const x=z<35?1.04:-1.06;
    line([x,12.62,z],[x,10.97,z],.011,teal,flat);
    b.cylinder(x,10.90,z,.058,.256,.19,bronze,flat,18);
    b.cylinder(x,10.801,z,.245,.245,.020,lightBar,flat,18);
  }
  wayfinding([mallName.toUpperCase(),'G GROUND FLOOR  ·  1 FIRST FLOOR  ·  2 FOOD COURT'],11.79,2.12,45.37,3.28,1.28,-Math.PI/2);
  photo(displayPhoto('cloth'),-11.78,2.04,24.82,2.20,2.04,Math.PI/2);

  for(let z=zebra.firstStripe;z<=zebra.lastStripe;z+=zebra.spacing)box(zebra.x,-.061,z,zebra.halfWidth*2,.008,.52,m.paint,flat);
  box(zebra.x+stopLineOffset,-.061,10.75,.168,.008,3.3,m.paint,flat);
  box(zebra.x-stopLineOffset,-.061,16.7,.168,.008,3.3,m.paint,flat);
  streetFixtures(b,m,paintedSign);
  for(const x of [-11.35,-8.65]){
    cylinder(x,1.14,20.86,.055,.055,2.26,teal);
    block(x,20.86,.14,.14,0,2.26);
  }
  box(-10,2.33,20.65,3.18,.13,1.6,m.green);
  box(-10,.235,20.86,2.51,.47,.43,m.oak);
  block(-10,20.86,2.51,.43,0,.47,true);
  wayfinding('TROTRO  ·  JUNCTION',-10,2.13,20.12,2.75,.33,Math.PI);
  return {lift:buildMallLift(b,m,scene,paintedSign),setNight(t){
    lights.setNight(t);
    lightBar.emissiveIntensity=.54+1.25*t;
    shopLight.emissiveIntensity=.62+.84*t;
    pearl.emissiveIntensity=1.06+.64*t;
  }};
}
