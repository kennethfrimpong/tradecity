import { api, shopPrice, clear, h } from './business/kit.js';
import { vendorCall } from './vendor-call.js';
import { voiceAccount, voiceSafety } from './voice-account.js';
import { savedPlayerProfile } from './player-setup.js';

const button=(text,onclick)=>h('button.voice-service-button',{type:'button',onclick},text);
const name=()=>savedPlayerProfile()?.name || 'Shopper';

export function shopVoice(dialog,prompt,{room,checkout,onStatus}) {
  const title=h('h2',{id:'shop-voice-title'});
  const content=h('div.voice-service-stack');
  const safety=h('div');
  const info=h('p',{role:'status'});
  const methods=h('div.voice-service-stack');
  const callPanel=h('section');
  const draft=h('section.voice-service-stack',{hidden:true});
  clear(dialog,h('header.voice-service-heading',title,button('Close',()=>dialog.close())),info,content,methods,callPanel,draft,safety);
  voiceSafety(safety);
  let store, session, call, callShop;
  const links=new Set(), availability=new Map();
  let posting=false;
  function check(data) {
    const id=data.vendorId,saved=availability.get(id),at=performance.now();
    if(saved?.until>at)return saved;
    const record={online:saved?.online??false,until:at+15000};
    availability.set(id,record);
    record.result=api('/shops/'+id+'/voice').then(result=>{
      record.online=result.online;
      return result;
    }).catch(()=>null);
    return record;
  }
  function status(next,text) {
    prompt.hidden=!['waiting','offered','active'].includes(next);
    prompt.textContent=next==='offered'?'Shop assistant ready · Join':next==='active'?'Private shop call':text.split('.')[0];
    onStatus?.(store,next);
    for(const entry of links) {
      if(!entry.node.isConnected){links.delete(entry);continue;}
      entry.node.textContent=entry.id===callShop&&!prompt.hidden?prompt.textContent:entry.label;
    }
  }
  function resume() {
    if(!store || dialog.open)return;
    dialog.showModal();
  }
  prompt.onclick=resume;
  dialog.addEventListener('close',()=>call?.pause());
  async function show(storeData) {
    if(call && !prompt.hidden && callShop!==storeData.vendorId){
      info.textContent='You have an active request with '+store.name+'. End it before contacting another shop.';
      resume();return;
    }
    store=storeData;
    title.textContent='Talk to '+store.name;
    info.textContent='';
    resume();
    if(callShop===store.vendorId && !prompt.hidden)return;
    if(callShop!==store.vendorId){
      call?.dispose();
      call=null;
      clear(callPanel);
      clear(draft);
      draft.hidden=true;
    }
    await details();
  }
  let revision=0;
  async function details() {
    const current=++revision,vendor=store.vendorId;
    clear(content,h('p','Checking vendor availability…'));
    clear(methods);
    try {
      const result=await api('/shops/'+vendor+'/voice');
      if(current!==revision)return;
      session=result;
      if(!session.enabled){clear(content,h('p','This shop’s help desk is unavailable.'));return;}
      clear(content,h('p',session.online?'A shop assistant can answer questions and build your basket with you.':
        session.message || 'Vendor offline. Leave a message and check here for their reply.'));
      if(session.online && prompt.hidden)compose('queue');
      compose('messages');
      if(session.signedIn)await messages();
    }catch(error){if(current===revision)clear(content,h('p',{role:'alert'},error.message));}
  }
  function compose(kind) {
    const voice=kind==='queue';
    const input=h('textarea',{rows:2,minLength:2,maxLength:voice?140:1200,required:true,id:'shop-voice-'+kind});
    const submit=h('button.voice-service-button',{type:'submit'},voice?'Join queue':'Send message');
    const error=h('p',{role:'alert'});
    const form=h('form.voice-service-stack',{onsubmit:async event=>{
      event.preventDefault();
      if(posting)return;
      const vendor=store.vendorId;
      posting=true;submit.disabled=true;error.textContent='';
      try{
        if(!await voiceAccount(error,()=>{void details();}))return;
        if(store.vendorId!==vendor)return;
        const result=await api('/shops/'+vendor+'/voice/'+kind,{method:'POST',body:{name:name(),[voice?'topic':'text']:input.value,...(voice?{room:room?.()}: {})}});
        if(voice){
          if(call?.id===result.id)return;
          call?.dispose();
          clear(callPanel);
          callShop=vendor;status('waiting','Joining the queue…');
          draft.hidden=true;
          call=vendorCall(callPanel,result.id,{mode:'shopper',onChange:status,onBasket:renderBasket});
          form.remove();
        }else {
          input.value='';
          info.textContent='Message sent. Reopen this panel to check for a reply.';
          await messages();
        }
      }catch(problem){
        error.textContent=problem.message;
        if(problem.code==='vendor_offline'){info.textContent=problem.message;form.remove();}
      }
      finally{posting=false;submit.disabled=false;}
    }},h('label.voice-service-label',{htmlFor:input.id},voice?'What would you like to ask?':'Message to the shop'),input,submit,error);
    methods.append(form);
  }
  let shownBasket='';
  function renderBasket({items,version,ready}) {
    const signature=JSON.stringify([call?.id,version,ready]);
    if(signature===shownBasket)return;
    shownBasket=signature;
    const lines=items.flatMap(item=>{
      const product=store.products.find(p=>p.id===item.productId);
      return product ? [{...item,...product}] : [];
    });
    draft.hidden=!lines.length;
    if(!lines.length){clear(draft);return;}
    clear(draft,h('h3',ready?'Basket ready to review':'Assistant’s basket'),
      h('ul.voice-service-sorted',lines.map(line=>h('li',line.qty+' × '+line.name+' · '+shopPrice(line.qty*line.price)))),
      h('strong','Subtotal '+shopPrice(lines.reduce((total,line)=>total+line.qty*line.price,0))),
      ready?button('Review and checkout',()=>{
        dialog.close();
        call?.dispose();
        status('ended','Call ended.');
        checkout(store,items);
      }):null);
  }
  async function messages() {
    const vendor=store.vendorId;
    const {messages}=await api('/shops/'+vendor+'/voice/messages');
    if(store.vendorId!==vendor)return;
    content.querySelector('.voice-service-sorted')?.remove();
    if(messages.length)content.append(h('ul.voice-service-sorted',messages.map(entry=>h('li',
      h('strong',entry.body),h('p',entry.reply||'Awaiting reply')))));
  }
  return {
    link(data) {
      for(const entry of links)if(!entry.node.isConnected)links.delete(entry);
      const element=button('Message the shop',()=>void show(data));
      element.hidden=true;
      const entry={id:data.vendorId,node:element,label:'Message the shop'};
      links.add(entry);
      check(data).result.then(result=>{
        if(!result)return;
        element.hidden=!result.enabled;
        entry.label=result.online?'Voice assistance available':'Message the shop';
        element.textContent=callShop===entry.id&&!prompt.hidden?prompt.textContent:entry.label;
      }).catch(()=>{});
      return element;
    },
    online:data=>check(data).online,
    visit(data) {
      void api('/shops/'+data.vendorId+'/visit',{method:'POST',body:{name:name()}}).catch(()=>{});
    },
  };
}
