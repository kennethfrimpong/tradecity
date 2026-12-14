export const adPalettes = {
  forest:['#1e3932','#f4dfad'],
  indigo:['#293751','#e5e4ff'],
  clay:['#603427','#ffdbac'],
};

export const artworkUrl = item => '/api/ad-placements/'+encodeURIComponent(item.id)+'/image/'+item.revision;
export const hasCreative = item => Boolean(item?.headline || item?.hasImage);
export const aspectFor = board => board.width ? board.width/(board.height??board.width/2)
  : board.id.startsWith('ludo-') ? 1 : 5;

export function drawSquare(ctx,image,x,y,size){
  const side=Math.min(image.naturalWidth,image.naturalHeight);
  ctx.drawImage(image,(image.naturalWidth-side)/2,(image.naturalHeight-side)/2,side,side,x,y,size,size);
}

// Studio and the street share the same artwork bounds.
export function drawArtwork(canvas, board, item, image) {
  const ratio=aspectFor(board);
  canvas.width=Math.round(1024*Math.min(1,ratio));
  canvas.height=Math.round(1024/Math.max(1,ratio));
  const {width:w,height:h}=canvas;
  const ctx=canvas.getContext('2d');
  const [base,ink]=adPalettes[item?.palette]??adPalettes.forest;
  ctx.fillStyle=item?.enabled===false?'#242b2a':base;
  ctx.fillRect(0,0,w,h);
  if(item?.enabled===false)return;
  if(image?.naturalWidth){
    if(board.id.startsWith('ludo-'))return drawSquare(ctx,image,0,0,w);
    const fit=Math.min(w/image.naturalWidth,h/image.naturalHeight);
    const iw=image.naturalWidth*fit,ih=image.naturalHeight*fit;
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(image,(w-iw)/2,(h-ih)/2,iw,ih);
    return;
  }
  const edge=Math.min(w,h)*.045;
  ctx.strokeStyle=ink;ctx.lineWidth=2;ctx.strokeRect(edge,edge,w-edge*2,h-edge*2);
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=ink;
  const line=(text,y,font)=>{ctx.font=font;ctx.fillText(text,w/2,h*y,w-edge*4);};
  const stock=!board.creative&&!item?.headline;
  const label=item?.headline||board.creative||'Games Terrace';
  const supporting=item?.byline||(stock?'TABLES A–D  ·  SHOPS →':'');
  const size=Math.min(h*.17,w*.14);
  const words=label.split(' '),lines=[''];
  ctx.font='bold '+size+'px Georgia';
  for(const word of words){
    const row=lines.at(-1);
    if(row && lines.length<3 && ctx.measureText(row+' '+word).width>w-edge*4)lines.push(word);
    else lines[lines.length-1]=(row+' '+word).trim();
  }
  line(stock?'ACCRA PARK':'SPONSORED',.18,'700 '+Math.min(h*.08,w*.055)+'px sans-serif');
  lines.forEach((row,i)=>line(row,.5+(i-(lines.length-1)/2)*size*1.1/h,'bold '+size+'px Georgia'));
  line(supporting,.81,'600 '+Math.min(h*.085,w*.065)+'px sans-serif');
}
