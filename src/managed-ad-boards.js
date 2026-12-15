import * as THREE from 'three';
import { measuredBoards, terraceAdBoard, terraceBoard } from './ad-board-layout.js';
import { artworkUrl, drawArtwork, hasCreative } from './ad-artwork.js';
import { houseImage, creativeFor, onCreativeChange, refreshCreatives } from './game-advertising.js';

export function mountManagedAdBoards(scene) {
  const surfaces=new Map();
  function sync(){
    for(const board of [...measuredBoards,terraceAdBoard,terraceBoard]){
      const existing=surfaces.get(board.id);
      const creative=creativeFor(board.id);
      const custom=creative&&(!creative.enabled||hasCreative(creative));
      if(existing?.revision===creative?.revision&&existing)continue;
      if(existing){
        scene.remove(existing.plane);
        existing.plane.geometry.dispose();
        existing.plane.material.map?.dispose();
        existing.plane.material.dispose();
        surfaces.delete(board.id);
      }
      const terrace=board===terraceAdBoard||board===terraceBoard;
      const house=!custom&&!terrace&&['copper','weft'].includes(board.design);
      if(!custom&&!terrace&&!house)continue;
      const canvas=document.createElement('canvas');
      drawArtwork(canvas,board,creative);
      const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
      const material=new THREE.MeshBasicMaterial({map,toneMapped:false});
      const plane=new THREE.Mesh(new THREE.PlaneGeometry(board.width,board.height??board.width/2),material);
      const angle=board.angle??(board.face>0?0:Math.PI);
      plane.rotation.y=angle;
      plane.position.set(board.x+.033*Math.sin(angle),board.y,board.z+.033*Math.cos(angle));
      if(house||creative?.enabled && creative.hasImage){
        const image=new Image();
        image.onload=()=>{
          if(surfaces.get(board.id)?.plane!==plane)return;
          if(house){
            const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
            const skin=board.design==='weft';
            ctx.fillStyle=skin?'#172d23':'#511515';ctx.fillRect(0,0,w,h);ctx.drawImage(image,w-h,0,h,h);
            ctx.fillStyle='#fff4d6';ctx.font='bold '+h*.121+'px system-ui';ctx.fillText(skin?'Nkuto Haven':'Waakye Wura',w*.03,h*.45,w-h-w*.06);
            ctx.font=h*.064+'px system-ui';ctx.fillText(skin?'Ghanaian shea care':'Rice, beans & shito',w*.03,h*.62,w-h-w*.06);
          }else drawArtwork(canvas,board,creative,image);
          map.needsUpdate=true;
          if(!house)creative.imageShown=true;
        };
        image.src=house?houseImage(board.design==='weft'?'ludo-yard-green':'ludo-yard-blue'):artworkUrl(creative);
      }
      scene.add(plane);
      surfaces.set(board.id,{revision:creative?.revision,plane});
    }
  }
  sync();
  onCreativeChange(sync);
  void refreshCreatives();
  document.addEventListener('visibilitychange',refreshCreatives);
  setInterval(refreshCreatives,30_000);
}
