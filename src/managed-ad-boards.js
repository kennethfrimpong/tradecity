import * as THREE from 'three';
import { measuredBoards, terraceAdBoard, terraceBoard } from './ad-board-layout.js';
import { artworkUrl, drawArtwork, hasCreative } from './ad-artwork.js';
import { creativeFor, onCreativeChange, refreshCreatives } from './game-advertising.js';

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
      if(!custom&&!terrace)continue;
      const canvas=document.createElement('canvas');
      drawArtwork(canvas,board,creative);
      const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
      const material=new THREE.MeshBasicMaterial({map,toneMapped:false});
      const plane=new THREE.Mesh(new THREE.PlaneGeometry(board.width,board.height??board.width/2),material);
      const angle=board.angle??(board.face>0?0:Math.PI);
      plane.rotation.y=angle;
      plane.position.set(board.x+.033*Math.sin(angle),board.y,board.z+.033*Math.cos(angle));
      if(creative?.enabled && creative.hasImage){
        const image=new Image();
        image.onload=()=>{
          if(surfaces.get(board.id)?.plane!==plane)return;
          drawArtwork(canvas,board,creative,image);
          map.needsUpdate=true;
          creative.imageShown=true;
        };
        image.src=artworkUrl(creative);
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
