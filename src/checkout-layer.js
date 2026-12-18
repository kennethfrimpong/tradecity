import {h} from './business/kit.js';
import './checkout-layer.css';

// A body-level payment overlay is inert behind a native modal dialog. Give
// InlineJS its own document inside the top layer. No payment data in the URL.
export function checkoutLayer(code,parent,load=loadInline){
  const frame=h('iframe',{title:'Paystack checkout',allow:'payment',referrerPolicy:'strict-origin'});
  const close=h('button',{type:'button'},'Back to order');
  const label=h('strong','Opening Paystack…');
  const dialog=h('dialog.tc-payment',{'aria-label':'Paystack checkout'},h('div',label,close),frame);
  document.body.append(dialog);
  dialog.showModal();
  return new Promise(resolve=>{
    let timer;
    function finish(reason){
      if(!dialog.isConnected)return;
      clearTimeout(timer);
      parent?.removeEventListener('close',leave);
      dialog.close();dialog.remove();
      resolve(reason);
    }
    const leave=()=>finish('cancel');
    close.onclick=leave;
    dialog.oncancel=e=>{e.preventDefault();leave();};
    dialog.onclose=leave;
    parent?.addEventListener('close',leave,{once:true});
    timer=setTimeout(()=>finish('error'),15000);
    load(frame).then(popup=>{
      if(!dialog.open)return;
      clearTimeout(timer);
      label.textContent='Paystack';
      popup.resumeTransaction(code,{onSuccess:()=>finish('approved'),onCancel:leave,onError:()=>finish('error')});
    }).catch(()=>finish('error'));
  });
}

function loadInline(frame){
  return new Promise((resolve,reject)=>{
    const doc=frame.contentDocument;
    const script=doc.createElement('script');
    script.src='https://js.paystack.co/v2/inline.js';
    script.onload=()=>{
      try{resolve(new frame.contentWindow.PaystackPop());}catch(e){reject(e);}
    };
    script.onerror=reject;
    doc.head.append(script);
  });
}
