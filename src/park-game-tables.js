import * as THREE from 'three';
import { gamesTerrace,parkGameSeat,parkGameSections,parkGameTables } from './accra-park-layout.js';
import { chessManModels } from './chess-men.js';
import { ludoHomes,ludoSafeCells,ludoTrack,ludoYards } from './terrace-rules.js';

const flat={shadow:false};
const finish=(color,roughness=.88)=>new THREE.MeshStandardMaterial({color,roughness});
const palette=['#ae4543','#d9ac45','#387966','#3b6290'];

function paintedBoard(type) {
  const sheet=document.createElement('canvas');
  sheet.width=sheet.height=256;
  const ctx=sheet.getContext('2d');
  ctx.fillStyle='#d3b47d';ctx.fillRect(0,0,256,256);
  const count=type==='ludo'?15:type==='chess'?8:10;
  const gutter=8,cell=240/count;
  const paint=(x,z,w,d,color)=>{
    ctx.fillStyle=color;ctx.fillRect(gutter+x*cell,gutter+z*cell,w*cell-.65,d*cell-.65);
  };
  if(type==='ludo'){
    for(const [i,[x,z]] of [[0,0],[9,0],[9,9],[0,9]].entries()){
      paint(x,z,6,6,palette[i]);paint(x+.6,z+.6,4.8,4.8,'#e8d1a8');
      for(const [u,v] of ludoYards[i]){
        ctx.fillStyle=palette[i];ctx.beginPath();ctx.arc(gutter+(u+.5)*cell,gutter+(v+.5)*cell,6,0,Math.PI*2);ctx.fill();
      }
    }
    for(const [x,z] of ludoTrack)paint(x,z,1,1,'#f5ead2');
    for(const [i,lane] of ludoHomes.entries())for(const [x,z] of lane)paint(x,z,1,1,palette[i]);
    for(const [x,z] of ludoSafeCells){
      ctx.fillStyle='#594a3c';ctx.beginPath();ctx.arc(gutter+(x+.5)*cell,gutter+(z+.5)*cell,3,0,Math.PI*2);ctx.fill();
    }
    for(let i=0;i<4;i++){
      const sides=[[-1,-1,1,-1,0,0],[1,-1,1,1,0,0],[1,1,-1,1,0,0],[-1,1,-1,-1,0,0]][i];
      ctx.beginPath();ctx.fillStyle=palette[i];
      ctx.moveTo(128+sides[0]*24,128+sides[1]*24);ctx.lineTo(128+sides[2]*24,128+sides[3]*24);
      ctx.lineTo(128,128);ctx.fill();
    }
  }else for(let z=0;z<count;z++)for(let x=0;x<count;x++)paint(x,z,1,1,(x+z)%2?'#563c32':'#e4c593');
  const map=new THREE.CanvasTexture(sheet);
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
  const stone=finish('#a8a193'), seeds=['#cfad67','#84623a','#a1834b'].map(color=>finish(color));
  const counters=palette.map(color=>finish(color));
  const {left,right,front,back}=gamesTerrace;
  const base=m.paver[1].clone();base.color.set('#cabda1');
  box((left+right)/2,.016,(front+back)/2,right-left,.025,back-front,base,flat);
  const boards=Object.fromEntries(['chess','ludo','dame'].map(game=>[game,paintedBoard(game)]));
  const chessMan=chessManModels();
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
    for(const dx of [-.53,.53]){
      box(x+dx,.34,z,.075,.68,.55,frame);
      box(x+dx,.055,z,.26,.10,.66,frame);
    }
    block(x,z,1.42,.92,0,.82,true);
    if(id==='oware'){
      box(x,.828,z,1.04,.04,.44,wood);
      for(const edge of [-1,1])for(let i=0;i<6;i++){
        const u=x+(i-2.5)*.15,v=z+edge*.101;
        cylinder(u,.853,v,.060,.044,.015,pit,flat,16);
        for(let n=0;n<4;n++){
          const theta=n*2.4+i;
          ellipsoid(u+Math.cos(theta)*.031,.867+(n%2)*.004,v+Math.sin(theta)*.029,.014,.010,.017,seeds[(i+n)%3],flat);
        }
      }
    }else if(id==='dominoes'){
      const ivory=finish('#eadaa9');
      for(let i=0;i<7;i++){
        const dx=(i-3)*.103,dz=(i%3-1)*.075;
        box(x+dx,.827,z+dz,.086,.026,.041,ivory,flat);
        for(const side of [-1,1])for(let pip=0;pip<1+(i+side+1)%3;pip++){
          cylinder(x+dx+side*.021,.843,z+dz+(pip-1)*.009,.003,.003,.002,pit,flat,8);
        }
      }
    }else if(id==='chess'){
      mesh(new THREE.PlaneGeometry(.69,.69),boards[id],x,.821,z,{rotation:[-Math.PI/2,0,0],shadow:false});
      const rank=['r','n','b','q','k','b','n','r'];
      for(const side of [-1,1])for(let file=0;file<8;file++){
        const material=side===1?stone:frame, px=x+(file-3.5)*.0807;
        const type=rank[side===1?file:7-file],turn=side===1?0:Math.PI;
        chessMan(b,type,material,px,.822,z+side*.283,turn);
        chessMan(b,'p',material,px,.822,z+side*.202,turn);
      }
    }else{
      mesh(new THREE.PlaneGeometry(.69,.69),boards[id],x,.821,z,{rotation:[-Math.PI/2,0,0],shadow:false});
      for(let i=0;i<(id==='ludo'?4:2);i++){
        const dx=i%2?.157:-.157,dz=i<2?-.155:.155;
        for(let n=0;n<4;n++){
          const material=id==='ludo'?counters[i]:i?trim:frame;
          const yard=ludoYards[i]?.[n];
          const pieceX=id==='ludo'?x+(yard[0]-7)*.043:x+dx+(n-1)*.048;
          const pieceZ=id==='ludo'?z+(yard[1]-7)*.043:z+dz+Math.sin(n)*.045;
          cylinder(pieceX,.835,pieceZ,.022,.025,.029,material,flat,8);
          if(id==='ludo')ellipsoid(pieceX,.859,pieceZ,.011,.022,.011,material,flat);
        }
      }
    }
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
