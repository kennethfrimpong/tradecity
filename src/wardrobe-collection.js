import inventory from '../commerce/src/boutique-catalog.json';
import {api,usd,clear,h,signInCard} from './business/kit.js';

const thumbnails=import.meta.glob('./assets/boutique-thumbs/*.webp',{eager:true,query:'?url',import:'default'});
const labels={pet:'Pets',vehicle:'Transport'};
const catalog=inventory.filter(i=>Object.hasOwn(labels,i.kind)&&!i.retired);
const find=id=>catalog.find(item=>item.id===id);
const choice=(label,pressed,onclick)=>h('button.wardrobe-chip',{type:'button',onclick,'aria-pressed':String(pressed)},label);

export function createCollection({initial,stage,preview,showAvatar,isPet,onEquip,update}){
  const panel=h('section.wardrobe-collection');
  const tabs=h('div.wardrobe-categories'),list=h('div.wardrobe-items'),info=h('div.wardrobe-info');
  const message=h('p',{role:'status'});
  const receipts=h('div.wardrobe-receipts');
  panel.append(tabs,list,info,receipts,message);
  let account={owned:[],equipped:{}},selected=find(initial?.item)??catalog[0];
  let kind=selected.kind,ownedOnly=false,busy=false,active=false,closed=false,request=0,showcase,canvas;
  const owned=item=>account.owned.includes(item.id);
  const equipped=item=>account.equipped[item.kind]===item.id;
  const visible=()=>catalog.filter(i=>i.kind===kind&&(ownedOnly?owned(i):!i.retired||owned(i)));
  function draw(){
    clear(tabs,Object.entries(labels).map(([key,label])=>choice(label,key===kind,()=>{
      kind=key;select(visible()[0]);
    })),choice('Owned',ownedOnly,()=>{
      ownedOnly=!ownedOnly;
      if(ownedOnly&&!visible().length)kind=find(account.owned[0])?.kind??kind;
      select(visible()[0]);
    }));
    const scroll=list.scrollTop;
    clear(list,visible().map(item=>{
      const src=thumbnails['./assets/boutique-thumbs/'+(item.includes?.[0]??item.id)+'.webp'];
      return choice([src?h('img',{src,alt:'',loading:'lazy'}):null,
        h('span',item.name,h('small',equipped(item)?'Equipped':owned(item)?'Owned':usd(item.usdCents)))],selected===item,
        ()=>select(item));
    }));
    list.scrollTop=scroll;
    clear(receipts);
    if(!selected){clear(info,h('p','No items here yet. Turn off Owned to browse.'));return;}
    const item=selected;
    const action=(text,fn)=>h('button.district-primary',{type:'button',disabled:busy,onclick:()=>run(fn)},text);
    const order=account.preview&&account.receipts?.find(r=>r.item===item.id);
    if(order){
      const undo=order.paid?'Return test purchase':'Cancel test checkout';
      const receiptAction=(label,fn)=>h('button.player-secondary',{type:'button',disabled:busy,onclick:()=>run(fn)},label);
      receipts.append(receiptAction(undo,async()=>{
        if(!confirm(undo+' for '+item.name+'? '+(order.paid?'This removes the test items. ':'')+'No real money is involved.'))return;
        await api('/boutique/receipt/'+order.reference+'/'+(order.paid?'return':'cancel'),{method:'POST'});
        Object.assign(account,await api('/boutique'));
        if(closed)return;
        if(order.paid)onEquip?.(account,item.kind);
        message.textContent=order.paid?'Test purchase returned.':'Test checkout cancelled.';
      }));
      if(!order.paid && order.currency==='GHS')
        receipts.append(h('small','Check or cancel your earlier GHS checkout to switch to USD.'));
      if(!order.paid)receipts.append(receiptAction('Check payment',async()=>{
        const result=await api('/boutique/verify/'+order.reference,{method:'POST'});
        Object.assign(account,await api('/boutique'));
        message.textContent=result.paid?'Payment verified.':'Test payment still pending.';
      }));
    }
    let control;
    if(kind==='bundle'&&owned(item))control=h('small','Select your companion in Wardrobe, bike in Garage and nameplate in Profile.');
    else if(kind==='bundle'&&item.includes.some(id=>account.owned.includes(id)))control=h('small','You already own part of this bundle.');
    else if(!owned(item)){
      if(!account.preview)control=h('small','Preview only');
      else if(order?.currency!=='GHS'){
        const price=usd(order?.amount??item.usdCents);
        control=action((order?'Resume · ':'Test checkout · ')+price,()=>checkout(item));
      }
    }
    else if(kind==='vehicle')control=h('a.player-secondary',{href:'?city=tradecity&garage=1'},'Open garage');
    else if(kind==='room')control=action('Host room',async()=>{
      const {token}=await api('/boutique/host',{method:'POST',body:{item:item.id}});
      location.assign('?city=tradecity&arrival='+encodeURIComponent(item.arrival)+'#'+new URLSearchParams({host:token}));
    });
    else if(kind==='outfit'&&isPet()&&!equipped(item))control=h('small','Choose a human character to wear this.');
    else control=action(equipped(item)?'Unequip':'Equip',async()=>{
      const remove=equipped(item);
      const result=await api('/boutique/equip/'+item.kind,{method:'PUT',body:{item:remove?null:item.id}});
      Object.assign(account,result);
      onEquip?.(account,item.kind);
      if(closed)return;
      message.textContent=remove?'Removed from your player.':item.name+' equipped.';
      if(active&&item===selected&&remove&&item.kind==='outfit')showAvatar();
    });
    clear(info,h('strong',item.name),h('p',item.subtitle),kind==='bundle'?h('div.wardrobe-categories',
      item.includes.map(find).filter(Boolean).map(part=>choice(part.name,false,()=>{kind=part.kind;select(part);})),
      h('small','Gold · Lagoon · Plum')):null,control);
  }
  async function run(work){
    if(busy)return;
    busy=true;message.textContent='';draw();
    try{await work();}catch(error){message.textContent=error.message;}
    finally{busy=false;if(!closed)draw();}
  }
  async function checkout(item){
    const session=await api('/auth/me');
    if(closed)return;
    if(!session.user?.email&&!session.user?.phone){
      const dialog=h('dialog.player-panel.account-panel');
      signInCard(dialog,{title:'Save your collection',intro:'Sign in to keep your test items.',
        onSignedIn:()=>{dialog.close();if(!closed)void run(()=>checkout(item));}});
      dialog.addEventListener('close',()=>dialog.remove(),{once:true});
      document.body.append(dialog);dialog.showModal();return;
    }
    const result=await api('/boutique/checkout',{method:'POST',body:{item:item.id}});
    const checkout=new URL(result.authorizationUrl);
    if(checkout.protocol!=='https:'&&checkout.origin!==location.origin)throw new Error('Checkout unavailable.');
    if(!closed)location.assign(checkout);
  }
  function stopModel(){
    request++;
    showcase?.dispose?.();showcase=null;
    canvas?.remove();canvas=null;
    stage.classList.remove('has-model');
  }
  async function display(){
    const item=selected;
    if(!item||item.kind==='outfit'&&!isPet()){
      stopModel();
      showAvatar(item?.id);return;
    }
    preview.walk(false);
    stage.classList.add('has-model');
    const id=++request;
    try{
      const {startShowcase}=await import('./boutique-showcase.js');
      if(id!==request)return;
      if(!canvas){
        canvas=h('canvas.wardrobe-model',{tabIndex:0,'aria-label':'Drag or use arrow keys to rotate'});
        stage.append(canvas);
        showcase=startShowcase(canvas,()=>{});
      }
      await showcase.show(item.kind==='bundle'?find(item.includes[0]):item);
    }catch{if(id===request)message.textContent='3D preview unavailable.';}
  }
  function select(item){
    selected=item;message.textContent='';draw();
    list.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
    list.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
    display();
  }
  async function load(){
    try{
      const state=await api('/boutique');
      if(!state?.owned)throw new Error();
      Object.assign(account,state);
      if(/^TCB-[0-9A-F]{24}$/.test(initial?.receipt)){
        const result=await api('/boutique/verify/'+initial.receipt,{method:'POST'});
        Object.assign(account,result);
        if(result.paid&&find(result.item)){
          selected=find(result.item);kind=selected.kind;
          const placed=account.receipts?.find(r=>r.reference===initial.receipt);if(placed)placed.paid=true;
          message.textContent=selected.name+' added to your collection.';
        }else message.textContent='Test payment pending.';
      }
      if(closed)return;
      if(active){draw();display();}else update();
    }catch{message.textContent=initial?.receipt?'Could not verify this payment. Check your collection again.':'Collection unavailable. You can still preview items.';}
  }
  load();
  return {panel,get outfit(){return account.equipped.outfit;},
    enter(){active=true;draw();display();},
    leave(){active=false;stopModel();},
    dispose(){closed=true;stopModel();}};
}
