import { api, shopPrice, clear, h } from './kit.js';
import { callMicrophone, vendorCall } from '../vendor-call.js';
import { voiceSafety } from '../voice-account.js';

export function vendorDesk(root,vendor,announce) {
  const path='/vendor/'+vendor+'/voice';
  const feedback=h('p',{role:'status'});
  const queue=h('section.board.stack');
  const callPanel=h('section.board.stack',{hidden:true});
  const inbox=h('section.board.stack');
  const customers=h('section.board.stack');
  const safety=h('section.board.stack');
  voiceSafety(safety);
  clear(root,h('h2','Shop assistance'),feedback,queue,callPanel,inbox,customers,safety);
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
      availability.disabled=busy || (!snapshot.available&&!online);
      const active=snapshot.queue.find(entry=>entry.mine);
      accept.disabled=busy || !online || (!next.length&&!active) || Boolean(call&&active);
      accept.textContent=active?'Resume call':'Accept next';
      count.textContent=!snapshot.available ? snapshot.message || 'Calls are paused. You can still answer messages.' :
        snapshot.staff+' on duty · '+next.length+' waiting';
      if(JSON.stringify(lastQueue)!==JSON.stringify(next)){
        lastQueue=next;
        clear(waiting,next.map(entry=>h('li',h('strong',entry.name),entry.room?h('small',entry.room):null,h('p',entry.topic))));
      }
      const ink=JSON.stringify(snapshot.inbox);
      if(lastInbox!==ink && !inbox.contains(document.activeElement)){
        lastInbox=ink;
        clear(inbox,h('h3','Shop messages'),snapshot.inbox.length?snapshot.inbox.map(makeReply):h('p','No messages.'));
      }
    }catch(error){if(!disposed&&revision===refreshRevision)feedback.textContent=error.message;}
    finally{if(!disposed&&revision===refreshRevision)timer=setTimeout(refresh,2500);}
  }
  async function refreshCustomers(){
    const {visits,canManage}=await api('/vendor/'+vendor+'/customers');
    if(disposed)return;
    clear(customers,h('h3','Recent customers'),btn('Refresh',()=>void loadCustomers()),
      visits.length?h('ul.voice-service-sorted',visits.map(visit=>h('li',
        h('strong',visit.name),h('small',new Date(visit.lastSeen).toLocaleString()),visit.blocked?h('p','Blocked'):null,
        canManage?btn(visit.blocked?'Unblock':'Block at this shop',async()=>{
          if(!visit.blocked&&!window.confirm('Block '+visit.name+' from new orders and shop assistance?'))return;
          try{
            await api('/vendor/'+vendor+'/customers/'+visit.id+'/block',{method:'PUT',body:{blocked:!visit.blocked}});
            await refreshCustomers();
          }catch(error){feedback.textContent=error.message;}
        }):null))):h('p','No signed-in visits yet.'));
  }
  function loadCustomers(){return refreshCustomers().catch(error=>{if(!disposed)feedback.textContent=error.message;});}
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
      clear(callPanel,h('h3','Call with '+entry.name),entry.room?h('p',entry.room):null);
      callPanel.hidden=false;
      const editor=h('section.voice-service-stack',{hidden:true});
      const setBasket=basketEditor(editor);
      call=vendorCall(callPanel,entry.id,{mode:'host',ice:entry.ice,mic,onChange:nextState=>{
        editor.hidden=nextState!=='active';
        if(!['offered','active'].includes(nextState)){accept.disabled=false;}
      },onBasket:setBasket});
      callPanel.append(editor);
      void loadCustomers();
    }catch(error){mic?.stop();feedback.textContent=error.message;}
    finally{busy=false;clearTimeout(timer);void refresh();}
  }
  function basketEditor(editor){
    const products=new Map();
    const select=h('select',{'aria-label':'Product'});
    const lines=h('ul.voice-service-sorted');
    const status=h('p',{role:'status'});
    const add=btn('Add item',()=>change(Number(select.value),1));
    const handoff=btn('Send for checkout',()=>save(snapshot.items,true));
    let snapshot={items:[],version:-1,ready:false}, saving=false;
    editor.append(h('h3','Shared basket'),h('div.voice-service-actions',select,add),lines,handoff,status);
    function draw(){
      add.disabled=saving||!products.size||snapshot.version<0;
      handoff.disabled=saving||!snapshot.items.length||snapshot.ready;
      clear(lines,snapshot.items.map(({productId,qty})=>{
        const name=products.get(productId)?.name??'Unavailable item';
        const remove=btn('−',()=>change(productId,-1));
        const more=btn('+',()=>change(productId,1));
        remove.disabled=saving;
        more.disabled=saving||qty>=20||!products.has(productId);
        remove.setAttribute('aria-label','Remove one '+name);
        more.setAttribute('aria-label','Add one '+name);
        return h('li',h('strong',qty+' × '+name),h('div.voice-service-actions',remove,more));
      }));
      if(snapshot.ready)status.textContent='Sent to shopper for review.';
    }
    function change(id,delta){
      const next=new Map(snapshot.items.map(item=>[item.productId,item.qty]));
      const qty=(next.get(id)||0)+delta;
      if(qty>0)next.set(id,qty);else next.delete(id);
      void save([...next].map(([productId,qty])=>({productId,qty})),false);
    }
    async function save(items,ready){
      if(saving)return;
      saving=true;status.textContent='';draw();
      try{await call.updateBasket(items,snapshot.version,ready);}
      catch(error){status.textContent=error.message;}
      finally{saving=false;draw();}
    }
    void api('/vendor/'+vendor).then(({store})=>{
      for(const product of store.products)if(product.stock!==0)products.set(product.id,product);
      clear(select,[...products.values()].map(product=>h('option',{value:product.id},product.name+' · '+shopPrice(product.price))));
      draw();
    }).catch(error=>{status.textContent=error.message;});
    draw();
    return next=>{if(next.version!==snapshot.version||next.ready!==snapshot.ready){snapshot=next;draw();}};
  }
  heartbeat=setInterval(()=>{
    if(online&&!disposed&&!busy)post('/availability',{online:true}).catch(error=>{online=false;feedback.textContent=error.message;});
  },6500);
  void refresh();
  void loadCustomers();
  return ()=>{
    disposed=true;clearInterval(heartbeat);clearTimeout(timer);call?.dispose();
    if(online)void post('/availability',{online:false}).catch(()=>{});
  };
}
