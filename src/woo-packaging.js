import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

// A scale illustration. The merchant's photography stays available separately.
export function packaging({form,product},brand){
  const group=new T.Group();
  const piece=(geometry,color,y,z=0,map=null,metalness=.05)=>{
    const material=new T.MeshStandardMaterial({color,map,roughness:.37,metalness});
    const part=new T.Mesh(geometry,material);
    part.position.set(0,y,z);group.add(part);return part;
  };
  const gold=0xbd8648,ivory=0xf2e6d2,ink=0x23443f;
  const bottle=form==='bottle',round=bottle||form==='jar';
  const w=bottle?.56:form==='jar'?.98:.85;
  if(round){
    const r=w/2;
    const profile=bottle?[[0,-.58],[.25,-.58],[.28,-.54],[.28,.20],[.26,.27],[.14,.35],[.13,.39],[0,.39]]:
      [[0,-.38],[r-.05,-.38],[r,-.32],[r,.18],[r-.04,.23],[0,.23]];
    piece(new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),64),ink,0);
    const radius=bottle?.14:.50;
    piece(new T.CylinderGeometry(radius,radius,.045,64),gold,bottle?.395:.245,0,null,.68);
    piece(new T.CylinderGeometry(radius*.98,radius,.15,64),ivory,bottle?.49:.34);
  }else if(form==='pouch'){
    const skin=new T.PlaneGeometry(w,1.14,28,28),pos=skin.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i);
      pos.setZ(i,.16*Math.cos(Math.PI*x/w)*Math.cos(y*2.7)+.004*Math.sin(x*44+y*9));
    }
    skin.computeVertexNormals();
    piece(skin,ivory,0);piece(skin.clone(),ivory,0).rotation.y=Math.PI;
    for(const y of [-.54,.49,.54])piece(new T.BoxGeometry(w,.018,.05),ink,y);
  }else{
    piece(new RoundedBoxGeometry(w,1.12,.51,3,.018),ivory,0);
    piece(new RoundedBoxGeometry(w+.01,.05,.52,2,.008),gold,.41,0,null,.55);
  }
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=448;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fff8e9';ctx.fillRect(0,0,768,448);
  ctx.strokeStyle='#b98b51';ctx.lineWidth=6;ctx.strokeRect(16,16,736,416);
  ctx.textAlign='center';ctx.fillStyle='#23443f';
  ctx.font='bold 46px sans-serif';ctx.fillText(brand.toUpperCase(),384,120,650);
  ctx.font='60px Georgia';ctx.fillText(product.name,384,252,675);
  ctx.font='36px sans-serif';ctx.fillText(product.unit||'Collection',384,356,650);
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
  const size=w*.84,y=bottle?-.15:form==='jar'?-.06:0;
  if(round){
    const r=w*.5+.003;
    piece(new T.CylinderGeometry(r,r,size*.58,48,1,true,-.87,1.74),0xffffff,y,0,texture);
  }else piece(new T.PlaneGeometry(size,size*.58),0xffffff,y,form==='pouch'?.167:.259,texture);
  return group;
}
