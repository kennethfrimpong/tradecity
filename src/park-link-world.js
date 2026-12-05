import { commonsBounds, commonsGate } from './park-commons.js';
import * as THREE from 'three';
import { parkWalkBounds, parkWalkTurn, parkWalkX } from './park-link.js';

export function buildParkLink(b,m,paintedSign,foliage) {
  const {box,floor,block,mesh,cylinder}=b;
  const flat={shadow:false};
  const trim=new THREE.MeshStandardMaterial({color:'#56695a',roughness:.85});
  const lamp=new THREE.MeshStandardMaterial({color:'#ffefbd',emissive:'#ffc785',emissiveIntensity:.9});
  const paving=m.paver[1].clone();
  paving.color.set('#d0c09e');
  for(const {left,right,front,back} of [parkWalkBounds,parkWalkTurn]){
    floor((left+right)/2,(front+back)/2,right-left,back-front,.045,paving,.25);
  }
  const {left,right}=parkWalkBounds;
  for(const side of [-1,1]){
    const x=side<0?left-.24:right+.24;
    // The walk opens into the billiards pavilion (z 102.05 to 106.45 in park-new-game-world.js):
    // the hedges stop at its front edge so they never run through a table or the sign.
    const pavilion=101.9, start=48.61;
    const spans=side<0?[[start,commonsGate.front],[commonsGate.back,pavilion],[106.6,107.8]]:[[start,pavilion]];
    for(const [from,to] of spans)for(let a=from;a<to;a+=4.9){
      const stop=Math.min(to,a+4.9), z=(a+stop)/2, length=stop-a;
      box(x,.21,z,.51,.42,length,m.curb,flat);
      box(x,.49,z,.63,.17,length,trim,flat);
      box(x,.91,z,.59,.80,length,foliage[0]);
      block(x,z,.60,length,0,1.40,true);
      const crowns=Math.ceil(length/.72);
      for(let row=0;row<crowns;row++){
        b.ellipsoid(x+side*.055,1.30,z-length/2+(row+.5)*length/crowns,.33,.16+.025*Math.sin(row*1.4),length/crowns*.61,
          foliage[1+row%(foliage.length-1)],flat);
      }
    }
    for(let z=54;z<104;z+=8.5){
      if(side<0&&z>commonsGate.front-.25&&z<commonsGate.back+.25)continue;
      const lampX=x-side*.36;
      cylinder(lampX,1.31,z,.037,.052,2.59,trim,flat,8);
      box(lampX,2.53,z,.23,.19,.20,lamp,flat);
      box(lampX,2.65,z,.29,.07,.28,trim,flat);
      block(lampX,z,.11,.11,0,2.65);
    }
  }
  buildCommons(b,m,paintedSign,foliage,trim,lamp);
  for(const inside of [true,false]){
    const heading=inside?Math.PI:0;
    const z=inside?48.48:100.15;
    const text=inside?'ACCRA PARK':'MANGO JUNCTION MALL';
    const sign=paintedSign.wayfinding([text,'PARK WALK  ·  PEDESTRIANS'],1024,230);
    box(parkWalkX,2.88,z,3.85,.65,.11,trim);
    mesh(new THREE.PlaneGeometry(3.77,.59),sign,parkWalkX,2.88,z+(inside?-.06:.06),{rotation:[0,heading,0],shadow:false});
    if(!inside){
      for(const edge of [-1,1]){
        const x=parkWalkX+edge*2.17;
        box(x,1.31,z,.15,2.62,.18,trim);
        block(x,z,.18,.22,0,2.65,true);
      }
    }
  }
}

function buildCommons(b,m,paintedSign,foliage,trim,lamp){
  const {box, floor, block, seat, cylinder, ellipsoid, mesh, line}=b;
  const {left,right,front,back}=commonsBounds;
  const {front:entryFront,back:entryBack}=commonsGate;
  const flat={shadow:false};
  const plaza=m.paver[0].clone();plaza.color.set('#cdbba0');
  const divider=new THREE.MeshStandardMaterial({color:'#6d6a51',roughness:.85});
  const tile=new THREE.MeshStandardMaterial({color:'#376b61',roughness:.58,metalness:.09});
  const water=new THREE.MeshStandardMaterial({color:'#4b888b',roughness:.22,metalness:.26});
  floor((left+right)/2,(front+back)/2,right-left,back-front,.043,plaza,.29);
  floor((right+parkWalkX)/2,(entryFront+entryBack)/2,parkWalkX-right,entryBack-entryFront,.045,plaza,.25);

  // A low, visible boundary keeps the courtyard clear of the undeveloped terrain.
  function fence(x,z,w,d){
    box(x,.24,z,w,.47,d,m.curb,flat);
    box(x,.77,z,w,.60,d,foliage[0]);
    block(x,z,w,d,0,1.08,true);
  }
  for(const z of [front+.25,back-.25])fence((left+right)/2,z,right-left,.52);
  fence(left+.24,(front+back)/2,.55,back-front);
  for(const [a,z] of [[front,entryFront],[entryBack,back]])fence(right-.37,(a+z)/2,.66,z-a);

  const poolX=-3.2,poolZ=80.1;
  cylinder(poolX,.25,poolZ,2.15,2.19,.42,divider,flat,36);
  cylinder(poolX,.475,poolZ,1.96,1.96,.06,water,flat,36);
  for(let i=0;i<36;i++){
    const a=i*Math.PI/18;
    box(poolX+Math.sin(a)*2.061,.51,poolZ+Math.cos(a)*2.061,.36,.11,.205,tile,{rotation:[0,a,0],shadow:false});
  }
  cylinder(poolX,.79,poolZ,.19,.33,.61,tile,flat,18);
  cylinder(poolX,1.11,poolZ,.55,.27,.15,divider,flat,24);
  cylinder(poolX,1.19,poolZ,.45,.45,.025,water,flat,24);
  const spray=new THREE.MeshStandardMaterial({color:'#b8e7e5',transparent:true,opacity:.62,roughness:.28,depthWrite:false});
  for(let jet=0;jet<10;jet++){
    const angle=jet*Math.PI/5,dx=Math.cos(angle),dz=Math.sin(angle);
    line([poolX,1.21,poolZ],[poolX+dx*.54,1.75,poolZ+dz*.54],.012,spray,flat);
    line([poolX+dx*.54,1.75,poolZ+dz*.54],[poolX+dx*1.02,1.57,poolZ+dz*1.02],.012,spray,flat);
    line([poolX+dx*1.02,1.57,poolZ+dz*1.02],[poolX+dx*1.42,.54,poolZ+dz*1.42],.012,spray,flat);
  }
  block(poolX,poolZ,3.28,3.28,0,.59);
  for(const [dx,dz,w,d] of [[0,-1.8,2,.70],[0,1.8,2,.70],[-1.8,0,.70,2],[1.8,0,.70,2]])block(poolX+dx,poolZ+dz,w,d,0,.59);

  // Benches share their physical positions with the contextual Sit action.
  function bench(x,z,facing){
    const a=Math.cos(facing);
    box(x,.44,z,1.92,.077,.51,m.laminate);
    box(x,.755,z+a*.19,1.92,.14,.061,m.laminate);
    for(const edge of [-.73,.73])box(x+edge,.24,z,.076,.42,.44,trim);
    block(x,z,1.92,.53,0,.54);
    for(const dx of [-.46,.46])seat(x+dx,.086,z,facing,'commons bench');
  }
  for(const x of [-10.7,3.9])for(const [z,facing] of [[72.15,Math.PI],[86.8,0]])bench(x,z,facing);
  // A covered meeting spot across the courtyard keeps the fountain approach open.
  const pavilionX=-11.65,pavilionZ=80.0;
  box(pavilionX,2.98,pavilionZ,6.9,.15,5.45,trim);
  box(pavilionX,2.88,pavilionZ,6.97,.10,5.49,tile,flat);
  for(const x of [pavilionX-3.07,pavilionX+3.07])for(const z of [pavilionZ-2.35,pavilionZ+2.35]){
    box(x,1.48,z,.13,2.96,.13,trim);
    block(x,z,.17,.17,0,3.0,true);
    box(x,2.52,z,.18,.22,.18,lamp,flat);
  }
  bench(pavilionX,78.38,Math.PI);
  bench(pavilionX,81.62,0);

  for(const [x,z] of [[-13.4,72.45],[-5.3,72.3],[5.3,71.9],[-13.8,86.55],[-5.8,87.2],[5.45,86.2]]){
    box(x,.30,z,1.53,.51,1.15,divider);
    block(x,z,1.55,1.19,0,.56);
    for(const i of [-1,0,1])ellipsoid(x+i*.39,.73+.055*(i+1),z,.43,.44,.52,foliage[i+2],flat);
    cylinder(x,1.35,z+.45,.035,.052,2.61,trim,flat,8);
    box(x,2.6,z+.45,.23,.19,.20,lamp,flat);
  }
  const board=paintedSign.wayfinding(['PARK WALK COMMONS','FOUNTAIN  ·  COVERED SEATING'],1024,230);
  box(right-1.37,1.86,73.18,2.46,.56,.097,trim);
  for(const side of [-1,1]){
    mesh(new THREE.PlaneGeometry(2.43,.52),board,right-1.37,1.86,73.18+side*.052,
      {rotation:[0,side<0?Math.PI:0,0],shadow:false});
    box(right-1.37+1.05*side,.93,73.18,.085,1.86,.085,trim);
    block(right-1.37+1.05*side,73.18,.10,.10,0,2.03);
  }
}
