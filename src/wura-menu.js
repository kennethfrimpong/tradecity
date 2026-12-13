import * as T from 'three';
import {controllerMenuInput} from './controller-setup.js';
import {matchingDishes} from './wura-packs.js';
import {waakyeWura} from './accra-brand-catalog.js';
import {catalogImage,catalogThumbnail} from './accra-brand-media.js';
import {h} from './business/kit.js';
import {food,disposeServing} from './plate-view.js';
import './wura-menu.css';

const cash=n=>'GH₵ '+n.toLocaleString('en-GH');
const button=(text,onclick,cls='')=>h('button'+cls,{type:'button',onclick},text);
const price=p=>p.unavailable?'Sold out':p.price==null?'See menu':(p.sourceOnly?'From ':'')+cash(p.price);
const motion=matchMedia('(prefers-reduced-motion:reduce)');

// The published packs are fixed. A guest can request ingredients and see the
// smallest matching packs, but we never invent a surcharge or remove an inclusion.
export function tastingMenu(dialog,practice,cue){
  const items=waakyeWura.catalog;
  const packs=items.filter(p=>p.name.startsWith('Waakye '));
  let selected=packs.find(p=>p.name.includes('Gold')&&!p.unavailable)||packs[0];
  const requested=new Set();
  const host=h('div.wura-host'),stage=h('div.wura-stage'),sheet=h('section.wura-sheet');
  const preview=h('img.wura-photo',{alt:''}),copy=h('section.wura-desc',{'aria-live':'polite'});
  const toggle=button('See photo',()=>{photo=!photo;syncPhoto();},'.wura-toggle');
  const close=()=>dialog.close();
  host.append(stage,sheet);dialog.replaceChildren(host);dialog.classList.add('wura-open');
  const brand=h('header',h('div',h('small','WAAKYE WURA'),h('h2','The menu')),button('Close',close));
  const filters=h('div.wura-filters'),grid=h('div.wura-choices');
  const cta=h('a.wura-order',{href:waakyeWura.source,target:'_blank',rel:'noopener noreferrer'},'Order on Bolt Food ↗');
  const details=h('div.wura-details',copy,cta,h('p.wura-note','Accra delivery only. Choose your item on Bolt Food to confirm price and availability.'));
  const groups=h('div.wura-groups');
  sheet.append(brand,groups,filters,grid,details);
  if(practice)sheet.append(button('Build a practice plate',()=>{close();practice();},'.wura-practice'));
  const holder=h('div.wura-holder',preview),hint=h('span','3D preview · Drag to turn');
  stage.append(holder,h('div.wura-tools',hint,toggle));
  const studio=placeSetting();
  let drag,photo=false,tab='Waakye',spin=0;
  holder.onpointerdown=e=>{holder.setPointerCapture(e.pointerId);drag=e.clientX;};
  holder.onpointermove=e=>{
    if(drag==null)return;
    studio.plate.rotation.y+=(e.clientX-drag)*.012;drag=e.clientX;
  };
  holder.onlostpointercapture=()=>{drag=null;};
  function syncPhoto(){
    preview.hidden=!photo;hint.hidden=photo;
    toggle.hidden=!packs.includes(selected);toggle.parentElement.hidden=toggle.hidden;
    toggle.textContent=photo?'See in 3D':'See photo';
    if(photo){preview.src=catalogImage(selected.photo);preview.alt=selected.name;}
  }
  function choose(p){
    selected=p;photo=!packs.includes(p);syncPhoto();
    if(packs.includes(p))studio.serve(p);
    copy.replaceChildren(h('div',h('h3',p.name),h('b',price(p))),h('p',p.unit));
    cta.hidden=!!p.unavailable;
    cta.setAttribute('aria-label','Open the Bolt Food menu for '+p.name+' in a new tab');
    for(const el of grid.querySelectorAll('button')){
      const active=el.dataset.item===p.name;
      el.setAttribute('aria-pressed',String(active));
      if(active){
        const box=el.getBoundingClientRect(),frame=grid.getBoundingClientRect();
        if(box.left<frame.left)grid.scrollLeft+=box.left-frame.left;
        if(box.right>frame.right)grid.scrollLeft+=box.right-frame.right;
      }
    }
  }
  function list(){
    const subset=matchingDishes(items,tab,requested);
    const options=subset.map(p=>h('button',{type:'button',dataset:{item:p.name},onclick:()=>{cue?.('tap');choose(p);}},
      h('img',{src:catalogThumbnail(p.photo),alt:''}),h('span',p.name.replace('Waakye ','').replace(' Pack','')),h('b',price(p))));
    grid.replaceChildren(...options);
    grid.scrollLeft=0;
    if(subset.length)choose(subset.includes(selected)?selected:subset.find(p=>!p.unavailable)||subset[0]);
    else grid.append(h('p','No matching packs. Remove a side to see more.'));
    host.classList.toggle('wura-empty',!subset.length);
    details.hidden=stage.hidden=!subset.length;
  }
  for(const name of ['Waakye','Rice','Drinks']){
    const b=button(name,()=>{
      tab=name;filters.hidden=tab!=='Waakye';
      for(const el of groups.children)el.setAttribute('aria-pressed',String(el===b));
      list();
    });
    b.setAttribute('aria-pressed',String(tab===name));groups.append(b);
  }
  filters.append(h('small','FIND PACKS WITH'));
  for(const name of ['Egg','Wele','Vegetables','Sausage','Plantain']){
    const side=name.toLowerCase();
    const b=button(name,()=>{
      if(requested.has(side))requested.delete(side);else requested.add(side);
      b.setAttribute('aria-pressed',String(requested.has(side)));cue?.('tap');list();
    });
    b.setAttribute('aria-pressed','false');filters.append(b);
  }
  list();
  groups.firstElementChild.focus({preventScroll:true});
  return {
    gamepad(device,buttons,prev){
      spin=device.axes[2]||0;
      if(buttons[3]&&!prev[3]&&!toggle.hidden&&!stage.hidden)toggle.click();
      else controllerMenuInput(host,buttons,prev,close);
    },
    disconnect(){spin=0;},
    render(renderer,dt){
      if(photo||stage.hidden)return;
      if(Math.abs(spin)>.13)studio.plate.rotation.y+=spin*dt*2;
      studio.draw(renderer,holder.getBoundingClientRect(),dialog,dt);
    },
    dispose(){studio.dispose();dialog.classList.remove('wura-open');host.remove();}
  };
}

function placeSetting(){
  const scene=new T.Scene(),plate=new T.Group(),camera=new T.OrthographicCamera(-1.5,1.5,1.5,-1.5,.01,30);
  camera.position.set(0,4.45,2.98);camera.lookAt(0,0,0);
  const key=new T.DirectionalLight(0xffe1c7,3.3);key.position.set(-3,5,2);
  const edge=new T.DirectionalLight(0xfff2e0,1.64);edge.position.set(2,1,-4);
  scene.add(plate,key,edge,new T.HemisphereLight(0xfff8f3,0x915739,1.19));
  const ceramic=new T.MeshStandardMaterial({color:0xfff4db,roughness:.23});
  const rim=new T.MeshStandardMaterial({color:0xad1a2b,roughness:.36});
  const profile=[[0,-.13],[.81,-.13],[.99,-.086],[1.26,.103],[1.32,.161],[1.31,.18],[1.22,.159],[1,.044],[.82,.01],[0,.01]];
  plate.add(new T.Mesh(new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),96),ceramic));
  for(const [r,y] of [[1.29,.18],[1.238,.168]]){
    const band=new T.Mesh(new T.TorusGeometry(r,.012,6,88),rim);
    band.rotation.x=Math.PI*.5;band.position.y=y;plate.add(band);
  }
  // Soft contact shadows under the plate and each portion, no shadow pass.
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d'),fade=ctx.createRadialGradient(64,64,0,64,64,64);
  fade.addColorStop(0,'#160600c0');fade.addColorStop(.65,'#22090072');fade.addColorStop(1,'#22090000');ctx.fillStyle=fade;ctx.fillRect(0,0,128,128);
  const tex=new T.CanvasTexture(canvas);
  const shadow=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false});
  function shade(x,y,z,size){
    const disk=new T.Mesh(new T.PlaneGeometry(size,size),shadow);disk.position.set(x,y,z);disk.rotation.x=-Math.PI/2;plate.add(disk);return disk;
  }
  shade(.04,-.145,.015,3.26);
  const pieces=new Map();
  let clock=0;
  function serve(product){
    const unit=product.unit.toLowerCase();
    const order=[['rice-1',-.19,.025,-.02,1.39],['shito',-.09,.18,.31,1.37]];
    for(const row of [['gari',-.49,.09,-.626,1.15],['egg',.43,.112,.39,1],
      ['spaghetti',.434,.075,-.463,1.18],['wele',-.54,.081,.542,.91],
      ['vegetables',.69,.09,-.04,.95],['plantain',.02,.074,.79,.98],['sausage',-.03,.101,-.76,1]]){
      if(unit.includes(row[0]))order.push(row);
    }
    for(const {item,disk} of pieces.values())item.visible=disk.visible=false;
    clock=0;
    for(const [i,[id,x,y,z,scale]] of order.entries()){
      if(!pieces.has(id)){
        const item=food(id);item.scale.multiplyScalar(scale);plate.add(item);
        pieces.set(id,{item,y,disk:shade(x,.028+Math.max(0,Math.hypot(x,z)-.67)*.27,z,id==='rice-1'?1.8:.76)});
      }
      const part=pieces.get(id);part.start=i*.075;part.item.position.set(x,y,z);
    }
    const active=new Set(order.map(([id])=>id));
    for(const [id,p] of pieces)p.active=active.has(id);
    plate.rotation.y=-.12;
  }
  function draw(renderer,rect,dialog,dt){
    clock+=dt;
    for(const part of pieces.values()){
      if(!part.active)continue;
      const t=motion.matches?1:T.MathUtils.clamp((clock-part.start)/.32,0,1);
      part.item.visible=part.disk.visible=t>0;part.item.position.y=part.y+.65*(1-t)**3;
    }
    const span=Math.min(rect.width,rect.height*1.12);
    if(span<1)return;
    camera.setViewOffset(span,span,span/2-rect.left-rect.width/2,span/2-rect.top-rect.height/2,dialog.clientWidth,dialog.clientHeight);
    const auto=renderer.autoClear;
    try{renderer.autoClear=false;renderer.clearDepth();renderer.render(scene,camera);}
    finally{renderer.autoClear=auto;}
  }
  return {plate,serve,draw,dispose(){disposeServing(plate);tex.dispose();}};
}
