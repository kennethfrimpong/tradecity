import * as THREE from 'three';
import { measuredBoards, terraceAdBoard, terraceBoard } from './ad-board-layout.js';
import { artworkUrl, drawArtwork, hasCreative } from './ad-artwork.js';
import { houseBoard } from './house-billboards.js';
import { creativeFor, onCreativeChange, refreshCreatives } from './game-advertising.js';

export function mountManagedAdBoards(scene) {
  const surfaces=new Map(),stock=new Map();
  function sync(){
    for(const board of [...measuredBoards,terraceAdBoard,terraceBoard]){
      const existing=surfaces.get(board.id);
      const creative=creativeFor(board.id);
      const custom=creative&&creative.revision!==-1&&(!creative.enabled||hasCreative(creative));
      if(existing?.revision===creative?.revision&&existing)continue;
      if(existing){
        scene.remove(existing.plane);
        existing.plane.geometry.dispose();
        if(!existing.house)existing.plane.material.map?.dispose();
        existing.plane.material.dispose();
        surfaces.delete(board.id);
      }
      const terrace=board===terraceAdBoard||board===terraceBoard;
      const house=!custom&&board.house;
      if(!custom&&!terrace&&!house)continue;
      const canvas=house?null:document.createElement('canvas');
      if(house&&!stock.has(house))stock.set(house,houseBoard(house));
      if(!house)drawArtwork(canvas,board,creative);
      const map=house?stock.get(house):new THREE.CanvasTexture(canvas);
      map.colorSpace=THREE.SRGBColorSpace;
      map.anisotropy=4;
      const material=new THREE.MeshBasicMaterial({map,toneMapped:false});
      const plane=new THREE.Mesh(new THREE.PlaneGeometry(board.width,board.height??board.width/2),material);
      const angle=board.angle??(board.face>0?0:Math.PI);
      plane.rotation.y=angle;
      plane.position.set(board.x+.033*Math.sin(angle),board.y,board.z+.033*Math.cos(angle));
      if(!house&&creative?.enabled&&creative.hasImage){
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
      surfaces.set(board.id,{revision:creative?.revision,house,plane});
    }
  }
  sync();
  onCreativeChange(sync);
  void refreshCreatives();
  document.addEventListener('visibilitychange',refreshCreatives);
  setInterval(refreshCreatives,30_000);
}
