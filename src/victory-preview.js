import './theme.css';
import './victory-preview.css';
import {h} from './business/kit.js';
import {diorama} from './victory-models.preview.js';
import {celebration} from './terrace-film.js';
import title from './assets/victory-type.svg';
import {inks} from './ludo-print.js';

// Same last move and scores for all Ludo treatments, so they can be compared.
const seats=[
  {name:'You',positions:[56,56,56,56]},
  {name:'Amaka',positions:[56,56,56,51]},
  {name:'Kojo',positions:[56,56,44,8]},
  {name:'Nana',positions:[56,23,33,5]}
];
const main=document.querySelector('main'),nav=document.querySelector('nav');
const sound=document.querySelector('#sound');
let kind,scene,epoch=0,context,channel;
const ids=['A','B','C','D'];
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
function audio(type){
  if(!context||sound.ariaPressed!=='true')return;
  channel=context.createGain();channel.connect(context.destination);
  const at=context.currentTime;
  const tone=(t,hz,tail,level,end=hz)=>{
    const source=context.createOscillator(),vol=context.createGain(),start=at+t;
    source.frequency.setValueAtTime(hz,start);
    source.frequency.exponentialRampToValueAtTime(end,start+tail);
    vol.gain.setValueAtTime(.0001,start);
    vol.gain.exponentialRampToValueAtTime(level,start+.006);
    vol.gain.exponentialRampToValueAtTime(.0001,start+tail);
    source.connect(vol);vol.connect(channel);source.start(start);source.stop(start+tail);
  };
  // Procedural temp tracks. Recorded contact and cast lines are queued separately.
  if(type==='D'){
    tone(0,146.83,2,.11);tone(.87,385,.18,.26,74);tone(1,260,.11,.12,95);
    [220,277.18,329.63,440].forEach((n,i)=>tone(1.12+i*.073,n,2,.075));
  }else{
    const land={A:.72,B:.65,C:.24}[type];
    tone(0,96,land+.08,.12,370);
    tone(land,810,.075,.22,185);tone(land+.042,1220,.086,.11,400);
    tone(land,145,.66,.23,39);
    [392,493.88,587.33,783.99].forEach((n,i)=>{
      tone(land+.105*i,n,.75,.089);tone(land+.105*i,2*n,.41,.021);
    });
    if(type==='C')for(let i=1;i<7;i++)tone(land+i*.36,146,.32,.15,54);
  }
}
function label(text){return h('div.label',text);}
function scores(){
  return h('ol.scores',seats.map(({name,positions},i)=>h('li',{style:'--side:'+inks[i]},
    h('i'),h('b',name),h('span',positions.filter(v=>v===56).length+' / 4'))));
}
function reveal(key,canvas){
  const next=h('button.next',{onclick:()=>show(ids[(ids.indexOf(key)+1)%ids.length])},'Continue',h('span','→'));
  const stamp=h('header',h('span','TradeCity'),label(key==='D'?'Chess  /  10 + 5':'Ludo  /  Nigeria'));
  const backdrop=h('div.art',canvas);
  const confetti=h('div.confetti',{'aria-hidden':'true'},Array.from({length:95},(_,i)=>{
    const x=(i*73%97),y=(i*31%101);
    return h('i',{style:'left:'+x+'%;top:'+y+'%;--turn:'+i*57+'deg;--delay:'+(i%7)*.11+'s;--s:'+(i%4+1)});
  }));
  const victory=h('img.type',{src:title,alt:'Victory'});
  const pieces=h('div.counters',Array.from({length:4},(_,i)=>h('span',String(i+1))));
  const text={
    A:()=>[victory,h('p','All four home.'),scores(),next],
    B:()=>[label('You won'),h('h1','All four ',h('br'),'home.'),scores(),next],
    C:()=>[label('Chale, respect!'),victory,pieces,h('p','Four home. Table cleared.'),next],
    D:()=>[label('You won as White'),h('h1','Checkmate'),h('p','Qxf7#',h('em','4 moves')),next]
  };
  main.dataset.view=key;
  main.replaceChildren(stamp,backdrop,...(key==='A'||key==='C'?[confetti]:[]),h('section',text[key]()));
}
async function show(key){
  kind=key;
  const ticket=++epoch;
  scene?.dispose();scene=null;
  channel?.disconnect();
  for(const button of nav.querySelectorAll('[data-view]'))button.setAttribute('aria-pressed',String(button.dataset.view===key));
  const canvas=h('canvas',{width:1100,height:1100,'aria-hidden':'true'});
  delete main.dataset.ready;
  const actor=key==='C';
  const current=actor?await celebration({look:6,style:1,size:1100}):diorama(key,canvas,seats);
  if(ticket!==epoch){current.dispose();return;}
  scene=current;
  const g=canvas.getContext('2d');
  function paint(t){
    const layer=current.frame(t);
    if(actor){g.clearRect(0,0,1100,1100);g.drawImage(layer,0,0);}
  }
  paint(0);
  reveal(key,canvas);
  audio(key);
  const start=performance.now(),end=actor?4.35:2.25;
  let last=0;
  function frame(now){
    if(epoch!==ticket)return;
    const t=reduce.matches?end:Math.min(end,(now-start)/1000);
    if(t-last>=1/32||t===end){paint(t);last=t;}
    if(t>=end){main.dataset.ready='yes';return;}
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
nav.onclick=e=>{
  if(e.target===sound){
    context??=new AudioContext();
    context.resume();
    sound.ariaPressed=String(sound.ariaPressed!=='true');
    sound.textContent=sound.ariaPressed==='true'?'Sound on':'Sound off';
    if(sound.ariaPressed==='false'){channel?.disconnect();return;}
  }
  if(e.target.tagName==='BUTTON')show(e.target.dataset.view||kind);
};
window.addEventListener('keydown',e=>{
  const k=e.key.toUpperCase();
  if(ids.includes(k))show(k);
  if(k==='R')show(kind);
});
const params=new URLSearchParams(location.search);
if(params.has('clean'))nav.hidden=true;
await document.fonts.load('900 32px Unbounded');
await document.fonts.load('800 32px Manrope');
show(ids.includes(params.get('view'))?params.get('view'):'A');
