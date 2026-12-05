import { api, cedis, clear, h } from './business/kit.js';
import { radioShows, stations } from './radio-programming.js';
import { createStationRadio } from './station-radio.js';
import { drawDistrictMap } from './district-map.js';
import { destinations } from './atlas-catalog.js';
import { roomCodeForm } from './room-code.js';
import { formatRoomCode } from '../server/room-names.mjs';
import { SHOPPER_STATUS } from './real-shop.js';
import './handset.css';
import wallpaper from './assets/cities/home/lantern-row.webp';

const apps={
  rides:{name:'GoJunction',color:'#294da5',ink:'#fff'},
  radio:{name:'Sideband',color:'#ae392a',ink:'#fff7ed'},
  maps:{name:'Streetline',color:'#246751',ink:'#f3fcf5'},
  orders:{name:'Counter',color:'#efd05f',ink:'#2a2414'},
  camera:{name:'Streetshot',color:'#27313f',ink:'#fff'},
  rooms:{name:'Meetpoint',color:'#724b88',ink:'#fff'},
};
const appArtwork={
  rides: c=>{
    c.moveTo(6,19);c.lineTo(17,8);
    c.moveTo(12,8);c.lineTo(17,8);c.lineTo(17,13);
    c.moveTo(4.5,12);c.lineTo(10,6.5);
    c.moveTo(14,20);c.lineTo(20,14);
  },
  radio: c=>{
    for(const [x,y] of [[4,9],[8,5],[12,8],[16,3],[20,7]]){
      c.moveTo(x,y+3);c.lineTo(x,21-y/3);
    }
  },
  maps: c=>{
    c.moveTo(4,18);c.lineTo(8,18);c.lineTo(14,13);c.lineTo(20,13);
    c.moveTo(7,18);c.lineTo(7,9);c.lineTo(3,6);
    c.moveTo(14,13);c.lineTo(14,5);c.lineTo(19,5);
  },
  orders: c=>{
    c.moveTo(6,4);c.lineTo(18,4);c.lineTo(18,20);c.lineTo(15,18);c.lineTo(12,20);
    c.lineTo(9,18);c.lineTo(6,20);c.closePath();
    c.moveTo(9,8);c.lineTo(15,8);c.moveTo(9,12);c.lineTo(15,12);
  },
  camera: c=>{
    c.moveTo(4,9);c.lineTo(8,9);c.lineTo(10,6);c.lineTo(14,6);c.lineTo(16,9);
    c.lineTo(20,9);c.lineTo(20,19);c.lineTo(4,19);c.closePath();
    c.moveTo(15,13.8);c.arc(12,13.8,3,0,Math.PI*2);
  },
  rooms: c=>{
    c.moveTo(10,8);c.arc(7,8,3,0,Math.PI*2);
    c.moveTo(20,8);c.arc(17,8,3,0,Math.PI*2);
    c.moveTo(2,19);c.quadraticCurveTo(2,14,7,14);c.quadraticCurveTo(9,14,10,16);
    c.moveTo(22,19);c.quadraticCurveTo(22,14,17,14);c.quadraticCurveTo(15,14,14,16);
    c.moveTo(10,20);c.lineTo(14,20);
  },
};
const suggested=['rides','radio','maps','orders','camera','rooms'];
const recentKey='tradecity.phone.recent';
const photoKey='tradecity.phone.photos';
const action=(text,onclick,primary=false)=>h('button.handset-action'+(primary?'.handset-primary':''),{type:'button',onclick},text);
function read(key){
  try{const value=JSON.parse(localStorage.getItem(key));return Array.isArray(value)?value:[];}catch{return [];}
}
function write(key,value){
  try{localStorage.setItem(key,JSON.stringify(value));}catch{}
}
const marks=new Map();
function mark(id){
  const {color,ink}=apps[id];
  if(!marks.has(id)){
    const canvas=h('canvas',{width:72,height:72});
    const context=canvas.getContext('2d');
    context.scale(3,3);context.lineWidth=1.8;context.lineCap='round';context.lineJoin='round';context.strokeStyle=ink;
    context.beginPath();
    appArtwork[id](context);
    context.stroke();
    marks.set(id,canvas.toDataURL());
  }
  const node=h('span.handset-icon',{'aria-hidden':'true'},h('img',{src:marks.get(id),alt:''}));
  node.style.setProperty('--app-color',color);
  return node;
}

export function createHandset({dialog,shortcuts,openApp,rides,status,renderRides,player,clock,currentRoom,joinRoom,routeTo,openOrder,shoot}){
  const display=h('div.handset-display');
  const time=h('time');
  const signal=h('span.handset-signal',{'aria-label':'Room disconnected'},h('i'),h('i'),h('i'),h('i'));
  const title=h('h1',{id:'street-phone-title'},'Phone');
  const back=action('‹',()=>showHome());
  back.setAttribute('aria-label','Back to phone home');
  const close=action('×',()=>dialog.close());
  close.setAttribute('aria-label','Put phone away');
  const nav=h('header.handset-appbar',back,title,close);
  const content=h('div.handset-content');
  const homeKey=action('Home',()=>showHome());
  const screen=h('div.handset-screen',h('div.handset-status',time,signal),nav,content,homeKey);
  const appsLabel=h('h2.handset-section-label','Suggested');
  const live=h('div.handset-live');
  const dock=h('div.handset-dock');
  const launchGrid=h('div.handset-grid');
  const homeTime=h('strong');
  const homeDate=h('p',new Intl.DateTimeFormat('en-GH',{timeZone:'Africa/Accra',weekday:'short',day:'numeric',month:'short'}).format(new Date()));
  const launcher=h('section.handset-launcher',h('div.handset-intro',homeTime,homeDate),live,appsLabel,launchGrid,dock);
  screen.style.setProperty('--wallpaper','url("'+wallpaper+'")');
  display.append(screen);
  clear(dialog,display);
  let page=null,recent=read(recentKey).filter(id=>Object.hasOwn(apps,id)),rideAlert='',photos=read(photoKey).filter(x=>typeof x?.image==='string').slice(0,6),latestRadio;
  let request=0,mapCanvas,mapObserver,lastTime,wasConnected;
  const radio=createStationRadio(state=>{
    latestRadio=state;
    if(page==='radio')updateRadio(state);
    refreshHome();
    refreshQuick();
  });
  latestRadio=radio.snapshot();
  const canFocus=()=>dialog.open;
  function go(id,focus=true){
    if(!Object.hasOwn(apps,id))return showHome(focus);
    mapObserver?.disconnect();mapCanvas=null;
    page=id;
    recent=[id,...recent.filter(app=>app!==id)].slice(0,4);
    write(recentKey,recent);
    screen.dataset.app=id;
    title.textContent=apps[id].name;
    back.hidden=false;
    content.scrollTop=0;
    request++;
    if(id==='rides'){
      clear(content,h('section.handset-app.handset-rides',rides,status));
      renderRides();
    }else if(id==='radio')buildRadio();
    else if(id==='maps')buildMap();
    else if(id==='orders')void buildOrders(request);
    else if(id==='camera')buildCamera();
    else if(id==='rooms')buildRooms();
    refreshQuick();
    if(focus&&canFocus())back.focus({preventScroll:true});
  }
  const hudApps = new Map(Object.keys(apps).map(id => [id, h('button.handset-quick', {
    type:'button', 'aria-label':'Open '+apps[id].name, title:apps[id].name, 'aria-haspopup':'dialog',
    'aria-controls':'street-phone', onclick:()=>openApp(id),
  },mark(id))]));
  let shortcutOrder='';
  function refreshQuick(){
    const active=[...(rideAlert?['rides']:[]),...(latestRadio.playing?['radio']:[])];
    // Rides and radio keep their places; only the third slot follows the latest app, so the
    // HUD doesn't reshuffle under your thumb as you try apps.
    const ids=[...new Set([...active,'rides','radio',...recent])].slice(0,3);
    for(const id of ids)hudApps.get(id).dataset.active=String(active.includes(id));
    if(ids.join()===shortcutOrder)return;
    shortcutOrder=ids.join();
    clear(shortcuts,ids.map(id=>hudApps.get(id)));
    shortcuts.hidden=false;
  }
  function tile(id){
    return h('button.handset-tile',{type:'button',onclick:()=>go(id),'data-app-tile':id},mark(id),h('span',apps[id].name));
  }
  function refreshHome(){
    if(page!==null)return;
    const keep=content.contains(document.activeElement)?document.activeElement.dataset.appTile:null;
    const now=latestRadio;
    clear(live,rideAlert?h('button.handset-banner',{type:'button',onclick:()=>go('rides')},mark('rides'),h('span',h('small','GOJUNCTION'),h('strong',rideAlert))):
      now.playing?h('button.handset-banner',{type:'button',onclick:()=>go('radio')},mark('radio'),h('span',h('small',now.station.name),h('strong',now.track?.title??now.show?.title??'Tuning in…'))):null);
    const top=[...new Set([...(rideAlert?['rides']:[]),...(now.playing?['radio']:[]),...recent])].slice(0,3);
    clear(dock,top.length?h('h2.handset-section-label','Recent'):null,top.length?h('div.handset-grid',top.map(tile)):null);
    clear(launchGrid,suggested.filter(id=>!top.includes(id)).map(tile));
    if(keep)content.querySelector('[data-app-tile="'+keep+'"]')?.focus({preventScroll:true});
  }
  function showHome(focus=true){
    mapObserver?.disconnect();mapCanvas=null;
    page=null;
    request++;
    delete screen.dataset.app;
    title.textContent='Phone';
    back.hidden=true;
    clear(content,launcher);
    content.scrollTop=0;
    refreshHome();
    if(focus&&canFocus())launcher.querySelector('button')?.focus({preventScroll:true});
  }
  function open(id=null){
    if(dialog.open)return;
    if(!id)showHome(false);
    dialog.showModal();
    if(id)go(id);
    else launcher.querySelector('button')?.focus({preventScroll:true});
  }
  function backOrClose(){
    if(page!==null)showHome();
    else dialog.close();
  }
  dialog.addEventListener('cancel',event=>{if(page!==null){event.preventDefault();showHome();}});
  dialog.addEventListener('close',()=>{mapObserver?.disconnect();mapCanvas=null;});

  let artwork,stationName,frequency,onAir,credit,narration,playButton,volumeControl,stationButtons,meter,guide;
  function buildRadio(){
    const identity=h('div.handset-radio-name');
    frequency=h('strong');
    stationName=h('h2');
    identity.append(frequency,stationName);
    artwork=h('div.handset-radio-art',identity,h('span.handset-on-air','On air'),
      h('div.handset-tuner',{'aria-hidden':'true'},...Array.from({length:27},()=>h('i'))));
    onAir=h('strong',{role:'status'});
    credit=h('div.handset-credit');
    narration=h('p.handset-radio-line');
    playButton=action('',()=>{const {playing,station}=radio.snapshot();if(playing)radio.stop();else void radio.tune(station.id);},true);
    meter=h('progress',{max:1,value:0,'aria-label':'Track progress'});
    volumeControl=h('input',{type:'range',min:0,max:100,'aria-label':'Radio volume',oninput:event=>radio.setVolume(event.currentTarget.value)});
    stationButtons=stations.map(station=>h('button.handset-station',{type:'button','aria-label':'Tune '+station.name,onclick:()=>void radio.tune(station.id)},
      h('b',station.frequency),h('span',h('strong',station.name),h('small',station.style))));
    guide=h('div.handset-stations');
    clear(content,h('section.handset-app.handset-radio',artwork,h('div.handset-now',onAir,credit,narration,meter,playButton),
      h('label.handset-volume','Radio volume',volumeControl),h('div.handset-stations',stationButtons),
      h('details.handset-radio-guide',h('summary','Station guide'),guide),
      h('a.handset-quiet-link',{href:'./credits.txt',target:'_blank',rel:'noopener'},'Music credits')));
    updateRadio(radio.snapshot());
  }
  function updateRadio(state){
    if(!artwork?.isConnected)return;
    const {playing,station,track,show,line,volume,error,progress}=state;
    artwork.style.setProperty('--station',station.color);
    clear(frequency,station.frequency,h('small','FM'));
    stationName.textContent=station.name;
    artwork.dataset.playing=String(playing);
    onAir.textContent=error||(playing?(track?.title??show?.title??'Tuning in…'):station.show);
    if(track)clear(credit,h('a',{href:track.source,target:'_blank',rel:'noopener'},track.artist),h('span',track.license));
    else credit.textContent=station.hosts.join(' & ');
    narration.textContent=line?line.name+' · '+line.text:'';
    meter.hidden=!track;
    meter.value=progress;
    playButton.textContent=playing?'Turn radio off':'Listen';
    volumeControl.value=volume;
    stationButtons.forEach((button,i)=>button.setAttribute('aria-pressed',String(playing&&station===stations[i])));
    if(guide.dataset.station!==station.id){
      guide.dataset.station=station.id;
      const shows=radioShows(station).shows;
      const titles=[...new Set(shows.map(segment=>segment.title))];
      clear(guide,titles.map(title=>action('Play '+title,()=>void radio.tune(station.id,shows.findIndex(segment=>segment.title===title)))));
    }
  }

  function buildMap(){
    mapCanvas=h('canvas.handset-map',{'aria-label':'Map of Mango Junction showing your location'});
    const list=h('div.handset-list');
    const query=h('input.handset-search',{type:'search',placeholder:'Search places', 'aria-label':'Search places',oninput:results});
    const favorites=['market-lane','stop','lantern-row','garden','ride-market','ride-east'];
    function results(){
      const needle=query.value.trim().toLowerCase();
      const picks=needle?destinations.filter(item=>[item.name,item.category,item.location].some(text=>text?.toLowerCase().includes(needle))):favorites.map(id=>destinations.find(place=>place.id===id)).filter(Boolean);
      clear(list,...picks.slice(0,8).map(place=>h('button.handset-list-row',{type:'button',onclick:()=>{
        if(routeTo(place.id)){dialog.close();return;}
        const alert=list.querySelector('[role=status]');
        if(alert)alert.textContent='Walking directions are unavailable from here.';
      }},h('span',h('strong',place.name),h('small',place.location??place.category)),h('b','↗'))),
      h('p',{role:'status'},picks.length?'':'No matching places.'));
    }
    clear(content,h('section.handset-app',mapCanvas,query,list));
    results();
    mapObserver=new ResizeObserver(drawMap);
    mapObserver.observe(mapCanvas);
  }
  function drawMap(){
    if(!mapCanvas?.clientWidth)return;
    const map=drawDistrictMap(mapCanvas);
    if(!map)return;
    const {ctx,X,Z}=map;
    ctx.beginPath();
    ctx.arc(X(player.x),Z(player.z),5,0,Math.PI*2);
    ctx.fillStyle='#ffe177';
    ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='#161d27';ctx.stroke();
  }

  async function buildOrders(ticket){
    const list=h('div.handset-list',{role:'status'},h('p','Loading orders…'));
    clear(content,h('section.handset-app',list));
    try{
      const {orders}=await api('/orders');
      if(!dialog.open || request!==ticket)return;
      clear(list,orders.length?orders.map(order=>h('button.handset-list-row',{type:'button',onclick:()=>{
        dialog.close();openOrder(order.code);
      }},h('span',h('strong',order.store),h('small',SHOPPER_STATUS[order.status]??order.status)),h('b',cedis(order.total)))):
        h('p','Your orders will appear here.'));
    }catch(error){
      if(dialog.open&&request===ticket)list.textContent=error.status===401?'Your orders will appear here after checkout.':error.message;
    }
  }
  function buildCamera(){
    const message=h('p',{role:'status'});
    const cameraArea=h('div.handset-camera',h('span.handset-viewfinder',{ 'aria-hidden':'true'}),action('Take photo',()=>{
      try{
        const image=shoot();
        if(!image)throw new Error('The street is still loading.');
        cameraArea.style.setProperty('--camera-view','url("'+image+'")');
        photos=[{image,time:Date.now()},...photos].slice(0,6);
        write(photoKey,photos);
        gallery();
        message.textContent='Photo saved';
      }catch(error){message.textContent=error.message;}
    },true));
    const library=h('div.handset-photos');
    const still=shoot();
    if(still)cameraArea.style.setProperty('--camera-view','url("'+still+'")');
    function gallery(){
      clear(library,photos.map(({image,time},i)=>h('a',{href:image,download:'tradecity-'+time+'.jpg','aria-label':'Download photo '+(i+1)},h('img',{src:image,alt:'Street photo '+(i+1)}))));
    }
    clear(content,h('section.handset-app',cameraArea,message,h('h2.handset-section-label','Gallery'),library));
    gallery();
  }
  function buildRooms(){
    const room=currentRoom(),code=formatRoomCode(room?.code);
    const feedback=h('p',{role:'status'});
    const shareCode=code?action('Copy code',async()=>{
      try{await navigator.clipboard.writeText(code);feedback.textContent='Room code copied';}
      catch{feedback.textContent=code;}
    }):null;
    clear(content,h('section.handset-app',room?h('div.handset-room',h('strong',room.name),
      h('span',room.players+' / '+room.capacity+' playing'),code?h('b',code):null,shareCode):h('p','Connecting to the shared street…'),
      roomCodeForm((code,message,button)=>{
        button.disabled=true;message.textContent='Joining…';
        joinRoom(code,error=>{
          if(!error){if(dialog.open)dialog.close();return;}
          button.disabled=false;message.textContent=error;
        });
      }),feedback));
  }

  showHome(false);
  refreshQuick();
  return {
    open,back:backOrClose,radioPlaying:radio.isPlaying,
    alert(text){
      if(rideAlert===text)return;
      rideAlert=text;
      refreshHome();refreshQuick();
    },
    tick(){
      if(!dialog.open)return;
      const next=clock();
      if(lastTime!==next){time.textContent=next;homeTime.textContent=next;lastTime=next;}
      const connected=Boolean(currentRoom());
      if(connected!==wasConnected){
        signal.dataset.connected=String(connected);
        signal.setAttribute('aria-label',connected?'Room connected':'Room disconnected');
        wasConnected=connected;
      }
      if(page==='radio'&&meter)meter.value=radio.snapshot().progress;
    },
  };
}
