import diceCover from './assets/terrace-dice.svg';
import {openingSoon} from './accra-brand-catalog.js';
import './home-discover.css';
import {watchLobbyPad} from './controller-setup.js';
import {monsters} from './hide-seek-layout.js';
const posters=import.meta.glob('./assets/hunters/stalk-*.webp',{eager:true,query:'?url',import:'default'});
const clips=import.meta.glob('./assets/hunters/stalk-*.mp4',{eager:true,query:'?url',import:'default'});
let featured;
function featuredHunter(){
  if(featured)return featured;
  let previous;
  try{previous=sessionStorage.getItem('tc-last-hunter');}catch{}
  const cast=Object.keys(monsters).filter(id=>id!==previous);
  featured=cast[Math.floor(Math.random()*cast.length)];
  try{sessionStorage.setItem('tc-last-hunter',featured);}catch{}
  return featured;
}
import library from '../commerce/src/homepage-library.json';

const {cards,defaultLayout}=library;
let edition;
export function loadEdition(){
  return edition??=fetch('/api/homepage',{credentials:'omit',signal:AbortSignal.timeout(1700)})
    .then(r=>r.ok?r.json():null).then(data=>{
      const layout=data?.layout;
      if(!layout||!Object.hasOwn(library.backgrounds,layout.background)||
        !layout.lead?.length||layout.lead.length>5||layout.tiles?.length!==4||
        !layout.lead.every(id=>Object.hasOwn(cards,id))||
        !layout.tiles.every(id=>id==='next'||Object.hasOwn(cards,id))||
        !(layout.seconds>=6&&layout.seconds<=30))return defaultLayout;
      return layout;
    }).catch(()=>defaultLayout);
}

export function discoverTiles({image,spawnHref,arrow},layout=defaultLayout){
  // Saved regional editions can still include the restaurant while it is closed.
  const openCard=id=>id==='wura'&&openingSoon('ama')?'market':id;
  layout={...layout,lead:[...new Set(layout.lead.map(openCard))],tiles:layout.tiles.map(openCard)};
  const count=layout.lead.length;
  function tile(key,i,hero=false){
    const s=cards[key];
    if(key==='ludo'){
      const url=new URL(spawnHref(s.arrival));
      url.searchParams.set('play','1');
      return `<a class="discover-card ludo-cover ${hero?'feature':i!=null?'spotlight':''}" href="${url.href}"
        ${i!=null?'data-slide="'+i+'"':''} ${i?'inert aria-hidden="true"':''}>
        <img src="${diceCover}" alt="" fetchpriority="${hero&&!i?'high':'auto'}">
        <span class="discover-category">Games Terrace</span>
        <strong>${s.title}</strong>${hero?'<span class="discover-detail">'+s.place+'</span>':''}
        <span class="discover-cta">${s.cta}${arrow}</span></a>`;
    }
    if(key==='hunt'){
      const kind=featuredHunter(),base='./assets/hunters/stalk-'+kind,url=new URL(spawnHref(s.arrival));
      url.searchParams.set('play','1');url.searchParams.set('hunter',kind);
      return `<a class="discover-card hunt-film ${hero?'feature':i!=null?'spotlight':''}" href="${url.href}"
        ${i!=null?'data-slide="'+i+'"':''} ${i?'inert aria-hidden="true"':''}>
        <img src="${posters[base+'.webp']}" alt="" decoding="async">
        <video data-clip="${clips[base+'.mp4']}" aria-hidden="true" preload="none" loop muted playsinline></video>
        <span class="discover-category">${monsters[kind].name}</span>
        <strong>${s.title}</strong><span class="hunt-copy">${s.place}</span>
        <span class="discover-cta">${s.cta}${arrow}</span></a>`;
    }
    const photo=image(s.photo);
    const tag=s.action?'button':'a';
    const target=s.action?'type="button" aria-haspopup="dialog" data-action="'+s.action+'"':'href="'+spawnHref(s.arrival)+'"';
    const title=hero?s.title:s.shipping?s.name:s.title;
    const label=hero?'Featured · '+s.name:s.shipping?'Store spotlight':s.name;
    const cta=!hero&&s.shipping?s.shipping:s.cta;
    return `<${tag} class="discover-card ${key==='host'?'waterfront':''} ${hero?'feature':i!=null?'spotlight':''}" ${target}
      ${i!=null?'data-slide="'+i+'"':''} ${i?'inert aria-hidden="true"':''}>
      <img src="${photo}" alt="" decoding="async" fetchpriority="${hero&&!i?'high':'auto'}">
      <span class="discover-category">${label}</span><strong>${title}</strong>
      ${hero&&s.place?`<span class="discover-detail">${s.place}</span>`:''}
      <span class="discover-cta">${cta}${arrow}</span></${tag}>`;
  }
  return `<div class="discover" role="region" aria-label="Around TradeCity" data-interval="${Number(layout.seconds)}">
    <div class="discover-lead">
      ${layout.lead.map((s,i)=>tile(s,i,true)).join('')}
      <div class="discover-controls">
        ${count>1?`<button type="button" aria-label="Previous feature" data-change="-1">${arrow}</button>
        <span aria-hidden="true">1 / ${count}</span>
        <button type="button" aria-label="Next feature" data-change="1">${arrow}</button>`:''}
        <button type="button" class="discover-play"></button>
      </div>
    </div>
    ${layout.tiles.map(key=>key==='next'?`<div class="discover-side">${layout.lead.map((_,i)=>tile(layout.lead[(i+1)%count],i)).join('')}</div>`:tile(key)).join('')}
  </div>`;
}

// One timeline keeps the secondary shop distinct from the main story.
// Manual navigation pauses rotation so a link never changes under a finger.
export function runDiscover(root){
  if(!root)return;
  const stopPad=watchLobbyPad(root.closest('.home-lobby'));
  const pause=root.querySelector('.discover-play');
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const hover=matchMedia('(hover:hover)');
  let index=0, stopped=media.matches||!!navigator.connection?.saveData, timer;
  const count=root.querySelectorAll('.feature').length;
  const videos=root.querySelectorAll('video');
  const visible=new Set();
  function syncClips(){
    for(const video of videos){
      if(!visible.has(video)||document.hidden||stopped||video.closest('[inert]')){video.pause();continue;}
      if(!video.src)video.src=video.dataset.clip;
      video.muted=true;
      if(video.paused)video.play().catch(()=>{});
    }
  }
  const observer=new IntersectionObserver(entries=>{
    for(const e of entries)if(e.isIntersecting)visible.add(e.target);else visible.delete(e.target);
    syncClips();
  });
  for(const video of videos){
    video.onplaying=()=>video.classList.add('playing');
    observer.observe(video);
  }
  document.addEventListener('visibilitychange',syncClips);
  function rotate(by){
    index=(index+by+count)%count;
    for(const el of root.querySelectorAll('[data-slide]')){
      el.inert=+el.dataset.slide!==index;
      if(el.inert)el.setAttribute('aria-hidden','true');else el.removeAttribute('aria-hidden');
    }
    syncClips();
    root.querySelector('.discover-controls span').textContent=(index+1)+' / '+count;
  }
  function sync(){
    clearInterval(timer);syncClips();
    root.classList.toggle('is-still',!!stopped);
    pause.setAttribute('aria-label',stopped?'Play featured tiles':'Pause featured tiles');
    pause.textContent=stopped?'▶':'Ⅱ';
    if(count>1&&!stopped)timer=setInterval(()=>{
      if(document.hidden||document.querySelector('dialog[open]'))return;
      if(root.querySelector('.discover-card:focus')||hover.matches&&root.querySelector('.discover-lead:hover,.discover-side:hover'))return;
      rotate(1);
    },1000*Number(root.dataset.interval));
  }
  pause.onclick=()=>{stopped=!stopped;sync();};
  for(const b of root.querySelectorAll('[data-change]'))b.onclick=()=>{
    stopped=true;sync();rotate(+b.dataset.change);
  };
  const onMotion=()=>{stopped=media.matches;sync();};
  media.addEventListener('change',onMotion);sync();
  return ()=>{
    stopPad?.();clearInterval(timer);observer.disconnect();videos.forEach(v=>v.pause());
    document.removeEventListener('visibilitychange',syncClips);
    media.removeEventListener('change',onMotion);
  };
}
