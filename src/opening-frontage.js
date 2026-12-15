import * as T from 'three';

// Recessed metal shutter and a raised, enamel opening notice. Coordinates are
// measured at the bottom centre of the opening, facing the public approach.
export function openingFrontage(b,{x,y=0,z,width,height,yaw=0,colour,trim,metal,brand,base=0}){
  const s=Math.round(Math.sin(yaw)),c=Math.round(Math.cos(yaw));
  function part(u,v,d,w,h,t,m){
    b.box(x+c*u+s*d,y+v,z-s*u+c*d,w,h,t,m,{rotation:[0,yaw,0],shadow:false});
  }
  b.block(x,z,c?width:.14,c?.14:width,y,y+height,true);
  part(0,height/2,0,width,height,.09,metal);
  const n=Math.ceil(height/.086);
  for(let i=1;i<n;i++)part(0,height*i/n,.052,width,.012,.017,colour);
  for(const side of [-1,1]){
    part(side*(width/2-.047),height/2,.072,.09,height,.09,colour);
    part(side*(width/2-.096),height/2,.09,.012,height,.024,trim);
  }
  part(0,.065,.068,width,.115,.07,colour);
  part(0,height-.08,.085,width,.16,.11,colour);
  const w=Math.min(width*.82,3.24),h=w*.342,mid=Math.min(height-h*.5-.12,2.24-base);
  part(0,mid,.103,w+.06,h+.06,.083,trim);
  part(0,mid,.152,w,h,.025,colour);
  const panel=document.createElement('canvas');
  panel.width=1152;panel.height=394;
  const ctx=panel.getContext('2d');
  ctx.fillStyle=brand==='ama'?'#851528':'#103e36';
  ctx.fillRect(0,0,1152,394);
  ctx.strokeStyle='#f1ce8b';ctx.lineWidth=3;ctx.strokeRect(18,18,1116,358);
  ctx.textAlign='center';ctx.fillStyle='#ffdfab';
  ctx.font='bold 34px sans-serif';
  ctx.fillText(brand==='ama'?'W A A K Y E   W U R A':'S I P S   &   M U N C H I E S',576,94);
  ctx.fillStyle='#fff7ec';ctx.font='italic 154px Georgia,serif';
  ctx.fillText('Opening soon',576,259,1020);
  ctx.fillStyle='#f1ce8b';
  for(const u of [388,608])ctx.fillRect(u,318,156,3);
  ctx.translate(576,319);ctx.rotate(Math.PI/4);ctx.fillRect(-10,-10,20,20);
  const map=new T.CanvasTexture(panel);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  b.mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,toneMapped:false}),
    x+s*.167,y+mid,z+c*.167,{rotation:[0,yaw,0],shadow:false});
}
