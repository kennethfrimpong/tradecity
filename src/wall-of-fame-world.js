import * as THREE from 'three';
import { wallOfFamePlace } from './accra-park-layout.js';
import { fameGames, fameModes, fameScore } from './wall-of-fame-data.js';

export function buildFameWall(builder) {
  const [x,z]=wallOfFamePlace.look;
  const {box,block,mesh}=builder;
  const body=new THREE.MeshStandardMaterial({color:'#2d4b40',roughness:.68});
  const trim=new THREE.MeshStandardMaterial({color:'#ba945a',metalness:.35,roughness:.53});
  const canvas=document.createElement('canvas');
  canvas.width=900;canvas.height=520;
  const context=canvas.getContext('2d');
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  const boardMaterial=new THREE.MeshBasicMaterial({map:texture,toneMapped:false});
  box(x,1.66,z,3.06,1.82,.16,body);
  for(const offset of [-1.18,1.18]){
    box(x+offset,.54,z,.15,1.08,.19,body);
    box(x+offset,.13,z,.34,.25,.37,trim);
  }
  block(x,z,3.06,.26,0,2.57);
  for(const sign of [-1,1]){
    mesh(new THREE.PlaneGeometry(2.92,1.69),boardMaterial,x,1.66,z+sign*.083,{rotation:[0,sign===1?0:Math.PI,0],shadow:false});
  }
  let entries=[], index=0, nextPage=0;
  function paint(){
    context.fillStyle='#092922';
    context.fillRect(0,0,900,520);
    context.strokeStyle='#ad915b';context.lineWidth=3;context.strokeRect(14,14,872,492);
    context.textAlign='left';context.fillStyle='#d6b37a';context.font='700 24px system-ui';
    context.fillText('GAMES TERRACE   /   ACCRA',45,62);
    context.fillStyle='#fff3d5';context.font='bold 66px Georgia';context.fillText('Wall of Fame',42,140);
    context.strokeStyle='#ad915b';context.lineWidth=2;
    context.beginPath();context.moveTo(45,166);context.lineTo(855,166);context.stroke();
    if(entries.length){
      const {game,mode,rows}=entries[index];
      context.fillStyle='#dfb574';context.font='bold 38px Georgia';context.fillText(game.name,45,224,572);
      context.textAlign='right';context.font='700 22px system-ui';context.fillText(fameModes[mode],855,218);
      rows.slice(0,3).forEach((row,i)=>{
        const y=290+i*63;
        context.textAlign='left';context.fillStyle='#e8c991';context.font='bold 30px system-ui';context.fillText('#'+row.rank,46,y);
        context.fillStyle='#fff3d5';context.fillText(row.names.join(' + '),116,y,505);
        context.textAlign='right';context.font='600 27px system-ui';context.fillText(fameScore(game.id,row),855,y,212);
      });
    }else{
      context.fillStyle='#ecdfc9';context.font='600 28px system-ui';context.fillText('Browse the weekly standings',45,290);
    }
    context.textAlign='left'; context.fillStyle='#d6b37a';context.font='700 21px system-ui';
    context.fillText('OPEN WALL TO BROWSE ALL GAMES',45,477);
    texture.needsUpdate=true;
  }
  paint();
  return {
    setBoard(board){
      const selected=entries[index];
      entries=fameGames.flatMap(game=>{
        const groups=board.games.find(item=>item.id===game.id)?.groups;
        return game.modes.flatMap(mode=>groups?.[mode]?.length?[{game,mode,rows:groups[mode]}]:[]);
      });
      index=Math.max(0,entries.findIndex(entry=>entry.game.id===selected?.game.id&&entry.mode===selected?.mode));
      paint();
    },
    tick(now){
      if(now<nextPage)return;
      nextPage=now+6200;
      if(entries.length>1){index=(index+1)%entries.length;paint();}
    },
  };
}
