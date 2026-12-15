import {optionalMetrics} from './privacy-choice.js';
// Sample only rendered play. Send no URLs, exception text, account IDs or device IDs.
export function clientHealth(canvas,mobile,locationGroup){
  let scene='entry',last=0,elapsed=0,frames=0,slow=0,entered=false,next=0;
  const started=performance.now(),seen=new Set();
  const device=mobile()?'mobile':'desktop';
  function send(kind,values={}){
    if(!optionalMetrics())return;
    const body=JSON.stringify({kind,scene,device,...values});
    void fetch('/api/player/client-health',{method:'POST',headers:{'Content-Type':'application/json'},
      body,credentials:'omit',referrerPolicy:'no-referrer',keepalive:true}).catch(()=>{});
  }
  function error(kind){
    if(seen.has(kind))return;
    seen.add(kind);send(kind);
  }
  function reset(){last=frames=elapsed=slow=0;}
  window.addEventListener('error',e=>error(e.target===window?'js-error':'asset-error'),true);
  window.addEventListener('unhandledrejection',()=>error('rejection'));
  canvas.addEventListener('webglcontextlost',()=>{reset();error('context-lost');});
  document.addEventListener('visibilitychange',reset);
  return {
    error,
    reset,
    frame(time,area){
      if(time<next)return;
      if(!entered){
        entered=true;scene=area||locationGroup();
        send('load',{ms:Math.min(600000,Math.round(performance.now()-started))});
      }
      if(!last||frames%60===0){
        const current=area||locationGroup();
        if(current!==scene){reset();scene=current;}
      }
      const dt=time-last;
      if(last&&dt>0&&dt<10000){
        frames++;elapsed+=dt;
        if(dt>50)slow++;
        if(elapsed>=30000){
          send('frames',{ms:Math.round(elapsed),frames,slow});
          reset();next=time+90000;return;
        }
      }
      last=time;
    }
  };
}
