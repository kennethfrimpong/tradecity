import {api,shopPrice,clear,h} from './business/kit.js';
import {mealNotice} from './wura-packs.js';

export const postTreat=(path,body)=>api('/orders/treats/'+path,{method:'POST',body});
const hint=text=>h('p.real-hint',text);
const row=(name,value)=>h('li',h('span',name),h('b',shopPrice(value)));

export function senderPanel({body,footer,preview,store,items,summary,submit,back}){
  const current=()=>body.isConnected&&body.closest('dialog')?.open;
  const problem=h('p.real-error',{role:'alert'});
  const action=(name,run,secondary=false)=>h(secondary?'button.real-secondary':'button.district-primary',{
    type:'button',async onclick(e){
      const b=e.currentTarget;
      b.disabled=true;problem.textContent='';
      try{await run(b);}catch(err){problem.textContent=err.message;}
      finally{b.disabled=false;}
    }
  },name);
  const note=hint(preview?'Test kitchen · No charge or delivery.':'Your friend pays nothing.');
  const watch=async id=>{
    if(!current())return;
    try{
      const {treat}=await api('/orders/treats/current');
      if(!current())return;
      if(!treat&&id){
        clear(footer);
        clear(body,h('h2','Invitation closed'),hint('Check My orders for any completed payment.'),action('Back to menu',back));
        return;
      }
      if(!treat){
        clear(body,h('h2','Dinner’s on you'),note,summary,
          hint('Send a private link. Your friend chooses pickup or delivery. You review the total and pay here.'),
          hint('The first friend to accept gets the meal. Links expire in 20 minutes.'),problem);
        footer.append(action('Create invite',async()=>{
          const r=await postTreat('new',{vendorId:store.vendorId,items});
          if(current()){footer.lastElementChild.remove();show(r.treat);}
        }));
      }else if(!id||id!==treat.id||treat.matchCode)show(treat);
      else setTimeout(()=>watch(id),3500);
    }catch(err){
      clear(body,h('p.real-error',err.message),action('Try again',()=>watch(id)));
      if(id)clear(footer);
    }
  };
  function show(t){
    const total=t.items.reduce((n,p)=>n+p.price*p.qty,0)+(t.fee||0);
    const bill=h('ul.real-summary',t.items.map(p=>row(p.qty+' × '+p.name,p.price*p.qty)),
      t.fulfilment==='delivery'?row('Delivery',t.fee):null,row(t.matchCode?'Total':'Food subtotal',total));
    const cancel=action('Cancel invite',async()=>{await postTreat('cancel',{id:t.id});if(current())back();},true);
    if(t.matchCode){
      clear(body,h('h2','Your friend accepted'),note,bill,
        hint('They chose '+t.fulfilment+'. Confirm this code with your friend before paying.'),
        h('strong.ww-match',t.matchCode),hint(mealNotice),problem);
      clear(footer,cancel,action((preview?'Test pay ':'Pay ')+shopPrice(total),()=>submit({treatId:t.id,expectedCurrency:store.currency,expectedTotal:total})));
      return;
    }
    const link=new URL('/treat.html',location.origin);
    link.hash=t.token;
    const copy=action('Copy private link',async b=>{
      try{await navigator.clipboard.writeText(link.href);b.textContent='Link copied';}
      catch{window.prompt('Share privately with one friend',link.href);}
    });
    const share=navigator.share? action('Share',async()=>{
      try{await navigator.share({title:'Waakye Wura',text:preview?'Try my test meal on TradeCity':'Dinner’s on me',url:link.href});}
      catch(err){if(err.name!=='AbortError')throw err;}
    }):null;
    clear(body,h('h2','Waiting for your friend'),note,bill,
      hint('Send this link privately. Only one friend can accept. Come back here to pay.'),
      hint('Expires at '+new Date(t.expiresAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})),problem);
    clear(footer,cancel,copy,share);
    setTimeout(()=>watch(t.id),3000);
  }
  watch();
}
