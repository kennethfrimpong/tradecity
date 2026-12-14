import { h } from './business/kit.js';
import { family, layout, save, swap, identity, symbols } from './controller-bindings.js';
import './controller-guide.css';

import {contexts,positions,diagram} from './controller-diagram.js';
let audio,guide,suppressUntil=0;
function unlock(){
  if(!window.AudioContext)return;
  try{
    audio??=new AudioContext();
    if(audio.state==='suspended')void audio.resume().catch(()=>{});
  }catch{}
}
function tickSound(hz){
  try{
    if(localStorage.getItem('tradecity.sound')==='off'||localStorage.getItem('tradecity.home.sound')==='off')return;
    const level=Math.min(1,Math.max(0,Number(localStorage.getItem('tradecity.environment.volume')??100)/100));
    if(!level)return;
    if(!audio)unlock();
    if(audio?.state==='suspended'&&navigator.userActivation?.hasBeenActive)unlock();
    if(audio?.state!=='running')return;
    const t=audio.currentTime,g=audio.createGain(),o=audio.createOscillator();
    o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(hz*1.24,t+.055);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.058*level,t+.006);
    g.gain.exponentialRampToValueAtTime(.0001,t+.085);
    o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+.095);
  }catch{}
}
const setPad=()=>document.documentElement.setAttribute('data-gamepad-nav','');
export function padFeedback(b,old){
  if(!b.some((v,i)=>v&&!old[i]))return;
  setPad();
  tickSound(b[0]&&!old[0]?805:b[1]&&!old[1]?295:525);
}
function pointer(){
  document.documentElement.removeAttribute('data-gamepad-nav');
  if(guide?.open||document.documentElement.hasAttribute('data-pad-present'))unlock();
}
if(typeof window!=='undefined'){
  // A browser may require an actual pointer or keyboard event for audio.
  window.addEventListener('pointerdown',pointer,true);
  window.addEventListener('keydown',pointer,true);
}
// close() clears .open before its close event runs. A game tick in that gap
// must not consume the same Cross/A press and also activate a shop or game.
export function guideOpen(){return !!guide?.isConnected||performance.now()<suppressUntil;}
export function dismissGuide(){if(guide?.open)guide.close();}
export function openGuide(pad){
  if(!pad||guide?.open)return;
  const raw=pad.raw??pad,kind=family(raw),names=symbols[kind],ps=kind==='dualsense';
  if(navigator.userActivation?.hasBeenActive)unlock();
  let previous=Array.from(raw.buttons,b=>b.pressed),pending=-1,stop=0;
  const info=h('p.pad-hint',{role:'status'});
  const go=h('button.pad-done',{type:'button',onclick:()=>panel.close()},'Continue');
  const modes=Object.keys(contexts);
  const sport=document.querySelector('#park-event-dialog[open]')?.dataset.sport;
  const initial=document.documentElement.hasAttribute('data-hide-seek')?'City Hunter':
    document.querySelector('.haven-service:not([hidden])')?'Nkuto Haven':
    document.querySelector('.golf-hud:not([hidden])')?'Golf':sport==='kart'?'Karting':sport==='bowling'?'Bowling':
    sport==='gallery'?(document.querySelector('.sport-scene .mode')?'Speedboat':'Arcade'):'On foot';
  let mode=modes.indexOf(initial);
  const display=h('div.pad-diagram',{innerHTML:diagram(ps)});
  const wires=positions.map(i=>display.querySelector('[data-wire="'+i+'"]'));
  const nodes=identity().map(i=>display.querySelector('[data-button="'+i+'"]'));
  const thumbs=Array.from(display.querySelectorAll('.pad-thumb'));
  const show=i=>wires.forEach((wire,j)=>{
    wire.classList.toggle('lit',i===j);nodes[positions[j]].classList.toggle('lit',i===j);
  });
  const controls=positions.map((physical,i)=>{
    const button=h('button.pad-key',{type:'button',onclick:()=>assign(physical),
      onfocus:()=>show(i),onpointerenter:()=>show(i),onpointerleave:()=>show(controls.indexOf(document.activeElement))},
      h('kbd',names[physical]),h('span',h('b'),h('small')));
    button.style.setProperty('--row',i%8+1);
    button.style.setProperty('--col',i<8?1:3);
    return button;
  });
  const modeLabel=h('strong');
  const change=d=>{
    mode=(mode+d+modes.length)%modes.length;pending=-1;redraw();
  };
  const modesBar=h('div.pad-mode',
    h('button',{type:'button',onclick:()=>change(-1),'aria-label':'Previous activity'},'‹'),
    modeLabel,h('button',{type:'button',onclick:()=>change(1),'aria-label':'Next activity'},'›'));
  function redraw(text){
    const map=layout(kind),actions=contexts[modes[mode]];
    modeLabel.textContent=modes[mode];
    controls.forEach((button,i)=>{
      const physical=positions[i],action=map.indexOf(physical);
      const stick=physical===10||physical===11;
      const label=action===11&&['On foot','Nkuto Haven'].includes(modes[mode])?'Camera':action===10||action===11?'Unassigned':actions[action];
      button.querySelector('b').textContent=stick?actions[physical]:label;
      button.querySelector('small').textContent=stick?'Press · '+label:'';
      button.setAttribute('aria-pressed',String(action===pending));
    });
    info.textContent=text||'Choose a control to remap it. Use '+names[4]+' / '+names[5]+' to switch activities.';
  }
  function store(map){
    pending=-1;
    redraw(save(kind,map)?'Saved on this device.':'Applied for this session.');
    tickSound(990);
  }
  function assign(physical){
    if(pending>=0){store(swap(layout(kind),pending,physical));return;}
    pending=layout(kind).indexOf(physical);
    redraw('Press a new button to swap with '+names[physical]+'. Press the same one to cancel.');
  }
  const reset=h('button.pad-reset',{type:'button',onclick:()=>store(identity())},'Reset controls');
  const panel=guide=h('dialog.pad-guide',{'aria-labelledby':'pad-heading'},
    h('header',h('div',h('small',ps?'PS5  /  DUALSENSE':'XBOX  /  STANDARD'),h('h2',{id:'pad-heading'},'Controller layout')),modesBar,go),
    h('div.pad-guide-scroll',h('div.pad-plate',display,...controls)),
    h('footer',info,reset));
  document.body.append(panel);redraw();setPad();panel.showModal();go.focus();
  panel.addEventListener('close',()=>{
    cancelAnimationFrame(stop);suppressUntil=performance.now()+180;panel.remove();
    const primary=document.querySelector('.home-primary');
    if(primary&&document.activeElement===document.body)primary.focus();
  },{once:true});
  const cycle=()=>{
    if(!panel.open)return;
    let current;
    try{current=navigator.getGamepads?.()[raw.index];}catch{panel.close();return;}
    if(!current||current.id!==raw.id||current.connected===false){panel.close();return;}
    const b=Array.from(current.buttons,button=>button.pressed);
    for(const [i,node] of nodes.entries()){
      node.classList.toggle('pushed',!!b[i]);
      controls[positions.indexOf(i)].classList.toggle('pushed',!!b[i]);
    }
    thumbs.forEach((stick,i)=>{
      const x=Math.round((current.axes[i*2]||0)*13),y=Math.round((current.axes[i*2+1]||0)*13);
      const key=x+','+y;
      if(stick.dataset.at!==key){stick.dataset.at=key;stick.setAttribute('transform','translate('+key+')');}
    });
    if(document.hidden||!document.hasFocus()){previous=b;stop=requestAnimationFrame(cycle);return;}
    const fresh=b.findIndex((v,i)=>i<16&&v&&!previous[i]);
    const [x=0,y=0]=current.axes;
    if(pending<0){
      b[12]||=y<-.58;b[13]||=y>.58;b[14]||=x<-.58;b[15]||=x>.58;
    }
    const edge=i=>b[i]&&!previous[i];
    if(pending>=0&&fresh>=0)store(swap(layout(kind),pending,fresh));
    else if(pending<0&&[0,1,4,5,12,13,14,15].some(edge)){
      padFeedback(b,previous);
      const active=document.activeElement,i=controls.indexOf(active);
      if(edge(1))panel.close();
      else if(edge(4)||edge(5))change(edge(4)?-1:1);
      else if(edge(0)){if(panel.contains(active)&&active!==panel)active.click();else go.focus();}
      else{
        const up=edge(12),horizontal=edge(14)||edge(15);
        let dest;
        if(i<0)dest=active===reset?(up?controls[15]:go):up?reset:controls[positions.indexOf(0)];
        else if(horizontal)dest=controls[(i+8)%16];
        else dest=i%8===0&&up?go:i%8===7&&!up?reset:controls[i+(up?-1:1)];
        if(dest===reset||dest===go)show(-1);
        dest.focus({preventScroll:true});dest.scrollIntoView({block:'nearest'});
      }
    }
    previous=b;
    if(panel.open)stop=requestAnimationFrame(cycle);
  };
  stop=requestAnimationFrame(cycle);
}
