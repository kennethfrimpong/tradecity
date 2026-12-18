import {api,h,usd} from './business/kit.js';
import {checkoutLayer} from './checkout-layer.js';
import {paymentCheck} from './payment-check.js';

const money=value=>'GHS '+(value/100).toFixed(2);
export async function wardrobePayment(item,pending,parent,refresh){
  const title=h('h2',item.name);
  const line=h('p',{role:'status'},'Checking your price…');
  const body=h('div');
  const back=h('button',{type:'button',onclick:()=>dialog.close()},'Back to collection');
  const dialog=h('dialog.tc-item-review',{'aria-label':item.name+' purchase'},title,line,body,back);
  document.body.append(dialog);
  dialog.showModal();
  let id=pending,verifying=false,approved=false;
  const stop=()=>dialog.close();
  const checker=paymentCheck(()=>dialog.open,verify);
  parent?.addEventListener('close',stop,{once:true});
  dialog.onclose=()=>{
    checker.stop();dialog.remove();
    parent?.removeEventListener('close',stop);
    void refresh();
  };
  const post=(step,data)=>api('/boutique/'+step,{method:'POST',body:data,signal:AbortSignal.timeout(26000)});
  const recheck=()=>h('button',{type:'button',onclick:verify},'Check payment');
  async function pay(accessCode){
    if(!dialog.open)return;
    const result=await checkoutLayer(accessCode,dialog);
    approved=result==='approved';
    await verify();
  }
  async function verify(){
    if(!dialog.open||verifying)return;
    verifying=true;checker.stop();body.replaceChildren();
    line.textContent='Checking payment…';
    try{
      const data=await post('payment',{id});
      if(!dialog.open)return;
      if(data.status==='paid'){
        line.textContent='Payment confirmed. '+item.name+' is in your '+(item.kind==='vehicle'?'garage.':'collection.');
        back.focus();
      }else if(data.status==='pending'){
        const automatic=approved&&checker.next();
        line.textContent=automatic?'Waiting for confirmation…':'Payment pending. If you already paid, check the status before trying again.';
        body.append(recheck());
        if(!approved&&data.accessCode)body.append(h('button',{type:'button',onclick:()=>pay(data.accessCode)},'Resume · '+money(data.ghs)));
      }else line.textContent=data.status==='refunded'?'This purchase was refunded.':'Payment didn’t go through. You can start again from your collection.';
    }catch{
      line.textContent='Couldn’t confirm payment. Check this order again before paying.';
      body.replaceChildren(recheck());
    }finally{verifying=false;}
  }
  if(id)return verify();
  try{
    const quote=await post('price',{item:item.id});
    if(!dialog.open)return;
    if(quote.pending){id=quote.pending;return verify();}
    id=quote.id;
    line.textContent='One-time digital purchase for this account.';
    const submit=h('button',{type:'submit'},'Pay with Paystack');
    const form=h('form',h('strong',money(quote.ghs)),h('small',usd(quote.usd)+' · 1 USD = '+quote.rate+' GHS'),
      h('small','Quote valid until '+new Date(quote.expires).toLocaleTimeString()+'. ',
        h('a',{href:'https://www.exchangerate-api.com/',target:'_blank',rel:'noopener noreferrer'},'ExchangeRate-API')),
      h('label',h('input',{type:'checkbox',required:true}),'I’m 18 or older'),submit,back);
    body.replaceChildren(form);
    form.onsubmit=async e=>{
      e.preventDefault();
      if(submit.disabled)return;
      submit.disabled=true;
      try{
        const data=await post('pay',{id,adult:true});
        dialog.append(back);body.replaceChildren();
        await pay(data.accessCode);
      }catch(error){
        line.textContent=error.status&&error.status<500?error.message:'Checkout interrupted. Reopen the item to check for a pending payment.';
        dialog.append(back);body.replaceChildren();
      }
    };
  }catch(error){line.textContent=error.message;}
}
