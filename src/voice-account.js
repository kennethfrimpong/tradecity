import { api, clear, h, signInCard } from './business/kit.js';

export async function voiceAccount(root, resume) {
  const session=await api('/auth/me');
  if(session.user)return session.user;
  if(session.preview)return (await api('/auth/guest',{method:'POST'})).user;
  signInCard(root,{title:'Sign in for voice',intro:'Use your TradeCity account for calls, reports and appeals.',onSignedIn:()=>{
    clear(root);
    resume();
  }});
  return null;
}

export function voiceSafety(container) {
  const root=h('section.voice-safety');
  const details=h('details',h('summary','Voice safety'),root);
  const load=async()=>{
    clear(root,h('p',{role:'status'},'Loading…'));
    try {
      if(!await voiceAccount(root,load))return;
      const {cases}=await api('/voice/cases');
      clear(root,cases.length?cases.map(entry=>{
        const expiry=new Date(entry.until).toLocaleString();
        const note=entry.appealDecision==='lifted'?'Restriction lifted':entry.appealDecision==='upheld'?'Appeal denied':entry.appeal?'Appeal submitted':Date.parse(entry.until)>Date.now()?'Restricted until '+expiry:'Restriction expired';
        const fields=h('div.voice-safety-entry',h('strong',note),h('p',entry.reason),
          entry.appealReason?h('p',entry.appealReason):null);
        if(!entry.appeal){
          const text=h('textarea',{'aria-label':'Reason for appeal',required:true,minLength:5,maxLength:1200,rows:3});
          const submit=h('button',{type:'submit'},'Submit appeal');
          const error=h('p',{role:'alert'});
          fields.append(h('form',{onsubmit:async event=>{
            event.preventDefault();submit.disabled=true;
            try{await api('/voice/cases/'+entry.id+'/appeal',{method:'POST',body:{text:text.value}});await load();}
            catch(problem){error.textContent=problem.message;submit.disabled=false;}
          }},text,submit,error));
        }
        return fields;
      }):h('p','You have no voice restrictions.'));
    }catch(problem){clear(root,h('p',{role:'alert'},problem.message),h('button',{onclick:load},'Retry'));}
  };
  details.addEventListener('toggle',()=>{if(details.open)void load();});
  container.append(details);
  return details;
}
