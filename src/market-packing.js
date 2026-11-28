import * as THREE from 'three';
import { arm } from './character-poses.js';
import { handGrip, shoppingBag } from './street-props.js';

const {smoothstep}=THREE.MathUtils;
const bagRest=new THREE.Vector3(21.10,.912,36.46);
const meeting=new THREE.Vector3(21.34,1.045,36.47);
export const packingSeconds=5.8;

export function producePacking(scene,seller,buyer) {
  const bag=shoppingBag();scene.add(bag.group);
  const sellerHand=handGrip(seller),buyerHand=handGrip(buyer),give=arm(seller,'Right'),take=arm(buyer,'Right');
  const stock=new THREE.Mesh(new THREE.CylinderGeometry(.173,.136,.083,18),new THREE.MeshStandardMaterial({color:0x8b6339,roughness:.94}));
  stock.position.set(20.95,.571,36.83);scene.add(stock);
  const fruit=[
    {color:0xb84e2c,at:[20.85,.655,36.81],wide:1.04},
    {color:0xc9c388,at:[20.98,.665,36.78],wide:.79},
    {color:0x9aa362,at:[21.06,.652,36.86],wide:.86},
  ].map(({color,at,wide})=>{
    const prop=new THREE.Group(),rest=new THREE.Vector3(...at);
    const body=new THREE.Mesh(new THREE.SphereGeometry(.054,12,8),new THREE.MeshStandardMaterial({color,roughness:.65}));
    body.scale.set(wide,1.07,.91);prop.add(body);
    const stem=new THREE.Mesh(new THREE.SphereGeometry(.016,8,5),new THREE.MeshStandardMaterial({color:0x546039,roughness:.90}));
    stem.scale.set(1,.39,1);stem.position.y=.053;prop.add(stem);scene.add(prop);
    return {prop,rest};
  });
  const target=new THREE.Vector3(),sGrip=new THREE.Vector3(),bGrip=new THREE.Vector3(),inside=new THREE.Vector3();
  const hips=seller.body.getObjectByName('Hips'), chest=seller.body.getObjectByName('Spine1');
  let packed=0;

  function reset(){
    packed=0;bag.group.visible=true;bag.shape(1,0);bag.rest(bagRest.x,bagRest.y,bagRest.z,.1);
    for(const {prop,rest} of fruit){prop.visible=true;prop.position.copy(rest);}
  }
  reset();

  return {
    reset, packed:()=>packed,
    remove(){bag.group.visible=false;},
    carry(dt){bag.carry(buyerHand(bGrip),buyer.group.rotation.y,dt);},
    pack(time,dt){
      inside.set(bagRest.x,bagRest.y-.185,bagRest.z);
      let fill=0;
      const active=Math.floor((time-.21)/1.04);
      for(const [index,{prop,rest}] of fruit.entries()){
        const t=(time-.21-index*1.04)/1.04;
        const placing=smoothstep(t,.63,.92);
        fill+=placing/fruit.length;
        prop.visible=placing<.99;
        if(index!==active||t<0)continue;
        const loading=smoothstep(t,.24,.67);
        target.copy(rest).lerp(bagRest,loading);
        target.y+=.07+.075*Math.sin(loading*Math.PI);
        const reach=smoothstep(t,0,.22)*(1-smoothstep(t,.81,1));
        hips.position.y-=.072*reach;chest.rotation.x+=.34*reach;
        give(target,.98*reach);
        sellerHand(sGrip);sGrip.y-=.033;
        prop.position.copy(rest).lerp(sGrip,smoothstep(t,.18,.34)).lerp(inside,placing);
        prop.rotation.z=t*.85;
      }
      packed=fruit.filter((_,index)=>time>=.21+(index+.93)*1.04).length;
      const lift=smoothstep(time,3.65,4.54), receive=smoothstep(time,4.48,5.11);
      bag.shape(1-smoothstep(time,3.37,4.42),fill);
      if(time>=3.34){
        target.copy(bagRest).lerp(meeting,lift);
        give(target,smoothstep(time,3.34,3.78)*(1-smoothstep(time,5.06,5.66)));
        take(meeting,smoothstep(time,3.90,4.55)*(1-smoothstep(time,5.18,5.73)));
        target.copy(bagRest).lerp(sellerHand(sGrip),lift).lerp(buyerHand(bGrip),receive);
        bag.carry(target,buyer.group.rotation.y,dt);
      }
      return receive===1;
    },
  };
}
