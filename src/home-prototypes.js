import '@fontsource-variable/dm-sans';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/manrope';
import './home-prototypes.css';
import { cities, futureCities } from './cities.js';
import { modelCities } from './home-diorama.js';
import { createHomeScene } from './home-scene.js';
import { atlasMap } from './home-atlas.js';
import marketPhoto from './assets/cities/accra-market-welcome.webp';

const concepts = [
  { id:'night', name:'After Hours', summary:'Palm Court by night with the World Atlas in the corner.' },
  { id:'street-only', name:'Street Only', summary:'One street and one way in. Open the atlas when you need it.' },
  { id:'night-map', name:'Night Map', summary:'Look down on Accra after dark and select a place to start.' },
  { id:'map', name:'Living Map', summary:'Rotate, zoom, and choose your arrival from above.' },
  { id:'street', name:'Street Window', summary:'Switch between four live views at street level.' },
  { id:'dispatch', name:'Market Dispatch', summary:'An editorial front page with places to visit.' },
  { id:'cards', name:'City Cards', summary:'Browse a collection of destination cards.' },
  { id:'transit', name:'Next Stop', summary:'Pick your arrival from a departure board.' },
  { id:'model', name:'Model City', summary:'Turn a tabletop city with moving traffic.' },
];
const isNight = concept => ['night','street-only','night-map'].includes(concept);
const isMap = concept => concept==='map'||concept==='night-map';
const defaultStop = concept => isNight(concept)?'palm-court':'market';
const stops = cities[0].arrivals;
const places=[...cities,...futureCities];
const featured=modelCities.map(id=>places.find(city=>city.id===id));
const find = id => places.find(place=>place.id===id);
const assets = import.meta.glob('./assets/cities/home/*.webp',{eager:true,query:'?url',import:'default'});
const image = id => assets['./assets/cities/home/'+id+'.webp'];
const selected = () => find(state.city);
const stop = () => stops.find(item=>item.id===state.stop);
const state = { concept:'night',city:'tradecity',stop:'palm-court',centered:false,night:true };
const svgPaths = {
  atlas:'<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16"/>',
  grid:'<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
  arrow:'<path d="M4 12h14m-5-5 5 5-5 5"/>',
  diagonal:'<path d="M6 18 18 6M8 6h10v10"/>',
  next:'<path d="m9 5 7 7-7 7"/>',
  pin:'<path d="M19 10c0 5-7 10-7 10S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.4"/>',
  layers:'<path d="m3 8 9-5 9 5-9 5-9-5zm1 4 8 5 8-5m-16 4 8 5 8-5"/>',
  reset:'<path d="M20 11a8 8 0 1 1-3-6l2 2m0-4v4h-4"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  minus:'<path d="M5 12h14"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  train:'<rect x="6" y="3" width="12" height="15" rx="3"/><path d="M6 11h12M9 18l-2 3m8-3 2 3M9 14h.1m5.9 0h.1"/>',
};
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6">${svgPaths[name]}</svg>`;
const dot = '<i class="home-dot" aria-hidden="true"></i>';
const brand = `<div class="home-brand"><span class="home-mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span>TradeCity</div>`;
const root=document.querySelector('#app');
root.innerHTML=`<main class="home-root" id="home-root"></main><dialog class="home-dialog" aria-labelledby="home-dialog-title"></dialog>`;
const main=root.querySelector('main');
const dialog=root.querySelector('dialog');
const host=document.createElement('div');
host.className='home-stage';
host.setAttribute('role','region');
host.setAttribute('aria-label','Interactive city preview');
host.tabIndex=0;
host.innerHTML=`<div class="home-stage-back" aria-hidden="true"></div><canvas aria-hidden="true"></canvas><div class="home-pins"></div><span class="home-stage-note" role="status"></span>`;
const stageBack=host.querySelector('.home-stage-back');
const stageNote=host.querySelector('.home-stage-note');
const canvas=host.querySelector('canvas');
const pinLayer=host.querySelector('.home-pins');
const pinElements=new Map();

function readLocation(){
  const query=new URLSearchParams(location.search);
  state.concept=concepts.some(item=>item.id===query.get('home'))?query.get('home'):'night';
  state.stop=stops.find(stop=>stop.id===query.get('stop'))?.id??defaultStop(state.concept);
  state.centered=isMap(state.concept)&&query.has('stop');
  state.night=query.get('light')!=='sundown';
  const place=find(query.get('destination'));
  state.city=place&&modelCities.includes(place.id)?place.id:'tradecity';
}

function shareLocation(){
  const url=new URL(location.href);
  url.searchParams.delete('atlas');
  url.searchParams.set('home',state.concept);
  if(state.city==='tradecity')url.searchParams.delete('destination');
  else url.searchParams.set('destination',state.city);
  url.searchParams.delete('view');
  if(state.stop!==defaultStop(state.concept))url.searchParams.set('stop',state.stop);
  else url.searchParams.delete('stop');
  if(isNight(state.concept)&&!state.night)url.searchParams.set('light','sundown');
  else url.searchParams.delete('light');
  history.replaceState(null,'',url.href);
}

function visitHref(){
  const url=new URL('.',location.href);
  url.search=location.search;
  for(const key of ['atlas','view','destination','room','order','hour','stop','light']) url.searchParams.delete(key);
  url.searchParams.set('home',state.concept);
  url.searchParams.set('city','tradecity');
  url.searchParams.set('arrival',state.stop);
  return url.href;
}

const openCity = (label=`Enter ${selected().label}`,extra='') => selected().upcoming
  ? `<span class="home-upcoming ${extra}">${dot} Coming soon</span>`
  : `<a class="home-primary ${extra}" href="${visitHref()}">${label}${icon('diagonal')}</a>`;
const flag = () => selected().upcoming?modelCities.includes(state.city)?'3D city concept':'Future destination':'Playable city';
const photo = (id,fallback=marketPhoto) => {
  const source=image(id)??fallback;
  return source?`background-image:url('${source}')`:'';
};
const arrivalButton = (item,child,extra='') => `<button type="button" class="${extra}" data-stop="${item.id}" aria-pressed="${state.stop===item.id}">${child}</button>`;
const header = (mapHUD=false) => `<header class="home-header${mapHUD?' has-atlas-hud':''}">${brand}<nav aria-label="Home controls">
  ${mapHUD?'':`<button type="button" data-action="cities" aria-haspopup="dialog">${icon('atlas')} <span>World Atlas</span></button>`}
  <button type="button" class="home-concepts" data-action="concepts" aria-haspopup="dialog">${icon('grid')}<span>Concepts</span></button>
</nav>${mapHUD?`<button type="button" class="home-atlas-hud" data-action="cities" aria-haspopup="dialog">
  <span class="home-atlas-hud-title">World Atlas${icon('diagonal')}</span>
  ${atlasMap(places,state.city)}
  <span class="home-atlas-hud-location">${dot}${selected().label}<small>${selected().upcoming?'Coming soon':selected().country}</small></span>
</button>`:''}</header>`;
const sceneSlot = () => '<div class="home-stage-slot"></div>';
const status = () => `<span class="${selected().upcoming?'home-state is-upcoming':'home-state'}">${dot}${flag()}</span>`;
const controls = () => `<div class="home-camera" aria-label="Preview camera">
  <button type="button" data-action="zoom-in" aria-label="Zoom in">${icon('plus')}</button>
  <button type="button" data-action="zoom-out" aria-label="Zoom out">${icon('minus')}</button>
  <button type="button" data-action="reset" aria-label="Reset view">${icon('reset')}</button>
</div>`;
const citiesButton = () => `<button class="home-button" type="button" data-action="cities" aria-haspopup="dialog">${icon('atlas')} Browse cities</button>`;
const following = () => featured[(featured.findIndex(city=>city.id===state.city)+1)%featured.length];
const switchNext = () => `<button class="home-next" type="button" data-preview="${following().id}">${icon('next')}<span><small>Next city</small><strong>${following().label}</strong></span></button>`;
const intro = {
  market:{title:'A morning at the market.', short:'Stalls, spices and fresh produce', image:'market'},
  arcade:{title:'Meet me by the crossing.', short:'Shopfronts and street traffic', image:'arcade'},
  'palm-court':{title:'Make time for Palm Court.', short:'Food counters and familiar faces', image:'palm-court'},
  garden:{title:'Take the long way home.', short:'A quieter park-side stop', image:'garden'},
};

function livingMap(){
  const night=state.concept==='night-map';
  return `<section class="home-design home-map${night?' home-night-map':''}">${sceneSlot()}<div class="home-map-shade"></div>${header()}
    <div class="home-map-caption"><span>${icon('layers')} ${selected().upcoming?'3D city study':night?'Accra at night':'Interactive 3D map'}</span><span>Drag to rotate <span class="home-pan-tip">· Shift + drag to pan</span></span></div>
    ${controls()}
    <section class="home-map-sheet">
      ${status()}<h1>${selected().label}<span>.</span></h1>
      <p>${selected().upcoming?selected().country:cities[0].district+' · '+selected().country}</p>
      ${selected().upcoming?'':`<label class="home-map-select">${icon('pin')} <select aria-label="Arrival location">${stops.map(item=>`<option value="${item.id}" ${item.id===state.stop?'selected':''}>${item.name}</option>`).join('')}</select></label>`}
      <div class="home-map-actions">${openCity()}
        ${night&&!selected().upcoming?`<button type="button" data-action="street-view">See from street ${icon('arrow')}</button>`:''}
      </div>
    </section>
    <aside class="home-next-card">${switchNext()}<button type="button" data-action="cities">All destinations ${icon('diagonal')}</button></aside>
  </section>`;
}

function streetWindow(){
  return `<section class="home-design home-street">${sceneSlot()}<div class="home-street-shade"></div>${header()}
    <div class="home-window-main">
      <div class="home-window-type"><p>${status()} <span class="home-location">${selected().label}, ${selected().country}</span></p>
      <h1>${selected().upcoming?selected().label:stop().name}<em>.</em></h1>
      ${openCity(selected().upcoming?'':`Walk into ${stop().name}`)}${selected().upcoming?switchNext():''}
      </div>
      ${selected().upcoming?'':`<nav class="home-window-stops" aria-label="Street views">${stops.map(item=>arrivalButton(item,item.name)).join('')}</nav>`}
    </div>
  </section>`;
}

function marketDispatch(){
  return `<section class="home-design home-dispatch">${header()}
    <div class="home-dispatch-line"><span>${selected().label} / ${selected().country}</span><span>Market Dispatch</span><button data-action="cities" type="button">City index ${icon('diagonal')}</button></div>
    <article class="home-article">
      <div class="home-article-copy">${status()}
        <h1>${selected().upcoming?selected().name:intro[state.stop].title}</h1>
        <p>${selected().upcoming?'A moving study for a future TradeCity destination.':intro[state.stop].short+'. Start here and see where the street takes you.'}</p>
        ${openCity(selected().upcoming?'':`Visit ${stop().name}`)}
      </div>
      <figure class="home-article-photo">${sceneSlot()}<figcaption>${selected().upcoming?'City study':stop().name} · ${selected().label}</figcaption></figure>
    </article>
    ${selected().upcoming?'':`<nav class="home-article-index" aria-label="Other places to visit">
      ${stops.map(item=>arrivalButton(item,`<span class="home-story-thumb" style="${photo(intro[item.id].image)}"></span><span><b>${item.name}</b><small>${intro[item.id].short}</small></span>${icon('arrow')}`)).join('')}
    </nav>`}
  </section>`;
}

function cityCards(){
  return `<section class="home-design home-cards">${header()}
    <div class="home-card-heading"><h1>Choose a city.</h1>${citiesButton()}</div>
    <div class="home-city-cards" aria-label="Featured cities">
      ${featured.map(city=>`<article class="home-destination-card ${city.id===state.city?'is-selected':''}" data-card="${city.id}" style="${photo(city.upcoming?city.id:'market',city.upcoming?'':marketPhoto)}">
        ${city.id===state.city?sceneSlot():''}
        <button class="home-card-select" type="button" data-preview="${city.id}" aria-label="View ${city.label}" aria-pressed="${city.id===state.city}"><span></span></button>
        <div class="home-card-label"><span>${dot}${city.upcoming?'Coming soon':'Playable'}</span><h2>${city.label}</h2><p>${city.country}</p></div>
      </article>`).join('')}
    </div>
    <section class="home-card-bottom"><div><strong>${selected().name}</strong><span>${selected().upcoming?'Animated 3D preview':cities[0].district+' · '+stop().name}</span></div>${openCity()}</section>
  </section>`;
}

function nextStop(){
  return `<section class="home-design home-transit">${header()}
    <div class="home-station">
      <section class="home-departure">
        <div class="home-station-line">${icon('train')} <span>${selected().label} departures</span></div>
        <h1>${selected().upcoming?selected().label:'Where to?'}</h1>
        ${selected().upcoming?`<p>${selected().country} · Future destination</p>`:`<div class="home-station-route" aria-label="Arrivals">${stops.map(item=>arrivalButton(item,`<i></i><span><b>${item.name}</b><small>${item.description}</small></span>${icon('next')}`)).join('')}</div>`}
        ${openCity(selected().upcoming?'':`Arrive at ${stop().name}`)}
      </section>
      <figure class="home-station-image">${sceneSlot()}<figcaption>${icon('pin')} ${selected().upcoming?'3D preview':stop().name} <span>${selected().label}</span></figcaption></figure>
    </div>
    <footer class="home-station-footer"><span>${dot}${flag()}</span>${citiesButton()}</footer>
  </section>`;
}

function modelCity(){
  return `<section class="home-design home-model">${sceneSlot()}<div class="home-model-shade"></div>${header()}
    <div class="home-model-title">${status()}<h1>${selected().label}<i> in miniature.</i></h1><p>${selected().upcoming?selected().country:cities[0].district+' · '+selected().country}</p></div>
    <div class="home-model-tools"><span>Drag to turn the model</span>${controls()}</div>
    <footer class="home-model-dock"><nav aria-label="3D city models">${featured.map(place=>`<button type="button" data-preview="${place.id}" aria-pressed="${place.id===state.city}">${place.label}</button>`).join('')}</nav>${openCity()}</footer>
  </section>`;
}

function afterHours(){
  const minimal=state.concept==='street-only';
  const upcoming=selected().upcoming;
  const place=upcoming?selected().label:stop().name;
  return `<section class="home-design home-night${minimal?' home-street-only':''}">${sceneSlot()}<div class="home-night-shade"></div>${header(!minimal)}
    <div class="home-night-panel">
      <p>${upcoming?selected().country:'TradeCity Accra'}<i aria-hidden="true"></i>${upcoming?'City preview':state.night?'After hours':'Sundown'}</p>
      <h1>${place}</h1>
      ${openCity(upcoming?'':'Enter '+stop().name)}
      ${!upcoming&&!minimal?`<div class="home-night-toggle" aria-label="Preview lighting"><button type="button" data-action="day" aria-pressed="${!state.night}">Sundown</button><button type="button" data-action="night" aria-pressed="${state.night}">Night</button></div>`:''}
    </div>
    ${upcoming?'':minimal?`<label class="home-street-select">${icon('pin')}<select aria-label="Street view">${stops.map(item=>`<option value="${item.id}" ${item.id===state.stop?'selected':''}>${item.name}</option>`).join('')}</select></label>`:
    `<nav class="home-night-stops" aria-label="Night viewpoints">${stops.map(item=>arrivalButton(item,item.name)).join('')}</nav>`}
  </section>`;
}

const views = {map:livingMap,street:streetWindow,dispatch:marketDispatch,cards:cityCards,transit:nextStop,model:modelCity,night:afterHours,'street-only':afterHours,'night-map':livingMap};
let stage;
let pinMode='';
function sceneImage(){
  const {concept,city,stop,night}=state;
  if(city!=='tradecity')return city;
  if(isMap(concept)||concept==='model')return concept;
  return isNight(concept)&&night&&stop==='palm-court'?'night':stop;
}

function render(){
  main.innerHTML=views[state.concept]();
  main.querySelector('.home-stage-slot').append(host);
  const city=selected();
  stageBack.style.backgroundImage=`url('${image(sceneImage())??marketPhoto}')`;
  stageBack.dataset.city=city.id;
  const mode=city.upcoming?'preview':isMap(state.concept)?'map':state.concept;
  if(pinMode!==mode){
    pinLayer.replaceChildren();
    pinElements.clear();
    const points=mode==='map'?stops:[];
    for(const point of points){
      const button=document.createElement('button');
      button.type='button';
      button.className='home-map-pin';
      button.dataset.stop=point.id;
      button.innerHTML=`${icon('pin')}<span>${point.name}</span>`;
      button.setAttribute('aria-label',point.name);
      button.hidden=true;
      pinLayer.append(button);
      pinElements.set(point.id,button);
    }
    pinMode=mode;
  }
  stage?.update({
    city:state.city, mode:isMap(state.concept)?'map':state.concept==='model'?'model':'street', stop:state.stop,
    centered:state.centered, night:isNight(state.concept)&&state.night,
    sundown:isNight(state.concept)&&!state.night,
  });
  document.title=`${concepts.find(item=>item.id===state.concept).name} · TradeCity`;
}

function change(update, trigger){
  const data=trigger?.dataset;
  Object.assign(state,update);
  shareLocation();
  render();
  if(data){
    const entry=Object.entries(data)[0];
    if(entry){
      const [key,value]=entry;
      const attr=key.replace(/[A-Z]/g,match=>'-'+match.toLowerCase());
      main.querySelector(`[data-${attr}="${CSS.escape(value)}"]`)?.focus({preventScroll:true});
    }
  }
}

const conceptChoice = item => `<button type="button" data-concept="${item.id}" aria-pressed="${item.id===state.concept}">
  <span class="home-concept-art" data-treatment="${item.id}" style="${photo('concept-'+item.id)}"></span><span><b>${item.name}</b><small>${item.summary}</small></span>${icon('diagonal')}
</button>`;

function selectAtlasCity(id) {
  const city=find(id);
  const canPreview=modelCities.includes(id);
  dialog.querySelector('.home-dialog-atlas-map').innerHTML=atlasMap(places,id,true);
  dialog.querySelector('.home-atlas-details').innerHTML=`<div><h3>${city.label}</h3><p>${city.country} · ${city.upcoming?'Coming soon':'Playable city'}</p></div>
    ${canPreview?`<button type="button" data-preview="${id}">${city.upcoming?'Preview in 3D':'Show Accra'} ${icon('arrow')}</button>`:''}`;
  for(const row of dialog.querySelectorAll('[data-destination]')){
    row.setAttribute('aria-pressed',String(row.dataset.destination===id));
  }
}

function showDialog(type){
  const concept=type==='concepts';
  dialog.classList.toggle('home-atlas-dialog',!concept);
  dialog.innerHTML=`<header><div><h2 id="home-dialog-title">${concept?'Compare home screens':'World Atlas'}</h2></div><button type="button" data-action="close" aria-label="Close">${icon('close')}</button></header>
  ${concept?`<div class="home-choice-grid">${concepts.slice(0,5).map(conceptChoice).join('')}</div>
    <details class="home-earlier"><summary>Earlier concepts</summary><div class="home-choice-grid">${concepts.slice(5).map(conceptChoice).join('')}</div></details>`:
    `<div class="home-atlas-dialog-body"><div class="home-dialog-atlas-map"></div><section class="home-atlas-details" aria-live="polite"></section>
      <div class="home-city-directory" aria-label="Destinations">${places.map(place=>`<button type="button" data-destination="${place.id}"><span>${dot}<b>${place.label}</b><small>${place.country}</small></span><small>${place.upcoming?modelCities.includes(place.id)?'3D preview':'Coming soon':'Playable'}</small>${icon('arrow')}</button>`).join('')}</div></div>`}`;
  if(!concept)selectAtlasCity(state.city);
  dialog.showModal();
}

function click(event){
  const button=event.target.closest('button');
  if(!button)return;
  const { action,concept,destination,preview,stop }=button.dataset;
  if(concept){
    dialog.close();
    change({concept,city:'tradecity',stop:defaultStop(concept),centered:false,night:true});
    main.querySelector('[data-action="concepts"]').focus({preventScroll:true});
  }else if(destination){
    const fromMap=button.classList.contains('home-atlas-point');
    selectAtlasCity(destination);
    if(fromMap)dialog.querySelector(`.home-atlas-map [data-destination="${destination}"]`).focus({preventScroll:true});
  }else if(preview){
    const fromAtlas=dialog.open;
    if(fromAtlas)dialog.close();
    change({city:preview,centered:false},fromAtlas?undefined:button);
    if(fromAtlas)main.querySelector('[data-action="cities"]')?.focus({preventScroll:true});
  }else if(stop){
    change({stop,centered:true},button);
  }else if(action==='concepts'||action==='cities')showDialog(action);
  else if(action==='close')dialog.close();
  else if(action==='street-view'){
    change({concept:'night',centered:false});
    main.querySelector('.home-primary')?.focus({preventScroll:true});
  }
  else if(action==='day'||action==='night')change({night:action==='night'},button);
  else if(action==='reset'){ stage.reset(); if(state.centered)change({centered:false},button); }
  else if(action==='zoom-in'||action==='zoom-out')stage.zoom(action==='zoom-in'?1.22:1/1.22);
}
main.addEventListener('click',click);
dialog.addEventListener('click',event=>{
  if(event.target===dialog)dialog.close();
  else click(event);
});
main.addEventListener('change',event=>{
  if(event.target.matches('.home-map-select select, .home-street-select select')){
    change({stop:event.target.value,centered:true});
    main.querySelector('select')?.focus({preventScroll:true});
  }
});

const pointers=new Map();
canvas.addEventListener('pointerdown',event=>{
  if(event.button!==0)return;
  pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove',event=>{
  const pointer=pointers.get(event.pointerId);
  if(!pointer)return;
  const dx=event.clientX-pointer.x, dy=event.clientY-pointer.y;
  if(pointers.size===2){
    const other=Array.from(pointers.values()).find(point=>point!==pointer);
    const before=Math.hypot(pointer.x-other.x,pointer.y-other.y);
    const after=Math.hypot(event.clientX-other.x,event.clientY-other.y);
    if(before>10&&after>10)stage.zoom(after/before);
    stage.pan(dx*.5,dy*.5);
  }else if(event.shiftKey)stage.pan(dx,dy);
  else stage.rotate(dx,dy);
  pointer.x=event.clientX;pointer.y=event.clientY;
});
canvas.addEventListener('lostpointercapture',event=>pointers.delete(event.pointerId));
canvas.addEventListener('wheel',event=>{
  if(!isMap(state.concept)&&state.concept!=='model')return;
  stage.zoom(Math.exp(-Math.max(-145,Math.min(145,event.deltaY))*.0014));
  event.preventDefault();
},{passive:false});
host.addEventListener('keydown',event=>{
  if(event.target!==host)return;
  const arrows={ArrowLeft:[-16,0],ArrowRight:[16,0],ArrowUp:[0,-13],ArrowDown:[0,13]};
  if(arrows[event.key])stage.rotate(...arrows[event.key]);
  else if(event.key==='+'||event.key==='=')stage.zoom(1.2);
  else if(event.key==='-')stage.zoom(1/1.2);
  else if(event.key==='Home')stage.reset();
  else return;
  event.preventDefault();
});

readLocation();
render();
stage=createHomeScene(canvas,pins=>{
  const rightEdge=host.clientWidth-118;
  for(const {id,x,y,visible} of pins){
    const button=pinElements.get(id);
    if(!button)continue;
    const active=id===state.stop;
    button.hidden=!visible;
    button.setAttribute('aria-pressed',String(active));
    button.classList.toggle('home-pin-left',x>rightEdge);
    button.style.transform=`translate(${x}px,${y}px)`;
  }
},status=>{
  host.classList.toggle('is-live',status==='ready');
  stageNote.textContent=status==='loading'?'Loading city preview…':status==='fallback'?'Still preview': '';
});
render();
window.addEventListener('popstate',()=>{readLocation();render();});
if(new URLSearchParams(location.search).get('home')==='gallery')showDialog('concepts');
