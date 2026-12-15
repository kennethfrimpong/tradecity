import {clear,h} from './business/kit.js';
import './handset.css';

// Launch directly into the garage. No app suggestions or background radio.
export function createHandset({dialog,shortcuts,rides,status,renderRides,clock}){
  const time=h('time');
  const dismiss=()=>dialog.close();
  const close=h('button.handset-action',{type:'button','aria-label':'Put phone away',onclick:dismiss},'×');
  shortcuts.hidden=true;
  const screen=h('div.handset-screen',{dataset:{app:'rides'}},
    h('div.handset-status',time),
    h('header.handset-appbar',h('span'),h('h1',{id:'street-phone-title'},'My rides'),close),
    h('div.handset-content',h('section.handset-app.handset-rides',rides,status)),
    h('button.handset-action',{type:'button',onclick:dismiss},'Done'));
  clear(dialog,h('div.handset-display',screen));
  function tick(){if(dialog.open&&time.textContent!==clock())time.textContent=clock();}
  return {open(){
    if(dialog.open)return;
    status.textContent='';renderRides();dialog.showModal();tick();
  },back:dismiss,radioPlaying:()=>false,tick};
}
