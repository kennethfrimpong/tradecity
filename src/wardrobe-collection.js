import catalog from '../commerce/src/boutique-catalog.json';
import {api,cedis,clear,h,signInCard} from './business/kit.js';

const thumbnails=import.meta.glob('./assets/boutique-thumbs/*.webp',{eager:true,query:'?url',import:'default'});
const labels={outfit:'Outfits',pet:'Companions',escort:'Escorts',vehicle:'Vehicles',room:'Rooms'};
const find=id=>catalog.find(item=>item.id===id);
const choice=(label,pressed,onclick)=>h('button.wardrobe-chip',{type:'button',onclick,'aria-pressed':String(pressed)},label);

export function createCollection({initial,stage,preview,showAvatar,isPet,onEquip,update}){
  const panel=h('section.wardrobe-collection');
  const tabs=h('div.wardrobe-categories'),list=h('div.wardrobe-items'),info=h('div.wardrobe-info');
  const message=h('p',{role:'status'});
  panel.append(tabs,list,info,message);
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
      const src=thumbnails['./assets/boutique-thumbs/'+item.id+'.webp'];
      return choice([src?h('img',{src,alt:'',loading:'lazy'}):null,
        h('span',item.name,h('small',equipped(item)?'Equipped':owned(item)?'Owned':cedis(item.price)))],selected===item,
        ()=>select(item));
    }));
    list.scrollTop=scroll;
    if(!selected){clear(info,h('p','No items here yet. Turn off Owned to browse.'));return;}
    const item=selected;
    const action=(text,fn)=>h('button.district-primary',{type:'button',disabled:busy,onclick:()=>run(fn)},text);
    let control;
    if(!owned(item))control=account.preview?action('Test checkout',()=>checkout(item)):h('small','Preview only');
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
    clear(info,h('strong',item.name),h('p',item.subtitle),control);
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
      await showcase.show(item);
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
