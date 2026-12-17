import {optionalMetrics} from './privacy-choice.js';
// A random tab-local handoff lets the same homepage and city load share one
// journey. Direct links and reloads get their own entries. No URL is sent.
const key='tradecity.pending-visit';
let visit,proof;
globalThis.window?.addEventListener('tradecity-metrics-off',()=>{visit=proof=undefined;});
export const visitId=()=>optionalMetrics()?visit:undefined;
export const activityProof=()=>proof;
export function receivedProof(value){if(optionalMetrics()&&visit)proof=value;}

export function trackStep(step){
  if(!optionalMetrics()||!globalThis.crypto?.randomUUID)return;
  if(step!=='loading'||!visit)visit=crypto.randomUUID();
  try{
    if(step==='home')sessionStorage.setItem(key,JSON.stringify({id:visit,at:Date.now()}));
    else if(step==='entry'){
      const handoff=JSON.parse(sessionStorage.getItem(key)||'null');
      sessionStorage.removeItem(key);
      if(handoff&&Date.now()-handoff.at<1800000&&/^[a-f0-9-]{36}$/.test(handoff.id))visit=handoff.id;
    }
  }catch{}
  void fetch('/api/player/journey',{method:'POST',keepalive:true,referrerPolicy:'no-referrer',
    headers:{'content-type':'application/json'},body:JSON.stringify({visit,step,automation:!!navigator.webdriver})}).catch(()=>{});
}
