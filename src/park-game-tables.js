import * as THREE from 'three';
import { gamesTerrace,parkGameSeat,parkGameSections,parkGameTables } from './accra-park-layout.js';
import { corners, cornerInset, printTrack } from './ludo-print.js';
import { cornerImage, houseImage, onCreativeChange } from './game-advertising.js';
import { ludoPlacements } from './ad-board-layout.js';
import { drawSquare } from './ad-artwork.js';
import { tradeCityMark } from './tradecity-mark.js';

const flat={shadow:false};
const finish=(color,roughness=.88)=>new THREE.MeshStandardMaterial({color,roughness});
// One shared texture for all four tables. Ignore late artwork from a previous
// campaign and clear the old image immediately when a placement is paused.
function printLudo(ctx,map){
  ctx.fillStyle='#efbf42';ctx.fillRect(0,0,512,512);
  const unit=32,offset=16,side=(6-2*cornerInset)*unit;
  printTrack(ctx,offset,unit);
  const brand=new Image();
  brand.onload=()=>{ctx.drawImage(brand,230,230,52,52);map.needsUpdate=true;};
  brand.src=tradeCityMark;
  const sources=[];
  function refresh(){
    for(const [i,[x,y]] of corners.entries()){
      const src=cornerImage(ludoPlacements[i].id);
      if(sources[i]===src)continue;
      sources[i]=src;
      const left=offset+(x+cornerInset)*unit,top=offset+(y+cornerInset)*unit;
      ctx.fillStyle='#fff7dd';ctx.fillRect(left,top,side,side);
      map.needsUpdate=true;
      if(!src)continue;
      const image=new Image();
      image.onload=()=>{
        if(sources[i]!==src)return;
        drawSquare(ctx,image,left,top,side);
        if(src.startsWith('/api/')&&image.src!==houseImage(ludoPlacements[i].id)){
          ctx.fillStyle='#14151bd9';ctx.fillRect(left,top+side-15,75,15);
          ctx.fillStyle='white';ctx.font='bold 10px sans-serif';
          ctx.fillText('SPONSORED',left+5,top+side-4);
        }
        map.needsUpdate=true;
      };
      image.onerror=()=>{
        image.onerror=null;
        if(sources[i]===src&&src!==houseImage(ludoPlacements[i].id))image.src=houseImage(ludoPlacements[i].id);
      };
      image.src=src;
    }
  }
  refresh();
  const unsubscribe=onCreativeChange(refresh);
  map.addEventListener('dispose',unsubscribe);
}

function paintedBoard(type) {
  const sheet=document.createElement('canvas');
  sheet.width=sheet.height=type==='ludo'?512:256;
  const ctx=sheet.getContext('2d');
  ctx.fillStyle='#d3b47d';ctx.fillRect(0,0,256,256);
  const count=type==='ludo'?15:type==='chess'?8:10;
  const gutter=8,cell=240/count;
  const paint=(x,z,w,d,color)=>{
    ctx.fillStyle=color;ctx.fillRect(gutter+x*cell,gutter+z*cell,w*cell-.65,d*cell-.65);
  };
  const map=new THREE.CanvasTexture(sheet);
  if(type==='ludo') printLudo(ctx,map);
  else for(let z=0;z<count;z++)for(let x=0;x<count;x++)paint(x,z,1,1,(x+z)%2?'#563c32':'#e4c593');
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  return new THREE.MeshStandardMaterial({map,roughness:.76});
}

function wayfinding(title, subtitle, accent, width = 768, height = 246) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#192d27';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, width, 14);
  ctx.strokeStyle = '#a78b5c';
  ctx.lineWidth = 3;
  ctx.strokeRect(15, 17, width - 30, height - 32);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff3d9';
  ctx.font = 'bold ' + Math.round(height * .40) + 'px Georgia, serif';
  ctx.fillText(title, width / 2, height * .42, width - 70);
  ctx.fillStyle = '#efce94';
  ctx.font = 'bold ' + Math.round(height * .15) + 'px Arial, sans-serif';
  ctx.fillText(subtitle, width / 2, height * .77, width - 70);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.MeshStandardMaterial({map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: .34, roughness: .9});
}

export function buildParkGameTables(b,m) {
  const {box,cylinder,ellipsoid,mesh,block,seat}=b;
  const wood=finish('#795338'), trim=finish('#b58456'), frame=finish('#33483e',.48), pit=finish('#463127');
  const {left,right,front,back}=gamesTerrace;
  const base=m.paver[1].clone();base.color.set('#cabda1');
  box((left+right)/2,.016,(front+back)/2,right-left,.025,back-front,base,flat);
  const boards=Object.fromEntries(['chess','ludo','dame'].map(game=>[game,paintedBoard(game)]));
  for(const section of parkGameSections){
    const accent=finish(section.color);
    for(const {x} of parkGameTables.filter(table=>table.id===section.id)){
      box(x,.034,section.z,2.72,.011,2.52,base,flat);
      for(const edge of [-1,1])box(x+edge*1.33,.044,section.z,.036,.011,2.52,accent,flat);
    }
    const sign = wayfinding(section.name, 'TABLES A–D', section.color);
    box(66.66,.57,section.z,.13,1.14,.13,frame);
    box(66.66,1.35,section.z,.10,.46,1.41,wood);
    for(const side of [-1,1]){
      mesh(new THREE.PlaneGeometry(1.38,.44),sign,66.66+side*.052,1.35,section.z,{rotation:[0,side*Math.PI/2,0],shadow:false});
    }
    block(66.66,section.z,.13,.13,0,1.14,true);
    block(66.66,section.z,.10,1.41,1.12,1.58,true);
  }

  for(const table of parkGameTables.filter(table=>!table.annex)){
    const {id,x,z,station,seats}=table;
    box(x,.73,z,1.42,.14,.92,wood);
    box(x,.807,z,1.39,.02,.89,trim,flat);
    for(const side of [-1,1]){
      box(x,.802,z+side*.404,1.22,.027,.016,wood,flat);
      box(x+side*.638,.802,z,.014,.027,.78,wood,flat);
    }
    // End seats need knee and shoe clearance. A central pedestal keeps
    // the side players clear of the wide supports on two-seat tables.
    if(seats>2){
      cylinder(x,.35,z,.111,.131,.62,frame,flat,16);
      cylinder(x,.064,z,.195,.21,.05,frame,flat,16);
      cylinder(x,.636,z,.22,.132,.048,frame,flat,16);
    }else for(const dx of [-.53,.53]){
      box(x+dx,.34,z,.075,.68,.55,frame);
      box(x+dx,.055,z,.26,.10,.66,frame);
    }
    block(x,z,1.42,.92,0,.82,true);
    if(id==='oware'){
      box(x,.828,z,1.04,.04,.44,wood);
      for(const edge of [-1,1])for(let i=0;i<6;i++){
        const u=x+(i-2.5)*.15,v=z+edge*.101;
        cylinder(u,.853,v,.060,.044,.015,pit,flat,16);
      }
    }else if(boards[id]){
      mesh(new THREE.PlaneGeometry(.69,.69),boards[id],x,.821,z,{rotation:[-Math.PI/2,0,0],shadow:false});
    }
    // The public position and all loose pieces are rendered by live-tabletops.js.
    const marker = wayfinding(table.name, 'TABLE ' + station, table.color);
    for(const side of [-1,1]){
      mesh(new THREE.PlaneGeometry(.51,.163),marker,x+side*.713,.715,z,{rotation:[0,side*Math.PI/2,0],shadow:false});
    }
    for(const side of seats===4?[-1,1,-2,2]:[-1,1]){
      const spot=parkGameSeat(table,side), across=Math.abs(side)===2;
      const sx=spot.x,sz=spot.z;
      const outerX=across?Math.sign(side)*.17:0,outerZ=across?0:side*.17;
      box(sx,.436,sz,across?.40:.49,.068,across?.49:.40,wood);
      for(const dx of [-1,1])for(const dz of [-1,1]){
        const lx=sx+dx*(across?.153:.197),lz=sz+dz*(across?.197:.153);
        const tall=dx===Math.sign(outerX)||dz===Math.sign(outerZ);
        box(lx,tall?.406:.222,lz,.038,tall?.812:.444,.038,frame);
      }
      box(sx+outerX,.742,sz+outerZ,across?.063:.465,.117,across?.465:.063,wood);
      block(sx,sz,across?.40:.49,across?.49:.40,0,.48);
      block(sx+outerX,sz+outerZ,across?.061:.45,across?.45:.061,.47,.84);
      seat(sx,spot.y,sz,spot.facing,spot.label);
    }
  }

  const sign = wayfinding('Games Terrace', 'CHESS / MANCALA / LUDO / CHECKERS / DOMINOES', '#ba905a', 1230, 242);
  const entranceX=59.25,entranceZ=112.5;
  for(const offset of [-1.37,1.37]){
    box(entranceX+offset,1.27,entranceZ,.11,2.54,.11,frame);
    block(entranceX+offset,entranceZ,.13,.13,0,2.54);
  }
  block(entranceX,entranceZ,3.12,.10,2.01,2.57,true);
  box(entranceX,2.29,entranceZ,3.12,.56,.095,frame);
  for(const side of [-1,1]){
    mesh(new THREE.PlaneGeometry(3.08,.54),sign,entranceX,2.29,entranceZ+side*.051,{rotation:[0,side<0?Math.PI:0,0],shadow:false});
  }
}
