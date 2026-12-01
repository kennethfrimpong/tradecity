import * as THREE from 'three';

const palettes = {
  lagos:['#a88c7c','#8a9291','#aa9b8b','#888092','#999589'],
  london:['#8d7972','#7c8189','#93847f','#8d8e96','#706f7a'],
  'new-york':['#80696a','#726471','#946f64','#91786c','#696b7b'],
};

// The back streets use baked façades so the extra blocks stay inexpensive.
export function placePreviewBlocks(id, box, layouts) {
  const palette=palettes[id];
  const surfaces=palette.map((color,style)=>{
    const canvas=Object.assign(document.createElement('canvas'),{width:128,height:256});
    const ctx=canvas.getContext('2d');
    ctx.fillStyle=color;
    ctx.fillRect(0,0,128,256);
    for(let floor=0;floor<7;floor++){
      const y=floor*35+6;
      ctx.fillStyle='#d5b4a143';
      ctx.fillRect(0,y+26,128,2);
      for(let pane=0;pane<4;pane++){
        const x=7+pane*31;
        const lit=(floor*13+pane*3+style*7)%11<3;
        ctx.fillStyle='#b69a856d';
        ctx.fillRect(x-2,y-2,21,22);
        ctx.fillStyle=lit?'#dcb78a':'#3c4654';
        ctx.fillRect(x,y,17,17);
        ctx.fillStyle='#292a354d';
        ctx.fillRect(x+8,y,1.2,17);
        ctx.fillRect(x,y+9,17,1);
      }
    }
    const map=new THREE.CanvasTexture(canvas);
    map.colorSpace=THREE.SRGBColorSpace;
    map.anisotropy=4;
    return new THREE.MeshStandardMaterial({map,roughness:.86});
  });
  for(const [x,z,width,depth,height,index] of layouts){
    const style=index%palette.length;
    box(x,height/2,z,width,height,depth,surfaces[style]);
    box(x,height-.08,z,width+.22,.32,depth+.21,palette[style]);
    box(x-.19*width,height+.42,z+.11*depth,width*.38,.82,depth*.34,palette[(style+1)%palette.length]);
  }
}
