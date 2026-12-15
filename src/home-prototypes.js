import { roomCodeForm, roomCodeLink } from './room-code.js';
import { tradeCityMark } from './tradecity-mark.js';
import { mountWorldMarquee, showGlobalServer, showWorldVote } from './world-votes.js';
import { api, h } from './business/kit.js';
import { connectSoundSliders, soundSliders } from './sound-levels.js';
import '@fontsource-variable/manrope';
import './home-prototypes.css';
import './tradecity-home.css';
import './ui-system.css';
import './home-system.css';
import { themeLabel } from './ui-theme.js';
import { modelCities, streetPreviewNames } from './home-preview-cities.js';
import { createHomeSoundtrack, homeAudioPreference, saveHomeAudioPreference } from './home-soundtrack.js';
import { mountHomePlayer } from './home-player.js';
import { showShopPicker } from './home-shop-picker.js';
import { openFriends } from './friends.js';
import { privateCityFee, showCityHosting } from './city-hosting.js';
import { cities, futureCities } from './cities.js';
import {gameShelf} from './game-shelf.js';
import {gameGroups} from './game-directory.js';
import { atlasMap } from './home-atlas.js';
import voiceDemo from './assets/cities/home/nearby-voice-demo.mp4';
import voiceDemoCaptions from './assets/cities/home/nearby-voice-demo.vtt?url&no-inline';
import marketPhoto from './assets/cities/accra-market-welcome.webp';
import kartPhoto from '../games/go-kart-racing/play.jpg';

import { characterPortrait } from './character-portraits.js';
import { savedPlayerProfile } from './player-profile.js';
import './home-lobby.css';
import {discoverTiles,runDiscover,loadEdition} from './home-discover.js';
import { defaultBackdrop, mountLobbyBackdrop, requestedBackdrop, stopLobbyBackdrop } from './home-backdrops.js';

const concepts = [
  { id:'lobby', name:'Game Lobby', summary:'Pick a spot and drop in. Your character waits at the mall crossing.' },
  { id:'night', name:'After Hours', summary:'Palm Court by night with a world map in the corner.' },
  { id:'street-only', name:'Street Only', summary:'One street and one way in. Open the map when you need it.' },
  { id:'night-map', name:'Night Map', summary:'Look down on Accra after dark and select a place to start.' },
  { id:'map', name:'Living Map', summary:'Rotate, zoom, and choose your arrival from above.' },
  { id:'street', name:'Street Window', summary:'Switch between four live views at street level.' },
  { id:'dispatch', name:'Market Dispatch', summary:'An editorial front page with places to visit.' },
  { id:'cards', name:'City Cards', summary:'Pick a destination beside a single large preview.' },
  { id:'transit', name:'Next Stop', summary:'Pick your arrival from a departure board.' },
  { id:'model', name:'Model City', summary:'Turn a tabletop city with moving traffic.' },
];
const isNight = concept => ['night','street-only','night-map'].includes(concept);
const isMap = concept => concept==='map'||concept==='night-map';
const defaultStop = concept => ({
  lobby:'arcade', night:'arcade', 'street-only':'arcade', 'night-map':'arcade', cards:'garden', transit:'arcade',
})[concept] ?? 'market';
const stops = cities[0].arrivals;
const requestedConcept = new URLSearchParams(location.search).get('home');
const liveHome = !location.pathname.endsWith('/home-preview.html') && (!requestedConcept||requestedConcept==='lobby'||requestedConcept==='night');
const continents = {
  Africa: ['tradecity','lagos','nairobi','johannesburg'],
  Europe: ['london','paris'],
  'North America': ['new-york','los-angeles','toronto','mexico-city'],
  Asia: ['dubai','mumbai','singapore','hong-kong','tokyo'],
  'South America': ['sao-paulo','buenos-aires'],
  Oceania: ['sydney'],
};
const continentOf = id => Object.keys(continents).find(name=>continents[name].includes(id));
const isFeatured = id => modelCities.includes(id);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let previewAudio=homeAudioPreference('dialogue'), activeCue=null, audioGesture=false, subtitle;
const soundtrack=liveHome?createHomeSoundtrack(renderAudioSettings):null;
let previewVoice, previewVoiceLoading;
const lobbyQuery=new URLSearchParams(location.search);
let lobbyMotion=lobbyQuery.get('live-preview')==='1';

const places=[...cities,...futureCities];
const featured=modelCities.map(id=>places.find(city=>city.id===id));
const find = id => places.find(place=>place.id===id);
const assets = import.meta.glob('./assets/cities/home/*.webp',{eager:true,query:'?url',import:'default'});
const image = id => assets['./assets/cities/home/'+id+'.webp'];
const selected = () => find(state.city);
const stop = () => stops.find(item=>item.id===state.stop);
const state = { concept:'lobby',city:'tradecity',region:'All',stop:'arcade',centered:false,night:true,paused:reducedMotion.matches };
const svgPaths = {
  atlas:'<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16"/>',
  grid:'<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
  region:'<circle cx="12" cy="12" r="9"/><path d="M3.5 12h17M12 3a15 15 0 0 1 0 18m0-18a15 15 0 0 0 0 18"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  skip:'<path d="m6 5 10 7-10 7zM18 5v14"/>',
  check:'<path d="m5 12 4 4 10-10"/>',
  mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 11a6 6 0 0 0 12 0m-6 6v4"/>',
  audio:'<path d="M4 9h4l5-4v14l-5-4H4zM17 8a5 5 0 0 1 0 8m2-11a9 9 0 0 1 0 14"/>',
  mute:'<path d="M4 9h4l5-4v14l-5-4H4zm13 1 4 4m0-4-4 4"/>',
  arrow:'<path d="M4 12h14m-5-5 5 5-5 5"/>',
  diagonal:'<path d="M6 18 18 6M8 6h10v10"/>',
  pause:'<path d="M9 5v14m6-14v14"/>',
  play:'<path d="m9 5 11 7-11 7z"/>',
  previous:'<path d="m15 5-7 7 7 7"/>',
  next:'<path d="m9 5 7 7-7 7"/>',
  pin:'<path d="M19 10c0 5-7 10-7 10S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.4"/>',
  layers:'<path d="m3 8 9-5 9 5-9 5-9-5zm1 4 8 5 8-5m-16 4 8 5 8-5"/>',
  reset:'<path d="M20 11a8 8 0 1 1-3-6l2 2m0-4v4h-4"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  minus:'<path d="M5 12h14"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  sunrise:'<path d="M3 18h18m-15-4a6 6 0 0 1 12 0M12 3v3M5 6l2 2m12-2-2 2"/>',
  moon:'<path d="M20 15A8.7 8.7 0 0 1 9 4a8.7 8.7 0 1 0 11 11Z"/>',
};
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6">${svgPaths[name]}</svg>`;
const dot = '<i class="home-dot" aria-hidden="true"></i>';
const brand = `<div class="home-brand"><img class="home-mark" src="${tradeCityMark}" width="34" height="34" alt="">TradeCity</div>`;
const root=document.querySelector('#app');
root.innerHTML=`<main class="home-root" id="home-root"></main><dialog class="home-dialog" aria-labelledby="home-dialog-title"></dialog><dialog id="home-player-dialog"></dialog><dialog id="friends-dialog" class="friends-dialog"></dialog>`;
const main=root.querySelector('main');
connectSoundSliders(main);
const dialog=root.querySelector('.home-dialog');
const playerDialog=root.querySelector('#home-player-dialog');
const friendsDialog=root.querySelector('#friends-dialog');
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
  state.concept=concepts.some(item=>item.id===query.get('home'))?query.get('home'):'lobby';
  state.stop=stops.find(stop=>stop.id===query.get('stop'))?.id??defaultStop(state.concept);
  state.centered=isMap(state.concept)&&query.has('stop');
  state.night=query.get('light')!=='sundown';
  const place=find(query.get('destination'));
  state.city=place&&(liveHome||isFeatured(place.id))?place.id:'tradecity';
  const region=query.get('region');
  state.region=liveHome&&Object.hasOwn(continents,region)&&continents[region].includes(state.city)
    ? region : isFeatured(state.city) ? 'All' : continentOf(state.city);
}

function shareLocation(){
  const url=new URL(location.href);
  url.searchParams.delete('atlas');
  if(liveHome&&state.concept==='lobby')url.searchParams.delete('home');
  else url.searchParams.set('home',state.concept);
  if(state.city==='tradecity')url.searchParams.delete('destination');
  else url.searchParams.set('destination',state.city);
  url.searchParams.delete('view');
  if(liveHome&&state.region!=='All')url.searchParams.set('region',state.region);
  else url.searchParams.delete('region');
  if(state.stop!==defaultStop(state.concept))url.searchParams.set('stop',state.stop);
  else url.searchParams.delete('stop');
  if(isNight(state.concept)&&!state.night)url.searchParams.set('light','sundown');
  else url.searchParams.delete('light');
  history.replaceState(null,'',url.href);
}

function visitHref(withVoice=false){
  const url=new URL('.',location.href);
  url.search=location.search;
  for(const key of ['atlas','view','destination','room','order','hour','stop','light','region','voice']) url.searchParams.delete(key);
  if(liveHome){
    url.searchParams.delete('home');
    url.searchParams.set('enter','1');
    if(!url.searchParams.has('online'))url.searchParams.set('online','1');
    if(withVoice)url.searchParams.set('voice','1');
  }else url.searchParams.set('home',state.concept);
  url.searchParams.set('city','tradecity');
  url.searchParams.set('arrival',state.stop);
  return url.href;
}

const currencyNames=new Intl.DisplayNames('en',{type:'currency'});
const clocks=new Map();
function cityInfo(city){
  return `<p class="home-city-country">${city.country}</p>
    <div class="home-city-facts"><span><time class="home-city-time"></time> local</span><span class="home-city-currency"><b>${city.currency}</b><span>${currencyNames.of(city.currency)}</span></span></div>`;
}
function updateHomeClock(){
  const clock=main.querySelector('.home-city-time');
  if(!clock||document.hidden)return;
  const city=selected();
  if(!clocks.has(city.timeZone))clocks.set(city.timeZone,new Intl.DateTimeFormat('en',{timeZone:city.timeZone,hour:'numeric',minute:'2-digit'}));
  const date=new Date();
  clock.textContent=clocks.get(city.timeZone).format(date);
  clock.dateTime=date.toISOString();
}
if(liveHome){
  setInterval(updateHomeClock,15000);
  document.addEventListener('visibilitychange',updateHomeClock);
}

const openCity = (label=`Enter ${selected().label}`,description=label,compact=false) => selected().upcoming
  ? `<span class="home-upcoming">${dot} Coming soon</span>`
  : `<a class="home-primary" href="${visitHref()}"${description===label?'':` aria-label="${description}"`}>${compact?`<span class="home-play-desktop">${label}</span><span class="home-play-mobile">Play</span>`:label}${icon('diagonal')}</a>`;
const flag = () => selected().upcoming?modelCities.includes(state.city)?'3D city concept':'Future destination':'Playable city';
const photo = (id,fallback=marketPhoto) => {
  const source=image(id)??fallback;
  return source?`background-image:url('${source}')`:'';
};
const arrivalButton = (item,child,extra='') => `<button type="button" class="${extra}" data-stop="${item.id}" aria-pressed="${state.stop===item.id}">${child}</button>`;
const audioSettings = () => `<details class="home-popover home-audio-settings">
  <summary aria-label="Sound settings" title="Sound settings">${icon('mute')}</summary>
  <div class="home-popover-panel">
    <div class="home-volume-controls">${soundSliders()}</div>
    <button type="button" data-action="home-music" aria-pressed="false"><span>Music</span><span class="home-switch" aria-hidden="true"></span></button>
    ${streetPreviewNames[state.city]&&state.concept!=='lobby'?`<button type="button" data-action="preview-audio" aria-pressed="true"><span>Preview dialogue</span><span class="home-switch" aria-hidden="true"></span></button>`:''}
    <p class="home-audio-state" hidden>Tap or press a key to start sound.</p>
    <a class="home-track-credit" hidden target="_blank" rel="noopener"></a>
    ${state.city==='tradecity'&&state.concept!=='lobby'?'<div class="home-mobile-light"><span>Lighting</span><button type="button" data-action="day" aria-pressed="'+!state.night+'">Sundown</button><button type="button" data-action="night" aria-pressed="'+state.night+'">Night</button></div>':''}
    <button type="button" class="home-theme-switch" data-theme-cycle aria-label="Appearance: ${themeLabel()}"><span>Appearance</span><b>${themeLabel()}</b></button>
    <a class="home-audio-credits" href="./credits.txt" target="_blank" rel="noopener">Music credits</a>
  </div>
</details>`;
const header = (mapHUD=false) => `<header class="home-header${mapHUD?' has-atlas-hud':''}">${liveHome?`<div class="home-brand-row">${brand}${audioSettings()}</div>`:brand}${liveHome?'<div class="home-profile"></div>':`<nav aria-label="Home controls">
  ${mapHUD?'':`<button type="button" data-action="map" aria-haspopup="dialog">${icon('atlas')} <span>Map</span></button>`}
  <button type="button" class="home-concepts" data-action="concepts" aria-haspopup="dialog">${icon('grid')}<span>Concepts</span></button>
</nav>`}${mapHUD?`<button type="button" class="home-atlas-hud" data-action="map" aria-label="Map" title="Map" aria-haspopup="dialog">
  ${atlasMap(places,"tradecity",{locator:true})}
  <span class="home-atlas-hud-title">Accra map${icon('diagonal')}</span><span class="home-mobile-map-icon">${icon('atlas')}</span>
</button>`:''}</header>`;
const sceneSlot = () => '<div class="home-stage-slot"></div>';
const status = () => `<span class="${selected().upcoming?'home-state is-upcoming':'home-state'}">${dot}${flag()}</span>`;
const controls = () => `<div class="home-camera" aria-label="Preview camera">
  <button type="button" data-action="zoom-in" aria-label="Zoom in">${icon('plus')}</button>
  <button type="button" data-action="zoom-out" aria-label="Zoom out">${icon('minus')}</button>
  <button type="button" data-action="reset" aria-label="Reset view">${icon('reset')}</button>
</div>`;
const following = () => featured[(featured.findIndex(city=>city.id===state.city)+1)%featured.length];
const switchNext = () => `<button class="home-next" type="button" data-preview="${following().id}">${icon('next')}<span><small>Next city</small><strong>${following().label}</strong></span></button>`;
const intro = {
  market:'Produce stalls and textile traders',
  arcade:'The arcade shops and Junction Road',
  'palm-court':'Food counters, a barber, and repairs',
  garden:'A covered market beside Palm Gardens',
  'east-junction':'Side streets and shaded seating at Agoo Square',
  'lantern-row':'Evening shops and a footpath to Palm Gardens',
};
function adjacentStop(step){
  const index=stops.findIndex(item=>item.id===state.stop);
  return stops[(index+step+stops.length)%stops.length];
}

function livingMap(){
  const night=state.concept==='night-map';
  const city=selected(), place=stop();
  return `<section class="home-design home-map${night?' home-night-map':''}">${sceneSlot()}<div class="home-map-shade"></div>${header()}
    <div class="home-map-caption"><span>${icon('layers')} ${city.upcoming?'3D city preview':night?'Accra after dark':'Mango Junction'}</span><span>Drag to rotate <span class="home-pan-tip">· Shift + drag to pan</span></span></div>
    ${controls()}
    <section class="home-map-sheet">
      <div class="home-map-place"><span>${city.upcoming?city.country:night?'After dark':'Mango Junction'}</span><h1>${city.label}</h1></div>
      ${city.upcoming?'':`<label class="home-map-select">${icon('pin')}<select aria-label="Arrival location">${stops.map(item=>`<option value="${item.id}" ${item.id===state.stop?'selected':''}>${item.name}</option>`).join('')}</select></label>`}
      <div class="home-map-actions">${openCity('Enter','Enter '+place.name)}
        ${night&&!city.upcoming?`<button type="button" data-action="street-view">See from street ${icon('arrow')}</button>`:''}
      </div>
    </section>
    <aside class="home-next-card">${switchNext()}</aside>
  </section>`;
}

function streetWindow(){
  const city=selected();
  return `<section class="home-design home-street">${sceneSlot()}<div class="home-street-shade"></div>${header()}
    <div class="home-window-main">
      <div class="home-window-type"><p>${city.upcoming?city.country:'Mango Junction, Accra'}</p>
      <h1>${city.upcoming?city.label:stop().name}</h1>
      ${openCity(city.upcoming?'':'Walk into '+stop().name)}
      </div>
      ${city.upcoming?switchNext():`<nav class="home-window-stops" aria-label="Street views">
        <button type="button" data-step="-1" aria-label="View ${adjacentStop(-1).name}">${icon('previous')}</button>
        <label><span>Street view</span><select aria-label="Street view">${stops.map(item=>`<option value="${item.id}" ${item.id===state.stop?'selected':''}>${item.name}</option>`).join('')}</select></label>
        <button type="button" data-step="1" aria-label="View ${adjacentStop(1).name}">${icon('next')}</button>
      </nav>`}
    </div>
  </section>`;
}

function marketDispatch(){
  const city=selected();
  return `<section class="home-design home-dispatch">${header()}
    <div class="home-dispatch-line"><b>Market Dispatch</b><span>${city.label}, ${city.country}</span></div>
    <article class="home-article">
      <figure class="home-article-photo">${sceneSlot()}<figcaption>${city.upcoming?'3D city preview':stop().name}</figcaption></figure>
      <div class="home-article-copy">
        <h1>${city.upcoming?city.label:stop().name}</h1>
        ${city.upcoming?'':`<p>${intro[state.stop]}</p>`}
        ${openCity(city.upcoming?'':'Visit '+stop().name)}
      </div>
    </article>
    ${city.upcoming?'':`<nav class="home-article-index" aria-label="Other places to visit">
      ${stops.map(item=>arrivalButton(item,`<span class="home-story-thumb" style="${photo(item.id)}"></span><span><b>${item.name}</b><small>${intro[item.id]}</small></span>${icon('next')}`)).join('')}
    </nav>`}
  </section>`;
}

function cityCards(){
  const city=selected();
  return `<section class="home-design home-cards">${header()}
    <div class="home-city-collection">
      <nav class="home-city-list" aria-label="Featured cities">
        <h2>Destinations</h2>
        ${featured.map(place=>`<button type="button" data-preview="${place.id}" aria-pressed="${place.id===state.city}">
          <span class="home-city-swatch" style="${photo(place.upcoming?place.id:'market')}"></span><span><strong>${place.label}</strong><small>${place.country}</small></span>
          ${icon('next')}
        </button>`).join('')}
      </nav>
      <figure class="home-destination-feature">${sceneSlot()}<figcaption><div><h1>${city.label}</h1><p>${city.upcoming?'3D preview':cities[0].district}</p></div>${openCity()}</figcaption></figure>
    </div>
  </section>`;
}

function nextStop(){
  const city=selected();
  return `<section class="home-design home-transit">${header()}
    <div class="home-station">
      <section class="home-departure">
        <h1>${city.upcoming?city.label:'Mango Junction'}</h1>
        ${city.upcoming?`<p>${city.country}</p>`:`<p>Choose your arrival</p><div class="home-station-route" aria-label="Arrivals">
          ${stops.map(item=>arrivalButton(item,`<i aria-hidden="true"></i><span><b>${item.name}</b><small>${item.description}</small></span>${icon('next')}`)).join('')}
        </div>`}
        ${openCity(city.upcoming?'':'Arrive at '+stop().name)}
      </section>
      <figure class="home-station-image">${sceneSlot()}<figcaption>${icon('pin')}${city.upcoming?'3D preview':stop().name}</figcaption></figure>
    </div>
  </section>`;
}

function modelCity(){
  const city=selected();
  return `<section class="home-design home-model">${sceneSlot()}<div class="home-model-shade"></div>${header()}
    <div class="home-model-title"><h1>${city.label}</h1><p>${city.upcoming?city.country+' · Coming soon':cities[0].district+', '+city.country}</p></div>
    <div class="home-model-tools"><span>Drag to turn</span>${controls()}</div>
    <footer class="home-model-dock"><nav aria-label="3D city models">${featured.map(place=>`<button type="button" data-preview="${place.id}" aria-pressed="${place.id===state.city}">${place.label}</button>`).join('')}</nav>${city.upcoming?'':openCity()}</footer>
  </section>`;
}

const regionalIds = () => state.region==='All'?modelCities:continents[state.region];
function chooseCity(id, trigger) {
  const region=regionalIds().includes(id)?state.region:isFeatured(id)?'All':continentOf(id);
  change({city:id,region,centered:false},trigger);
}
function citySelector() {
  const ids=regionalIds();
  const offset=Math.max(0, ids.indexOf(state.city)-3);
  const disabled=ids.length<=1?' disabled':'';
  return `<section class="home-city-slider" aria-label="Explore cities">
    <div class="home-slider-controls">
      <details class="home-popover home-continent-picker">
        <summary aria-label="Continent: ${state.region==='All'?'Featured cities':state.region}">${icon('region')}<span class="home-region-label">${state.region==='All'?'Featured cities':state.region}</span><span class="home-region-short">Cities</span>${icon('down')}</summary>
        <div class="home-popover-panel" aria-label="Choose a continent">
          ${['All',...Object.keys(continents)].map(region=>`<button type="button" data-region="${region}"${state.region===region?' aria-current="true"':''}>
            <span>${region==='All'?'Featured cities':region}</span>${state.region===region?icon('check'):''}</button>`).join('')}
        </div>
      </details>
      <div>
        <button type="button" class="home-join-room" data-action="join-room" aria-haspopup="dialog">Join room</button>
        <button type="button" data-action="city-previous" aria-label="Previous city"${disabled}>${icon('previous')}</button>
        <button type="button" data-action="city-next" aria-label="Next city"${disabled}>${icon('next')}</button>
      </div>
    </div>
    <nav class="home-night-stops" aria-label="City previews">${ids.slice(offset,offset+4).map(id=>{
      const city=find(id);
      const art=id==='tradecity'?'night':image('preview-'+id)?'preview-'+id:id;
      return `<button type="button" data-preview="${id}" aria-pressed="${id===state.city}"><span class="home-night-thumb" style="${isFeatured(id)?photo(art):''}">${isFeatured(id)?'':icon('pin')}</span><b>${city.label}</b></button>`;
    }).join('')}</nav>
  </section>`;
}

function afterHours(){
  const city=selected();
  const neighborhood=liveHome&&streetPreviewNames[city.id];
  return `<section class="home-design home-night-original${liveHome?' home-live':''}">${sceneSlot()}${liveHome&&!isFeatured(city.id)?`<div class="home-preview-map" aria-hidden="true">${atlasMap(places,city.id,{locator:true})}</div>`:''}<div class="home-night-shade"></div>${header(true)}
    <div class="home-night-panel"><div>${liveHome&&city.upcoming?openCity():status()}</div>
      <h1>${city.label}${liveHome?'':`<br><i>${city.upcoming?'next.':state.night?'after dark.':'at sundown.'}</i>`}</h1>
      ${liveHome?cityInfo(city):''}
      <div class="home-area-caption"${liveHome&&city.upcoming&&!neighborhood?' hidden':''}><p><span class="home-current-area">${liveHome?(neighborhood||stop().name):city.upcoming?city.country:stop().name+' · '+city.country}</span></p>
      ${liveHome&&(!city.upcoming||neighborhood)?`<button class="home-cycle" type="button" data-action="cycle" aria-label="${state.paused?'Play':'Pause'} ${neighborhood?'city preview':'neighborhood rotation'}">${icon(state.paused?'play':'pause')}</button>`:''}
      ${neighborhood?`<button class="home-cycle" type="button" data-action="preview-next" aria-label="Next preview scene" title="Next preview scene">${icon('skip')}</button>`:''}</div>
      ${city.upcoming?'':`<div class="home-night-toggle" aria-label="Preview lighting"><button type="button" data-action="day" aria-pressed="${!state.night}">${icon('sunrise')} Sundown</button><button type="button" data-action="night" aria-pressed="${state.night}">${icon('moon')} Night</button></div>`}
      ${liveHome&&city.upcoming?'':openCity(undefined,undefined,liveHome)}
    </div>
    ${neighborhood?'<aside class="home-preview-subtitle" aria-label="Preview dialogue" role="status" hidden><b></b><span class="home-subtitle-line"></span></aside><button type="button" class="home-voice-demo-link" data-action="voice-demo" hidden>Watch room demo</button>':''}
    ${liveHome?citySelector():city.upcoming?'':`<nav class="home-night-stops" aria-label="Night viewpoints">${stops.map(item=>arrivalButton(item,`<span class="home-night-thumb" style="${photo(item.id)}"></span><b>${item.name}</b>`)).join('')}</nav>`}
  </section>`;
}

function streetOnly(){
  const upcoming=selected().upcoming;
  const place=upcoming?selected().label:stop().name;
  return `<section class="home-design home-night home-street-only">${sceneSlot()}<div class="home-night-shade"></div>${header()}
    <div class="home-night-panel">
      <p>${upcoming?selected().country:'TradeCity Accra'}<i aria-hidden="true"></i>${upcoming?'City preview':state.night?'After hours':'Sundown'}</p>
      <h1>${place}</h1>
      ${openCity(upcoming?'':'Enter '+stop().name)}
    </div>
    ${upcoming?'':`<label class="home-street-select">${icon('pin')}<select aria-label="Street view">${stops.map(item=>`<option value="${item.id}" ${item.id===state.stop?'selected':''}>${item.name}</option>`).join('')}</select></label>`}
  </section>`;
}

// The homepage: pick a spot and drop in. The big tile is your own character at the main spawn, on the
// kerb outside Waakye Wura, about to cross into Mango Junction Mall.
const lobbyIcons = {
  private:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2"/>',
  board:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
  chess:'<path d="M5 20h14M7 20v-4c0-3 3-4 5-6H9l-2 2-3-2 5-6V2l4 2c4 0 7 3 7 8v4h-3v4"/>',
  oware:'<rect x="2" y="6" width="20" height="12" rx="5"/><path d="M6 10h.01M12 10h.01M18 10h.01M6 14h.01M12 14h.01M18 14h.01" stroke-width="3"/>',
  ludo:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 8h.01M12 12h.01M16 16h.01" stroke-width="3"/>',
  dame:'<ellipse cx="12" cy="8" rx="7" ry="3"/><path d="M5 8v8c0 1.7 3.1 3 7 3s7-1.3 7-3V8M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/>',
  bag:'<path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  paw:'<circle cx="7" cy="9" r="1.8"/><circle cx="12" cy="7" r="1.8"/><circle cx="17" cy="9" r="1.8"/><path d="M8 17c0-3 2-5 4-5s4 2 4 5c0 2-2 2-4 2s-4 0-4-2Z"/>',
  friends:'<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M15 14.5c3 0 6 2 6 5.5"/>',
  globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
};
const lobbyIcon = name => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${lobbyIcons[name]}</svg>`;
function spawnHref(arrival){
  const url=new URL(visitHref());
  url.searchParams.set('arrival',arrival);
  return url.href;
}
function playHref(){
  const url=new URL(spawnHref('games-terrace'));
  return url.href;
}
const heroPhotoChoices=[
  {id:'mall-crossing',label:'Mall crossing',arrival:'arcade',title:'Cross into the mall',tag:'Mango Junction Mall',tone:'magenta'},
  {id:'mall-twilight',label:'Mall at dusk',arrival:'arcade',title:'Cross into the mall',tag:'Mango Junction Mall',tone:'magenta'},
  {id:'mall-atrium',label:'Inside the mall',arrival:'arcade',title:'Explore the mall',tag:'Mango Junction Mall',tone:'magenta'},
  {id:'junction-road',label:'Junction Road',arrival:'arcade',title:'Walk Junction Road',tag:'Junction Road',tone:'orange'},
  {id:'market-lane',label:'Market approach',arrival:'market',title:'Haggle at the stalls',tag:'Market Lane',tone:'orange'},
  {id:'games-terrace',label:'Games Terrace',arrival:'games-terrace',title:'Pull up a chair and play',tag:'Games Terrace',tone:'sun'},
];
const lobbyHero={...heroPhotoChoices[3],place:'Junction Road',tag:dot+'Junction Road',photo:image('hero-junction-road')};
const heroPreview=lobbyQuery.get('hero-preview')==='1'||lobbyQuery.get('lobby-preview')==='1';
let selectedHero=heroPhotoChoices.find(photo=>photo.id===lobbyQuery.get('hero'))??heroPhotoChoices[3];
const activeHero=()=>heroPreview&&!lobbyMotion
  ?{...selectedHero,place:selectedHero.label,photo:image('hero-'+selectedHero.id),tag:dot+selectedHero.tag}
  :lobbyHero;

function heroPhotoPicker(){
  if(!heroPreview)return '';
  return `<section class="home-hero-picker" aria-label="Hero photo preview">
    <div class="home-hero-picker-head"><h2>Hero photos</h2><a href="/">Exit preview</a></div>
    <div class="home-hero-photo-options">
      ${heroPhotoChoices.map(photo=>`<button type="button" data-hero-photo="${photo.id}" aria-pressed="${selectedHero===photo}">
        <img src="${image('hero-'+photo.id)}" alt="" loading="lazy" decoding="async" width="1600" height="986">
        <span>${photo.label}</span>
      </button>`).join('')}
    </div>
  </section>`;
}
const lobbySpots = [
  { action:'host-city', icon:'private', tag:'Invite only', title:'Host a private city', detail:`${privateCityFee} · Up to 24 players`, photo:image('hero-mall-twilight'), tone:'mint' },
  { action:'pick-game', icon:'board', tag:'All games', title:'Go-karts, bowling & more', photo:kartPhoto, tone:'sun' },
  { arrival:'market', icon:'bag', tag:'Market', title:'Haggle at the stalls', place:'Market Lane', photo:image('market'), tone:'orange' },
];
const lobbyTile = ({ arrival, action, icon:symbol, tag, title, detail, place, photo:art, tone }) => {
  const host=action==='host-city';
  const prompt=host?'Compare plans':action?'Choose a game':`<span>Spawn at </span>${place}`;
  const tileStyle = `class="home-lobby-tile" data-tone="${tone}" style="--art:url('${art}')"`;
  const content = `
    <span class="home-lobby-copy"><span class="home-lobby-tag">${lobbyIcon(symbol)}${tag}</span><strong>${title}</strong>${detail?`<small>${detail}</small>`:''}</span>
    <span class="home-lobby-go">${prompt}${icon('arrow')}</span>`;
  return action
    ? `<button type="button" ${tileStyle} data-action="${action}" aria-haspopup="dialog" aria-controls="${host?'friends-dialog':'home-player-dialog'}">${content}</button>`
    : `<a ${tileStyle} href="${spawnHref(arrival)}" aria-label="${title}. Spawn at ${place}">${content}</a>`;
};

function showGamePicker() {

  function row({name,arrival,guide,venue}){
    const url=new URL(spawnHref(arrival));
    url.searchParams.set('play','1');
    return h('li',h('a.game-start',{href:url.href,'aria-label':'Play '+name},

      h('span',h('strong',name),venue?h('small',venue):null),
      h('span.home-game-arrow',{'aria-hidden':'true',innerHTML:icon('arrow')})),
      h('a.game-help',{href:guide,'aria-label':name+' rules'},'Rules'));
  }
  const count=gameGroups.reduce((sum,g)=>sum+g.games.length,0);
  playerDialog.className='home-player-sheet home-game-picker';
  playerDialog.setAttribute('aria-labelledby','home-game-title');
  playerDialog.replaceChildren(
    h('header',h('h2',{id:'home-game-title'},'Choose a game'),
      h('button',{type:'button',onclick:()=>playerDialog.close()},'Close')),
    h('div.home-games-body',gameGroups.map(({title,games})=>
      h('section',h('h3',title),h('ul',games.map(row))))),
    h('a.home-games-all',{href:'/games/'},'All '+count+' games and rules',h('span',{innerHTML:icon('arrow')})));
  gameShelf(playerDialog.querySelector('.home-games-body'));
  playerDialog.showModal();
}
function lobbyFooter(discover=false){
  return `<footer class="home-lobby-districts">
    <button type="button" class="home-global-button" data-action="global-server" aria-haspopup="dialog">${lobbyIcon('globe')}Global</button>
    <div class="home-world-marquee">
      <button type="button" class="home-world-link" data-action="world-vote" aria-haspopup="dialog" aria-describedby="world-marquee-summary">New Worlds</button>
      <span class="world-marquee-viewport" aria-hidden="true"><span class="world-marquee-track"></span></span>
      <button type="button" class="world-marquee-toggle" aria-label="Pause country marquee"></button>
      <span id="world-marquee-summary" class="world-marquee-summary"></span>
    </div>
    ${discover?'<button type="button" class="home-lobby-pricing" data-action="host-city" aria-haspopup="dialog">Pricing &amp; upgrades</button>':'<a class="home-games-link" href="/games/">All games</a>'}
    <button type="button" class="home-lobby-secondary home-friends-button" data-action="friends" aria-haspopup="dialog">${lobbyIcon('friends')}Friends</button>
  </footer>`;
}
let stopDiscover,edition;
const tileOptions={image,spawnHref,arrow:icon('arrow'),price:privateCityFee};
function applyEdition(layout){
  edition=layout;
  const root=main.querySelector('.is-discover'),previous=root?.querySelector('.discover');
  if(!previous||previous.matches(':focus-within'))return;
  stopDiscover?.();
  previous.outerHTML=discoverTiles(tileOptions,layout);
  mountLobbyBackdrop(root,requestedBackdrop()??layout.background);
  stopDiscover=runDiscover(root.querySelector('.discover'));
}
function shopLobby(){
  if(!edition)loadEdition().then(applyEdition);
  return `<section class="home-design home-live home-lobby is-discover" data-backdrop="${defaultBackdrop}">
    <header class="home-lobby-top"><div class="home-brand-row">${brand}${audioSettings()}</div><div class="home-profile"></div></header>
    <div class="home-lobby-head">
      <div class="lobby-intro"><h1>Shop, host <span>and play.</span></h1><p><a href="/virtual-shopping/">Virtual shopping</a> · <a href="/businesses/">Real businesses</a> · <a href="/games/">Games</a></p></div>
      <div class="home-lobby-actions">
        <a class="home-primary" href="${playHref()}">Play now${icon('arrow')}</a>
        <button type="button" class="home-lobby-secondary" data-action="visit-shop" aria-haspopup="dialog">Visit shop</button>
        <button type="button" class="home-lobby-secondary" data-action="join-room" aria-haspopup="dialog">Join a friend</button>
      </div>
    </div>
    ${edition?discoverTiles(tileOptions,edition):'<div class="discover" aria-busy="true" aria-label="Loading features"></div>'}
    ${lobbyFooter(true)}
  </section>`;
}
function gameLobby(){
  if(liveHome&&!heroPreview&&!lobbyMotion)return shopLobby();
  const hero=activeHero();
  const pets=[12,14,18,19];
  return `<section class="home-design home-live home-lobby" data-backdrop="${defaultBackdrop}">
    <header class="home-lobby-top"><div class="home-brand-row">${brand}${audioSettings()}</div><div class="home-profile"></div></header>
    ${heroPhotoPicker()}
    <div class="home-lobby-head">
      <div class="lobby-intro"><h1>Shop, host<br><span>and play.</span></h1><p>Explore <a href="/shops/">real shops</a> with friends in a shared 3D city.</p></div>
      <div class="home-lobby-actions">
        <a class="home-primary" href="${playHref()}">Play now${icon('arrow')}</a>
        <button type="button" class="home-lobby-secondary" data-action="visit-shop" aria-haspopup="dialog">${lobbyIcon('bag')}Visit shop</button>
        <button type="button" class="home-lobby-secondary" data-action="join-room" aria-haspopup="dialog">${lobbyIcon('friends')}Join a friend</button>
        <button type="button" class="home-lobby-pricing" data-action="host-city" aria-haspopup="dialog">Pricing &amp; upgrades</button>
      </div>
    </div>
    <div class="home-lobby-tiles">
      <figure class="home-lobby-hero" data-live-preview="${lobbyMotion}">${sceneSlot()}
        <a class="home-lobby-tile is-hero" data-tone="${hero.tone}" href="${spawnHref(hero.arrival)}" aria-label="${hero.title}. Spawn at ${hero.place}">
          <span class="home-lobby-copy"><span class="home-lobby-tag">${hero.tag}</span><strong>${hero.title}</strong></span>
          <span class="home-lobby-go">Spawn here${icon('arrow')}</span>
        </a>
        <button type="button" class="home-stage-toggle" data-action="lobby-preview" aria-pressed="${lobbyMotion}">3D preview</button>
      </figure>
      ${lobbySpots.map(lobbyTile).join('')}
      <button type="button" class="home-lobby-tile is-pets" data-tone="violet" data-action="pets" style="--art:url('${characterPortrait(18)}')" aria-haspopup="dialog">
        <span class="home-lobby-copy"><span class="home-lobby-tag">${lobbyIcon('paw')}Pets</span><strong>Play as a pet</strong>
          <span class="home-lobby-faces">${pets.map(look=>`<img src="${characterPortrait(look)}" alt="" decoding="async">`).join('')}</span><span class="home-pet-caption" aria-hidden="true"></span></span>
        <span class="home-lobby-go"><span>Choose </span>a pet${icon('arrow')}</span>
      </button>
    </div>
    ${lobbyFooter()}
  </section>`;
}

const views = {lobby:gameLobby,map:livingMap,street:streetWindow,dispatch:marketDispatch,cards:cityCards,transit:nextStop,model:modelCity,night:afterHours,'street-only':streetOnly,'night-map':livingMap};
let stage, stageLoading;
let petPreview;
let pinMode='';
let rotation;
function sceneImage(){
  const {concept,city,stop,night}=state;
  if(city!=='tradecity')return liveHome&&image('preview-'+city)?'preview-'+city:city;
  if(isMap(concept)||concept==='model')return concept;
  return isNight(concept)&&night&&stop==='palm-court'?'night':stop;
}

function render(){
  stopDiscover?.();
  main.innerHTML=views[state.concept]();
  stopDiscover=runDiscover(main.querySelector('.discover:not([aria-busy])'));
  mountWorldMarquee(main.querySelector('.home-world-marquee'));
  subtitle=main.querySelector('.home-preview-subtitle');
  updateHomeClock();
  main.querySelector('.home-stage-slot')?.append(host);
  const city=selected();
  if(liveHome){
    mountHomePlayer(main.querySelector('.home-profile'),playerDialog,()=>{location.href=visitHref(true);});
    soundtrack.select(state.city);
    renderAudioSettings();
  }
  updateStageBackground();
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
  updateStage();
  renderSubtitle(activeCue);
  if(state.concept==='lobby')mountLobbyBackdrop(main.querySelector('.home-lobby'),requestedBackdrop()??edition?.background??defaultBackdrop);
  else stopLobbyBackdrop();
  // The Pets tile's live pet (its own small 3D view, loaded after the page).
  if(state.concept==='lobby'&&liveHome&&lobbyMotion)petPreview??=import('./home-pet-preview.js');
  petPreview?.then(module=>state.concept==='lobby'&&liveHome&&lobbyMotion
    ?module.mountPetPreview(main.querySelector('.home-lobby-tile.is-pets'),{paused:()=>dialog.open||playerDialog.open||friendsDialog.open})
    :module.stopPetPreview()).catch(()=>{});
  document.title=state.concept==='lobby'
    ? liveHome ? 'TradeCity | A virtual city with real businesses' : 'TradeCity Lobby Preview'
    : liveHome ? `TradeCity · ${city.label}` : `${concepts.find(item=>item.id===state.concept).name} · TradeCity`;
  scheduleRotation();
}

function updateStageBackground() {
  const city=selected();
  if(state.concept==='lobby'){
    const hero=activeHero();
    stageBack.style.backgroundImage=`url('${hero.photo||image('arcade')}')`;
    host.classList.remove('is-future');
    host.tabIndex=-1;
    host.setAttribute('aria-label',hero.place);
    return;
  }
  const fallback=liveHome&&city.upcoming&&!isFeatured(city.id)?'none':`url('${image(sceneImage())??marketPhoto}')`;
  stageBack.style.backgroundImage=fallback;
  host.classList.toggle('is-future',fallback==='none');
  const scenic=liveHome&&city.upcoming;
  host.tabIndex=scenic?-1:0;
  host.setAttribute('aria-label',fallback==='none'?'City location':scenic?'City preview':'Interactive city preview');
}

function updateStage() {
  if(state.concept==='lobby'&&!lobbyMotion){
    stage?.update({city:'tradecity',mode:'still'});
    return;
  }
  if(liveHome&&streetPreviewNames[state.city]&&!previewVoice)previewVoiceLoading??=import('./home-preview-voice.js').then(({createHomePreviewVoice})=>{
    previewVoice=createHomePreviewVoice(renderAudioSettings);
    if(audioGesture)previewVoice.unlock();
    speakPreviewCue(activeCue);
  }).catch(()=>{});
  if(!stage){stageLoading??=createStage();return;}
  stage.update({
    city:state.city, mode:state.concept==='lobby'?'lobby':isMap(state.concept)?'map':state.concept==='model'?'model':'street', stop:state.stop, concept:state.concept,
    look:()=>savedPlayerProfile()?.look??0, hero:lobbyHero.arrival,
    centered:state.centered, night:isNight(state.concept)&&state.night, originalNight:state.concept==='night',
    sundown:isNight(state.concept)&&!state.night, live:liveHome, hasPreview:isFeatured(state.city),
    paused:state.paused, dialogOpen:()=>dialog.open||playerDialog.open||friendsDialog.open,
  });
}

function scheduleRotation() {
  clearTimeout(rotation);
  if(!liveHome||state.concept==='lobby'||state.paused||state.city!=='tradecity'||document.hidden||host.classList.contains('is-loading'))return;
  rotation=setTimeout(()=>{
    if(!dialog.open&&!playerDialog.open&&!friendsDialog.open&&!pointers.size){
      state.stop=adjacentStop(1).id;
      main.querySelector('.home-current-area').textContent=stop().name;
      main.querySelector('.home-primary').href=visitHref();
      updateStageBackground();
      updateStage();
      if(!reducedMotion.matches)canvas.animate([{filter:'brightness(.69)'},{filter:'brightness(1)'}],{duration:380});
    }
    scheduleRotation();
  },8000);
}
document.addEventListener('visibilitychange',scheduleRotation);
reducedMotion.addEventListener('change',event=>{
  if(!liveHome)return;
  change({paused:event.matches});
});

// The first few visits, once the music has swelled in a little, a small note points at the sound
// button so people know where to turn it down or off. Opening the settings retires it for good.
const MUSIC_HINT='tradecity.home.musicHint';
let musicHint='waiting';
const musicHintsLeft=()=>{try{return Number(localStorage.getItem(MUSIC_HINT)??0)<3;}catch{return false;}};
const countMusicHint=value=>{try{localStorage.setItem(MUSIC_HINT,String(value??Number(localStorage.getItem(MUSIC_HINT)??0)+1));}catch{}};
function showMusicHint(next){
  musicHint=next;
  renderAudioSettings();
}
if(liveHome)document.addEventListener('toggle',event=>{
  if(!event.target.matches?.('.home-audio-settings')||!event.target.open||musicHint==='done')return;
  countMusicHint(3);
  showMusicHint('done');
},true);

function renderAudioSettings() {
  const settings=main.querySelector('.home-audio-settings');
  if(!settings)return;
  const blocked=soundtrack.status==='blocked'||(previewAudio&&previewVoice?.blocked);
  settings.querySelector('.home-audio-state').hidden=!blocked;
  if(musicHint==='waiting'&&soundtrack.status==='playing'&&soundtrack.enabled){
    musicHint=musicHintsLeft()?'soon':'done';
    if(musicHint==='soon')setTimeout(()=>{
      if(musicHint!=='soon')return;
      countMusicHint();
      showMusicHint('showing');
      setTimeout(()=>{if(musicHint==='showing')showMusicHint('done');},9000);
    },3500);
  }
  settings.querySelector('summary').innerHTML=icon(!blocked&&(soundtrack.enabled||previewAudio)?'audio':'mute')+
    (musicHint==='showing'&&!settings.open?'<span class="home-audio-hint" aria-hidden="true">Music’s on. Tap here to turn it down or off.</span>':'');
  // Open the note towards the side of the screen with room (the button moves right on phones).
  const box=settings.getBoundingClientRect();
  settings.querySelector('.home-audio-hint')?.classList.toggle('is-right',box.left+box.width/2>innerWidth/2);
  settings.querySelector('[data-action="home-music"]').setAttribute('aria-pressed',String(soundtrack.enabled));
  settings.querySelector('[data-action="preview-audio"]')?.setAttribute('aria-pressed',String(previewAudio));
  const credit=settings.querySelector('.home-track-credit');
  const track=soundtrack.current;
  credit.hidden=!track||!soundtrack.enabled;
  if(track&&soundtrack.enabled){
    credit.textContent=`${track.title} · ${track.artist} · ${track.license}`;
    credit.href=track.source;
  }
}

document.addEventListener('pointerdown',event=>{
  for(const popover of main.querySelectorAll('.home-popover[open]')){
    if(!popover.contains(event.target))popover.open=false;
  }
});

document.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  const popover=main.querySelector('.home-popover[open]');
  if(!popover)return;
  popover.open=false;
  popover.querySelector('summary').focus({preventScroll:true});
  event.preventDefault();
});

function renderSubtitle(cue) {
  if(!subtitle)return;
  const voiceScene=host.dataset.shot==='2';
  main.querySelector('.home-voice-demo-link').hidden=!voiceScene;
  subtitle.hidden=!cue;
  subtitle.classList.toggle('is-nearby',voiceScene);
  if(cue){
    subtitle.querySelector('b').textContent=cue.name+(cue.player?' · Speaking':'');
    subtitle.querySelector('.home-subtitle-line').textContent=cue.text;
  }
}

function positionSubtitle(point) {
  if(!subtitle || subtitle.hidden)return;
  subtitle.classList.toggle('is-anchored',Boolean(point));
  if(!point)return;
  const w=subtitle.offsetWidth, h=subtitle.offsetHeight;
  const center=Math.max(w/2+14,Math.min(point.width-w/2-14,point.x));
  const y=Math.max(h+25,point.y);
  subtitle.style.setProperty('--speech-x',center.toFixed(1)+'px');
  subtitle.style.setProperty('--speech-y',y.toFixed(1)+'px');
  const tip=Math.max(10-w/2,Math.min(w/2-10,point.x-center));
  subtitle.style.setProperty('--speech-tail',tip.toFixed(1)+'px');
}

function showVoiceDemo() {
  playerDialog.className='home-voice-demo-sheet';
  playerDialog.setAttribute('aria-labelledby','home-voice-demo-title');
  playerDialog.innerHTML=`<header><h2 id="home-voice-demo-title">Nearby voice</h2><button type="button">Close</button></header>
    <video controls playsinline preload="metadata" aria-label="Two TradeCity test players talking in TradeCity"><source src="${voiceDemo}" type="video/mp4"><track kind="captions" label="English" srclang="en" src="${voiceDemoCaptions}" default></video>
    <p>Captured in a shared room with two connected test players and recorded TradeCity voices.</p>`;
  const video=playerDialog.querySelector('video');
  playerDialog.querySelector('button').onclick=()=>playerDialog.close();
  soundtrack.suspend(true);
  previewVoice?.stop();
  playerDialog.addEventListener('close',()=>{
    video.pause();
    soundtrack.suspend(false);
  },{once:true});
  playerDialog.showModal();
  video.play().catch(()=>{});
}

function speakPreviewCue(cue) {
  if(!previewAudio||!cue||state.paused||dialog.open||playerDialog.open||friendsDialog.open||document.hidden)return;
  if(!audioGesture&&soundtrack.status==='blocked')return;
  previewVoice?.speak(cue);
}

function unlockHomeAudio(event) {
  if(!event.isTrusted||event.repeat||dialog.open||playerDialog.open||friendsDialog.open)return;
  audioGesture=true;
  soundtrack.unlock();
  previewVoice?.unlock();
  speakPreviewCue(activeCue);
}
if(liveHome){
  document.addEventListener('click',unlockHomeAudio);
  document.addEventListener('keydown',unlockHomeAudio);
}

function previewCue(cue,shot) {
  const last=host.dataset.shot;
  host.dataset.shot=shot??'';
  const changedShot=Boolean(last)&&shot!==undefined&&last!==String(shot);
  if(changedShot&&!reducedMotion.matches)canvas.animate([{filter:'brightness(.75)'},{filter:'brightness(1)'}],{duration:300});
  activeCue=cue;
  soundtrack?.duck(Boolean(cue&&previewAudio));
  if(!cue)previewVoice?.stop();
  renderSubtitle(cue);
  speakPreviewCue(cue);
}
window.addEventListener('pagehide',()=>previewVoice?.stop());
document.addEventListener('visibilitychange',()=>{if(document.hidden)previewVoice?.stop();});
for(const element of [dialog,playerDialog])element.addEventListener('focusin',()=>{if(element.open)previewVoice?.stop();});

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

function paintArrivalMap(){
  const map=dialog.querySelector('.home-arrival-map');
  if(!map || !dialog.open)return;
  const layout=cities[0].drawMap(map);
  if(!layout)return;
  const {ctx,X,Z}=layout;
  const chosen=dialog.querySelector('[data-map-arrival]').value;
  for(const stop of stops){
    const active=stop.id===chosen;
    ctx.beginPath();
    ctx.arc(X(stop.x),Z(stop.z),active?7:3.5,0,Math.PI*2);
    ctx.fillStyle=active?'#ffd43b':'#fff';
    ctx.strokeStyle='#14112b';
    ctx.lineWidth=2;
    ctx.fill();
    ctx.stroke();
  }
}
const arrivalMapResize=new ResizeObserver(paintArrivalMap);
dialog.addEventListener('close',()=>arrivalMapResize.disconnect());

function showJoinRoom() {
  playerDialog.className='home-player-sheet home-join-sheet';
  playerDialog.setAttribute('aria-labelledby','home-join-title');
  playerDialog.replaceChildren(h('header', h('h2',{id:'home-join-title'},'Join a room'),
    h('button',{type:'button',onclick:()=>playerDialog.close()},'Close')),
    roomCodeForm(code=>location.assign(roomCodeLink(visitHref(),code))));
  playerDialog.showModal();
}

function showDialog(type){
  const concept=type==='concepts';
  dialog.classList.toggle('home-map-dialog',!concept);
  dialog.innerHTML=`<header><h2 id="home-dialog-title">${concept?'Compare home screens':'Accra map'}</h2><button type="button" data-action="close" aria-label="Close">${icon('close')}</button></header>
  ${concept?`<div class="home-choice-grid">${concepts.map(conceptChoice).join('')}</div>`:
    `<div class="home-map-dialog-body">
      <canvas class="home-arrival-map" aria-label="Mango Junction street map"></canvas>
      <div class="home-map-controls"><label class="home-map-arrival">Start in
        <select data-map-arrival>${stops.map(stop=>`<option value="${stop.id}"${stop.id===state.stop?' selected':''}>${stop.name}</option>`).join('')}</select>
      </label><a class="home-primary" data-enter-arrival href="${visitHref()}">Play ${icon('diagonal')}</a></div>
    </div>`}`;
  dialog.showModal();
  if(!concept)arrivalMapResize.observe(dialog.querySelector('.home-arrival-map'));
}

function click(event){
  const button=event.target.closest('button');
  if(!button)return;
  const { action,concept,preview,stop,step }=button.dataset;
  if(concept){
    dialog.close();
    change({concept,city:'tradecity',stop:defaultStop(concept),centered:false,night:true});
    main.querySelector('[data-action="concepts"]').focus({preventScroll:true});
  }else if(preview){
    if(liveHome)chooseCity(preview,button);
    else change({city:preview,centered:false},button);
  }else if(action==='city-previous'||action==='city-next'){
    const ids=regionalIds();
    const step=action==='city-next'?1:-1;
    chooseCity(ids[(ids.indexOf(state.city)+step+ids.length)%ids.length],button);
  }else if(button.dataset.region){
    const region=button.dataset.region;
    const ids=region==='All'?modelCities:continents[region];
    change({region,city:ids.includes(state.city)?state.city:ids[0],centered:false});
    main.querySelector('.home-continent-picker summary')?.focus({preventScroll:true});
  }else if(action==='join-room'){
    showJoinRoom();
  }else if(action==='friends'){
    openFriends(friendsDialog);
  }else if(action==='global-server'){
    showGlobalServer(friendsDialog);
  }else if(action==='world-vote'){
    showWorldVote(friendsDialog);
  }else if(action==='host-city'){
    showCityHosting(friendsDialog);
  }else if(action==='visit-shop'){
    showShopPicker(playerDialog,spawnHref);
  }else if(action==='pick-game'){
    showGamePicker();
  }else if(action==='pets'){
    // Pets are characters in the wardrobe, so open it rather than spawning somewhere.
    main.querySelector('.home-profile-actions button')?.click();
  }else if(button.dataset.heroPhoto){
    selectedHero=heroPhotoChoices.find(photo=>photo.id===button.dataset.heroPhoto)??selectedHero;
    lobbyMotion=false;
    const url=new URL(location.href);
    url.searchParams.set('hero',selectedHero.id);
    history.replaceState(history.state,'',url);
    render();
    main.querySelector(`[data-hero-photo="${selectedHero.id}"]`)?.focus({preventScroll:true});
  }else if(action==='lobby-preview'){
    lobbyMotion=!lobbyMotion;
    render();
    main.querySelector('[data-action=lobby-preview]')?.focus({preventScroll:true});
  }else if(action==='home-music'){
    soundtrack.toggle();
  }else if(action==='preview-audio'){
    previewAudio=!previewAudio;
    saveHomeAudioPreference('dialogue',previewAudio);
    soundtrack.duck(Boolean(previewAudio&&activeCue));
    renderAudioSettings();
    if(previewAudio){previewVoice?.unlock();speakPreviewCue(activeCue);}
    else previewVoice?.stop();
  }else if(action==='voice-demo'){
    showVoiceDemo();
  }else if(action==='preview-next'){
    previewVoice?.stop();
    stage?.nextPreviewScene?.();
  }else if(action==='cycle'){
    if(!state.paused)previewVoice?.stop();
    change({paused:!state.paused},button);
  }else if(stop){
    change({stop,centered:true},button);
  }else if(step){
    change({stop:adjacentStop(Number(step)).id},button);
  }else if(action==='concepts'||action==='map')showDialog(action);
  else if(action==='close')dialog.close();
  else if(action==='street-view'){
    change({concept:'night',centered:false});
    main.querySelector('.home-primary')?.focus({preventScroll:true});
  }
  else if(action==='day'||action==='night')change({night:action==='night'},button);
  else if(action==='reset'){ stage?.reset(); if(state.centered)change({centered:false},button); }
  else if(action==='zoom-in'||action==='zoom-out')stage?.zoom(action==='zoom-in'?1.22:1/1.22);
}
main.addEventListener('click',click);
dialog.addEventListener('change',({target})=>{
  if(!target.matches('[data-map-arrival]'))return;
  const enter=dialog.querySelector('[data-enter-arrival]');
  const url=new URL(enter.href);
  url.searchParams.set('arrival',target.value);
  enter.href=url.href;
  paintArrivalMap();
});
dialog.addEventListener('click',event=>{
  if(event.target===dialog)dialog.close();
  else click(event);
});
main.addEventListener('change',event=>{
  if(event.target.matches('.home-map-select select, .home-street-select select, .home-window-stops select')){
    change({stop:event.target.value,centered:true});
    main.querySelector('select')?.focus({preventScroll:true});
  }
});

const pointers=new Map();
canvas.addEventListener('pointerdown',event=>{
  if(event.button!==0||(liveHome&&selected().upcoming))return;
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
    if(before>10&&after>10)stage?.zoom(after/before);
    stage?.pan(dx*.5,dy*.5);
  }else if(event.shiftKey)stage?.pan(dx,dy);
  else stage?.rotate(dx,dy);
  pointer.x=event.clientX;pointer.y=event.clientY;
});
canvas.addEventListener('lostpointercapture',event=>pointers.delete(event.pointerId));
canvas.addEventListener('wheel',event=>{
  if(!isMap(state.concept)&&state.concept!=='model')return;
  stage?.zoom(Math.exp(-Math.max(-145,Math.min(145,event.deltaY))*.0014));
  event.preventDefault();
},{passive:false});
host.addEventListener('keydown',event=>{
  if(event.target!==host||(liveHome&&selected().upcoming))return;
  const arrows={ArrowLeft:[-16,0],ArrowRight:[16,0],ArrowUp:[0,-13],ArrowDown:[0,13]};
  if(arrows[event.key])stage?.rotate(...arrows[event.key]);
  else if(event.key==='+'||event.key==='=')stage?.zoom(1.2);
  else if(event.key==='-')stage?.zoom(1/1.2);
  else if(event.key==='Home')stage?.reset();
  else return;
  event.preventDefault();
});

async function createStage(){
  try {
    const {createHomeScene}=await import('./home-scene.js');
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
      host.classList.toggle('is-loading',status==='loading');
      if(status==='ready'||status==='fallback')scheduleRotation();
      stageNote.textContent=status==='loading'?'Loading city preview…':status==='fallback'?'Still preview': '';
    },previewCue,positionSubtitle);
    updateStage();
  }catch{host.classList.remove('is-loading');}
}

readLocation();
render();
window.addEventListener('popstate',()=>{readLocation();render();});
window.addEventListener('pageshow',event=>{if(event.persisted&&liveHome)render();});
if(new URLSearchParams(location.search).get('home')==='gallery')showDialog('concepts');
if(liveHome){
  const params=new URLSearchParams(location.search);
  const friend=params.get('friend');
  if(friend && /^[A-Za-z0-9_]{3,24}$/.test(friend)){
    const clean=new URL(location.href);
    clean.searchParams.delete('friend');
    history.replaceState(history.state,'',clean);
    openFriends(friendsDialog,{username:friend});
  }else if(params.get('hosting')==='1')showCityHosting(friendsDialog,params.get('checkout') ?? '');
}
