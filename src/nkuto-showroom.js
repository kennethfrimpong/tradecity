import {havenCheckout} from './nkuto-checkout.js';
import { nkutoPrice } from './merchant-prices.js';
import {shopAction} from './city-visit.js';
import * as T from 'three';
import {h} from './business/kit.js';
import {controllerMenuInput} from './controller-setup.js';
import {catalogImage,catalogThumbnail} from './accra-brand-media.js';
import {bays} from './nkuto-floor.js';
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


const button=(text,fn,cls='')=>h('button'+cls,{type:'button',onclick:fn},text);

const reduce=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp=T.MathUtils.clamp;

// Inspection uses the shared city camera as its backdrop. Closing it does
// not create another visit or relocate the player.
export function showroom(dialog,bag,art,cue,id){
  const scope=new AbortController(),pad={turn:0,tilt:0};
  const on=(node,name,fn)=>node.addEventListener(name,fn,{signal:scope.signal});
  let selected,mode,elapsed=0,pickedAt=0,spin=0,lean=.07,grab,photo=-1,toastUntil=0;
  const surface=h('div.nh-touch',{tabIndex:0,'aria-label':'Drag to rotate the product'});
  const panel=h('div.nh-panel'),status=h('div.nh-status',{role:'status',hidden:true});
  const overlay=h('div.nh-room',surface,panel,status);
  dialog.replaceChildren(overlay);dialog.classList.add('nh-open');
  let inCollection=id==='catalog',filter='all',scroll=0,focusId;
  const walk=()=>{
    if(mode==='checkout'){
      if(!panel.querySelector('[aria-busy=true]'))showBag();
    }else if(inCollection&&mode!=='catalog')collection();
    else dialog.close();
  };
  on(dialog,'cancel',e=>{
    if(mode==='checkout'||inCollection&&mode!=='catalog'){e.preventDefault();walk();}
  });
  function collection(){
    screen('catalog');inCollection=true;
    const list=h('div.nh-grid'),nav=h('nav',{'aria-label':'Product categories'});
    const bagButton=button('Bag · '+bag.count(),()=>{scroll=list.scrollTop;focusId=null;showBag();},'.nh-yes');
    const top=h('header',h('div',h('small','NKUTO HAVEN'),h('h2','The collection')),
      h('div',bagButton,button('Close',()=>dialog.close())));
    const sheet=h('section.nh-collection',top,nav,list);
    panel.append(sheet);
    function paint(){
      const cards=bays.filter(b=>filter==='all'||b.form===filter).map(b=>{
        const p=b.product;
        return h('button.nh-card',{type:'button',dataset:{bay:b.id},onclick:()=>{
          scroll=list.scrollTop;focusId=b.id;inspect(b);
        }},h('img',{alt:'',src:catalogThumbnail(p.images[0]),decoding:'async'}),
          h('strong',b.title),h('span',p.unit),h('b',p.unavailable?'Sold out':nkutoPrice(p.price)));
      });
      list.replaceChildren(...cards);
      list.scrollTop=scroll;
      for(const b of nav.children)b.setAttribute('aria-pressed',String(b.dataset.form===filter));
    }
    for(const [form,name] of [['all','All'],['jar','Shea butter'],['dropper','Oils'],['lip','Lip care'],['gift','Gifts']]){
      nav.append(h('button',{type:'button',dataset:{form},onclick:()=>{filter=form;scroll=0;paint();}},name));
    }
    paint();
    (list.querySelector('[data-bay="'+focusId+'"]')??(focusId===null?bagButton:list.firstChild))?.focus({preventScroll:true});
  }
  function screen(name){
    surface.tabIndex=name==='item'?0:-1;grab=null;mode=name;overlay.dataset.view=name;panel.replaceChildren();
    status.hidden=true;selected=null;photo=-1;
  }
  function updateBag(){art?.fill(bag.lines());}
  function notify(text){
    status.hidden=false;status.textContent=text;toastUntil=elapsed+2.5;
  }
  function inspect(b){
    if(!b)return;
    shopAction('nkuto-item');
    screen('item');selected=b;pickedAt=elapsed;spin=0;lean=.12;art?.hold(b.id);
    const p=b.product;
    const add=button('',()=>{
      bag.change(p.id,1);shopAction('nkuto-bag');updateBag();label();cue?.('tap');
      notify(b.title+' added · '+bag.count()+' in your bag');
    },'.nh-yes');
    function label(){
      add.textContent=p.unavailable?'Sold out':bag.count(p.id)>=20?'Limit reached':bag.count(p.id)?'Add another · '+bag.count(p.id)+' in bag':'Add to bag';
      add.disabled=p.unavailable||bag.count(p.id)>=20;
    }
    label();
    const image=h('img.nh-photo',{hidden:true,alt:p.name});
    const toggle=button('Photos',()=>{
      photo=(photo+1)%(p.images.length+(art?1:0));
      if(photo===p.images.length)photo=-1;
      image.hidden=photo<0;
      if(!image.hidden)image.src=catalogImage(p.images[photo]);
      toggle.textContent=photo<0?'Photos':art&&photo===p.images.length-1?'3D view':'Next photo';
    });
    if(!art){toggle.click();toggle.hidden=p.images.length<2;}
    const left=button('‹',()=>step(-1)),right=button('›',()=>step(1));
    left.setAttribute('aria-label','Previous item');right.setAttribute('aria-label','Next item');
    const itemNav=h('div.nh-item-nav',left,toggle,right);
    const info=h('section.nh-sheet.nh-detail',
      h('div.nh-heading',h('small','SHELF '+String(bays.indexOf(b)+1).padStart(2,'0')+'   /   '+bays.length),button('Back',walk)),
      h('h2',p.name),h('div.nh-spec',p.unit,h('strong',nkutoPrice(p.price))),
      h('p',facts[p.id]),h('small','Price and availability confirmed at checkout.'),
      h('div.nh-cta',add,button('View bag',showBag)));
    panel.append(image,info,itemNav);
    if(art)panel.append(h('span.nh-drag','Drag to rotate'));
    (p.unavailable?toggle:add).focus({preventScroll:true});
  }
  function step(dir){inspect(bays[(bays.indexOf(selected)+dir+bays.length)%bays.length]);}
  function showBag(){
    screen('bag');
    const rows=bag.lines().map(({product:p,id,qty})=>{
      const adjust=delta=>{
        bag.change(id,delta);if(delta>0)shopAction('nkuto-bag');updateBag();showBag();
        panel.querySelector('[data-qty="'+id+'"]')?.querySelector(delta>0?'button:last-child':'button')?.focus({preventScroll:true});
      };
      const remove=button('−',()=>adjust(-1)),add=button('+',()=>adjust(1));
      remove.setAttribute('aria-label','Remove one '+p.name);add.setAttribute('aria-label','Add one '+p.name);add.disabled=qty>=20;
      return h('div.nh-line',h('img',{src:catalogThumbnail(p.images[0]),alt:''}),
        h('div',h('b',p.name),h('p',nkutoPrice(p.price*qty))),
        h('div.nh-qty',{dataset:{qty:id}},remove,h('span',qty),add));
    });
    let recovering=false;
    try{recovering=Object.keys(sessionStorage).some(k=>k.startsWith('haven.payment.'));}catch{}
    const done=button(rows.length?'Checkout':recovering?'Check previous order':'Back to store',()=>{
      if(!rows.length&&!recovering)return dialog.close();
      screen('checkout');
      havenCheckout(panel,bag,showBag,updateBag);
    },'.nh-yes');
    panel.append(h('section.nh-sheet',h('div.nh-heading',h('h2','Shopping bag'),button('Back',walk)),
      rows.length?rows:h('p','Pick up an item at a shelf to add it here.'),
      h('div.nh-spec','Estimated subtotal',h('strong',nkutoPrice(bag.total()))),
      h('p','Ghana delivery or pickup. Review the final price before placing your order.'),done));
    done.focus({preventScroll:true});
  }
  on(surface,'pointerdown',e=>{
    surface.setPointerCapture(e.pointerId);grab={id:e.pointerId,x:e.clientX,y:e.clientY};
  });
  on(surface,'pointermove',e=>{
    if(grab?.id!==e.pointerId||mode!=='item')return;
    spin+=(e.clientX-grab.x)*.014;lean=clamp(lean+(e.clientY-grab.y)*.009,-.72,1.29);
    grab.x=e.clientX;grab.y=e.clientY;
  });
  on(surface,'lostpointercapture',()=>{grab=null;});
  on(dialog,'keydown',e=>{
    if(mode==='item'&&['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();spin+=e.key==='ArrowLeft'?-.17:.17;
    }
  });
  function gamepad(device,b,old){
    pad.turn=device.axes[2]||0;pad.tilt=device.axes[3]||0;
    if(mode==='item'&&b[4]&&!old[4])step(-1);
    else if(mode==='item'&&b[5]&&!old[5])step(1);
    else controllerMenuInput(overlay,b,old,walk);
  }
  function render(renderer,dt){
    const w=dialog.clientWidth,h=dialog.clientHeight;
    if(!w||!h)return;
    elapsed+=Math.min(.05,dt);
    if(elapsed>toastUntil)status.hidden=true;
    if(art&&mode==='item'&&photo<0){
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
  const item=bays.find(b=>b.id===id);
  if(inCollection)collection();else if(item)inspect(item);else showBag();
  return {render,gamepad,disconnect(){pad.turn=pad.tilt=0;},
    dispose(){scope.abort();art?.releaseHeld();dialog.classList.remove('nh-open');overlay.remove();}};
}
