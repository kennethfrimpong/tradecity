import { onParkWalk } from './park-link.js';
import { insidePark, parkAccess } from './accra-park-layout.js';
import { destinations, filters, findDestinations, landmarkPlaces, mapLayer, playerArea, symbols } from './atlas-catalog.js';
import { createNeighborhoodMap } from './neighborhood-map.js';
import { courtyardName, inCourtyard, stalls } from './district.js';
import { garden, gardenDistrict, inGardenDistrict } from './garden-layout.js';
import { floorNumber, insideMall, lift, mallLevels, mallName } from './mall-layout.js';
import './atlas.css';

const metres=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const routeLength=points=>points.slice(1).reduce((d,p,i)=>d+metres(points[i],p),0);
const liftStop={id:'osu-lift',point:lift.lobby};
const service={'taxi-rank':[23.9,16.7],momo:[-7.46,3.97],fanmilk:[7.72,4.08],ama:[.42,-6.12],stop:[-10.63,17.25]};

export function createAtlas({dialog,player,findRoute,resetInputs,onClose,liftControl}) {
  let selected=null,active=null,path=[],distance=0,following=false;
  let arrivalUntil=0,lastUpdate=0,lookPoint=null,routeStop=null,waitingAtLift=false;
  let filter='nearby',results=[],preview=null;
  const guide=document.querySelector('#nav-guide');
  const guideTitle=guide.querySelector('strong'), guideStep=guide.querySelector('small');
  const guideArrow=guide.querySelector('.nav-arrow'), guideFollow=guide.querySelector('[data-follow]');

  dialog.innerHTML=`<div class="atlas-shell">
    <header class="atlas-head">
      <div><span class="atlas-location"></span><h1>Mango Junction</h1></div>
      <button class="district-close" aria-label="Close map" data-close>×</button>
    </header>
    <div class="atlas-body">
      <section class="atlas-map" aria-label="Neighborhood map view">
        <div class="map-toolbar">
          <select data-map-view aria-label="Map view">
            <option value="street">Junction streets</option>
            ${mallLevels.map(f=>`<option value="${f.number}">${mallName} · ${f.name}</option>`).join('')}
          </select>
          <span class="map-key"><i aria-hidden="true"></i> You <b aria-hidden="true"></b> Route</span>
        </div>
        <div class="map-surface" tabindex="0" aria-label="Interactive map" aria-describedby="local-map-keys">
          <canvas aria-hidden="true"></canvas><div class="map-pins"></div>
          <span class="local-compass" aria-hidden="true">N <b>▲</b></span>
          <div class="local-map-controls" aria-label="Map controls">
            <button type="button" data-you aria-label="Center on my location" title="Center on my location">You</button>
            <button type="button" data-fit aria-label="Fit map" title="Fit map">Fit</button>
            <button type="button" data-zoom-out aria-label="Zoom out" title="Zoom out">−</button>
            <button type="button" data-zoom-in aria-label="Zoom in" title="Zoom in">+</button>
          </div>
        </div>
        <span id="local-map-keys" class="map-sr">Drag to pan. Pinch, scroll or use the zoom buttons. With the map focused, use arrows to pan, plus and minus to zoom, and Home to fit.</span>
      </section>
      <section class="atlas-search" aria-label="Find a destination">
        <label class="map-sr" for="find-place">Search places, items or activities</label>
        <input id="find-place" type="search" placeholder="Try ‘printed cotton’ or ‘phone repair’" autocomplete="off" enterkeyhint="search">
        <div class="atlas-filters" aria-label="Filter by purpose">
          ${filters.map(([id,name])=>`<button type="button" data-filter="${id}" aria-pressed="false">${name}</button>`).join('')}
        </div>
      </section>
      <section class="atlas-results"><h2></h2><div class="atlas-results-scroll"><div class="place-list"></div></div></section>
    </div>
    <footer class="atlas-foot atlas-destination" hidden>
      <div class="destination-copy"><strong class="dest-name"></strong><p class="dest-purpose"></p><small class="dest-distance"></small><button type="button" class="floor-preview" data-floor hidden></button></div>
      <div class="destination-actions">
        <button type="button" data-waypoint>Set waypoint</button>
        <button type="button" class="district-primary" data-route>Guide me ↗</button>
      </div>
    </footer>
  </div>`;
  const view=dialog.querySelector('[data-map-view]');
  const search=dialog.querySelector('input'),list=dialog.querySelector('.place-list');
  const footer=dialog.querySelector('footer'), floorButton=footer.querySelector('[data-floor]');
  const actions=footer.querySelectorAll('[data-waypoint],[data-route]');
  const from=()=>[player.x,player.z];
  const currentLayer=()=>insideMall(player.x,player.z)?String(floorNumber(player.y)):'street';
  const map=createNeighborhoodMap({root:dialog.querySelector('.atlas-map'),player,getLayer:currentLayer,
    onPick:place=>choose(place,true),onLayerChange:renderPreview});

  function stageFor(place) {
    const level=Number(currentLayer())||0,target=place.level??0;
    const stop=target!==level?liftStop:place;
    return {level,target,stop,ride:target!==level,path:findRoute(from(),stop,false,level)};
  }

  function renderMap(focusRoute=false) {
    const layer=view.value;
    const current=currentLayer();
    const showCurrent=layer===current || layer==='street'&&current==='0';
    const showDestination=selected && (mapLayer(selected)===layer || layer==='street'&&selected.level===0);
    const pool=layer==='street'?[...landmarkPlaces,...destinations.filter(place=>(place.featured && (place.level??0)===0) || place.location==='Games Terrace' || place.id.endsWith('-link'))]:destinations.filter(place=>mapLayer(place)===layer);
    const filtered=results.filter(place=>mapLayer(place)===layer);
    const candidates=[...new Set([
      ...(showDestination?[selected]:[]),
      ...((filter==='nearby'&&!search.value.trim()) || !filtered.length ? pool : filtered),
    ])];
    let segment=[],notice='';
    if(preview&&showCurrent){
      segment=preview.path;
      if(preview.ride)notice='Take the lift';
    } else if(preview&&showDestination&&preview.ride){
      segment=findRoute(lift.lobby,selected,false,preview.target);
    } else if(preview&&showDestination&&layer==='0'&&current==='street'){
      segment=preview.path.filter(([,z])=>z>21.8);
    }
    map.setData({candidates,path:segment,selected,notice,focusRoute});
  }

  function renderPreview(focusRoute=false) {
    if(focusRoute&&selected&&view.value!==mapLayer(selected)&&view.value!==currentLayer()&&!(view.value==='street'&&currentLayer()==='0')){
      map.setLayer(currentLayer());
    }
    footer.hidden=!selected;
    preview=selected?stageFor(selected):null;
    if(selected){
      footer.querySelector('.dest-name').textContent=selected.name;
      footer.querySelector('.dest-purpose').textContent=selected.purpose;
      const reachable=preview.path.length>1;
      const length=Math.ceil(routeLength(preview.path));
      const floor=mallLevels[preview.target];
      const leg=preview.ride?
        `${length} m to lift · then ${selected.mall?`Level ${floor.mark} · ${floor.name}`:'ground floor exit'}`:
        `${selected.location} · ${length} m on foot`;
      footer.querySelector('.dest-distance').textContent=reachable?leg:'No walking route from your current location.';
      for(const button of actions)button.disabled=!reachable;
      const destinationLayer=mapLayer(selected);
      const different=destinationLayer!==currentLayer();
      floorButton.hidden=!different;
      floorButton.textContent=view.value===destinationLayer?'View walking route':selected.mall?`View Level ${floor.mark}`:'View destination on street map';
    }
    renderMap(focusRoute);
  }

  function addPlace(place) {
    const button=document.createElement('button');
    button.type='button';
    button.className='place';
    button.dataset.place=place.id;
    const icon=document.createElement('b');
    icon.dataset.kind=place.kind;
    icon.textContent=symbols[place.kind];
    icon.setAttribute('aria-hidden','true');
    const label=document.createElement('span');
    label.textContent=filter==='activities' && place.activity ? place.activity : place.name;
    const sub=document.createElement('small');
    const status=place.real&&!place.real.preview?'Real shop':place.featured?'Store preview':null;
    sub.textContent=filter==='activities' && place.activity ? place.name : [place.category,place.location,status].filter(Boolean).join(' · ');
    label.append(sub);
    button.append(icon,label);
    list.append(button);
  }

  function refreshSelected() {
    for(const button of list.querySelectorAll('[data-place]'))button.setAttribute('aria-pressed',String(button.dataset.place===selected?.id));
  }

  function renderList(autoSelect=false) {
    const query=search.value.trim();
    results=findDestinations(filter,query,player,currentLayer());
    const prior=selected;
    if(autoSelect)selected=results.length===1?results[0]:null;
    const heading=dialog.querySelector('.atlas-results h2');
    heading.textContent=query?`${results.length} result${results.length===1?'':'s'}`:
      filter==='nearby'?'Near you':filters.find(([id])=>id===filter)[1];
    for(const button of dialog.querySelectorAll('[data-filter]')){
      button.setAttribute('aria-pressed',String(button.dataset.filter===filter));
      if(button.dataset.filter==='nearby')button.textContent=query?'All':'Nearby';
    }

    list.replaceChildren();
    if(!results.length){
      const empty=document.createElement('p');
      empty.className='atlas-empty';
      empty.textContent='No matches. Try a shop, item or activity.';
      list.append(empty);
      if(filter!=='nearby'){
        const all=document.createElement('button');
        all.type='button';
        all.className='search-all';
        all.textContent='Search all places';
        all.onclick=()=>{filter='nearby';renderList(true);search.focus();};
        list.append(all);
      }
    }else {
      const featured=!query&&filter==='nearby'?destinations.filter(place=>place.featured):[];
      if(featured.length){
        const label=document.createElement('h3');
        label.textContent='Featured stores';
        list.append(label);
        featured.forEach(addPlace);
      }
      results.filter(place=>!featured.includes(place)).forEach(addPlace);
    }
    if(!query&&filter==='nearby'){
      const label=document.createElement('h3');
      label.textContent='Around Mango Junction';
      list.append(label);
      landmarkPlaces.filter(place=>!results.includes(place)).forEach(addPlace);
    }
    refreshSelected();
    renderPreview(autoSelect&&selected!==prior);
  }

  function choose(place,fromMarker=false){
    selected=place;
    renderPreview(true);
    refreshSelected();
    if(fromMarker)footer.querySelector('[data-route]').focus({preventScroll:true});
  }

  function open(focusSearch=false){
    if(dialog.open){if(focusSearch)search.focus();return;}
    lookPoint=null;
    resetInputs();
    filter='nearby';
    search.value='';
    selected=active;
    dialog.querySelector('.atlas-location').textContent='You are here · '+playerArea(player);
    dialog.showModal();
    map.setLayer(currentLayer());
    renderList();
    (focusSearch?search:dialog.querySelector('[data-close]')).focus();
  }

  function stop(){
    active=null;
    following=false;
    routeStop=null;
    path=[];
    distance=0;
    waitingAtLift=false;
    arrivalUntil=0;
    lookPoint=null;
    guide.hidden=true;
  }

  function nextInstruction(stage) {
    if(stage.level===0&&stage.path.some(([x,z])=>z>49&&z<100&&onParkWalk(x,z)))return 'Follow Park Walk between the mall and park';
    if(stage.ride&&!insideMall(player.x,player.z))return 'Enter the mall, then take the lift';
    if(stage.ride)return waitingAtLift?`Take the lift to Level ${mallLevels[stage.target].mark}`:`Head to the lift for Level ${mallLevels[stage.target].mark}`;
    if(insideMall(player.x,player.z))return active.mall?mallLevels[stage.level].name:'Head to the mall exit';
    if(active.mall || active.id==='mall')return 'Enter the mall from Junction Road';
    const toPark=insidePark(...active.point);
    const [left,,right,entry]=parkAccess.approach;
    if(!insidePark(player.x,player.z)&&toPark&&stage.path.some(([x,z])=>x>left&&x<right&&Math.abs(z-entry)<2.5))
      return 'Take the park road off Lantern Row';
    if(insidePark(player.x,player.z))return toPark?'Follow the park paths':'Head to the Garden Exchange gate';
    if(inGardenDistrict(player.x,player.z))return toPark?'Enter through the Accra Park gate':active.point[1]>=gardenDistrict.front?active.location:'Head through the Palm Court gateway';
    if(inCourtyard(player.x,player.z))return active.point[1]>=gardenDistrict.front?'Use the Garden Exchange gateway':courtyardName;
    if(active.point[1]>40 && player.z>21 && player.x>14)return 'Use the Palm Court gateway';
    return active.location;
  }

  function update(force=false){
    const now=performance.now();
    if(!active){
      if(arrivalUntil&&now>arrivalUntil){arrivalUntil=0;guide.hidden=true;}
      return;
    }
    if(liftControl.busy())return;
    if(!force&&now-lastUpdate<120)return;
    lastUpdate=now;
    const stage=stageFor(active);
    const near=metres(from(),stage.stop.point)<(active.id==='ama'?.42:active.centre?.50:.75);
    waitingAtLift=stage.ride&&near&&liftControl.near();
    if(waitingAtLift&&following&&liftControl.request(stage.target)){guide.hidden=true;return;}
    if(near&&!stage.ride){
      const arrived=active;
      const arrivalLook=following?(arrived.look??service[arrived.id]??(stalls.some(s=>s.id===arrived.id)?[arrived.point[0],35.8]:null)):null;
      stop();
      lookPoint=arrivalLook;
      arrivalUntil=now+5200;
      guide.hidden=false;
      guideTitle.textContent='Arrived · '+arrived.name;
      guideStep.textContent=arrived.arrival;
      guideArrow.style.transform='';
      guideArrow.textContent='✓';
      guideFollow.hidden=true;
      return;
    }
    path=stage.path;
    routeStop=stage.stop.point;
    distance=routeLength(path);
    guide.hidden=false;
    const target=path[1]??stage.stop.point;
    const bearing=Math.atan2(target[0]-player.x,player.z-target[1]);
    guideArrow.textContent=waitingAtLift?'↕':'↑';
    guideArrow.style.transform=waitingAtLift?'':'rotate('+(bearing-player.yaw)+'rad)';
    guideTitle.textContent=active.name;
    const instruction=nextInstruction(stage);
    guideStep.textContent=path.length?(waitingAtLift?instruction:`${Math.ceil(distance)} m · ${instruction}`):'Move back to the walking path';
    guideFollow.hidden=false;
    guideFollow.textContent=following?'Walk manually':'Guide me';
  }

  function startRoute(autoWalk) {
    if(!selected||!preview?.path.length)return;
    active=selected;
    arrivalUntil=0;
    following=autoWalk;
    dialog.close();
    update(true);
  }

  guideFollow.onclick=()=>{following=!following;resetInputs();update(true);};
  guide.querySelector('[data-cancel]').onclick=stop;
  dialog.querySelector('[data-close]').onclick=()=>dialog.close();
  dialog.querySelector('[data-route]').onclick=()=>startRoute(true);
  dialog.querySelector('[data-waypoint]').onclick=()=>startRoute(false);
  floorButton.onclick=()=>{
    const destination=mapLayer(selected);
    map.setLayer(view.value===destination?currentLayer():destination);
    renderPreview();
  };
  dialog.querySelector('.atlas-filters').onclick=event=>{
    const button=event.target.closest('[data-filter]');
    if(!button)return;
    filter=button.dataset.filter;
    selected=null;
    renderList(Boolean(search.value.trim()));
  };
  list.onclick=event=>{
    const id=event.target.closest('[data-place]')?.dataset.place;
    const place=destinations.find(place=>place.id===id);
    if(place)choose(place);
  };
  search.oninput=()=>renderList(true);
  search.onkeydown=event=>{
    if(event.key==='Enter'&&results.length){
      event.preventDefault();
      choose(results[0],true);
    }
  };
  dialog.addEventListener('close',onClose);

  // Start guidance to a place without opening the map (used by errands).
  function routeTo(id){
    const place=destinations.find(place=>place.id===id);
    if(!place)return false;
    return routeToPoint(place);
  }
  function routeToPoint(place){
    selected=place;preview=stageFor(place);
    if(!preview?.path.length)return false;
    active=place;arrivalUntil=0;following=false;
    update(true);
    return true;
  }

  return {open,update,routeTo,routeToPoint,cancel:stop,manual(){following=false;lookPoint=null;},look:()=>lookPoint,
    radarRoute:()=>({points:path,stop:routeStop,waitingAtLift}),
    target:()=>following&&!waitingAtLift?path[1]:null,
    info:()=>({destination:active?.id??null,distance:Math.round(distance),following,
      map:dialog.open?{view:view.value,filter,selected:selected?.id??null,...map.info()}:null})};
}
