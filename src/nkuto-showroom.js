import * as T from 'three';
import {h} from './business/kit.js';
import {controllerMenuInput} from './controller-setup.js';
import {catalogImage,catalogThumbnail} from './accra-brand-media.js';
import {bays,constrain,waypoint} from './nkuto-floor.js';
import {buildHaven} from './nkuto-interior.js';
import {havenGuide} from './nkuto-guide.js';
import './nkuto-showroom.css';

const facts={
  'big-jar-500g':'Whipped shea butter for hair and body.',
  'nkuto-balance-350g':'Wild honey, virgin coconut oil and lavender.',
  'nkuto-glo-350g':'Mango butter, virgin coconut oil and lavender.',
  'nkuto-haven-sweet-almond-vitamin-e':'Sweet almond oil, vitamin E and lavender.',
  'nkuto-tea-tree-and-honey-350g':'Wild honey, tea tree oil and lavender.',
  'nkuto-haven-oil-blends':'Shea oil blend with rosehip and lavender.',
  'nkuto-haven-luxe-shimmer':'A body oil with a soft shimmer.',
  'nkuto-haven-box':'Shea butter, soap, a face towel, sponge and lip care.',
  'nkuto-haven-mini-box':'Two 250 g jars and a dropper bottle in a wooden gift box.',
  'nkuto-haven-lip-therapy-set':'A two-piece set with lip balm and scrub.',
};

const cash=amount=>'GH₵ '+amount.toLocaleString('en-GH');
const button=(text,fn,cls='')=>h('button'+cls,{type:'button',onclick:fn},text);
const merchantLink=product=>h('a.nh-merchant',{href:product.url,target:'_blank',rel:'noopener noreferrer'},'Shop on Nkuto Haven ↗');
const angle=v=>Math.atan2(Math.sin(v),Math.cos(v));
const reduce=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp=T.MathUtils.clamp;

export function showroom(dialog,bag,browse,cue){
  const art=buildHaven(),guide=havenGuide(art);
  const scope=new AbortController(),keys=new Set(),stick={x:0,z:0},pad={x:0,z:0,turn:0,tilt:0};
  const on=(node,name,fn)=>node.addEventListener(name,fn,{signal:scope.signal});
  const camera=new T.PerspectiveCamera(64,1,.032,46);
  const walker={x:0,z:7.14};
  const ray=new T.Raycaster(),hit=new T.Vector3(),ground=new T.Plane(new T.Vector3(0,1,0),0);
  let yaw=0,pitch=-.025,phase=0,goal,selected,near,mode='walk',service='welcome',elapsed=0;
  let pickedAt=0,spin=0,lean=.07,grab,photo=-1,toastUntil=0;
  const surface=h('div.nh-touch',{tabIndex:0,'aria-label':'Showroom. Walk with W A S D and turn with arrow keys. Press E near a product.'});
  const bagButton=button('',showBag,'.nh-bag');
  const exit=button('Exit',()=>dialog.close());
  const nav=h('nav.nh-nav',button('Browse all',browse),bagButton,exit);
  const brand=h('div.nh-brand',h('strong','Nkuto Haven'),h('small','GHANA   /   SHEA CARE'));
  const head=h('div.nh-top',brand,nav);
  const panel=h('div.nh-panel'),status=h('div.nh-status',{role:'status',hidden:true});
  const help=button('Find a shelf',directory,'.nh-find');
  const assistant=button('Nhyira',offer,'.nh-guide');
  const interaction=button('',()=>near&&inspect(near),'.nh-inspect');
  const hint=h('span.nh-help');
  const padDot=h('span'),joystick=h('div.nh-joystick',{'aria-hidden':'true'},padDot);
  const controls=h('div.nh-controls',help,assistant,hint);
  const overlay=h('div.nh-room',{dataset:{view:'walk'}},surface,head,panel,controls,joystick,interaction,status);
  dialog.replaceChildren(overlay);dialog.classList.add('nh-open');
  const reset=()=>{
    keys.clear();stick.x=stick.z=pad.x=pad.z=pad.turn=pad.tilt=0;grab=null;
    padDot.style.transform='';goal=null;
  };
  function screen(name){
    reset();mode=name;overlay.dataset.view=name;panel.replaceChildren();
    status.hidden=true;selected=null;near=null;interaction.hidden=true;
    nav.hidden=name!=='walk';photo=-1;
  }
  function updateBag(){
    bagButton.textContent='Bag ('+bag.count()+')';
    art.fill(bag.lines());
  }
  function notify(text){
    status.hidden=false;status.textContent=text;toastUntil=elapsed+2.5;
  }
  function walk(){
    screen('walk');surface.focus({preventScroll:true});
    if(service==='welcome')offer();
  }
  function offer(){
    const accept=()=>{
      service=service==='follow'?'park':'follow';
      guide.set(service);assistant.textContent=service==='follow'?'Park cart':'Call Nhyira';
      panel.replaceChildren();surface.focus();
      notify(service==='follow'?'Nhyira will bring your cart.':'Your bag stays with you.');
    };
    if(service!=='welcome'){accept();return;}
    const choose=button('Yes, please',accept,'.nh-yes');
    const decline=button('I’ll browse',()=>{
      service='park';guide.set('park');panel.replaceChildren();assistant.textContent='Call Nhyira';surface.focus();
    });
    panel.replaceChildren(h('div.nh-offer',h('small','NHYIRA   /   STORE ASSISTANT'),
      h('p','May I bring a cart and walk with you?'),h('div',choose,decline)));
  }
  function back(){
    if(mode==='walk')dialog.close();
    else walk();
  }
  function directory(){
    screen('directory');
    const rows=bays.map(b=>{
      const row=button('',()=>{
        walk();goal={x:b.side*3.78,z:b.z,bay:b};
        if(service==='welcome'){panel.replaceChildren();service='park';guide.set('park');assistant.textContent='Call Nhyira';}
        if(reduce()){walker.x=goal.x;walker.z=goal.z;}
      },'.nh-row');
      row.append(h('img',{src:catalogThumbnail(b.product.images[0]),alt:''}),h('span',b.title,h('small',b.product.unavailable?'Sold out':cash(b.product.price))),h('b','→'));
      return row;
    });
    panel.append(h('section.nh-sheet',h('div.nh-heading',h('h2','Walk to a shelf'),button('Back',walk)),
      h('p','Select a product and we’ll walk you to its display.'),rows));
    rows[0]?.focus();
  }
  function inspect(b){
    if(!b)return;
    screen('item');selected=b;pickedAt=elapsed;spin=0;lean=.12;art.hold(b.id);
    const p=b.product;
    const add=button('',()=>{
      bag.change(p.id,1);updateBag();label();cue?.('tap');
      notify(b.title+' added · '+bag.count()+' in your bag');
    },'.nh-yes');
    function label(){
      add.textContent=p.unavailable?'Sold out':bag.count(p.id)>=20?'Limit reached':bag.count(p.id)?'Add another · '+bag.count(p.id)+' in bag':'Add to bag';
      add.disabled=p.unavailable||bag.count(p.id)>=20;
    }
    label();
    const image=h('img.nh-photo',{hidden:true,alt:p.name});
    const toggle=button('Photos',()=>{
      photo=(photo+1)%(p.images.length+1);
      if(photo===p.images.length)photo=-1;
      image.hidden=photo<0;
      if(!image.hidden)image.src=catalogImage(p.images[photo]);
      toggle.textContent=photo<0?'Photos':photo===p.images.length-1?'3D view':'Next photo';
    });
    const left=button('‹',()=>step(-1)),right=button('›',()=>step(1));
    left.setAttribute('aria-label','Previous item');right.setAttribute('aria-label','Next item');
    const itemNav=h('div.nh-item-nav',left,toggle,right);
    const info=h('section.nh-sheet.nh-detail',
      h('div.nh-heading',h('small','SHELF '+String(bays.indexOf(b)+1).padStart(2,'0')+'   /   '+bays.length),button('Back',walk)),
      h('h2',p.name),h('div.nh-spec',p.unit,h('strong',cash(p.price))),
      h('p',facts[p.id]),h('small','Ships worldwide · Confirm price and stock with the store.'),
      h('div.nh-cta',add,button('View bag',showBag)),p.unavailable?null:merchantLink(p));
    panel.append(image,info,itemNav,h('span.nh-drag','Drag to rotate'));
    (p.unavailable?toggle:add).focus({preventScroll:true});
  }
  function step(dir){inspect(bays[(bays.indexOf(selected)+dir+bays.length)%bays.length]);}
  function showBag(){
    screen('bag');
    const rows=bag.lines().map(({product:p,id,qty})=>{
      const adjust=delta=>{
        bag.change(id,delta);updateBag();showBag();
        panel.querySelector('[data-qty="'+id+'"]')?.querySelector(delta>0?'button:last-child':'button')?.focus({preventScroll:true});
      };
      const remove=button('−',()=>adjust(-1)),add=button('+',()=>adjust(1));
      remove.setAttribute('aria-label','Remove one '+p.name);add.setAttribute('aria-label','Add one '+p.name);add.disabled=qty>=20;
      return h('div.nh-line',h('img',{src:catalogThumbnail(p.images[0]),alt:''}),
        h('div',h('b',p.name),h('p',cash(p.price*qty)),merchantLink(p)),
        h('div.nh-qty',{dataset:{qty:id}},remove,h('span',qty),add));
    });
    const done=button('Back to store',walk,'.nh-yes');
    panel.append(h('section.nh-sheet',h('div.nh-heading',h('h2','Shopping bag'),button('Back',walk)),
      rows.length?rows:h('p','Pick up an item at a shelf to add it here.'),
      h('div.nh-spec','Estimated subtotal',h('strong',cash(bag.total()))),
      h('p','Your bag stays in this session. Open each product on Nkuto Haven to choose quantities and complete your order there. Shipping is calculated by the store.'),done));
    done.focus({preventScroll:true});
  }
  function target(x,y){
    const rect=surface.getBoundingClientRect();
    ray.setFromCamera({x:2*(x-rect.x)/rect.width-1,y:1-2*(y-rect.y)/rect.height},camera);
    let first=Infinity,best=null;
    for(const t of art.targets){
      if(ray.ray.intersectBox(t.area,hit)){
        const d=hit.distanceTo(camera.position);
        if(d<first){first=d;best=t;}
      }
    }
    if(best){
      if(first<3.1)inspect(best.bay);
      else {
        goal={x:best.bay.side*3.78,z:best.bay.z,bay:best.bay};
        if(reduce()){walker.x=goal.x;walker.z=goal.z;}
      }
    }else if(ray.ray.intersectPlane(ground,hit)&&hit.distanceTo(camera.position)<18){
      goal=constrain({x:hit.x,z:hit.z});
    }
  }
  on(surface,'pointerdown',e=>{
    if(grab)return;
    surface.setPointerCapture(e.pointerId);
    grab={id:e.pointerId,x:e.clientX,y:e.clientY,d:0};goal=null;
  });
  on(surface,'pointermove',e=>{
    if(grab?.id!==e.pointerId)return;
    const dx=e.clientX-grab.x,dy=e.clientY-grab.y;
    grab.x=e.clientX;grab.y=e.clientY;grab.d+=Math.hypot(dx,dy);
    if(mode==='item'){spin+=dx*.014;lean=clamp(lean+dy*.009,-.72,1.29);}
    if(mode==='walk'){yaw-=dx*.005;pitch=clamp(pitch-dy*.004,-1,.88);}
  });
  on(surface,'pointerup',e=>{
    if(grab?.id!==e.pointerId)return;
    const tap=grab.d<8;grab=null;
    if(tap&&mode==='walk')target(e.clientX,e.clientY);
  });
  on(surface,'lostpointercapture',()=>{grab=null;});
  function point(e){
    const rect=joystick.getBoundingClientRect(),x=e.clientX-rect.left-rect.width/2,z=e.clientY-rect.top-rect.height/2;
    const r=Math.max(30,Math.hypot(x,z));stick.x=x/r;stick.z=z/r;
    padDot.style.transform='translate('+stick.x*28+'px,'+stick.z*28+'px)';
  }
  on(joystick,'pointerdown',e=>{joystick.setPointerCapture(e.pointerId);point(e);});
  on(joystick,'pointermove',e=>{if(joystick.hasPointerCapture(e.pointerId))point(e);});
  on(joystick,'lostpointercapture',()=>{stick.x=stick.z=0;padDot.style.transform='';});
  on(window,'blur',reset);
  on(dialog,'cancel',e=>{if(mode!=='walk'){e.preventDefault();walk();}});
  on(dialog,'keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    const k=e.key.toLowerCase();
    if(['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d'].includes(k)&&mode==='walk'){
      e.preventDefault();keys.add(k);goal=null;
    }
    if(e.repeat)return;
    if(k==='e'&&mode==='walk'&&near)inspect(near);
    else if(k==='b'&&mode!=='bag')showBag();
    else if(k==='f'&&mode==='walk')directory();
    else if(mode==='item'&&(k==='arrowleft'||k==='arrowright'))spin+=k==='arrowright'?.42:-.42;
  });
  on(window,'keyup',e=>keys.delete(e.key.toLowerCase()));
  function gamepad(device,b,old){
    const down=i=>b[i]&&!old[i],axis=i=>Math.abs(device.axes[i]||0)>.18?device.axes[i]:0;
    if(mode==='walk'){
      pad.x=axis(0);pad.z=axis(1);pad.turn=axis(2);pad.tilt=axis(3);
      if(down(2))return directory();
      if(down(3))return showBag();
      if(down(0)&&near&&!overlay.contains(document.activeElement.closest('button')))return inspect(near);
      if(down(0)&&!overlay.contains(document.activeElement.closest('button'))&&service==='welcome')return panel.querySelector('.nh-yes')?.click();
    }else if(mode==='item'){
      pad.turn=axis(2);pad.tilt=axis(3);
      if(down(4)||down(5))return step(down(4)?-1:1);
    }
    controllerMenuInput(overlay,b,old,back);
  }

  const touch=matchMedia('(pointer:coarse)');
  function move(dt){
    let x=+keys.has('d')-keys.has('a')+stick.x+pad.x,z=+keys.has('s')-keys.has('w')+stick.z+pad.z;
    if(x||z||pad.turn||pad.tilt){
      goal=null;
      if(document.activeElement!==surface)surface.focus({preventScroll:true});
    }
    yaw+=(+keys.has('arrowleft')-keys.has('arrowright')-pad.turn)*dt*1.95;
    pitch=clamp(pitch+(+keys.has('arrowup')-keys.has('arrowdown')-pad.tilt)*dt*1.4,-1,.88);
    const speed=Math.hypot(x,z),distance=dt*2.76/Math.max(1,speed);
    if(goal){
      const dest=waypoint(walker,goal),dx=dest.x-walker.x,dz=dest.z-walker.z,d=Math.hypot(dx,dz);
      const aim=d<.8&&goal.bay?(-goal.bay.side*Math.PI/2):Math.atan2(-dx,-dz);
      const blend=reduce()?1:1-Math.exp(-dt*6);
      if(d>.05||goal.bay)yaw+=angle(aim-yaw)*blend;
      pitch+=((goal.bay?-.054:-.12)-pitch)*blend;
      if(d>.05){
        const travel=Math.min(1,dt*3.5/d);
        walker.x+=dx*travel;walker.z+=dz*travel;
      }else if(!goal.bay||Math.abs(angle(aim-yaw))<.012){goal=null;}
    }else{
      walker.x+=distance*(Math.cos(yaw)*x+Math.sin(yaw)*z);
      walker.z+=distance*(Math.cos(yaw)*z-Math.sin(yaw)*x);
    }
    constrain(walker);
    phase+=dt*Math.min(1,speed)*9;
    camera.position.set(walker.x,1.55+(reduce()?0:Math.sin(phase)*.021),walker.z);
    camera.rotation.set(pitch,yaw,0,'YXZ');camera.updateMatrixWorld();
    let next=null,min=3;
    for(const bay of bays){
      const dx=bay.x-walker.x,dz=bay.z-walker.z,d=Math.hypot(dx,dz);
      if(d<min&&(-dx*Math.sin(yaw)-dz*Math.cos(yaw))>.54*d){min=d;next=bay;}
    }
    if(near!==next){
      near=next;interaction.hidden=!near;
      if(near)interaction.replaceChildren(h('span',near.title+' · '+(near.product.unavailable?'Sold out':cash(near.product.price))),h('strong','Pick up →'));
    }
    const tips=padSeen?'L walk · R look · ✕ pick up · □ shelves · △ bag':touch.matches?'Drag to look · Tap to walk':'WASD walk · Drag to look · E pick up';
    if(hint.textContent!==tips)hint.textContent=tips;
  }
  let padSeen=false;
  function render(renderer,dt){
    const w=dialog.clientWidth,h=dialog.clientHeight;
    if(!w||!h)return;
    dt=Math.min(.05,dt);elapsed+=dt;
    if(elapsed>toastUntil)status.hidden=true;
    if(camera.aspect!==w/h){camera.aspect=w/h;camera.fov=w<h?78:63;camera.updateProjectionMatrix();}
    if(mode==='walk')move(dt);
    guide.tick(dt,walker,yaw);
    renderer.render(art.scene,camera);
    if(mode==='item'&&photo<0){
      spin+=pad.turn*dt*2.45;lean=clamp(lean+pad.tilt*dt*1.5,-.72,1.29);
      const idle=grab||reduce()?0:Math.sin(elapsed*1.19);
      const lift=reduce()?0:Math.pow(Math.max(0,1-(elapsed-pickedAt)/.38),3);
      art.held.rotation.set(lean,spin+idle*.16-.35*lift,0,'XYZ');
      art.held.scale.setScalar(1-.5*lift);art.held.position.y=idle*.014-.19*lift;
      const rect=panel.querySelector('.nh-detail').getBoundingClientRect();
      const horizontal=rect.width<w*.75;
      const space=horizontal?rect.left:w,high=horizontal?h:rect.top;
      art.renderProduct(renderer,w,h,space*.5,high*.47,Math.max(80,Math.min(space*.84,high*.69)));
    }
  }
  updateBag();walk();move(0);
  return {render,inspectProduct(id){const b=bays.find(b=>b.id===id);if(b)inspect(b);},gamepad(...args){padSeen=true;gamepad(...args);},disconnect(){padSeen=false;reset();},
    dispose(){scope.abort();guide.dispose();art.dispose();dialog.classList.remove('nh-open');overlay.remove();}};
}
