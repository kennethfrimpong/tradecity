import {h} from './business/kit.js';
import {contactForm} from './business/launch.js';
import {ludoPlacements} from './ad-board-layout.js';
import {optionalMetrics} from './privacy-choice.js';

export function countOffer(placement,action){
  if(!optionalMetrics()||navigator.webdriver)return;
  fetch('/api/offer-events',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({placement,action}),keepalive:true}).catch(()=>{});
}
function sheet(){
  const popup=h('dialog.district-dialog.offer-sheet',h('button.player-secondary',{onclick:()=>popup.close()},'Close'));
  document.body.append(popup);
  popup.addEventListener('close',()=>popup.remove(),{once:true});
  popup.showModal();
  return popup;
}
export function advertise(location){
  const popup=sheet();
  const body=h('section');
  popup.append(body);
  contactForm(body,'ad',location?[location]:ludoPlacements);
  countOffer(!location||location.id.startsWith('ludo-')?'ludo-board':'street-board','enquire');
  return popup;
}
export function afterMatch(game,multiplayer){
  const slot=game==='ludo'?'ludo-results':'game-results';
  const box=h('div.match-pitch');
  if(game==='ludo')box.append(h('button',{onclick:()=>advertise()},'Advertise on this board'));
  let recent=false;
  try{recent=Date.now()-Number(sessionStorage.getItem('tc.hostPrompt'))<1800000;}catch{}
  if(multiplayer&&!recent){
    const button=h('button',{onclick:async()=>{
      countOffer(slot,'plans');
      const {showCityHosting}=await import('./city-hosting.js');
      showCityHosting(sheet());
    }},'Play privately with friends · See plans');
    box.prepend(button);
    setTimeout(()=>{
      if(!button.isConnected||!button.getClientRects().length||document.hidden)return;
      try{sessionStorage.setItem('tc.hostPrompt',String(Date.now()));}catch{}
      countOffer(slot,'view');
    },750);
  }
  return box;
}
export function sponsorDetails(node,slot,enabled){
  if(!enabled||!node)return;
  const open=()=>{
    const img=node.querySelector('img');
    const label=img?.alt||node.textContent;
    const popup=sheet();
    popup.append(h('h3',label));
    if(img)popup.append(h('img',{src:img.src,alt:label}));
    if(node.classList.contains('house-banner')){
      const links=['https://driverguide.app/','https://sipets.app/','/shops/','/shops/'];
      popup.append(h('a',{href:links[ludoPlacements.indexOf(slot)],target:'_blank',rel:'noopener'},'Explore in a new tab'));
    }
    popup.append(h('button.district-primary',{onclick:()=>{popup.close();advertise(slot);}},'Advertise here'));
    countOffer(slot.id,'details');
    // Board refresh on the next turn must never leave an offer over a live die.
    const observer=new MutationObserver(()=>{if(!node.isConnected)popup.close();});
    observer.observe(node.closest('dialog')??document.body,{childList:true,subtree:true});
    popup.addEventListener('close',()=>observer.disconnect(),{once:true});
  };
  node.tabIndex=0;
  node.setAttribute('role','button');
  node.onclick=open;
  node.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();open();}};
}
