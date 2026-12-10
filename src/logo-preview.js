import { h } from './business/kit.js';
import { tradeCityMark } from './tradecity-mark.js';
import '@fontsource-variable/manrope';
import './logo-preview.css';
import { diceQuarterLogos } from './dice-quarter-logos.js';

const logos=[
  {id:'market-square',label:'Market Square',paper:'#fff9ef',text:'#211b2d',word:'spaced',src:tradeCityMark},
  {id:'exchange-district',label:'Exchange District',paper:'#172923',text:'#eff2d6',word:'heavy',mark:`
    <path fill="#eff2d6" d="M13 71V45h15v-9h16v35zm40 0V25h15v10h15v36z"/>
    <path fill="#172923" d="M19 54h6v6h-6zm12-9h6v6h-6zm28-10h5v6h-5zm12 9h6v6h-6z"/>
    <path fill="#d6ef72" d="M13 77h57v-7l14 12-14 11v-7H13zM83 19H26v7L12 14 26 3v7h57z"/>`},
  {id:'city-mint',label:'City Mint',paper:'#e5be65',text:'#332517',word:'editorial',mark:`
    <circle cx="48" cy="48" r="38" fill="#332517"/>
    <circle cx="48" cy="48" r="31" fill="none" stroke="#e5be65" stroke-width="2"/>
    <path fill="#f9e6aa" d="M24 66V45h14v21zm17 0V30h15v36zm18 0V41h13v25z"/>
    <path fill="#332517" d="M45 38h7v5h-7zm0 9h7v5h-7zm0 9h7v5h-7zm17-8h7v5h-7zm-35 5h8v5h-8z"/>
    <path fill="#e5be65" d="M25 70h47v3H25z"/>`},
  {id:'market-grid',label:'Market Grid',paper:'#e7e9e1',text:'#184640',word:'spaced',mark:`
    <path fill="#184640" d="M15 18h23v24H15zm30 0h36v11H45zM15 51h23v27H15zm32 13h34v14H47z"/>
    <path fill="#c04934" d="M64 34c-9 0-16 7-16 15 0 12 16 24 16 24s16-12 16-24c0-8-7-15-16-15Z"/>
    <path fill="#ffdfad" d="M54 45h20v5H54zm3 7h14v8H57z"/><path stroke="#fff0d2" stroke-width="3" d="M22 28h9m-9 32h9"/>`},
  {id:'city-price-tag',label:'City Price Tag',paper:'#c73732',text:'#ffecce',word:'heavy',mark:`
    <path fill="#ffecce" d="M15 21h42l26 23v9L57 78H15z"/><circle cx="68" cy="49" r="5" fill="#c73732"/>
    <path fill="#8c322e" d="M23 62V44h8v18zm11 0V36h10v26zm13 0V40h9v22z"/>
    <path stroke="#283732" stroke-width="3" d="M23 67h33"/>`},
  {id:'dice-quarter',label:'Dice Quarter',paper:'#211f42',text:'#eee9ff',word:'spaced',mark:`
    <path fill="#947be3" d="M48 12 82 29v40L48 86 14 69V29z"/>
    <path fill="#bdabfe" d="M48 12 82 29 48 45 14 29z"/><path fill="#5c46aa" d="M82 29v40L48 86V45z"/>
    <g fill="#211f42"><ellipse cx="48" cy="29" rx="5" ry="3"/><ellipse cx="35" cy="29" rx="4" ry="2.6"/><ellipse cx="61" cy="29" rx="4" ry="2.6"/></g>
    <g transform="matrix(.85 .4 0 1 14 29)" stroke="#211f42" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round" fill="none">
      <g transform="translate(4.75 5) scale(.77)"><path d="M6 10h5l5 16h15l4-11H13m3 11-2 5h17"/>
      <circle cx="17" cy="34.5" r="2.6" fill="#211f42" stroke="none"/><circle cx="29" cy="34.5" r="2.6" fill="#211f42" stroke="none"/></g>
    </g>
    <g transform="matrix(.85 -.4 0 1 48 45)" fill="none" stroke="#211f42" stroke-width="5.0" stroke-linecap="round" stroke-linejoin="round">
      <path transform="translate(4.8 5.5) scale(.76)" d="M28 13H18a4.5 4.5 0 0 0 0 9h5a4.5 4.5 0 0 1 0 9H12m8-23v28"/>
    </g>`},
  {id:'checkout-lane',label:'Checkout Lane',paper:'#edf0d8',text:'#243f21',word:'tight',mark:`
    <path fill="#243f21" d="M11 26h14l7 10h51L69 63H40l-4 6h36v7H24l9-16-14-26h-8z"/>
    <path fill="#dcea85" d="M37 42h36L63 57H44z"/>
    <path fill="#243f21" d="M37 42h7V31h8v11zm19 0V22h10v20z"/>
    <circle cx="38" cy="82" r="5" fill="#243f21"/><circle cx="66" cy="82" r="5" fill="#243f21"/>
    <path stroke="#7c542e" stroke-width="3" stroke-dasharray="5 4" d="M43 49h24"/>`},
  {id:'civic-token',label:'Civic Token',paper:'#123b56',text:'#f3e8cf',word:'editorial',mark:`
    <path fill="none" stroke="#88c1cc" stroke-width="5" d="M32 12h32l20 20v32L64 84H32L12 64V32z"/>
    <path fill="#f3e8cf" d="M22 33h35v9H45v31H34V42H22z"/>
    <path fill="none" stroke="#88c1cc" stroke-width="9" d="M71 43a13 13 0 1 0 0 23"/>`},
  {id:'trade-route',label:'Trade Route',paper:'#f2d8bd',text:'#652d3d',word:'tight',mark:`
    <path fill="#a35448" d="M17 22h25v10H17zm37 0h26v16H54zM16 52h24v21H16zm42 8h22v13H58z"/>
    <path fill="none" stroke="#652d3d" stroke-width="10" stroke-linejoin="round" d="M25 39h25v12h22"/><path fill="#652d3d" d="m68 40 14 11-14 11z"/>
    <circle cx="24" cy="39" r="9" fill="#652d3d"/><circle cx="24" cy="39" r="4" fill="#f2d8bd"/>`},
  {id:'boardwalk',label:'Boardwalk',paper:'#24534f',text:'#eaf1cb',word:'spaced',mark:`
    <path fill="none" stroke="#bad4aa" stroke-width="3" d="M13 13h70v70H13zm0 24h70m-70 23h70M37 13v70m23-70v70"/>
    <path fill="#eaf1c8" d="M40 64h16v16H40zm23-47h16v16H63z"/>
    <path fill="#e8af61" d="M48 26c-7 0-12 5-12 11 0 8 6 14 12 19 6-5 12-11 12-19 0-6-5-11-12-11z"/>
    <circle cx="48" cy="37" r="4" fill="#24534f"/><circle cx="25" cy="71" r="7" fill="#ea9b8a"/>`},
  {id:'market-signal',label:'Market Signal',paper:'#e8e5fa',text:'#262247',word:'heavy',mark:`
    <path stroke="#2c264e" stroke-width="4" d="M22 39v39m18-55v55m18-48v48m18-63v63M13 79h70"/>
    <path fill="#5852a0" d="M15 50h14v25H15zm18-15h14v40H33zm18 9h14v31H51zm18-21h14v52H69z"/>
    <path stroke="#f0eafc" stroke-width="3" stroke-dasharray="4 4" d="M22 56v15m18-29v29m18-19v19m18-41v42"/>
    <path fill="#c74e6c" d="m13 38 23-13 16 5 25-18 4 5-28 20-16-5-21 12z"/>`},
  {id:'receipt-row',label:'Receipt Row',paper:'#27292c',text:'#fcf0d2',word:'tight',mark:`
    <path fill="#fcf0d2" d="M16 80V43h19V25h18V13h24v67l-7-5-6 5-6-5-6 5-6-5-6 5-6-5-6 5-6-5z"/>
    <path stroke="#27292c" stroke-width="3" d="M60 24h10m-10 8h10M41 37h11m-11 9h29M24 55h46m-46 9h46"/>
    <path stroke="#db774e" stroke-width="4" d="M58 55h12m-24 9h24"/>`},
  {id:'corner-coin',label:'Corner Coin',paper:'#2f3252',text:'#fae4bc',word:'editorial',mark:`
    <path fill="#fae4bc" d="M20 42h56v34H20z"/>
    <path fill="#e77c65" d="M16 34h64v13H16z"/><path fill="#fae4bc" d="M24 34h8v13h-8zm20 0h8v13h-8zm20 0h8v13h-8z"/>
    <path fill="#2f3252" d="M27 53h20v14H27zm27 0h15v23H54z"/>
    <circle cx="68" cy="26" r="14" fill="#ffd98a" stroke="#2f3252" stroke-width="3"/>
    <path stroke="#2f3252" stroke-width="3" d="M63 26h10m-5-5v10M14 78h68"/>`},
];

function artwork({paper,mark},square=true) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${square?`<path fill="${paper}" d="M0 0h96v96H0z"/>`:''}${mark}</svg>`;
}

function vectorUrl(art) {
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(art);
}

const logoImage = (logo, withBackdrop = true) => logo.src ?? vectorUrl(artwork(logo, withBackdrop));

async function squarePng(logo) {
  const source=new Image();
  source.src=logoImage(logo);
  await source.decode();
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1024;
  canvas.getContext('2d').drawImage(source,0,0,1024,1024);
  return new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
}

const dice=new URLSearchParams(location.search).get('logo-preview')==='dice-quarter';
const concepts=dice?[logos.find(logo=>logo.id==='dice-quarter'),...diceQuarterLogos]:logos;
const status=h('p.logo-preview-status',{role:'status'});
const iconFor=(logo,mini=false)=>h(mini?'img.logo-mini':'img.logo-mark',{src:logoImage(logo,mini),alt:'',width:mini?24:88,height:mini?24:88});
const grid=h('div.logo-preview-grid',concepts.map(logo=>{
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

const title=dice?'Dice Quarter':'Logo concepts';
document.title=title+' · TradeCity';
document.querySelector('#app').replaceChildren(h('main.logo-preview',
  h('header.logo-preview-head',h('a',{href:dice?'?logo-preview=1':'/'},dice?'‹ All concepts':'‹ TradeCity'),h('h1',title),
  !dice?h('a.logo-series',{href:'?logo-preview=dice-quarter'},'See Dice Quarter variants →'):null),
  grid,status));
