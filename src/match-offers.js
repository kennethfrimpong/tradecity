import './city-offers.css';
import {h} from './business/kit.js';
import {contactForm} from './business/launch.js';
import {ludoPlacements} from './ad-board-layout.js';
import {optionalMetrics} from './privacy-choice.js';

export function countOffer(placement,action){
  if(!optionalMetrics()||navigator.webdriver)return;
  fetch('/api/offer-events',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},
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
const waterfront=new URL('./assets/cities/home/private-waterfront.webp',import.meta.url).href;
const bicycle=new URL('./assets/boutique-thumbs/street-bicycle.webp',import.meta.url).href;
let lastOffer=0,activeOffer;
export const offerPanel=()=>activeOffer?.open?activeOffer:null;
const cooldown=30*60_000;
function eligible(kind){
  if(document.hidden||document.querySelector('dialog[open]')||Date.now()-lastOffer<120000)return false;
  try{return Date.now()-Number(sessionStorage.getItem('tc.offer.'+kind))>=cooldown;}catch{return false;}
}
function offer(kind,slot,title,copy,image,action,open){
  if(!eligible(kind))return;
  const popup=h('dialog.city-offer',{'aria-labelledby':'city-offer-title',dataset:{kind}},
    h('img',{src:image,alt:''}),
    h('section',h('h2',{id:'city-offer-title'},title),h('p',copy),
      h('button.district-primary',{type:'button',onclick:()=>{
        countOffer(slot,kind==='host'?'plans':'details');
        popup.close();
        open();
      }},action),
      h('button.later',{type:'button',autofocus:true,onclick:()=>popup.close()},'Not now')));
  document.body.append(popup);
  activeOffer=popup;
  popup.addEventListener('close',()=>{activeOffer=null;popup.remove();},{once:true});
  popup.showModal();
  lastOffer=Date.now();
  try{sessionStorage.setItem('tc.offer.'+kind,String(lastOffer));}catch{}
  countOffer(slot,'view');
}
export function afterMatch(game,multiplayer){
  const box=h('div.match-pitch',{dataset:{offer:game==='ludo'?'ludo-results':'game-results',friends:multiplayer?'yes':'no'}});
  if(game==='ludo')box.append(h('button',{onclick:()=>advertise()},'Advertise on this board'));
  return box;
}
// Only an actual result dismissal qualifies. Redraws, rematches and changing
// tabs in the results dialog must not interrupt the next round.
export function mountCityOffers({canOffer,showPlans}){
  let ended=0;
  document.addEventListener('close',event=>{
    if(event.target.dataset?.escortLanded)return;
    const marker=event.target.querySelector?.('.match-pitch[data-offer]');
    if(!marker||event.target.open)return;
    ended++;
    if(marker.dataset.friends!=='yes'&&ended%2)return;
    const slot=marker.dataset.offer;
    setTimeout(()=>{
      if(!canOffer())return;
      offer('host',slot,'Just your people.','Invite friends and family to your own city. Pick a meeting spot and share one link with up to 24 players.',
        waterfront,'Explore private rooms',showPlans);
    },500);
  },true);
}
export function offerVehicle(owned,show){
  offer('ride','street-travel',owned?'Bring your ride here':'Cover more ground',
    owned?'Open Garage on your phone to summon your vehicle to a nearby path.':
      'Preview a bike or scooter. When you own a ride, you can call it from Garage on your phone.',
    bicycle,owned?'Open Garage':'Explore vehicles',show);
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
