const key='tradecity.preferences.v1';
function read(){try{return localStorage.getItem(key);}catch{return null;}}
let choice=read();
export function optionalMetrics(){
  return (choice??read())==='yes'&&!navigator.globalPrivacyControl&&navigator.doNotTrack!=='1';
}
function choose(value){
  choice=value;
  try{
    localStorage.setItem(key,value);
    if(value==='no'){
      localStorage.removeItem('tradecity.visitor');
      sessionStorage.removeItem('tradecity.engagement.session');
      sessionStorage.removeItem('tradecity.pending-visit');
    }
  }catch{}
  document.getElementById('privacy-choice')?.remove();
}
export function preferences(){
  if(document.getElementById('privacy-choice'))return;
  const bar=document.createElement('aside');
  bar.id='privacy-choice';
  bar.setAttribute('aria-label','Privacy settings');
  bar.innerHTML='<strong>Privacy settings</strong><p>We use storage for sign-in and play. Allow optional analytics to help us improve games, shops and sponsored offers?</p><div><button>Essential only</button><button>Allow analytics</button></div><nav><a href="/legal/cookies/" target="_blank">Cookies</a> · <a href="/legal/privacy/" target="_blank">Privacy</a> · <a href="/legal/terms/" target="_blank">Terms</a></nav>';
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
globalThis.window?.addEventListener('storage',e=>{if(e.key===key)choice=read();});
