import * as THREE from 'three';
import { measuredBoards, terraceAdBoard, terraceBoard } from './ad-board-layout.js';
import { adPalettes, creativeFor, onCreativeChange, refreshCreatives } from './game-advertising.js';

export function mountManagedAdBoards(scene) {
  const surfaces=new Map();
  function sync(){
    for(const board of [...measuredBoards,terraceAdBoard,terraceBoard]){
      const existing=surfaces.get(board.id);
      const creative=creativeFor(board.id);
      const custom=creative&&(!creative.enabled||creative.headline);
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
      canvas.width=768;canvas.height=384;
      const context=canvas.getContext('2d');
      const enabled=creative?.enabled!==false;
      const [base,ink]=enabled?(adPalettes[creative?.palette]??adPalettes.forest):['#242b2a','#242b2a'];
      context.fillStyle=base;context.fillRect(0,0,768,384);
      if(enabled){
        context.strokeStyle=ink;context.lineWidth=2;context.strokeRect(17,17,734,350);
        context.textAlign='center';context.textBaseline='middle';context.fillStyle=ink;
        context.font='800 30px Manrope, sans-serif';context.fillText(creative?.headline?'SPONSORED':'ACCRA PARK',384,71);
        context.font='700 67px Georgia, serif';context.fillText(creative?.headline||'Games Terrace',384,191,674);
        context.font='650 34px Manrope, sans-serif';context.fillText(creative?.byline||(terrace&&!creative?.headline?'TABLES A–D  ·  SHOPS →':''),384,282,662);
      }
      const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
      const material=new THREE.MeshBasicMaterial({map,toneMapped:false});
      const plane=new THREE.Mesh(new THREE.PlaneGeometry(board.width,board.height??board.width/2),material);
      const angle=board.angle??(board.face>0?0:Math.PI);
      plane.rotation.y=angle;
      plane.position.set(board.x+.033*Math.sin(angle),board.y,board.z+.033*Math.cos(angle));
      scene.add(plane);
      surfaces.set(board.id,{revision:creative?.revision,plane});
    }
  }
  sync();
  onCreativeChange(sync);
  void refreshCreatives();
  setInterval(refreshCreatives,30_000);
}
