import { api, clear, h } from './business/kit.js';
import { vendorCall } from './vendor-call.js';
import { voiceAccount, voiceSafety } from './voice-account.js';
import { savedPlayerProfile } from './player-setup.js';

const button=(text,onclick)=>h('button.voice-service-button',{type:'button',onclick},text);
const name=()=>savedPlayerProfile()?.name || 'Shopper';

export function shopVoice(dialog,prompt) {
  const title=h('h2',{id:'shop-voice-title'});
  const content=h('div.voice-service-stack');
  const safety=h('div');
  const info=h('p',{role:'status'});
  const methods=h('div.voice-service-stack');
  const callPanel=h('section');
  clear(dialog,h('header.voice-service-heading',title,button('Close',()=>dialog.close())),info,content,methods,callPanel,safety);
  voiceSafety(safety);
  let store, session, call, callShop;
  let links=new Set(), posting=false;
  function status(next,text) {
    prompt.hidden=!['waiting','offered','active'].includes(next);
    prompt.textContent=next==='offered'?'Vendor ready · Join':next==='active'?'Private vendor call':text.split('.')[0];
    for(const entry of links) {
      if(!entry.node.isConnected){links.delete(entry);continue;}
      entry.node.textContent=entry.id===callShop&&!prompt.hidden?prompt.textContent:'Talk to vendor';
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
    if(callShop!==store.vendorId){call?.dispose();call=null;clear(callPanel);}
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
      clear(content,h('p',session.online?'Vendor online. Ask a quick question or send a message.':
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
        const result=await api('/shops/'+vendor+'/voice/'+kind,{method:'POST',body:{name:name(),[voice?'topic':'text']:input.value}});
        if(voice){
          if(call?.id===result.id)return;
          call?.dispose();
          clear(callPanel);
          callShop=vendor;status('waiting','Joining the queue…');
          call=vendorCall(callPanel,result.id,{mode:'shopper',onChange:(next,text)=>status(next,text)});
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
      const element=button('Talk to vendor',()=>void show(data));
      element.hidden=true;
      const entry={id:data.vendorId,node:element};
      links.add(entry);
      api('/shops/'+entry.id+'/voice').then(result=>{
        element.hidden=!result.enabled;
        if(callShop===entry.id&&!prompt.hidden)element.textContent=prompt.textContent;
      }).catch(()=>{});
      return element;
    },
  };
}
