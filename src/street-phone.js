import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { roadCar,seatDriver } from './traffic-vehicle.js';
import { clear,h,cedis } from './business/kit.js';
import { rideFare,rideStops } from '../server/ride-stops.mjs';
import './street-phone.css';

const taxiAsset=new URL('./assets/streetlife/osu-door-taxi.glb',import.meta.url);
const action=(label,onclick,primary=false)=>h('button.'+(primary?'district-primary':'player-secondary'),{type:'button',onclick},label);
const stopLabel=id=>rideStops[id].name;

export function createStreetPhone({dialog,strip,scene,send,player,position,links,routeTo}) {
  const screen=h('div.phone-screen');
  const status=h('p.phone-status',{role:'status'});
  clear(dialog,h('header.player-panel-header',h('h1',{id:'street-phone-title'},'Phone'),action('Close',()=>dialog.close())),
    h('nav.phone-apps',action('Rides',()=>showRides()),...Object.entries(links).map(([label,open])=>action(label,()=>{
      dialog.close();open();
    }))),screen,status);
  const rideStatus=h('span',{role:'status'});
  const openRide=action('Rides',()=>open());
  const pedal=action('Hold to drive',()=>{},true);
  pedal.style.touchAction='none';
  clear(strip,rideStatus,openRide,pedal);
  let held=false;
  pedal.onpointerdown=event=>{
    if(event.button!==0)return;
    pedal.setPointerCapture(event.pointerId);
    held=true;
  };
  for(const type of ['pointerup','pointercancel','lostpointercapture'])pedal.addEventListener(type,()=>{held=false;});
  window.addEventListener('blur',()=>{held=false;});
  let me=null,duty=false,ride=null,offers=[],targets=[],lastInput=0,previous=false,bookFrom='',bookTo='',noticeTime=0;
  const vehicles=new Map(), spare=[];
  let asset, assigned=false;
  function command(t,body={}){
    if(!send({t,...body}))notice('Join the shared street to use rides.');
  }
  function notice(text){
    noticeTime=performance.now()+6500;
    status.textContent=text;
    syncStrip();
  }
  function button(label,t,body,primary){
    return action(label,()=>command(t,body),primary);
  }
  function open(){
    status.textContent='';
    if(!dialog.open)dialog.showModal();
    showRides();
  }
  function select(label,current,onChange){
    const node=h('select',{'aria-label':label},Object.entries(rideStops).map(([id,stop])=>h('option',{value:id},stop.name)));
    node.value=current;
    node.onchange=()=>onChange(node.value);
    return h('label.phone-field',label,node);
  }
  function closestStop(){
    return Object.keys(rideStops).sort((a,b)=>
      Math.hypot(rideStops[a].x-player.x,rideStops[a].walkZ-player.z)-
      Math.hypot(rideStops[b].x-player.x,rideStops[b].walkZ-player.z))[0];
  }
  function showRides(){
    if(!dialog.open)return;
    const focused=document.activeElement?.getAttribute('aria-label');
    if(!me){clear(screen,h('h2','Rides'),h('p','Join the shared street to book or drive.'));return;}
    if(ride){
      const driver=ride.role==='driver',stop=rideStops[ride.from];
      const ready=ride.phase==='waiting'&&!driver, start=ride.phase==='boarded'&&driver;
      const go=action('Directions to pickup',()=>{dialog.close();routeTo(ride.from,stop);});
      const instructions={
        matching:'Finding an available driver…',
        pickup:driver?'Meet your rider at the pickup point.':ride.driver+' is on the way.',
        waiting:driver?'Waiting for the rider to board.':'Your taxi is at the pickup point.',
        boarded:driver?'The rider is aboard. Take the wheel when you reach the pickup.':'Waiting for your driver.',
        moving:driver?'Hold W, move the stick forward, or hold Drive. Release to brake.':'On the way with '+ride.driver+'.',
      };
      clear(screen,h('h2',stopLabel(ride.to)),h('p',stopLabel(ride.from)+' to '+stopLabel(ride.to)+' · '+cedis(ride.fare)+' demo fare'),
        h('p',instructions[ride.phase]),
        h('div.phone-buttons',['pickup','waiting','boarded'].includes(ride.phase)&&!(ride.phase==='boarded'&&!driver)?go:null,
          ready?button('Board taxi','ride-board',{},true):null,start?button('Take the wheel','ride-start',{},true):null,
          ride.phase==='moving'?action(driver?'Return to driving':'Return to ride',()=>dialog.close(),true):null,
          button(ride.phase==='moving'?'End ride':'Cancel ride','ride-cancel')));
      return;
    }
    bookFrom ||= closestStop();
    bookTo ||= Object.keys(rideStops).find(id=>id!==bookFrom);
    const quote=h('p',{role:'status'});
    const request=action('Request taxi',()=>command('ride-book',{from:bookFrom,to:bookTo}),true);
    function updateQuote(){
      quote.textContent=bookFrom===bookTo?'Choose a different destination.':cedis(rideFare(bookFrom,bookTo))+' demo fare';
      request.disabled=bookFrom===bookTo;
    }
    const driver=button(duty?'Go off duty':'Drive a taxi','ride-duty',{enabled:!duty});
    clear(screen,h('h2',duty?'Driver desk':'Book a taxi'),
      duty?h('p',offers.length?'Choose a request from this room.':'On duty · waiting for ride requests'):
      h('div.phone-form',select('Pickup',bookFrom,value=>{bookFrom=value;updateQuote();}),
        select('Destination',bookTo,value=>{bookTo=value;updateQuote();}),quote,request),
      ...offers.map(offer=>h('div.phone-offer',h('strong',offer.rider),h('span',stopLabel(offer.from)+' to '+stopLabel(offer.to)+' · '+cedis(offer.fare)),
        button('Accept ride','ride-accept',{id:offer.id},true))),driver);
    updateQuote();
    if(focused)screen.querySelector('select[aria-label="'+CSS.escape(focused)+'"]')?.focus();
  }
  function syncStrip(){
    const isDriving=ride?.phase==='moving'&&ride.role==='driver';
    pedal.hidden=!isDriving;
    strip.hidden=!ride&&!offers.length&&noticeTime<=performance.now();
    rideStatus.textContent=ride?(ride.phase==='moving'?stopLabel(ride.to):ride.phase==='waiting'?'Taxi at pickup':'Ride to '+stopLabel(ride.to)):
      offers.length?'Taxi request available':status.textContent;
  }
  async function createVehicle(id){
    const entry={model:null};
    vehicles.set(id,entry);
    try{
      asset??=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(taxiAsset.href);
      const source=await asset;
      if(vehicles.get(id)!==entry)return;
      let model=spare.pop();
      if(!model){
        const copy=source.scene.clone(true);
        copy.traverse(object=>{if(object.isMesh)object.material=object.material.clone();});
        model=roadCar(copy,{length:3.94,color:0x587c70,number:'GT 4109 R',taxi:true});
        await seatDriver(model,'neighbor');
      }
      if(vehicles.get(id)!==entry){spare.push(model);return;}
      entry.model=model;
      scene.add(model.group);
    }catch(error){console.warn('Taxi model unavailable',error);}
  }
  function updateVehicles(next){
    targets=next;
    for(const [id,entry] of vehicles){
      if(next.some(vehicle=>vehicle.id===id))continue;
      if(entry.model){entry.model.group.removeFromParent();spare.push(entry.model);}
      vehicles.delete(id);
    }
    for(const vehicle of next)if(!vehicles.has(vehicle.id))void createVehicle(vehicle.id);
  }
  function ownCar(){return me===null?null:targets.find(v=>v.driver===me||v.rider===me);}
  return {
    open,inCar:id=>targets.some(vehicle=>vehicle.rider===id||vehicle.driver===id),
    welcome(id){
      const car=ownCar();
      if(car&&ride)position(rideStops[ride.from].x,rideStops[ride.from].walkZ,Math.PI/2,'exit');
      me=id;ride=null;offers=[];duty=false;held=false;assigned=false;
      updateVehicles([]);syncStrip();showRides();
      if(id!==null)command('ride-sync');
    },
    receive(message){
      if(message.t==='ride-state'){
        duty=message.duty;ride=message.ride;offers=message.offers;
        syncStrip();showRides();
      }else if(message.t==='ride-note')notice(message.message);
      else if(message.t==='ride-vehicles')updateVehicles(message.vehicles);
      else if(message.t==='ride-exit'){assigned=false;held=false;position(message.x,message.z,Math.PI/2,'exit');}
    },
    step(dt,input){
      const car=ownCar();
      if(!car){assigned=false;return false;}
      const model=vehicles.get(car.id)?.model;
      const from=model?.group.position;
      const yaw=model?.group.rotation.y??car.yaw;
      position(from?.x??car.x,from?.z??car.z,yaw,assigned?'aboard':'board');
      assigned=true;
      if(ride?.role==='driver'){
        const throttle=held||input;
        lastInput+=dt;
        if(throttle!==previous||lastInput>.23){command('ride-control',{throttle});lastInput=0;previous=throttle;}
      }
      return true;
    },
    render(dt,hour){
      for(const car of targets){
        const entry=vehicles.get(car.id),model=entry?.model;
        if(!model)continue;
        const {group}=model;
        if(!entry.drawn){entry.drawn=true;group.position.set(car.x,-.067,car.z);group.rotation.y=car.yaw;entry.opening=0;}
        group.position.x=THREE.MathUtils.damp(group.position.x,car.x,13,dt);
        group.position.z=THREE.MathUtils.damp(group.position.z,car.z,13,dt);
        const turn=Math.atan2(Math.sin(car.yaw-group.rotation.y),Math.cos(car.yaw-group.rotation.y));
        group.rotation.y+=turn*Math.min(1,dt*10);
        entry.opening=THREE.MathUtils.damp(entry.opening,Number(car.door),7,dt);
        model.setDoor?.(entry.opening);
        model.lights(car.speed<.2,hour<6||hour>18);
        for(const {pivot,radius} of model.wheels)pivot.rotation.x=(pivot.rotation.x+car.speed*dt/radius)%(Math.PI*2);
      }
      if(noticeTime&&noticeTime<=performance.now()){noticeTime=0;syncStrip();}
    },
  };
}
