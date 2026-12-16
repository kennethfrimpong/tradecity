import {api,clear,clock,h,signInCard} from './kit.js';

export function contactForm(target,kind,locations){
  const select=h('select',locations.map(({id,name})=>h('option',{value:id},name)));
  const msg=h('p',{role:'status'});
  const submit=h('button.district-primary',{type:'submit'},'Register interest');
  const step=h('div');
  const title=kind==='store'?'Interested in this storefront?':'Where would you like to advertise?';
  const copy=h('p','TradeCity can reply to your account email about this location. No payment or reservation.');
  const form=h('form.friends-form',{async onsubmit(e){
    e.preventDefault();
    submit.disabled=true;
    try{
      const slot=select.value;
      const label=locations.find(row=>row.id===slot).name;
      await api('/enquiries',{method:'POST',body:{kind,slot,label}});
      clear(target,h('h3','Interest registered'),h('p',label+' · We’ll follow up by email.'));
    }catch(error){
      if(error.status===401||error.status===403){
        signInCard(step,{title:'Verify your email',intro:'Sign in, then confirm your interest.',emailOnly:true,compact:true,
          onSignedIn:()=>{clear(step);msg.textContent='Signed in. Confirm your selection.';}});
      }else msg.textContent=error.message;
    }finally{submit.disabled=false;}
  }},h('label',title,select),copy,msg,submit);
  clear(target,form,step);
}

export async function adContact(target){
  const {analyticsPlacements}=await import('../ad-board-layout.js');
  contactForm(target,'ad',analyticsPlacements);
}

export async function inbox(target){
  const {items}=await api('/admin/enquiries');
  clear(target,h('section.board.stack',h('h2','Open enquiries'),items.length?items.map(item=>{
    const done=h('button.secondary',{type:'button',async onclick(){
      done.disabled=true;
      try{await api('/admin/enquiries/'+item.id+'/close',{method:'POST'});await inbox(target);}
      catch(error){done.disabled=false;done.textContent=error.message;}
    }},'Mark handled');
    return h('article.board.stack',h('small',clock(item.created)+' · '+item.slot),
      h('strong',(item.kind==='ad'?'Advertising · ':'Storefront · ')+item.label),
      item.brand?h('p','Brand · '+item.brand):null,
      h('a',{href:'mailto:'+encodeURIComponent(item.email).replace('%40','@')},item.email),done);
  }):h('p','No enquiries waiting.')));
}

export async function smsSettings(target){
  const state=await api('/admin/order-sms');
  const key=h('input',{autocomplete:'new-password',type:'password',minLength:12,maxLength:512,
    required:!state.configured,placeholder:state.configured?'Leave empty to keep saved key':'Paste API key'});
  const sender=h('input',{value:state.sender,pattern:'[A-Za-z0-9]{1,11}',required:true});
  const enabled=h('input',{type:'checkbox',checked:state.enabled,disabled:!state.available});
  const status=h('p',{role:'status'}),save=h('button.primary',{type:'submit'},'Save SMS settings');
  clear(target,h('form.board.stack',{async onsubmit(e){
    e.preventDefault();save.disabled=true;
    try{
      await api('/admin/order-sms',{method:'PUT',body:{sender:sender.value,key:key.value.trim()||undefined,enabled:enabled.checked}});
      key.value='';key.required=false;key.placeholder='Leave empty to keep saved key';
      status.textContent='Settings saved. No SMS sent.';
    }catch(error){status.textContent=error.message;}
    finally{save.disabled=false;}
  }},h('h2','Ghana · Nalo SMS'),h('p',state.available?'Use an approved sender ID for Ghana orders.':'Test checkout is active. You can store credentials, but sending is disabled.'),
  h('label','Sender ID',sender),h('label','API key',key),h('label',enabled,' Enable Nalo order updates'),status,save));
}
