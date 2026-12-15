import { merchantPrice } from '../commerce/src/lib/merchant-money.ts';
import {merchantActivity} from './merchant-activity.js';
import {shopAction} from './city-visit.js';
import * as T from 'three';
import {controllerMenuInput} from './controller-setup.js';
import {personalCheck} from './wura-check.js';
import {menu} from './wura-tables.js';
import {matchingDishes,mealNotice} from './wura-packs.js';
import {waakyeWura} from './accra-brand-catalog.js';
import {catalogImage,catalogThumbnail} from './accra-brand-media.js';
import {h} from './business/kit.js';
import {meal,discardMeal} from './wura-food.js';
import './wura-menu.css';


const button=(text,onclick,cls='')=>h('button'+cls,{type:'button',onclick},text);



// The published packs are fixed. A guest can request ingredients and see the
// smallest matching packs, but we never invent a surcharge or remove an inclusion.
export function tastingMenu(dialog,practice,cue,{table,store,checkout,restore}={}){
  const price=p=>p.unavailable?'Sold out':p.price==null?'See menu':
    (p.sourceOnly?'From ':'')+merchantPrice(p.price,store?.currency??waakyeWura.currency);
  let seated=Boolean(table&&!restore);
  const published=store?.products.map(p=>{
    const same=menu.find(m=>m.name===p.name);
    return {...p,price:p.price/100,unit:[p.unit,p.description].filter(Boolean).join(' · '),photoKey:same?.photo,unavailable:p.stock===0};
  });
  let items,packs,selected=published?.find(p=>p.id===restore?.[0]?.productId);
  function changeMode(next){
    seated=next;
    if(!seated){shopAction('wura-menu');merchantActivity(store,'counter_open');}
    items=seated?menu:published??menu;
    packs=items.filter(p=>p.name!=='Water'&&(!p.id||p.photoKey));
    selected=(seated&&table?.check?.lines[0])||items.find(p=>p.name===selected?.name)||packs.find(p=>p.name.includes('Gold')&&!p.unavailable)||items[0];
    requested.clear();
    for(const b of filters.querySelectorAll('button'))b.setAttribute('aria-pressed','false');
    groups.lastElementChild.hidden=!published||seated;
    for(const b of [...groups.children].slice(0,3))b.hidden=!matchingDishes(items,b.textContent).length;
    const target=matchingDishes(items,'Waakye').includes(selected)?'Waakye':matchingDishes(items,'Rice').includes(selected)?'Rice':selected.name==='Water'?'Drinks':'All';
    [...groups.children].find(b=>b.textContent===target).click();
  }
  const requested=new Set();
  const host=h('div.wura-host'),stage=h('div.wura-stage'),sheet=h('section.wura-sheet');
  const preview=h('img.wura-photo',{alt:''}),copy=h('section.wura-desc',{'aria-live':'polite'});
  const expand=button('Enlarge',()=>{
    const full=host.classList.toggle('inspect');
    if(full&&!seated&&selected?.id)merchantActivity(store,'product_view',selected.id);
    expand.textContent=full?'Back to menu':'Enlarge';
    expand.setAttribute('aria-expanded',String(full));
    sheet.hidden=full;
    hint.hidden=full||photo;
    zoom.hidden=!full||photo;
    if(!full){studio.zoom(1);zoom.textContent='Zoom in';}
  });
  const zoom=button('Zoom in',()=>{
    const magnified=zoom.textContent==='Zoom in';
    studio.zoom(magnified?1.52:1);
    zoom.textContent=magnified?'Zoom out':'Zoom in';
  });
  zoom.hidden=true;
  const toggle=button('See photo',()=>{photo=!photo;syncPhoto();},'.wura-toggle');
  const close=()=>dialog.close();
  host.append(stage,sheet);dialog.replaceChildren(host);dialog.classList.add('wura-open');
  const brand=h('header',h('div',h('small',table?'WAAKYE WURA  ·  TABLE '+table.number:'WAAKYE WURA'),h('h2','The menu')),button('Close',close));
  const filters=h('div.wura-filters'),grid=h('div.wura-choices');
  const bill=personalCheck({table,store,checkout,restore,atTable:()=>seated,changeMode,close});
  const details=h('div.wura-details',copy,h('p.wura-note',mealNotice),bill.area);
  const groups=h('div.wura-groups');
  sheet.append(brand,bill.bar,groups,filters,grid,details);
  if(practice)sheet.append(button('Build a practice plate',()=>{close();practice();},'.wura-practice'));
  const holder=h('div.wura-holder',preview),hint=h('span','Drag to turn & tilt');
  stage.append(holder,h('div.wura-tools',hint,expand,zoom,toggle),h('p.wura-caption',mealNotice));
  const studio=placeSetting();
  let drag,photo=false,tab='Waakye',spin=0,tilt=0;
  holder.onpointerdown=e=>{holder.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY];};
  holder.onpointermove=e=>{
    if(drag==null)return;
    studio.turn((e.clientX-drag[0])*.012,(e.clientY-drag[1])*.007);drag=[e.clientX,e.clientY];
  };
  holder.onlostpointercapture=()=>{drag=null;};
  function syncPhoto(){
    preview.hidden=!photo;hint.hidden=photo||host.classList.contains('inspect');
    zoom.hidden=photo||!host.classList.contains('inspect');
    toggle.hidden=!packs.includes(selected);toggle.parentElement.hidden=toggle.hidden;
    toggle.textContent=photo?'See in 3D':'See photo';
    if(photo){
      const src=selected.id?selected.photo||catalogImage(selected.photoKey||waakyeWura.logo):catalogImage(selected.photo);
      preview.src=src;preview.alt=selected.name;
    }
  }
  function choose(p){
    selected=p;photo=!packs.includes(p);syncPhoto();
    if(packs.includes(p))studio.serve(menu.find(row=>row.name===p.name)??p);
    copy.replaceChildren(h('div',h('h3',p.name),h('b',price(p))),h('p',p.unit));
    bill.set(items.indexOf(p));
    for(const el of grid.querySelectorAll('button')){
      const active=el.dataset.dish===p.name;
      el.setAttribute('aria-pressed',String(active));
      if(active){
        const box=el.getBoundingClientRect(),frame=grid.getBoundingClientRect();
        if(box.left<frame.left)grid.scrollLeft+=box.left-frame.left;
        if(box.right>frame.right)grid.scrollLeft+=box.right-frame.right;
      }
    }
  }
  function list(){
    const subset=tab==='All'?items:matchingDishes(items,tab,requested);
    const options=subset.map(p=>h('button',{type:'button',dataset:{dish:p.name},onclick:()=>{cue?.('tap');if(!seated&&p.id)merchantActivity(store,'product_view',p.id);choose(p);}},
      h('img',{src:p.id?p.photo||catalogThumbnail(p.photoKey||waakyeWura.logo):catalogThumbnail(p.photo),alt:''}),h('span',p.name.replace('Waakye ','').replace(' Pack','')),h('b',price(p))));
    grid.replaceChildren(...options);
    grid.scrollLeft=0;
    if(subset.length)choose(subset.includes(selected)?selected:subset.find(p=>!p.unavailable)||subset[0]);
    else grid.append(h('p','No matching packs. Remove a side to see more.'));
    host.classList.toggle('wura-empty',!subset.length);
    details.hidden=stage.hidden=!subset.length;
  }
  for(const name of ['Waakye','Rice','Drinks','All']){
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
  changeMode(seated);
  groups.querySelector('[aria-pressed=true]').focus({preventScroll:true});
  return {
    gamepad(device,buttons,prev){
      spin=device.axes[2]||0;tilt=device.axes[3]||0;
      if(buttons[3]&&!prev[3]&&!toggle.hidden&&!stage.hidden)toggle.click();
      else controllerMenuInput(host,buttons,prev,()=>sheet.hidden?expand.click():close());
    },
    disconnect(){spin=0;tilt=0;},
    render(renderer,dt){
      if(photo||stage.hidden)return;
      studio.turn(Math.abs(spin)>.13?spin*dt*2:0,Math.abs(tilt)>.13?tilt*dt:0);
      studio.draw(renderer,holder.getBoundingClientRect(),dialog,sheet.hidden);
    },
    dispose(){studio.dispose();dialog.classList.remove('wura-open');host.remove();}
  };
}

function placeSetting(){
  const scene=new T.Scene(),plate=new T.Group(),camera=new T.OrthographicCamera(-1.5,1.5,1.5,-1.5,.01,30);
  camera.position.set(0,4.45,2.98);camera.lookAt(0,0,0);
  const key=new T.DirectionalLight(0xffefda,2.32);key.position.set(-3,5,2);
  const edge=new T.DirectionalLight(0xfff2e0,1.14);edge.position.set(1.7,2.5,-3);
  scene.add(plate,key,edge,new T.HemisphereLight(0xfdfbff,0x915739,1.38));
  const ceramic=new T.MeshStandardMaterial({color:0xfffaf3,vertexColors:true,roughness:.21});
  const rim=new T.MeshStandardMaterial({color:0xc09a57,roughness:.29});
  const profile=[[0,-.13],[.81,-.13],[.99,-.086],[1.26,.103],[1.32,.161],[1.31,.18],[1.22,.159],[1.12,.106],[1.06,.073],[1.03,.058],[1,.044],[.82,.01],[0,.01]];
  // Ivory glaze, with the shadow of the leaf inside the rolled lip.
  const porcelain=new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),128);
  const pos=porcelain.attributes.position;
  const tones=new Float32Array(pos.count*3);
  for(let i=0;i<pos.count;i++){
    const r=Math.hypot(pos.getX(i),pos.getZ(i));
    const l=.36+.55*T.MathUtils.smoothstep(r,1,1.16)+.06*Math.sin(2*Math.atan2(pos.getZ(i),pos.getX(i)));
    tones.set([l,l*.99,l*.98],3*i);
  }
  porcelain.setAttribute('color',new T.BufferAttribute(tones,3));
  plate.add(new T.Mesh(porcelain,ceramic));
  for(const [r,y] of [[1.30,.181],[1.261,.171]]){
    const band=new T.Mesh(new T.TorusGeometry(r,.006,6,128),rim);
    band.rotation.x=Math.PI*.5;band.position.y=y;plate.add(band);
  }
  const red=new T.MeshStandardMaterial({color:0x9b1022,roughness:.31});
  const line=new T.Mesh(new T.TorusGeometry(1.282,.008,6,128),red);
  line.rotation.x=Math.PI*.5;line.position.y=.175;plate.add(line);
  // Soft contact shadows under the foot. The light stays fixed as the
  // guest turns the china, so the shadows belong to the table.
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d'),fade=ctx.createRadialGradient(64,64,0,64,64,64);
  fade.addColorStop(0,'#160600c0');fade.addColorStop(.56,'#160600e4');fade.addColorStop(.76,'#20070089');fade.addColorStop(1,'#22090000');ctx.fillStyle=fade;ctx.fillRect(0,0,128,128);
  const tex=new T.CanvasTexture(canvas);
  const shadow=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false});
  function shade(x,y,z,size){
    const disk=new T.Mesh(new T.PlaneGeometry(size,size),shadow);disk.position.set(x,y,z);disk.rotation.x=-Math.PI/2;scene.add(disk);return disk;
  }
  shade(.107,-.137,.074,3.27);
  let food,served,elevation=.994;
  function zoom(factor){
    camera.zoom=factor;
    camera.updateProjectionMatrix();
  }
  function turn(yaw,pitch){
    plate.rotation.y+=yaw;
    elevation=T.MathUtils.clamp(elevation+pitch,.36,1.52);
  }
  function serve(product){
    if(served===product)return;
    if(food){plate.remove(food);discardMeal(food);}
    served=product;
    food=meal(product,true);
    food.position.y=.026;
    plate.add(food);
  }
  // Only load the tabletop when a guest enlarges their plate. The projected
  // tabletop stays still under rotation and recedes as the camera tilts.
  let table;
  function inspectionTable(){
    const material=new T.ShaderMaterial({
      uniforms:{wood:{value:null}},
      vertexShader:`
        varying vec2 pos;
        void main(){
          pos=position.xy;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        uniform sampler2D wood;
        varying vec2 pos;
        void main(){
          vec2 p=pos/4.63;
          float edge=max(abs(p.x),abs(p.y));
          // Extend bare wood to the edge of tall phones and shallow angles.
          vec2 grain=abs(fract(p*vec2(1.18,.71)+.5)-.5);
          vec3 outer=texture2D(wood,vec2(.32,.11)+grain*vec2(.70,1.57)).rgb;
          float blend=max(smoothstep(.442,.50,edge),smoothstep(.27,.35,p.x)*smoothstep(.307,.366,p.y));
          vec3 color=mix(texture2D(wood,p+.5).rgb,outer,blend);
          float ambient=1.-.68*smoothstep(.4,1.,edge);
          float radius=length(pos-vec2(.099,-.12));
          float shadow=mix(.18,1.,smoothstep(1.08,1.48,radius));
          gl_FragColor=vec4(color*shadow*ambient,1.);
          #include <colorspace_fragment>
        }`,
    });
    const map=new T.TextureLoader().load(new URL('./assets/wura/palm-table.webp',import.meta.url).href);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    material.uniforms.wood.value=map;
    const setting=new T.Mesh(new T.PlaneGeometry(34,34),material);
    setting.position.y=-.141;setting.rotation.x=-Math.PI*.5;
    scene.add(setting);
    return setting;
  }
  function draw(renderer,rect,dialog,inspect){
    if(inspect&&!table)table=inspectionTable();
    if(table)table.visible=inspect;
    camera.position.set(0,5*Math.sin(elevation)+.12,5*Math.cos(elevation));
    camera.lookAt(0,.12,0);
    const limit=Math.min(1.24,1.064/Math.sin(elevation));
    const span=Math.min(rect.width*1.069,rect.height*(inspect?Math.min(1.135,limit):limit));
    if(span<1)return;
    camera.setViewOffset(span,span,span/2-rect.left-rect.width/2,span/2-rect.top-rect.height/2,dialog.clientWidth,dialog.clientHeight);
    const auto=renderer.autoClear;
    try{renderer.autoClear=false;renderer.clearDepth();renderer.render(scene,camera);}
    finally{renderer.autoClear=auto;}
  }
  return {turn,zoom,serve,draw,dispose(){
    table?.material.uniforms.wood.value.dispose();
    discardMeal(scene);tex.dispose();
  }};
}
