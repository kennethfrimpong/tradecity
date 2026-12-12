import './home-discover.css';
import flyover from './assets/cities/home/host-city.mp4';

export function discoverTiles({image,spawnHref,arrow,price}) {
  const shops=[
    {name:'Nkuto Haven',photo:'store-haven',spot:'skin-gourmet',title:'Step inside Nkuto Haven.',place:'Shea butter, oils & balms · Ships worldwide',cta:'Visit showroom',shipping:'Ships worldwide'},
    {name:'Waakye Wura',photo:'store-wura',spot:'ama',title:'Jollof, delivered for real.',place:'Grilled chicken & jollof · Accra delivery',cta:'Visit kitchen',shipping:'Delivers in Accra'}
  ];
  const photo=(id,priority='auto')=>`<img src="${image(id)}" alt="" decoding="async" fetchpriority="${priority}">`;
  const shop=(s,i,hero)=>`<a class="discover-card ${hero?'feature':'spotlight'}" data-slide="${i}" ${i?'inert aria-hidden="true"':''} href="${spawnHref('shop-'+s.spot)}">
    ${photo(s.photo,i===0&&hero?'high':'auto')}
    <span class="discover-category">${hero?'Featured · '+s.name:'Store spotlight'}</span>
    <strong>${hero?s.title:s.name}</strong>
    ${hero?`<span class="discover-detail">${s.place}</span>`:''}
    <span class="discover-cta">${hero?s.cta:s.shipping}${arrow}</span></a>`;
  const action=(id,art,category,title,link)=>`<button class="discover-card" type="button" data-action="${id}" aria-haspopup="dialog">
    ${photo(art)}${id==='host-city'?'<video aria-hidden="true" preload="none" loop muted playsinline></video>':''}<span class="discover-category">${category}</span>
    <strong>${title}</strong><span class="discover-cta">${link}${arrow}</span></button>`;
  return `<div class="discover" role="region" aria-label="Around TradeCity">
    <div class="discover-lead">
      ${shops.map((s,i)=>shop(s,i,true)).join('')}
      <div class="discover-controls">
        <button type="button" aria-label="Previous store" data-change="-1">${arrow}</button>
        <span aria-hidden="true">1 / 2</span>
        <button type="button" aria-label="Next store" data-change="1">${arrow}</button>
        <button type="button" class="discover-play"></button>
      </div>
    </div>
    ${action('host-city','city-above','Private City · Clubhouse','Host your own city','From '+price)}
    <div class="discover-side">${shops.slice().reverse().map((s,i)=>shop(s,i,false)).join('')}</div>
    ${action('pick-game','hero-games-terrace','Games','Meet at the tables','Choose a game')}
    ${action('join-room','hero-mall-twilight','Friends','Explore together','Join with a code')}
  </div>`;
}

// One timeline keeps the secondary shop distinct from the main story.
// Manual navigation pauses rotation so a link never changes under a finger.
export function runDiscover(root){
  if(!root)return;
  const pause=root.querySelector('.discover-play');
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const hover=matchMedia('(hover:hover)');
  let index=0, stopped=media.matches||!!navigator.connection?.saveData, timer;
  const video=root.querySelector('video');
  let visible=false;
  function playFlyover(){
    if(!visible||document.hidden||stopped){video.pause();return;}
    if(!video.src)video.src=flyover;
    video.muted=true;
    video.play().catch(()=>{}); // Browser may require a tap in low power mode.
  }
  video.onplaying=()=>video.classList.add('playing');
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;playFlyover();});
  observer.observe(video);
  document.addEventListener('visibilitychange',playFlyover);
  function rotate(by){
    index=(index+by+2)%2;
    for(const el of root.querySelectorAll('[data-slide]')){
      el.inert=+el.dataset.slide!==index;
      if(el.inert)el.setAttribute('aria-hidden','true');else el.removeAttribute('aria-hidden');
    }
    root.querySelector('.discover-controls span').textContent=(index+1)+' / 2';
  }
  function sync(){
    clearInterval(timer);playFlyover();
    root.classList.toggle('is-still',!!stopped);
    pause.setAttribute('aria-label',stopped?'Play featured stores':'Pause featured stores');
    pause.textContent=stopped?'▶':'Ⅱ';
    if(!stopped)timer=setInterval(()=>{
      if(document.hidden||document.querySelector('dialog[open]'))return;
      if(root.querySelector('a:focus')||hover.matches&&root.querySelector('.discover-lead:hover,.discover-side:hover'))return;
      rotate(1);
    },9000);
  }
  pause.onclick=()=>{stopped=!stopped;sync();};
  for(const b of root.querySelectorAll('[data-change]'))b.onclick=()=>{
    stopped=true;sync();rotate(+b.dataset.change);
  };
  const onMotion=()=>{stopped=media.matches;sync();};
  media.addEventListener('change',onMotion);sync();
  return ()=>{
    clearInterval(timer);observer.disconnect();video.pause();
    document.removeEventListener('visibilitychange',playFlyover);
    media.removeEventListener('change',onMotion);
  };
}
