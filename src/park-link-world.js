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
    const end=side<0?107.8:105.86, start=48.61;
    for(let a=start;a<end;a+=4.9){
      const stop=Math.min(end,a+4.9), z=(a+stop)/2, length=stop-a;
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
      const lampX=x-side*.36;
      cylinder(lampX,1.31,z,.037,.052,2.59,trim,flat,8);
      box(lampX,2.53,z,.23,.19,.20,lamp,flat);
      box(lampX,2.65,z,.29,.07,.28,trim,flat);
      block(lampX,z,.11,.11,0,2.65);
    }
  }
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
