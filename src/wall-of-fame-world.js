import {rankedName} from './competition.js';
import * as THREE from 'three';
import { wallOfFamePlace } from './accra-park-layout.js';
import { characterPortrait } from './character-portraits.js';
import { fameGames, fameModes, fameScore, playerInitials } from './wall-of-fame-data.js';

export function buildFameWall(builder) {
  const [x,z]=wallOfFamePlace.look;
  const {box,block,mesh}=builder;
  const wood=new THREE.MeshStandardMaterial({color:'#50382e',roughness:.68});
  const stone=new THREE.MeshStandardMaterial({color:'#434e44',roughness:.81});
  const brass=new THREE.MeshStandardMaterial({color:'#bb924f',metalness:.42,roughness:.5});
  const light=new THREE.MeshStandardMaterial({color:'#ffddaa',emissive:'#da9b55',emissiveIntensity:.75});
  const canvas=document.createElement('canvas');
  canvas.width=1080;canvas.height=600;
  const context=canvas.getContext('2d');
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=4;
  const screen=new THREE.MeshBasicMaterial({map:texture,toneMapped:false});
  const width=3.44,height=1.91,y=1.82;
  box(x,.15,z,3.76,.3,.58,stone);
  box(x,.55,z,3.43,.62,.31,stone);
  box(x,y,z,3.58,2.02,.25,wood);
  box(x,2.87,z,3.67,.09,.42,wood);
  box(x,2.83,z,3.35,.025,.41,brass);
  block(x,z,3.76,.58,0,2.92);
  for(const sign of [-1,1]){
    mesh(new THREE.PlaneGeometry(width,height),screen,x,y,z+sign*.132,
      {rotation:[0,sign===1?0:Math.PI,0],shadow:false});
    box(x,2.81,z+sign*.178,2.92,.023,.035,light);
  }
  let entries=[], index=0, nextPage=0;
  const pictures=new Map();
  function photo(look){
    const url=characterPortrait(look);
    if(!url)return null;
    if(!pictures.has(url)){
      const image=new Image();
      pictures.set(url,image);
      image.onload=paint;
      image.src=url;
    }
    return pictures.get(url);
  }
  function portrait(name,look,x,y,width,height){
    const image=photo(look);
    context.fillStyle='#37463f';
    context.fillRect(x,y,width,height);
    if(image?.naturalWidth){
      const crop=Math.min(image.naturalWidth,image.naturalHeight);
      const ratio=width/height;
      const w=ratio<1?crop*ratio:crop, h=ratio<1?crop:crop/ratio;
      context.drawImage(image,(image.naturalWidth-w)*.5,(image.naturalHeight-h)*.35,w,h,x,y,width,height);
    }else{
      context.fillStyle='#e5cca0';context.textAlign='center';context.font='bold 36px Georgia';
      context.fillText(playerInitials(name),x+width/2,y+height/2+12,width*.9);
    }
  }
  function plaque(row,left,top,width,height,game){
    const gold=context.createLinearGradient(left,top,left+width,top+height);
    gold.addColorStop(0,'#ebca8e');gold.addColorStop(.5,'#8c6236');gold.addColorStop(1,'#cdab74');
    context.fillStyle='#211c19';context.fillRect(left+5,top+7,width,height);
    context.fillStyle=gold;context.fillRect(left,top,width,height);
    context.fillStyle='#3b2b23';context.fillRect(left+5,top+5,width-10,height-10);
    const gap=3, frame=10, cells=row.names.length, cols=cells>1?2:1, rows=Math.ceil(cells/cols);
    const photoWidth=(width-frame*2-gap*(cols-1))/cols;
    const photoHeight=(height-100-gap*(rows-1))/rows;
    row.names.forEach((name,i)=>portrait(name,row.looks?.[i],left+frame+(i%cols)*(photoWidth+gap),
      top+frame+Math.floor(i/cols)*(photoHeight+gap),photoWidth,photoHeight));
    context.fillStyle='#1c2d27';context.fillRect(left+10,top+10,52,38);
    context.textAlign='center';context.fillStyle='#ffe6b5';context.font='700 24px system-ui';
    context.fillText('#'+row.rank,left+36,top+37);
    context.fillStyle='#c5a06b';context.fillRect(left+12,top+height-81,width-24,67);
    context.fillStyle='#241b16';context.font='bold 28px Georgia';
    context.fillText(rankedName(row),left+width/2,top+height-50,width-40);
    context.font='700 19px system-ui';
    context.fillText(fameScore(game,row),left+width/2,top+height-26,width-40);
  }
  function paint(){
    const backdrop=context.createRadialGradient(540,160,40,540,200,680);
    backdrop.addColorStop(0,'#34493b');backdrop.addColorStop(1,'#172820');
    context.fillStyle=backdrop;context.fillRect(0,0,1080,600);
    context.strokeStyle='#b69157';context.lineWidth=2;context.strokeRect(14,14,1052,572);
    context.textAlign='center';context.fillStyle='#e6c78f';context.font='700 22px system-ui';
    context.fillText('GAMES TERRACE  /  ACCRA',540,57);
    context.fillStyle='#fff2d7';context.font='bold 64px Georgia';context.fillText('Wall of Fame',540,128);
    if(entries.length){
      const {game,mode,rows}=entries[index];
      context.fillStyle='#e1c594';context.font='700 24px system-ui';
      context.fillText(game.name+'  ·  '+fameModes[mode],540,175,930);
      const plaques=rows.slice(0,3), gap=23, cardWidth=268;
      const left=(1080-(plaques.length*cardWidth+(plaques.length-1)*gap))/2;
      plaques.forEach((row,i)=>plaque(row,left+i*(cardWidth+gap),205,cardWidth,306,game.id));
    }else{
      context.fillStyle='#e8d9b9';context.font='600 27px system-ui';
      context.fillText('This week’s honorees appear here',540,330);
    }
    context.textAlign='center';context.fillStyle='#dfc691';context.font='700 18px system-ui';
    context.fillText('OPEN FOR WEEKLY STANDINGS',540,563);
    texture.needsUpdate=true;
  }
  paint();
  return {
    setBoard(board){
      const selected=entries[index];
      const ranked=new Map(board.games.map(item=>[item.id,item.groups]));
      entries=fameGames.flatMap(game=>game.modes.flatMap(mode=>{
        const rows=ranked.get(game.id)?.[mode];
        return rows?.length?[{game,mode,rows}]:[];
      }));
      index=Math.max(0,entries.findIndex(entry=>entry.game.id===selected?.game.id&&entry.mode===selected?.mode));
      nextPage=Date.now()+7300;
      paint();
    },
    tick(now){
      if(now<nextPage)return;
      nextPage=now+7300;
      if(entries.length>1){index=(index+1)%entries.length;paint();}
    },
  };
}
