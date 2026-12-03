import * as THREE from 'three';
import { terraceShops } from './terrace-shops.js';

export function buildTerraceShops({box,block,floor,cylinder,mesh},m,paintedSign) {
  const paint=(color,properties={})=>new THREE.MeshStandardMaterial({color,roughness:.78,...properties});
  const plaster=paint('#d6c3a2'), wood=paint('#764d35'), glass=paint('#507b70',{transparent:true,opacity:.46});
  const light=paint('#fff0c2',{emissive:'#ffbd67',emissiveIntensity:.75});
  for(const shop of terraceShops){
    const {x,z}=shop, siding=paint(shop.color), trim=paint(shop.trim);
    floor(x-.32,z,5,4.15,.038,m.paver[1],.12);
    floor(x-3.8,z,2.1,2.4,.035,m.paver[1],.09);
    const wall=(dx,dz,w,d,h,material=siding)=>{
      box(x+dx,h/2,z+dz,w,h,d,material);
      block(x+dx,z+dz,w,d,0,h,true);
    };
    wall(2,0,.16,3.86,2.82);
    for(const side of [-1,1]){
      wall(0,side*1.88,4,.15,2.82,plaster);
      wall(-1.97,side*1.45,.18,.83,.95);
      box(x-1.97,1.65,z+side*1.45,.065,1.25,.80,glass);
      box(x-1.97,1.38,z+side*.995,.14,2.76,.12,trim);
      block(x-1.97,z+side*.995,.15,.12,0,2.76);
      box(x-2.09,.98,z+side*1.45,.34,.09,.87,trim);
    }
    box(x-.1,2.89,z,4.44,.22,4.02,siding);
    box(x-2.14,2.58,z,.22,.60,4.0,siding);
    box(x-2.60,2.42,z,.96,.07,4.02,trim);
    for(const dz of [-1.3,1.3])box(x-2.49,2.37,z+dz,.51,.034,.055,light);
    const sign=paintedSign([
      {text:shop.name,y:63,size:66,family:'Georgia',weight:700,color:'#fff0cc'},
      {text:shop.subtitle,y:134,size:38,family:'"Barlow Condensed"',weight:750,color:shop.trim},
    ],shop.color,1050,170);
    sign.emissive.set('#f5e4c3');sign.emissiveIntensity=.24;
    mesh(new THREE.PlaneGeometry(3.72,.62),sign,x-2.266,2.72,z,{rotation:[0,-Math.PI/2,0],shadow:false});
    wall(.88,.22,.61,2.78,.90,wood);
    box(x+.88,.93,z+.22,.73,.08,2.90,trim);
    box(x+.84,.52,z+.22,.04,.32,2.48,siding);
    box(x+.63,1.04,z-.89,.22,.16,.27,siding);
    box(x+1.71,1.43,z,.32,1.09,3.2,siding);
    for(const h of [1.13,1.57,2.01]){
      box(x+1.47,h,z,.46,.063,3.23,trim);
      for(let i=0;i<11;i++){
        const dz=(i-5)*.26;
        const item=paint([shop.trim,'#b75b45','#728357','#cb9a55'][i%4]);
        if(shop.food){
          cylinder(x+1.4,h+.133,z+dz,.052,.062,.22,item,{shadow:false},10);
          cylinder(x+1.4,h+.251,z+dz,.031,.032,.025,trim,{shadow:false},9);
        }else{
          box(x+1.39,h+.14,z+dz,.23,.21,.21,item,{shadow:false});
          box(x+1.269,h+.14,z+dz,.007,.10,.12,i%2?siding:trim,{shadow:false});
        }
      }
    }
  }
}
