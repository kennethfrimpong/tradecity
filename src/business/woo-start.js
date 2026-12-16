import {api,h,clear,signInCard} from './kit.js';

const panel=document.querySelector('#woo-start');
const query=new URLSearchParams(location.search);
const domain=query.get('woocommerce')||'';
function action(text,fn){
  const button=h('button',{type:'button',onclick:async()=>{
    button.disabled=true;
    panel.querySelector('[role=alert]')?.remove();
    try{await fn();}
    catch(error){panel.append(h('p',{role:'alert'},error.message));}
    finally{button.disabled=false;}
  }},text);
  return button;
}
function owner(shop){
  const status=shop.published?'Live':shop.paired?'Under review':'Ready to connect';
  const box=h('div.woo-owner',h('strong',shop.host),h('p',shop.problem||status));
  if(!shop.paired)box.append(action('Get pairing code',async()=>{
    const {code}=await api('/shops/woo/'+shop.slot+'/code',{method:'POST',body:{}});
    const field=h('input',{value:code,readOnly:true,'aria-label':'One-time code',autocomplete:'off',onfocus:e=>e.target.select()});
    const copy=action('Copy code',async()=>{field.select();await navigator.clipboard.writeText(field.value);copy.textContent='Copied';});
    clear(box,h('strong',shop.host),h('p','Paste this code in WooCommerce → TradeCity within 10 minutes. Keep it private.'),field,copy);
    const erase=()=>{field.value='';clear(box,action('Refresh connection',start));};
    window.addEventListener('pagehide',erase,{once:true});setTimeout(erase,600000);
  }));
  else box.append(h('p',shop.synced?'Last sync '+new Date(shop.synced).toLocaleString():'Waiting for the first sync.'));
  return box;
}
async function start(){
  const me=await api('/auth/me');
  if(!me.user?.email)return signInCard(panel,{title:'Verify your email',intro:'Use the store owner’s email to request a location or connect an approved shop.',emailOnly:true,compact:true,onSignedIn:load});
  const {shops,pending}=await api('/shops/woo/mine');
  const host=h('input',{type:'text',required:true,placeholder:'shop.example.com',maxLength:100,value:domain,autocapitalize:'none',spellcheck:false});
  const feedback=h('p',{role:'status'});
  const submit=h('button',{type:'submit'},'Request a storefront');
  const form=h('form',{onsubmit:async e=>{
    e.preventDefault();
    submit.disabled=true;
    try{
      const site=host.value.trim().toLowerCase().replace(/^https:\/\//,'').replace(/\/$/,'');
      if(!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(site))throw new Error('Enter the store domain without a path.');
      await api('/shops/woo/request',{method:'POST',body:{host:site}});
      clear(form,h('strong','Request received'),h('p',{role:'status'},'We’ll review '+site+' and contact '+me.user.email+' to confirm ownership and choose a location. Return here after approval to connect.'));
    }catch(error){feedback.textContent=error.message;submit.disabled=false;}
  }},h('label','WooCommerce domain',host),submit,feedback);
  clear(panel,h('p','Signed in as '+me.user.email),...shops.map(owner),...pending.map(row=>h('p',row.label+' · Pending review')),
    (shops.length||pending.length)?h('details',h('summary','Request another storefront'),form):form,
    (shops.length||pending.length)?action('Check status',start):null,action('Sign out',async()=>{await api('/auth/signout',{method:'POST',body:{}});await start();}));
}
function load(){start().catch(error=>clear(panel,h('p',{role:'alert'},error.message),action('Retry',start)));}
if(query.has('woocommerce')||location.hash==='#woocommerce')load();
else panel.querySelector('button').onclick=load;
