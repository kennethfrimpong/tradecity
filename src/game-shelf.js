import './game-shelf.css';
import {maxSeats} from './arena-stations.js';
import {gameGroups} from './game-directory.js';

// Ink, paper, spot colour. Each stamp is local and loads with the picker.
const stamps={
 kart:['#ff987e','M5 29h36l2 7H4z M10 29l4-9h6l3 7h13l4-6M31 26l-2-8m-4 2 8-4','14 14 6 11 36 5 36 36 5'],
 bowling:['#87ddd9','M27 38Q17 32 25 22L27 12Q22 3 31 3Q40 3 35 12L37 22Q45 33 35 38ZM26 16h10m-11 4h12','16 30 12 12 26 1 18 24 1 16 30 1'],
 golf:['#aada7b','M7 34q14-10 34-2q6 9-18 9T7 34ZM23 35V6l17 7-17 7','14 32 4'],
 'eight-ball':['#f7bd59','M24 17c8 0 7 7 0 7s-8-7 0-7m0 7c9 0 8 8 0 8s-9-8 0-8','24 24 18 24 24 12'],
 oware:['#ffc573','M5 12h38v24H5z','12 19 3 24 19 3 36 19 3 12 29 3 24 29 3 36 29 3'],
 chess:['#b8acfa','M10 40h29l-2-6H12zM14 34q-2-8 12-14l-10 2-4 3-6-6L17 9V4l8 4q14 2 11 26z','19 14 1'],
 ludo:['#ff9989','M10 7h28q3 0 3 4v26q0 4-4 4H11q-4 0-4-4V11q0-4 3-4z','15 15 2 33 15 2 24 24 2 15 33 2 33 33 2'],
 dame:['#8fdab2','M8 16c0-10 32-10 32 0s-32 10-32 0ZM8 16v15c0 10 32 10 32 0V16M8 23c0 10 32 10 32 0',''],
 dominoes:['#90cffa','M13 4h22v40H13zM13 24h22','19 10 1.5 29 18 1.5 19 30 1.5 29 30 1.5 19 38 1.5 29 38 1.5'],
 dots:['#ffb2d3','M9 9h30v30H9zM10 25h29M25 10v29','9 9 2 39 39 2 9 39 2 39 9 2 25 25 2 9 25 2 25 9 2 39 25 2 25 39 2'],
 'kite-calabash':['#d6a6fb','M5 13l20-8 10 29-20 7zM19 7l24 6-8 29-23-6zM23 22l7-5 3 9-7 5z'],
 maze:['#9cdf97','M8 8h32v32H8zM17 8v15h7v9M32 40V16h-7M8 32h8M32 24h8'],
 pilolo:['#ffe767','M12 42 31 13l6 4-19 27zM11 8v13m-6-6h12M36 3v6m-3-3h6M35 31v8m-4-4h8'],
 seek:['#ab98ea','M5 24Q24 0 43 24Q24 48 5 24Z M13 8l2 4M35 8l-2 4M24 4v5','24 24 7 24 24 2'],
 archery:['#ffb09b','M10 43l6-9m22 9-6-9','24 21 17 24 21 10 24 21 3'],
 boat:['#76d7ef','M4 22h40l-9 12H13ZM16 22l6-11h9l3 11M4 40q5-6 10-1t10 0t10 0t10 0M16 28h12'],
 hockey:['#a5c7ff','M8 25c0-9 32-9 32 0s-32 9-32 0ZM8 25v7c0 9 32 9 32 0v-7M18 23V12c0-9 12-9 12 0v11q-6 4-12 0Z'],
 tennis:['#ff9e97','M10 30c-13-19 13-35 25-18q8 13-7 22l-2 1-11-9ZM18 29 8 41l-5-4 10-12z','38 36 5'],
 football:['#88d9a5','M4 18h40M19 15h10l3 11-5 1 1 12H19l2-12-5-1z','24 9 5 38 37 5'],
 hoops:['#ffaf57','M6 24h36M24 6v36M13 11q14 13 0 26M35 11q-14 13 0 26','24 24 18'],
 darts:['#e6adf7','M24 24 40 8M32 16l1-9 8-4-1 6 5-1-3 8z','22 26 17 22 26 9 22 26 2'],
 beat:['#8bddd5','M5 25h9l6-16 7 30 6-20 3 6h7']
};
function stamp(id){
  const [color,path,coords='']=stamps[id],n=coords.split(' '),rings=[];
  for(let i=0;i+2<n.length;i+=3)rings.push('<circle fill="'+(n[i+2]<=3?'currentColor':'#fff9e8')+'" cx="'+n[i]+'" cy="'+n[i+1]+'" r="'+n[i+2]+'"/>');
  return '<svg aria-hidden="true" viewBox="0 0 48 48" style="background:'+color+'" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.6"><g transform="rotate(-9 24 24)">'+rings.join('')+'<path d="'+path+'"/></g></svg>';
}
export function gameShelf(root){
  const rows=[],toolbar=document.createElement('div');
  root.classList.add('game-shelf');toolbar.className='game-tools';
  toolbar.innerHTML='<label class="game-search"><svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/></svg><input type="search" aria-label="Search games" placeholder="Find a game" autocomplete="off"></label><div aria-label="Game modes" role="group"><button type="button">All</button><button type="button">City games</button><button type="button">Arcade & field</button></div>';
  const input=toolbar.querySelector('input'),buttons=Array.from(toolbar.querySelectorAll('button'));
  const sections=Array.from(root.querySelectorAll('section'));
  const empty=document.createElement('p');empty.setAttribute('role','status');empty.textContent='No matches. Try a different name or mode.';
  for(const [i,section] of sections.entries()){
    section.querySelector('h2,h3').textContent=gameGroups[i].title.split(' ·')[0];
    for(const [j,li] of Array.from(section.querySelectorAll('li')).entries()){
      const {arrival,name,venue}=gameGroups[i].games[j];
      const arcade=arrival.startsWith('arena-'),seek=arrival==='market-hide-seek';
      const id=arrival.replace(/^(park-|terrace-|arena-)/,'').replace(/-a$/,'').replace('market-hide-seek','seek').replace('hedge-maze','maze');
      const [play,guide]=li.querySelectorAll('a');
      const meta=arcade?'1–'+maxSeats(id)+' players':seek?'2–8 players':venue?.split(' · ')[1]||({golf:'1–4 players','kite-calabash':'2–4 players',maze:'Solo or teams',chess:'2 players',oware:'2 players',dots:'2 players',dame:'2 players','eight-ball':'1–2 players'}[id]||'With friends');
      play.setAttribute('aria-label','Play '+name+', '+meta);
      play.innerHTML=stamp(id)+'<span>'+name+'<small>'+meta+'</small></span>';
      guide.className='shelf-rules';guide.title='Rules for '+name;
      rows.push({li,arcade,text:[name,id,venue,section.firstChild?.textContent,gameGroups[i].title,arrival].join(' ').toLowerCase()});
    }
  }
  let mode=0;
  const normalized=text=>text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  function filter(){
    const q=normalized(input.value.trim());
    for(const [i,b] of buttons.entries())b.setAttribute('aria-pressed',String(i===mode));
    for(const item of rows)item.li.hidden=!!((mode===1&&item.arcade)||(mode===2&&!item.arcade)||!normalized(item.text+' '+item.li.firstElementChild?.textContent).includes(q));
    for(const section of sections)section.hidden=!section.querySelector('li:not([hidden])');
    empty.hidden=sections.some(s=>!s.hidden);root.scrollTop=0;
  }
  buttons.forEach((b,i)=>b.onclick=()=>{mode=i;filter();});
  input.oninput=filter;root.before(toolbar);root.append(empty);filter();
}
const page=document.querySelector('.game-directory');
if(page)gameShelf(page);
