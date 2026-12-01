import * as THREE from 'three';

import { fabricEditions, printEdition } from './boutique-fabrics.js';

const palettes = {
  coral: ['#eacb9a', '#b45142', '#642b32', '#283637', '#f6dbab'],
  indigo: ['#192942', '#335273', '#d9c9a5', '#aa7b4a', '#899ca3'],
  gold: ['#282b29', '#c28a31', '#873b31', '#2a5748', '#f0c969'],
  royal: ['#382334', '#d79330', '#aa4624', '#244b63', '#ffd975'],
  wrapper: ['#242738', '#d69c41', '#84373c', '#286254', '#eec879'],
  ankara: ['#135f59', '#e39a42', '#993c36', '#294761', '#f6dfad'],
  linen: ['#c9b69a', '#b29976', '#e5d4b4', '#a89074', '#bfae91'],
  twill: ['#272e36', '#394652', '#546272', '#303645', '#41474e'],
};

const textiles = new Map();
const surface = size => Object.assign(document.createElement('canvas'), {width:size,height:size});
function noise(x,y) {
  const n=Math.sin(x*127.1+y*311.7)*43758.5453123;
  return n-Math.floor(n);
}
function polygon(ctx, points, color) {
  ctx.fillStyle=color;
  ctx.beginPath();
  for(const [x,y] of points)ctx.lineTo(x,y);
  ctx.closePath();
  ctx.fill();
}
function diamonds(ctx, colors, x, y, size) {
  const [paper,coral,wine,ink,cream]=colors;
  const diamond=(r,tone)=>polygon(ctx,[[x,y-r],[x+r,y],[x,y+r],[x-r,y]],tone);
  diamond(size*.42,wine);
  diamond(size*.375,cream);
  diamond(size*.348,coral);
  diamond(size*.258,wine);
  diamond(size*.219,paper);
  diamond(size*.143,ink);
  diamond(size*.083,cream);
  for(const side of [-1,1])for(const direction of [-1,1]){
    const i=x+size*.25*side,j=y+size*.25*direction,r=size*.065;
    polygon(ctx,[[i,j-r],[i+r,j],[i,j+r],[i-r,j]],wine);
    ctx.fillStyle=coral;ctx.fillRect(i-2,j-2,4,4);
  }
  for(let i=0;i<4;i++) {
    const a=i*Math.PI/2, sx=Math.cos(a),sy=Math.sin(a), px=x+sx*size*.46,py=y+sy*size*.46;
    polygon(ctx,[[px+sx*4,py+sy*4],[px-sy*4,py+sx*4],[px-sx*4,py-sy*4],[px+sy*4,py-sx*4]],ink);
  }
}
function strip(ctx, colors, x, width, size) {
  const selected=Math.round(x/width);
  const [ink,gold,brick,forest,honey]=colors;
  ctx.fillStyle=selected%2 ? brick:forest;ctx.fillRect(x,0,width,size);
  for(const edge of [5,17,width-19,width-9]) {
    ctx.fillStyle=edge%2 ? ink:gold;ctx.fillRect(x+edge,0,3,size);
  }
  for(let y=-width;y<size;y+=width){
    const base=y+(selected%2)*width*.5;
    ctx.fillStyle=honey;ctx.fillRect(x+25,base+18,width-50,5);
    ctx.fillStyle=ink;ctx.fillRect(x+22,base+23,width-44,width*.57);
    for(let step=0;step<5;step++){
      const sx=x+29+step*6, sy=base+29+step*8;
      ctx.fillStyle=step%2?honey:gold;ctx.fillRect(sx,sy,width-58-step*12,5);
      ctx.fillRect(sx,base+width-8-step*7,width-58-step*12,3);
    }
    diamonds(ctx,[gold,honey,brick,forest,honey],x+width/2,base+width*.59,width*.33);
  }
}

export function boutiqueTextile(kind) {
  if(textiles.has(kind))return textiles.get(kind);
  const edition=Object.values(fabricEditions).flat().find(item=>item.key===kind && item.colors);
  const colors=edition?.colors ?? palettes[kind], size=1024, sheet=surface(size), texture=sheet.getContext('2d');
  texture.fillStyle=colors[0];
  texture.fillRect(0,0,size,size);
  if(edition) printEdition(texture,edition,size);
  else if(kind==='coral') {
    for(let y=-64;y<size+128;y+=128)for(let x=-64;x<size+128;x+=128) {
      diamonds(texture,colors,x+((y+64)/128%2)*64,y,128);
    }
  } else if(kind==='indigo') {
    for(let x=0;x<size;x+=128) {
      const pair=(x/128)%2;
      for(const [offset,width,index] of [[0,5,0],[5,4,4],[12,19,1],[34,2,3],[47,7,2],[58,2,4],[68,21,1],[91,4,3],[101,10,2],[117,7,1]]) {
        texture.fillStyle=colors[index];texture.fillRect(x+offset+(index===2?pair*2:0),0,width,size);
      }
      for(let y=2;y<size;y+=11){
        const phase=Math.sin(y*.148);
        texture.fillStyle='#f7e6bd8c';texture.fillRect(x+3,y+phase,3.5,5);
        texture.fillStyle=y%22===2?'#e3e0ce48':'#afc1c324';texture.fillRect(x+8,y+.8,115,1);
        texture.fillStyle='#12304b38';texture.fillRect(x+8,y+3,115,1);
      }
    }
  } else if(kind==='wrapper'){
    const [blue,gold,plum,green,honey]=colors;
    const width=128;
    for(let x=0;x<size;x+=width){
      const lane=x/width;
      const wash=lane%4===1?green:lane%4===3?plum:blue;
      texture.fillStyle=wash;texture.fillRect(x,0,width,size);
      for(const seam of [3,9,21,109,117,123]){
        texture.fillStyle=seam===21||seam===109?honey:gold;
        texture.fillRect(x+seam,0,seam%3===0?2:3,size);
      }
      for(let y=-160;y<size+160;y+=160){
        const top=y+(lane%2)*80,cx=x+width/2;
        const index=Math.floor(y/160);
        if((Math.abs(index)+lane)%3===1) {
          for(const [offset,size,color] of [[28,9,lane%2 ? green : blue],[37,4,plum],[42,12,honey],[56,5,wash],
            [62,5,gold],[69,12,green],[84,4,plum],[91,9,honey]]) {
            texture.fillStyle=color;texture.fillRect(x+offset,top+7,size,139);
          }
          for(const y1 of [top+11,top+139]){
            texture.fillStyle=plum;texture.fillRect(x+26,y1,75,7);
            texture.fillStyle=gold;texture.fillRect(x+26,y1+3,75,2);
          }
          continue;
        }
        texture.fillStyle=gold;texture.fillRect(x+27,top+10,74,8);
        texture.fillStyle=green;texture.fillRect(x+28,top+20,72,34);
        for(let i=0;i<5;i++){
          texture.fillStyle=i%2?gold:honey;
          const tail=i%2?i*2:0;
          texture.fillRect(x+32+tail,top+26+i*5,64-tail*2,2.5);
        }
        polygon(texture,[[cx,top+55],[cx+40,top+86],[cx,top+117],[cx-40,top+86]],gold);
        polygon(texture,[[cx,top+62],[cx+28,top+86],[cx,top+110],[cx-28,top+86]],wash);
        polygon(texture,[[cx,top+69],[cx+20,top+86],[cx,top+103],[cx-20,top+86]],plum);
        for(let i=0;i<5;i++){
          const bar=8+4*(2-Math.abs(i-2));
          texture.fillStyle=honey;texture.fillRect(cx-bar/2,top+78+i*3,bar,2);
        }
        for(const y1 of [top+124,top+132,top+140]) {
          for(let i=0;i<7;i++){
            texture.fillStyle=(i+Math.round(y1/8))%2?gold:blue;
            texture.fillRect(x+29+i*10,y1,9,7);
          }
        }
      }
    }
  } else if(kind==='gold'||kind==='royal') {
    for(let x=0;x<size;x+=128)strip(texture,colors,x,128,size);
  } else if(kind==='ankara'){
    const [teal,gold,rust,blue,cream]=colors;
    for(let y=-128;y<size+224;y+=256)for(let x=-128;x<size+224;x+=256){
      const cx=x+(Math.floor(y/256)%2)*128,cy=y;
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6, stroke=80+(i%2)*22;
        texture.save();texture.translate(cx,cy);texture.rotate(a);
        texture.beginPath();texture.moveTo(0,8);texture.bezierCurveTo(-18,30,-23,67,0,stroke);texture.bezierCurveTo(23,67,18,30,0,8);
        texture.fillStyle=i%2?blue:rust;texture.fill();texture.strokeStyle=gold;texture.lineWidth=2.4;texture.stroke();
        texture.beginPath();texture.moveTo(0,24);texture.quadraticCurveTo(-12,49,0,stroke-12);
        texture.strokeStyle=cream;texture.lineWidth=2;texture.stroke();
        for(let j=0;j<4;j++){
          texture.fillStyle=j%2?teal:gold;texture.fillRect(j%2?-5:4,40+j*9,3,4);
        }
        texture.restore();
      }
      diamonds(texture,[gold,rust,teal,blue,cream],cx,cy,49);
    }
    for(let i=0;i<65;i++){
      let x=noise(i,3)*size,y=noise(17,i)*size;
      const branches=3+Math.floor(noise(i,36)*5);
      texture.strokeStyle=i%2?'#10444238':'#f1cc9131';
      texture.lineWidth=.7+noise(i,17);
      texture.beginPath();texture.moveTo(x,y);
      for(let branch=0;branch<branches;branch++){
        x+=4+noise(i,branch)*10;
        y+=(noise(branch+13,i)-.5)*17;
        texture.lineTo(x,y);
      }
      texture.stroke();
    }
  } else {
    for(let y=0;y<size;y+=11)for(let x=0;x<size;x+=11) {
      texture.fillStyle=colors[Math.floor(noise(x,y)*colors.length)];
      texture.globalAlpha=kind==='linen'?.19:.11;
      texture.fillRect(x,y,7,9);
    }
    texture.globalAlpha=1;
  }
  for(let row=0;row<size;row+=3) {
    texture.strokeStyle=row%6?'#08060320':'#ffefd02e';
    texture.beginPath();texture.moveTo(0,row+noise(4,row));texture.lineTo(size,row+noise(4,row+1));texture.stroke();
  }
  for(let col=0;col<size;col+=3) {
    texture.fillStyle=col%6?'#0907021d':'#fff5d739';
    texture.fillRect(col,0,1,size);
  }
  const map=new THREE.CanvasTexture(sheet);
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  const bumpSheet=surface(256), bumpCtx=bumpSheet.getContext('2d'), relief=bumpCtx.createImageData(256,256);
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    const i=(x+256*y)*4;
    const value=124+48*Math.sin(Math.PI*x/2)*Math.sin(Math.PI*y/2)+12*noise(x,y);
    relief.data.set([value,value,value,255],i);
  }
  bumpCtx.putImageData(relief,0,0);
  const bumpMap=new THREE.CanvasTexture(bumpSheet);
  bumpMap.wrapS=bumpMap.wrapT=THREE.RepeatWrapping;
  const material=new THREE.MeshStandardMaterial({map,bumpMap,bumpScale:.0011,roughness:.94,side:THREE.DoubleSide});
  textiles.set(kind,material);
  return material;
}
