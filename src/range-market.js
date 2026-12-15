import {openingSoon} from './accra-brand-catalog.js';
import {openingFrontage} from './opening-frontage.js';
import * as THREE from 'three';
import { marketStalls } from './range-market-layout.js';
import { marketMerchant } from './district.js';
import { shopReach, shopServiceArea } from './shop-reach.js';
import { brandImage } from './accra-brand-media.js';
import { accraBrands } from './accra-brand-catalog.js';

const finish=color=>new THREE.MeshStandardMaterial({color,roughness:.77});
const west={rotation:[0,-Math.PI/2,0],shadow:false};

function fascia(shop,background){
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=196;
  const ctx=canvas.getContext('2d');
  const reach=shopReach(shopServiceArea(shop));
  const brand=accraBrands[shop.id];
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  function paint(logo){
    ctx.fillStyle=background;ctx.fillRect(0,0,1024,196);
    ctx.strokeStyle='#fff0c088';ctx.lineWidth=3;ctx.strokeRect(10,10,1004,176);
    const center=logo?599:512;
    if(logo){
      if(shop.id==='skin-gourmet'){ctx.fillStyle='#ffefd7';ctx.fillRect(34,24,220,148);}
      const scale=Math.min(200/logo.width,146/logo.height);
      const w=scale*logo.width,h=scale*logo.height;
      ctx.drawImage(logo,144-w/2,98-h/2,w,h);
    }
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff7e8';
    ctx.font='bold 83px Georgia, serif';ctx.fillText(shop.name,center,76,logo?676:935);
    ctx.font='700 29px Manrope, sans-serif';
    const area=reach?.scope==='global'?'Global shipping':reach?reach.label+' only':'';
    ctx.fillText([shop.category,area].filter(Boolean).join('    /    ').toUpperCase(),center,146,logo?695:920);
    map.needsUpdate=true;
  }
  paint();
  const src=brandImage(brand.logo);
  if(src&&shop.name.toLowerCase()===brand.name.toLowerCase()){
    const logo=new Image();logo.onload=()=>paint(logo);logo.src=src;
  }
  return new THREE.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.32});
}

export function buildRangeMarket(b,m){
  const oak=finish('#995f3d'),cedar=finish('#613825'),cream=finish('#f6e3bb'),tile=finish('#c59668');
  const bronze=finish('#42352c'),stone=finish('#dfc6a0'),green=finish('#3e6743'),sage=finish('#77954e');
  const globe=new THREE.MeshStandardMaterial({color:0xffe0af,emissive:0xffae45,emissiveIntensity:.9});
  const flat={shadow:false};
  b.floor(-21.31,84.7,6.56,11.38,.047,m.paver[1],.09);
  b.floor(-19.59,84.7,3.14,10.9,.098,stone,.13);
  // Two recessed shop bays under a continuous ribbed canopy.
  b.wall(-18.08,1.79,84.7,.18,3.46,10.95,cream);
  b.wall(-19.66,3.42,84.7,3.57,.22,11.21,cedar);
  for(let i=0;i<=44;i++)b.box(-19.66,3.545,79.2+i*.25,3.58,.05,.041,oak,flat);
  for(const z of [79.3,84.7,90.1]){
    b.wall(-19.58,1.74,z,3.1,3.32,.17,stone);
    b.box(-21.15,1.75,z,.25,3.36,.25,cedar);
    for(let i=0;i<13;i++)b.box(-21.29,.21+i*.245,z,.04,.205,.26,oak,flat);
    b.cylinder(-21.68,.265,z,.32,.215,.46,tile,flat,16);
    b.cylinder(-21.68,.49,z,.337,.337,.09,stone,flat,16);
    b.block(-21.68,z,.62,.62,.04,.76);
    for(let i=0;i<16;i++){
      const a=i*2.39996;
      b.ellipsoid(-21.68+Math.cos(a)*.19,.68+(i%5)*.077,z+Math.sin(a)*.19,.083,.36,.082,
        i%2?green:sage,{rotation:[Math.sin(a)*.72,0,-Math.cos(a)*.72]});
    }
  }
  for(const {slot,z,color} of marketStalls){
    const shop=marketMerchant(slot),food=slot==='ama',paint=finish(color);
    b.wall(-20.75,.53,z,.77,.93,5.24,cedar);
    b.box(-20.76,1.04,z,.93,.105,5.28,cream);
    for(let i=0;i<34;i++)b.box(-21.15,.55,z-2.48+i*.15,.05,.8,.10,oak,flat);
    for(const y of [.21,.92])b.box(-21.19,y,z,.05,.033,5.25,bronze,flat);
    for(const y of [.98,1.49,1.98]){
      b.box(-18.44,y,z,.52,.066,4.7,cedar);
      for(let j=0;j<14;j++){
        const zz=z-2.18+.33*j,h=food?.20+.045*(j%3):j%4===0?.26:.14;
        const r=food?.072:.108;
        b.cylinder(-18.55,y+.034+h/2,zz,r,r,h,[cream,tile,paint,green][(j+Math.round(y*2))%4],flat);
        b.cylinder(-18.55,y+.056+h,zz,r*1.03,r*1.03,.043,food?cream:bronze,flat);
      }
    }
    for(const side of [-1,1]){
      for(let j=-2;j<=2;j++){
        const zz=z+side*1.76+j*.23;
        b.cylinder(-20.88,1.16,zz,.10,.09,.14,food?cream:tile,flat,16);
        b.cylinder(-20.88,1.244,zz,.105,.105,.035,food?paint:bronze,flat,16);
      }
      b.cylinder(-20.3,2.8,z+side*1.6,.015,.015,.96,bronze,flat);
      b.cylinder(-20.3,2.34,z+side*1.6,.08,.235,.13,bronze);
      b.ellipsoid(-20.3,2.25,z+side*1.6,.106,.093,.106,globe,flat);
    }
    b.mesh(new THREE.PlaneGeometry(5.08,.94),fascia(shop,color),-21.47,3.09,z,west);
    b.box(-21.3,3.09,z,.30,.98,5.26,bronze);
    for(let i=0;i<19;i++){
      const zz=z-2.52+i*.28,cloth=i%2?cream:paint;
      b.box(-21.72,2.47,zz,1.14,.045,.282,cloth,{rotation:[0,0,.20]});
      b.box(-22.274,2.29,zz,.043,.15,.282,cloth,flat);
      b.ellipsoid(-22.274,2.214,zz,.022,.064,.141,cloth,flat);
    }
    if(openingSoon(slot))openingFrontage(b,{x:-21.26,y:1.08,z,width:5.22,height:1.28,base:1.08,yaw:-Math.PI/2,
      colour:paint,trim:cream,metal:cedar,brand:slot});
    b.block(-21.74,z,1.15,5.32,2.16,3.58,true);
  }
}
