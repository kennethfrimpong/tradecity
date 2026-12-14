import * as T from 'three';
import {mallLevels} from './mall-layout.js';
import {galleryFit,wingShops} from './mall-wing-layout.js';

// The street renderer moves a small pool of real lights between these anchors.
// Soft reflections and cove lighting remain visible beyond that pool on phones.
export function mallLighting(b,scene){
  const anchors=[],signs=[];
  function lamp(x,y,z,day,night,storey,color=0xffdfb4,distance=8.4){
    const source=new T.PointLight(color,day,distance,1.86);
    source.position.set(x,y,z);
    source.userData.mallLevel=storey;
    scene.add(source);
    anchors.push({source,day,night});
  }
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  const falloff=ctx.createRadialGradient(64,64,0,64,64,64);
  for(const [at,a] of [[0,1],[.22,.68],[.52,.23],[.78,.045],[1,0]])
    falloff.addColorStop(at,'rgba(255,255,255,'+a+')');
  ctx.fillStyle=falloff;
  ctx.fillRect(0,0,128,128);
  const wash=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,color:0xffbd75,opacity:.1,toneMapped:false,side:T.DoubleSide});
  wash.forceSinglePass=true;
  const glow=(x,y,z,w,h,rx=0,ry=0)=>b.mesh(new T.PlaneGeometry(w,h),wash,x,y,z,{shadow:false,rotation:[rx,ry,0]});
  const pool=(x,y,z,w,d)=>glow(x,y,z,w,d,-Math.PI/2);
  // Grazing light falls off along each rib, so the entrance reads from across the street.
  const strip=document.createElement('canvas');
  strip.width=4;strip.height=128;
  const st=strip.getContext('2d'),ramp=st.createLinearGradient(0,0,0,128);
  for(const [at,tint] of [[0,'#ffdda0'],[.22,'#63320d'],[.45,'#190a03'],[.76,'#8d501c'],[1,'#fff0be']])ramp.addColorStop(at,tint);
  st.fillStyle=ramp;st.fillRect(0,0,4,128);
  const texture=new T.CanvasTexture(strip);texture.colorSpace=T.SRGBColorSpace;
  const fin=new T.MeshStandardMaterial({color:0xdfcba5,metalness:.23,roughness:.39,emissive:0xffdfaf,
    emissiveMap:texture,emissiveIntensity:.12});
  for(const x of [-8,-4,0,4,8]){
    pool(x,.011,20.72,6,2.46);
    glow(x,3.12,20.17,6,.58);
  }
  for(const x of [-6,0,6])lamp(x,2.94,20.41,5,26,0,0xffd69f,8);
  for(const s of [-1,1]){
    glow(2.92*s,7.9,20.68,.99,12);
    glow(11.65*s,7.9,20.68,.99,12);
    for(const x of [4.5,7.6,10.35])glow(x*s,12.39,20.65,5,.99);
  }
  for(const {y,number} of mallLevels){
    for(const s of [-1,1]){
      for(const z of [30.35,38.95]){
        const x=s*(number===0&&s>0&&z===30.35?4.43:5.48);
        lamp(x,y+2.79,z,7,number===0&&s>0&&z===30.35?11:15,number,0xffe5c6,7.2);
        pool(x,y+.031,z,4.6,7.3);
        glow(5.22*s,y+3.71,z,2.32,7.2,Math.PI/2);
      }
      for(const z of [28.7,32.2,35.7,39.2]){
        pool(5.1*s,y+.035,z,2.7,3.9);
        if(number)glow(3.42*s,y-.27,z,6.4,.56,0,Math.PI/2);
      }
      pool(s*2.55,y+.03,24.9,5.2,5);
    }
    lamp(0,y+3.32,25.45,12,25,number);
    lamp(1.45,y+3.23,43.2,10,22,number);
  }
  lamp(0,4.05,30.36,18,31,0,0xffddab,10);
  lamp(0,7.62,34.98,14,29,1);
  lamp(0,11.36,38.55,16,30,2);
  for(const y of [0,4.12]){
    glow(-2.5,y+2.10,48.38,6.36,4.6);
    pool(-4.61,y+2.083,45.61,2.06,4.68);
  }
  pool(0,4.15,35.15,8,2.27);
  pool(0,.036,30.36,6,6);
  for(const x of [-1.38,1.38])pool(x,.013,35.3,1.55,8);
  // Light the garden wing entrances from the shop side of the glass.
  for(const {x,level,face,side} of wingShops){
    const y=mallLevels[level].y;
    lamp(x,y+3.27,face+.85*side,7,17,level,0xffe6c7,7);
    pool(x,y+.039,face,11,4.7);
    glow(x,y+2.78,face-side*.14,galleryFit.width-.25,1.25);
    for(const dx of [-5.24,5.24]){
      glow(x+dx,y+1.55,face+side*6.69,5.4,3.75);
      pool(x+dx,y+.047,face+side*5.2,5,4.7);
    }
  }
  return {fin,glow,
    sign(material){
      material.emissiveMap=material.map;
      material.emissive.set(0xfff2dc);
      signs.push(material);
    },
    setNight(t){
      for(const {source,day,night} of anchors)source.intensity=day+(night-day)*t;
      for(const sign of signs)sign.emissiveIntensity=.13+.45*t;
      wash.opacity=.085+.27*t;
      fin.emissiveIntensity=.08+1.9*t;
    }
  };
}
