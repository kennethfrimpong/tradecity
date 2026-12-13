import * as THREE from 'three';
import { shopArrivals } from './shop-arrivals.js';
import { shopReach, shopServiceArea } from './shop-reach.js';

export function mountShopReachSigns(scene) {
  const textures=new Map();
  for(const {shop,x,y,z,yaw} of shopArrivals){
    if(shop.id==='ama')continue; // Lettered on the street window.
    const reach=shopReach(shopServiceArea(shop));
    if(!reach)continue;
    const key=reach.scope+':'+reach.label;
    let map=textures.get(key);
    if(!map){
      const canvas=document.createElement('canvas');
      canvas.width=384;canvas.height=136;
      const ctx=canvas.getContext('2d');
      ctx.beginPath();ctx.roundRect(3,3,378,130,16);ctx.fillStyle=reach.color;ctx.fill();
      ctx.lineWidth=5;ctx.strokeStyle='#e1f1eb';ctx.stroke();
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff';
      ctx.font='800 50px system-ui';ctx.fillText(reach.label,192,52,340);
      ctx.font='700 25px system-ui';ctx.fillText(reach.detail,192,100,340);
      map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
      textures.set(key,map);
    }
    if(shop.flagship){
      const plaque=new THREE.Mesh(new THREE.PlaneGeometry(1.55,.55),new THREE.MeshBasicMaterial({map,transparent:true,toneMapped:false}));
      plaque.position.set(shop.bounds.left-.15,3.38,shop.z-3.64);
      plaque.rotation.y=-Math.PI/2;
      scene.add(plaque);continue;
    }
    const sign=new THREE.Sprite(new THREE.SpriteMaterial({map,transparent:true,depthWrite:false,toneMapped:false}));
    sign.name='Store reach: '+shop.name;
    sign.scale.set(1.46,.52,1);
    sign.position.set(x+Math.sin(yaw)*.64,y+2.18,z-Math.cos(yaw)*.64);
    scene.add(sign);
  }
}
