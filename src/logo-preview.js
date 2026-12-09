import { h } from './business/kit.js';
import '@fontsource-variable/manrope';
import './logo-preview.css';

const ivory='#fff1d6', lime='#cfe77f', gold='#ffd153', rose='#f96681', blue='#9dc4fa';
const logos=[
  {id:'crosswalk',label:'Crosswalk',paper:'#1c2430',text:ivory,word:'heavy',mark:`
    <path fill="${ivory}" d="M20 24h56v10H20zm0 18h56v10H20zm0 18h56v10H20z"/>
    <path fill="${gold}" d="M42 19h12v58H42z"/><path fill="#1c2430" d="M42 34h12v8H42zm0 18h12v8H42z"/>`},
  {id:'awning',label:'Market Awning',paper:'#ede4cf',text:'#183c31',word:'round',mark:`
    <path fill="#183c31" d="M18 33h60v44H18z"/><path fill="#d45545" d="m25 18 46 0 10 20H15z"/>
    <path fill="${ivory}" d="M31 18h6l-4 20h-9zm15 0h6l1 20h-9zm14 0h6l8 20h-9zM25 46h20v15H25zm28 0h15v31H53z"/>
    <path fill="#d45545" d="M57 59h3v3h-3z"/>`},
  {id:'junction',label:'Junction',paper:'#363052',text:'#f6e6ff',word:'tight',mark:`
    <path d="M23 71V39q0-12 12-12h36M45 72V48q0-5 5-5h21" fill="none" stroke="#c7e0a1" stroke-width="10" stroke-linecap="square"/>
    <path fill="#f6e6ff" d="m63 19 13 13-13 13-6-6 7-7-7-7zM15 67h16v9H15z"/>`},
  {id:'block-party',label:'Block Party',paper:'#f5ebe1',text:'#282034',word:'heavy',mark:`
    <path fill="#282034" d="M19 22h58v18H58v36H39V40H19z"/>
    <path fill="${rose}" d="m14 19 23-4 4 21-23 4z"/><path fill="#6460ad" d="M44 16h23v20H44z"/>
    <path fill="${lime}" d="M35 48h22v22H35z"/><path fill="#ec9f56" d="M61 45h16v14H61z"/>`},
  {id:'town-square',label:'Town Square',paper:'#e8edee',text:'#193d5e',word:'spaced',mark:`
    <g fill="#193d5e"><path d="M18 18h25v12H30v13H18zm35 0h25v25H66V30H53zM18 53h12v13h13v12H18zm48 0h12v25H53V66h13z"/>
    <path fill="#2277a7" d="M39 39h18v18H39z"/></g>`},
  {id:'street-sign',label:'Street Sign',paper:'#f2cf79',text:'#18242a',word:'round',mark:`
    <path fill="#18242a" d="M43 21h10v59H43z"/><path fill="#22665b" d="M20 25h46l10 10-10 10H20z"/>
    <path fill="#18242a" d="M75 51H36L23 61l13 10h39z"/>
    <path stroke="#fff2d4" stroke-width="4" d="M29 35h29m-7 26h15"/>`},
  {id:'ticket-office',label:'Ticket Office',paper:'#233144',text:'#dceaff',word:'tight',mark:`
    <path fill="${blue}" d="M15 25h66v13a10 10 0 0 0 0 20v13H15V58a10 10 0 0 0 0-20z"/>
    <path d="M30 38h21m-11 0v20m24-18a9 9 0 1 0 0 16" fill="none" stroke="#233144" stroke-width="6" stroke-linecap="round"/>`},
  {id:'letterpress',label:'Letterpress',paper:'#eddde8',text:'#422644',word:'editorial',mark:`
    <path fill="#422644" d="M15 21h42v10l-4 5-2-6h-9v35l6 4v6H25v-6l6-4V30h-9l-2 7-5-4z"/>
    <path fill="#7e4676" d="M74 36q-15 0-15 16t15 16l9-4v8q-6 5-14 5-21 0-21-25 0-23 22-23 8 0 13 4v11z"/>`},
  {id:'open-door',label:'Open Door',paper:'#244636',text:'#eef8d6',word:'spaced',mark:`
    <path fill="#eef8d6" d="M17 76V39l31-22 31 22v37H67V45L48 31 29 45v31z"/>
    <path fill="${lime}" d="m39 48 20-9v36l-20 7z"/><circle cx="53" cy="61" r="2.1" fill="#244636"/>`},
  {id:'night-window',label:'Night Window',paper:'#212439',text:'#f9e6b0',word:'editorial',mark:`
    <path fill="#f9e6b0" d="M22 76V43a26 26 0 0 1 52 0v33H22z"/>
    <path fill="#212439" d="M31 66V44a17 17 0 0 1 34 0v22z"/><path stroke="#f9e6b0" stroke-width="5" d="M48 28v41M28 49h40"/>
    <path fill="#ffbf71" d="M35 55h9v7h-9zm18-17h8v7h-8z"/>`},
  {id:'trade-loop',label:'Trade Loop',paper:'#f7e8d4',text:'#62343a',word:'round',mark:`
    <path fill="none" stroke="#62343a" stroke-width="9" stroke-linecap="round" d="M22 44q0-17 17-17h26M74 52q0 17-17 17H31"/>
    <path fill="#bc543f" d="m63 15 15 12-15 14-6-7 8-7-8-5zM32 55 18 69l14 12 6-7-8-5 8-7z"/>
    <circle cx="48" cy="48" r="6" fill="#62343a"/>`},
  {id:'roofline',label:'Roofline',paper:'#184449',text:'#f5ebc9',word:'heavy',mark:`
    <path fill="#f5ebc9" d="M16 76V48l17-14v42zm22 0V28l17-12v60zm22 0V42l20-8v42z"/>
    <path fill="#184449" d="M22 53h7v13h-7zm23-23h6v7h-6zm0 13h6v7h-6zm0 13h6v7h-6zm21-6h8v14h-8z"/>
    <path fill="#f0c55e" d="M15 72h67v7H15z"/>`},
];

function artwork({paper,mark},square=true) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${square?`<path fill="${paper}" d="M0 0h96v96H0z"/>`:''}${mark}</svg>`;
}

function vectorUrl(art) {
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(art);
}

async function squarePng(logo) {
  const source=new Image();
  source.src=vectorUrl(artwork(logo));
  await source.decode();
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1024;
  canvas.getContext('2d').drawImage(source,0,0,1024,1024);
  return new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
}

const status=h('p.logo-preview-status',{role:'status'});
const iconFor=(logo,mini=false)=>h(mini?'img.logo-mini':'img.logo-mark',{src:vectorUrl(artwork(logo,mini)),alt:'',width:mini?24:88,height:mini?24:88});
const grid=h('div.logo-preview-grid',logos.map(logo=>{
  const download=h('button.logo-download',{type:'button',async onclick(){
    download.disabled=true;
    try {
      const png=await squarePng(logo);
      if(!png)throw Error('PNG export failed.');
      const url=URL.createObjectURL(png);
      const link=h('a',{href:url,download:`tradecity-${logo.id}-1024.png`});
      document.body.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      status.textContent=logo.label+' PNG exported.';
    }catch{status.textContent='Download unavailable. Try again.';}
    finally{download.disabled=false;}
  }},'Download PNG');
  return h('article.logo-card',{id:logo.id},
    h('div.logo-identity',{style:`--paper:${logo.paper};--letter:${logo.text}`,dataset:{word:logo.word}},
      iconFor(logo),h('strong','TradeCity')),
    h('div.logo-card-foot',h('div.logo-card-name',iconFor(logo,true),h('h2',logo.label)),download));
}));

document.title='Logo concepts · TradeCity';
document.querySelector('#app').replaceChildren(h('main.logo-preview',
  h('header.logo-preview-head',h('a',{href:'/'},'‹ TradeCity'),h('h1','Logo concepts')),
  grid,status));
