import {CanvasTexture} from 'three';
import shea from './assets/merchants/nkuto-2022-05-img_1488-scaled.webp';
import meal from './assets/merchants/wura-2e0281dd.webp';

export function houseBoard(key){
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;
  const c=canvas.getContext('2d'),texture=new CanvasTexture(canvas);
  const fill=(ink,x=0,y=0,w=1024,h=512)=>{c.fillStyle=ink;c.fillRect(x,y,w,h)};
  function line(label,baseline,size,ink,font='Arial',weight=700,width=560){
    c.fillStyle=ink;c.textAlign='left';c.textBaseline='alphabetic';
    c.font=weight+' '+size+'px '+font;c.fillText(label,49,baseline,width);
  }
  if(key==='wura'||key==='haven'){
    const skincare=key==='haven';
    const base=skincare?'#123e34':'#ad101b',ink=skincare?'#fff1d9':'#fffaf5';
    fill(base);
    line(skincare?'SHEA SKINCARE':'OPENING SOON',91,37,ink);
    line(skincare?'Nkuto':'Waakye',231,skincare?124:101,ink,'Georgia');
    line(skincare?'Haven':'Wura',343,124,ink,'Georgia');
    line(skincare?'Worldwide shipping':'Rice, beans & shito',449,43,ink,'Arial',500);
    const img=new Image();
    img.onload=()=>{
      const w=img.naturalWidth,h=img.naturalHeight,d=Math.min(w,h);
      c.save();c.beginPath();c.arc(808,256,303,0,Math.PI*2);c.clip();
      c.drawImage(img,(w-d)/2,(h-d)/2,d,d,505,-47,606,606);
      c.restore();texture.needsUpdate=true;
    };
    img.src=skincare?shea:meal;
  }else if(key==='drive'){
    fill('#004f49');
    c.lineWidth=124;c.strokeStyle='#063837';
    c.beginPath();c.moveTo(664,583);c.bezierCurveTo(603,204,1083,360,929,-80);c.stroke();
    c.lineWidth=7;c.strokeStyle='#ffdf64';c.setLineDash([38,28]);c.stroke();
    line('DriverGuide',98,53,'#ffde70');
    line('Learn the',225,107,'#fcfff7');line('road rules',331,107,'#fcfff7');
    line('iPhone + Android',393,33,'#a9e6d6');
    line('driverguide.app',463,44,'#ffffff');
  }else{
    fill('#c4e2ff');
    line('SI Pets',103,68,'#151931');
    line('Desktop pets',244,86,'#151931');line('for your Mac',335,86,'#151931');
    line('sipets.app',455,50,'#151931');
    const disc=(x,y,r,color)=>{c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=color;c.fill()};
    const dark='#291c2b',fur='#f49f61';
    c.lineWidth=10;c.strokeStyle=dark;c.lineJoin='round';c.lineCap='round';
    c.beginPath();c.moveTo(658,256);c.lineTo(679,95);c.lineTo(771,162);c.lineTo(856,160);c.lineTo(946,95);c.lineTo(966,254);
    c.bezierCurveTo(999,464,631,464,658,256);c.fillStyle=fur;c.fill();c.stroke();
    disc(748,266,14,dark);disc(879,266,14,dark);disc(812,296,11,dark);
    c.beginPath();c.moveTo(782,314);c.quadraticCurveTo(799,332,812,304);c.quadraticCurveTo(827,332,841,314);c.stroke();
    for(const s of [-1,1])for(const y of [299,328]){
      c.beginPath();c.moveTo(812+s*100,y);c.lineTo(812+s*183,y+(y-310)*.55);c.stroke();
    }
  }
  return texture;
}
