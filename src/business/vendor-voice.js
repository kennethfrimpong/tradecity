import { api, clear, h } from './kit.js';
import { callMicrophone, vendorCall } from '../vendor-call.js';
import { voiceSafety } from '../voice-account.js';

export function vendorDesk(root,vendor,announce) {
  const path='/vendor/'+vendor+'/voice';
  const feedback=h('p',{role:'status'});
  const queue=h('section.board.stack');
  const callPanel=h('section.board.stack',{hidden:true});
  const inbox=h('section.board.stack');
  const safety=h('section.board.stack');
  voiceSafety(safety);
  clear(root,h('h2','Vendor voice'),feedback,queue,callPanel,inbox,safety);
  let online=false, disposed=false, timer, heartbeat, busy=false, call, snapshot, lastQueue, lastInbox, refreshRevision=0;
  const btn=(text,onclick)=>h('button.secondary',{type:'button',onclick},text);
  const post=(target,body)=>api(path+target,{method:'POST',body});
  const availability=btn('Go online',()=>void toggle(!online));
  const accept=btn('Accept next',()=>void next());
  const count=h('p');
  const waiting=h('ol.voice-service-sorted');
  queue.append(h('h3','Live queue'),h('div.voice-service-actions',availability,accept),count,waiting);
  let initial=true;
  async function refresh() {
    if(disposed)return;
    const revision=++refreshRevision;
    clearTimeout(timer);
    try{
      const nextSnapshot=await api(path);
      if(disposed||revision!==refreshRevision)return;
      snapshot=nextSnapshot;
      queue.hidden=!snapshot.enabled;
      if(!snapshot.enabled){
        if(online){online=false;call?.dispose();}
        feedback.textContent='TradeCity has not enabled live calls for this shop.';
        clear(inbox);return;
      }
      const next=snapshot.queue.filter(entry=>entry.state==='waiting');
      if(!initial && next.length>(lastQueue?.length??0) && snapshot.hosting)announce?.('A shopper joined the voice queue.');
      initial=false;
      online=snapshot.hosting;
      availability.textContent=online?'Go offline':'Go online';
      availability.disabled=busy || !snapshot.available || (snapshot.online&&!online);
      const active=snapshot.queue.find(entry=>entry.state==='offered'||entry.state==='active');
      accept.disabled=busy || !online || (!next.length&&!active) || Boolean(call&&active);
      accept.textContent=active?'Resume call':'Accept next';
      count.textContent=!snapshot.available ? snapshot.message || 'Calls are paused. You can still answer messages.' :
        snapshot.online&&!online?'Another staff member is on duty.':next.length?next.length+' waiting':online?'Available for calls':'Offline';
      if(JSON.stringify(lastQueue)!==JSON.stringify(next)){
        lastQueue=next;
        clear(waiting,next.map(entry=>h('li',h('strong',entry.name),h('p',entry.topic))));
      }
      const ink=JSON.stringify(snapshot.inbox);
      if(lastInbox!==ink && !inbox.contains(document.activeElement)){
        lastInbox=ink;
        clear(inbox,h('h3','Shop messages'),snapshot.inbox.length?snapshot.inbox.map(makeReply):h('p','No messages.'));
      }
    }catch(error){if(!disposed&&revision===refreshRevision)feedback.textContent=error.message;}
    finally{if(!disposed&&revision===refreshRevision)timer=setTimeout(refresh,2500);}
  }
  function makeReply(entry) {
    const body=h('div.voice-service-stack',h('strong',entry.name),h('p',entry.body));
    if(entry.reply){body.append(h('p',entry.reply));return body;}
    const input=h('textarea',{rows:2,required:true,maxLength:1200,'aria-label':'Reply to '+entry.name});
    const send=h('button.primary',{type:'submit'},'Send reply');
    body.append(h('form.voice-service-stack',{onsubmit:async event=>{
      event.preventDefault();send.disabled=true;
      try{
        await post('/messages/'+entry.id,{text:input.value});
        clear(body,h('strong',entry.name),h('p',entry.body),h('p',input.value));
        lastInbox=null;
      }catch(error){feedback.textContent=error.message;send.disabled=false;}
    }},input,send));
    return body;
  }
  async function toggle(on) {
    busy=true;availability.disabled=true;feedback.textContent='';
    try{
      await post('/availability',{online:on});
      if(disposed){if(on)void post('/availability',{online:false}).catch(()=>{});return;}
      online=on;
      if(!on){call?.dispose();call=null;callPanel.hidden=true;}
    }catch(error){feedback.textContent=error.message;}
    finally{busy=false;clearTimeout(timer);void refresh();}
  }
  async function next() {
    accept.disabled=busy=true;feedback.textContent='';
    let mic;
    try {
      mic=await callMicrophone();
      if(disposed){mic.stop();return;}
      const entry=await post('/next');
      if(disposed){mic.stop();return;}
      call?.dispose();
      clear(callPanel,h('h3','Call with '+entry.name));
      callPanel.hidden=false;
      call=vendorCall(callPanel,entry.id,{mode:'host',ice:entry.ice,mic,onChange:nextState=>{
        if(!['offered','active'].includes(nextState)){accept.disabled=false;}
      }});
    }catch(error){mic?.stop();feedback.textContent=error.message;}
    finally{busy=false;clearTimeout(timer);void refresh();}
  }
  heartbeat=setInterval(()=>{
    if(online&&!disposed&&!busy)post('/availability',{online:true}).catch(error=>{online=false;feedback.textContent=error.message;});
  },6500);
  void refresh();
  return ()=>{
    disposed=true;clearInterval(heartbeat);clearTimeout(timer);call?.dispose();
    if(online)void post('/availability',{online:false}).catch(()=>{});
  };
}
