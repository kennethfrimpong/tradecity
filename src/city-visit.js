import {optionalMetrics} from './privacy-choice.js';
import {visitId,activityProof} from './visit-path.js';

// Shop screens publish fixed action names only while a visit is being measured.
let recordShop;
export function shopAction(action){recordShop?.(action);}

// Count one rendered visit, independently of reconnects, profile changes or tabs.
// Only send fixed activity labels, never a position, room code or invite URL.
export function cityVisit(sample){
  if(!optionalMetrics()||!globalThis.crypto?.randomUUID)return;
  let visitor=crypto.randomUUID(),ephemeral=true;
  try{
    const stored=localStorage.getItem('tradecity.visitor');
    if(stored&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(stored))visitor=stored;
    localStorage.setItem('tradecity.visitor',visitor);ephemeral=false;
  }catch{}
  const entry={visitor,visit:visitId()??crypto.randomUUID(),ephemeral,automation:!!navigator.webdriver};
  const seen=new Set(),shops=new Set();
  const post=(path,body)=>fetch('/api/player/'+path,{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify(body),keepalive:true,referrerPolicy:'no-referrer'}).then(r=>r.ok).catch(()=>false);
  let stopped=false;
  let ready=false,busy=false,sent=0,next=0,proved=false;
  recordShop=action=>{
    if(shops.has(action))return;
    shops.add(action);
    if(ready)next=0;
  };
  function sampleNow(){
    for(const activity of sample())if(activity)seen.add(activity);
  }
  async function report(final=false){
    if(stopped||!optionalMetrics())return;
    if(!ready){
      if(busy)return;
      busy=true;ready=await post('arrival',entry);busy=false;
      next=performance.now()+(ready?(shops.size?0:4500):30000);
      if(ready&&document.hidden)void report(true);
      return;
    }
    const activities=[...seen],actions=[...shops],size=activities.length+actions.length;
    const proof=proved?undefined:activityProof();
    if(!final&&!proof&&size===sent)return;
    busy=true;
    next=performance.now()+12000;
    if(await post('visit-progress',{...entry,activities,shops:actions,proof})){
      sent=Math.max(sent,size);if(proof)proved=true;
    }
    busy=false;
  }
  function tick(){
    if(document.hidden)return;
    sampleNow();
    if(!busy&&performance.now()>next)void report();
  }
  void report();
  const timer=setInterval(tick,1500);
  const visibility=()=>{if(document.hidden&&!stopped&&optionalMetrics()){sampleNow();void report(true);}};
  function stop(){
    stopped=true;clearInterval(timer);recordShop=undefined;
    seen.clear();shops.clear();document.removeEventListener('visibilitychange',visibility);
  }
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('tradecity-metrics-off',stop,{once:true});
  window.addEventListener('pagehide',event=>{if(!event.persisted)stop();});
}
