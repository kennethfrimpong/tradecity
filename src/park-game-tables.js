import * as THREE from 'three';
import { gamesTerrace,parkGameSeat,parkGameTables } from './accra-park-layout.js';

const flat={shadow:false};
const finish=(color,roughness=.88)=>new THREE.MeshStandardMaterial({color,roughness});
const palette=['#ae4543','#d9ac45','#387966','#3b6290'];

function paintedBoard(type) {
  const sheet=document.createElement('canvas');
  sheet.width=sheet.height=256;
  const ctx=sheet.getContext('2d');
  ctx.fillStyle='#d3b47d';ctx.fillRect(0,0,256,256);
  const cell=type==='ludo'?16:24, gutter=8, count=type==='ludo'?15:10;
  for(let z=0;z<count;z++)for(let x=0;x<count;x++) {
    if(type==='dame')ctx.fillStyle=(x+z)%2?'#40352e':'#dbb581';
    else {
      const quadrant=x<6&&z<6?0:x>8&&z<6?1:x>8&&z>8?2:x<6&&z>8?3:-1;
      ctx.fillStyle=palette[quadrant]??'#f3dfb2';
    }
    ctx.fillRect(gutter+x*cell,gutter+z*cell,cell-.7,cell-.7);
  }
  if(type==='ludo'){
    const homes=[[1,1],[10,1],[10,10],[1,10]];
    for(const [i,[x,z]] of homes.entries()){
      ctx.fillStyle='#f0d5a9';ctx.fillRect(gutter+x*cell,gutter+z*cell,4*cell,4*cell);
      ctx.fillStyle=palette[i];
      for(const dx of [1,3])for(const dz of [1,3]){
        ctx.beginPath();ctx.arc(gutter+(x+dx)*cell,gutter+(z+dz)*cell,5,0,Math.PI*2);ctx.fill();
      }
    }
    for(let i=0;i<4;i++){
      const sides=[[-1,-1,1,-1,0,0],[1,-1,1,1,0,0],[1,1,-1,1,0,0],[-1,1,-1,-1,0,0]][i];
      ctx.beginPath();ctx.fillStyle=palette[i];
      ctx.moveTo(128+sides[0]*24,128+sides[1]*24);ctx.lineTo(128+sides[2]*24,128+sides[3]*24);
      ctx.lineTo(128,128);ctx.fill();
    }
  }
  const map=new THREE.CanvasTexture(sheet);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  return new THREE.MeshStandardMaterial({map,roughness:.76});
}

export function buildParkGameTables(b,m,paintedSign) {
  const {box,cylinder,ellipsoid,mesh,block,seat}=b;
  const wood=finish('#795338'), trim=finish('#b58456'), frame=finish('#33483e',.48), pit=finish('#463127');
  const stone=finish('#a8a193'), seeds=['#cfad67','#84623a','#a1834b'].map(color=>finish(color));
  const counters=palette.map(color=>finish(color));
  const {left,right,front,back}=gamesTerrace;
  const base=m.paver[1].clone();base.color.set('#cabda1');
  box((left+right)/2,.016,(front+back)/2,right-left,.025,back-front,base,flat);

  for(const {id,x,z} of parkGameTables){
    box(x,.73,z,1.42,.14,.92,wood);
    box(x,.807,z,1.39,.02,.89,trim,flat);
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
    }else{
      const board=paintedBoard(id);
      mesh(new THREE.PlaneGeometry(.69,.69),board,x,.821,z,{rotation:[-Math.PI/2,0,0],shadow:false});
      for(let i=0;i<(id==='ludo'?4:2);i++){
        const dx=i%2?.157:-.157,dz=i<2?-.155:.155;
        for(let n=0;n<3;n++){
          const material=id==='ludo'?counters[i]:i?trim:frame;
          const pieceX=x+dx+(n-1)*.048,pieceZ=z+dz+Math.sin(n)*.045;
          cylinder(pieceX,.835,pieceZ,.022,.025,.029,material,flat,8);
          if(id==='ludo')ellipsoid(pieceX,.859,pieceZ,.011,.022,.011,material,flat);
        }
      }
    }
    for(const side of [-1,1]){
      const spot=parkGameSeat({x,z},side);
      box(x,.413,spot.z,.53,.075,.40,wood);
      box(x,.25,spot.z,.29,.40,.23,stone);
      box(x,.049,spot.z,.47,.08,.34,frame);
      block(x,spot.z,.53,.4,0,.468);
      seat(x,spot.y,spot.z,spot.facing,spot.label);
    }
  }

  const sign=paintedSign([
    {text:'GAMES TERRACE',y:55,size:99,family:'"Barlow Condensed"',weight:850,color:'#fcebd0'},
    {text:'OWARE  /  LUDO  /  DAME  /  DOMINOES',y:124,size:34,family:'"Barlow Condensed"',weight:700,color:'#efc78c'},
  ],'#294635',850,170);
  for(const offset of [-1.03,1.03]){box(64.6+offset,1.27,117.7,.11,2.54,.11,frame);block(64.6+offset,117.7,.13,.13,0,2.54);}
  box(64.6,2.29,117.7,2.52,.51,.095,frame);
  mesh(new THREE.PlaneGeometry(2.48,.46),sign,64.6,2.29,117.646,{rotation:[0,Math.PI,0],shadow:false});
}
