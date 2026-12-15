import { nkutoPrice } from '../../src/merchant-prices.js';
import * as T from 'three';
import {showroom} from '../../src/nkuto-showroom.js';
import {bays,createBag} from '../../src/nkuto-floor.js';
import {catalogThumbnail} from '../../src/accra-brand-media.js';
import {activePad} from '../../src/controller-setup.js';
const canvas=document.querySelector('canvas'),dialog=document.querySelector('dialog'),main=document.querySelector('main');
const renderer=new T.WebGLRenderer({canvas,antialias:true});
renderer.outputColorSpace=T.SRGBColorSpace;
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.05;
function resize(){
  renderer.setPixelRatio(Math.min(1.65,devicePixelRatio));
  renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
}
addEventListener('resize',resize);
const bag=createBag();
let room,last=0,previous=[];
function enter(id){
  main.hidden=true;canvas.hidden=false;canvas.style.visibility="visible";resize();dialog.showModal();
  room=showroom(dialog,bag,()=>dialog.close());
  if(id)room.inspectProduct(id);
}
dialog.onclose=()=>{
  room?.dispose();room=null;main.hidden=false;canvas.hidden=true;canvas.style.visibility='hidden';
};
document.querySelector('#enter').onclick=()=>enter();
for(const b of bays){
  const btn=document.createElement('button'),photo=new Image();
  photo.src=catalogThumbnail(b.product.images[0]);photo.alt='';
  btn.append(photo,b.title+' · '+(b.product.unavailable?'Sold out':nkutoPrice(b.product.price)));
  btn.onclick=()=>enter(b.id);
  document.querySelector('#list').append(btn);
}
enter();
renderer.setAnimationLoop(t=>{
  if(!room||!dialog.open)return;
  let pad;try{pad=activePad();}catch{}
  if(pad){
    const buttons=pad.buttons.map(b=>b.pressed);
    room.gamepad(pad,buttons,previous);previous=buttons;
  }else if(previous.length){room.disconnect();previous=[];}
  room.render(renderer,(t-last)/1000);last=t;
});
