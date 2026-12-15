import {clear,h} from './business/kit.js';
import {uiIcon} from './ui-icons.js';
import {preferences} from './privacy-choice.js';
import './handset.css';

export function createHandset({dialog,shortcuts,rides,status,renderRides,clock,currentRoom}){
  const time=h('time'),large=h('strong'),caption=h('p');
  const dismiss=()=>dialog.close();
  const close=h('button.handset-action',{type:'button','aria-label':'Put phone away',onclick:dismiss},'×');
  shortcuts.hidden=true;
  const launch=selector=>()=>{dismiss();requestAnimationFrame(()=>document.querySelector(selector)?.click());};
  const garage=h('section.handset-app.handset-rides',rides,status);
  const tile=(title,icon,color,onclick)=>h('button.handset-tile',{type:'button',onclick},
    h('span.handset-icon',{style:'--app-color:'+color},uiIcon(icon)),title);
  const home=h('div.handset-launcher',h('div.handset-intro',large,caption),
    h('div.handset-grid',
      tile('Garage','flag','#b6531c',()=>show('rides')),
      tile('Map','nearby','#007761',launch('.minimap')),
      tile('Orders','shoppingBag','#8642a7',launch('#my-orders-button')),
      tile('Friends','friends','#385ac6',launch('#friends-button')),
      tile('Rooms','link','#a52f5b',launch('#room-invite-button')),
      tile('Privacy','block','#424b61',()=>{dismiss();preferences();})));
  const back=()=>garage.hidden?dismiss():show();
  const screen=h('div.handset-screen',
    h('div.handset-status',time,h('span','TradeCity')),
    h('header.handset-appbar',h('button.handset-action',{type:'button','aria-label':'Home',onclick:back},uiIcon('back')),h('h1',{id:'street-phone-title'},'Garage'),close),
    h('div.handset-content',home,garage),
    h('button.handset-action',{type:'button','aria-label':'Home or put away',onclick:back}));
  clear(dialog,h('div.handset-display',screen));
  function show(app){
    const ridesOpen=app==='rides';
    garage.hidden=!ridesOpen;home.hidden=ridesOpen;
    screen.querySelector('header button').hidden=!ridesOpen;
    if(ridesOpen){screen.dataset.app=app;status.textContent='';renderRides();}
    else delete screen.dataset.app;
    caption.textContent=currentRoom?.()?.name||'TradeCity';
  }
  function tick(){if(dialog.open&&time.textContent!==clock())time.textContent=large.textContent=clock();}
  return {open(app){if(dialog.open)return;show(app);dialog.showModal();tick();},back,radioPlaying:()=>false,tick};
}
