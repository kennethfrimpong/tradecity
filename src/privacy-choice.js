const key='tradecity.preferences.v1';
function read(){try{return localStorage.getItem(key);}catch{return null;}}
let choice=read();
export function optionalMetrics(){
  return (choice??read())==='yes'&&!navigator.globalPrivacyControl&&navigator.doNotTrack!=='1';
}
function update(value){
  const previous=choice;
  choice=value;
  if(!optionalMetrics()){
    try{localStorage.removeItem('tradecity.visitor');}catch{}
    try{
      sessionStorage.removeItem('tradecity.engagement.session');
      sessionStorage.removeItem('tradecity.pending-visit');
    }catch{}
    window.dispatchEvent(new Event('tradecity-metrics-off'));
  }else if(previous!=='yes')window.dispatchEvent(new Event('tradecity-metrics-on'));
}
function choose(value){
  const changed=choice!==value;
  update(value);
  try{
    localStorage.setItem(key,value);
  }catch{}
  if(changed&&!navigator.webdriver)void fetch('/api/privacy-count',{
    method:'POST',credentials:'omit',keepalive:true,referrerPolicy:'no-referrer',
    headers:{'content-type':'application/json'},body:JSON.stringify({choice:value})
  }).catch(()=>{});
  document.getElementById('privacy-choice')?.remove();
}
export function preferences(){
  if(document.getElementById('privacy-choice'))return;
  const bar=document.createElement('aside');
  bar.id='privacy-choice';
  bar.setAttribute('aria-label','Privacy settings');
  bar.innerHTML='<strong>Privacy settings</strong><p>We save your settings and count traffic and privacy choices without visitor IDs. Allow optional analytics to help us improve games, shops and sponsored offers?</p><div><button>Essential only</button><button>Allow analytics</button></div><nav><a href="/legal/cookies/" target="_blank">Cookies</a> · <a href="/legal/privacy/" target="_blank">Privacy</a> · <a href="/legal/terms/" target="_blank">Terms</a></nav>';
  bar.querySelector('button').onclick=()=>choose('no');
  bar.querySelector('button+button').onclick=()=>choose('yes');
  document.body.append(bar);
}
export function mountPreferences(){
  const query=new URLSearchParams(location.search);
  if(query.has('privacy'))preferences();
  if(query.has('enter')||query.has('play'))return;
  const link=document.createElement('button');
  link.id='privacy-settings';link.textContent='Privacy';link.onclick=preferences;
  document.body.append(link);
  if(!choice)preferences();
}
globalThis.window?.addEventListener('storage',e=>{if(e.key===key||e.key===null){update(read());if(choice)document.getElementById('privacy-choice')?.remove();}});
