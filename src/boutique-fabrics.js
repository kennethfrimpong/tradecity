// Each alternative has its own repeat as well as a palette. The first swatch
// is the currently issued garment so the fitting room can compare against it.
export const fabricEditions = {
  'mens-kente-wrapper': [
    { key:'wrapper', name:'Jade & gold' },
    { key:'tide', name:'Volta steps', colors:['#162e46','#2f9089','#ecbb67','#cfe2cd','#ae613d'] },
    { key:'ember', name:'Ember lattice', colors:['#432537','#b55037','#efb865','#efdbc1','#613244'] },
  ],
  'fugu-indigo': [
    { key:'indigo', name:'Indigo stripe' },
    { key:'chalk', name:'Chalk & kola', colors:['#eadac0','#604538','#b4815e','#343c40','#bfae99'] },
    { key:'lagoon', name:'Lagoon rib', colors:['#193d45','#5eaaa6','#d7c49b','#233047','#986d4c'] },
  ],
  'ankara-dashiki': [
    { key:'ankara', name:'Teal fan' },
    { key:'orchard', name:'Orchard pods', colors:['#412e57','#bc6574','#edaa63','#ebd4ad','#736487'] },
    { key:'ripple', name:'Coastal ripple', colors:['#143e65','#459caa','#ebc066','#f4dbb7','#22627c'] },
  ],
};

export function printEdition(ctx, {key,colors:c}, size) {
  function rect(x,y,w,h,i) {ctx.fillStyle=c[i];ctx.fillRect(x,y,w,h);}
  rect(0,0,size,size,0);
  if(key==='tide' || key==='ember'){
    for(let lane=0;lane<8;lane++){
      const x=lane*128;
      rect(x+3,0,4,size,2);rect(x+118,0,3,size,3);
      for(let row=-1;row<8;row++){
        const y=row*128+(lane%2)*64;
        if(key==='tide'){
          rect(x+13,y+6,100,112,(lane+row)%2===0?1:0);
          for(let j=0;j<7;j++){
            rect(x+16+j*12,y+90-j*10,24,9,2);
            rect(x+16+j*12,y+78-j*10,14,4,3);
          }
          rect(x+14,y+111,98,3,4);
        } else {
          for(let j=0;j<9;j++){
            const width=8+12*(4-Math.abs(4-j));
            rect(x+64-width/2,y+12+j*12,width,9,j%2?2:1);
            rect(x+14,y+12+j*12,7,6,3);rect(x+106,y+12+j*12,7,6,3);
          }
          rect(x+24,y+114,80,4,1);
        }
      }
    }
  } else if(key==='chalk' || key==='lagoon'){
    for(let x=0;x<size;x+=128) {
      const bands=key==='chalk'?[[8,21,1],[12,2,3],[18,3,2],[40,3,1],[57,2,2],[74,9,1],[78,2,3],[104,1,4]]:
        [[4,2,2],[10,5,1],[22,30,3],[28,3,1],[39,3,1],[65,3,2],[72,2,4],[92,15,1],[99,2,2]];
      for(const [dx,w,i] of bands)rect(x+dx,0,w,size,i);
      for(let y=0;y<size;y+=16)rect(x+(key==='chalk'?24:69),y+(x%256?8:0),3,7,2);
    }
  } else {
    for(let row=-1;row<=8;row++)for(let col=-1;col<=8;col++){
      ctx.save();ctx.translate(col*128+(row%2)*64,row*128);
      if(key==='orchard'){
        ctx.rotate(((col+row)%2?1:-1)*.38);
        for(const sign of [-1,1]){
          ctx.save();ctx.scale(sign,1);ctx.beginPath();ctx.moveTo(0,42);
          ctx.bezierCurveTo(0,7,14,-49,49,-47);ctx.bezierCurveTo(52,-16,37,24,0,42);
          ctx.fillStyle=c[sign===1?1:4];ctx.fill();ctx.strokeStyle=c[2];ctx.lineWidth=3;ctx.stroke();
          for(let j=0;j<5;j++){ctx.beginPath();ctx.moveTo(5+j*5,29-j*11);ctx.quadraticCurveTo(20+j*5,28-j*10,27+j*4,11-j*11);ctx.strokeStyle=c[3];ctx.lineWidth=2;ctx.stroke();}
          ctx.restore();
        }
      } else {
        for(let i=0;i<5;i++){ctx.beginPath();ctx.ellipse(0,12,12+i*13,10+i*12,0,Math.PI,Math.PI*2);ctx.strokeStyle=c[[2,4,3,1,4][i]];ctx.lineWidth=i===3?13:4;ctx.stroke();}
        for(let j=-2;j<=2;j++){ctx.beginPath();ctx.arc(j*12,28+Math.abs(j)*3,3,0,Math.PI*2);ctx.fillStyle=c[2];ctx.fill();}
      }
      ctx.restore();
    }
  }
}
