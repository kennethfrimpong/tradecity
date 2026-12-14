import {visitId,activityProof} from './visit-path.js';

// Count one rendered visit, independently of reconnects, profile changes or tabs.
// Only send fixed activity labels, never a position, room code or invite URL.
export function cityVisit(sample){
  if(navigator.globalPrivacyControl||navigator.doNotTrack==='1'||!globalThis.crypto?.randomUUID)return;
  let visitor=crypto.randomUUID(),ephemeral=true;
  try{
    const stored=localStorage.getItem('tradecity.visitor');
    if(stored&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(stored))visitor=stored;
    localStorage.setItem('tradecity.visitor',visitor);ephemeral=false;
  }catch{}
  const entry={visitor,visit:visitId()??crypto.randomUUID(),ephemeral,automation:!!navigator.webdriver};
  const seen=new Set();
  const post=(path,body)=>fetch('/api/player/'+path,{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify(body),keepalive:true,referrerPolicy:'no-referrer'}).then(r=>r.ok).catch(()=>false);
  let ready=false,busy=false,sent=0,next=0,proved=false;
  async function report(final=false){
    if(!ready){
      if(busy)return;
      busy=true;ready=await post('arrival',entry);busy=false;
      next=performance.now()+(ready?4500:30000);return;
    }
    const activities=[...seen];
    const proof=proved?undefined:activityProof();
    if(!final&&!proof&&activities.length===sent)return;
    busy=true;
    next=performance.now()+12000;
    if(await post('visit-progress',{...entry,activities,proof})){
      sent=Math.max(sent,activities.length);if(proof)proved=true;
    }
    busy=false;
  }
  function tick(){
    if(document.hidden)return;
    for(const activity of sample())if(activity)seen.add(activity);
    if(!busy&&performance.now()>next)void report();
  }
  void report();
  const timer=setInterval(tick,1500);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)void report(true);});
  window.addEventListener('pagehide',event=>{if(!event.persisted)clearInterval(timer);});
}
