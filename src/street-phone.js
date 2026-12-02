import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { roadCar,seatDriver } from './traffic-vehicle.js';
import { clear,h,cedis } from './business/kit.js';
import { rideFare,ridePlate,rideRoute,rideStops } from '../server/ride-stops.mjs';
import { createHandset } from './handset.js';
import './street-phone.css';

const taxiAsset=new URL('./assets/streetlife/osu-door-taxi.glb',import.meta.url);
const action=(label,onclick,primary=false)=>h('button.handset-action'+(primary?'.handset-primary':''),{type:'button',onclick},label);
const stopLabel=id=>rideStops[id].name;

export function createStreetPhone({dialog,strip,scene,send,player,position,routeTo,handsetOptions}) {
  const screen=h('div.phone-screen');
  const status=h('p.phone-status',{role:'status'});
  const rideStatus=h('span',{role:'status'});
  const openRide=action('GoJunction',()=>handset.open('rides'));
  const board=action('Board taxi',()=>command('ride-board'),true);
  const pedal=action('Hold to drive',()=>{},true);
  pedal.style.touchAction='none';
  clear(strip,rideStatus,openRide,board,pedal);
  let held=false;
  pedal.onpointerdown=event=>{
    if(event.button!==0)return;
    pedal.setPointerCapture(event.pointerId);
    held=true;
  };
  for(const type of ['pointerup','pointercancel','lostpointercapture'])pedal.addEventListener(type,()=>{held=false;});
  window.addEventListener('blur',()=>{held=false;});
  let me=null,duty=false,ride=null,offers=[],targets=[],lastInput=0,previous=false,bookFrom='',bookTo='',noticeTime=0;
  let review=false, cancelling=false, pending=false, receipt=null, map=null, telemetry=null;
  const vehicles=new Map(), spare=[];
  let asset, assigned=false;
  const handset=createHandset({dialog,player,rides:screen,status,renderRides:showRides,...handsetOptions});
  function command(t,body={}){
    if(!send({t,...body})){pending=false;notice('Join the shared street to use rides.');return false;}
    return true;
  }
  function notice(text){
    noticeTime=performance.now()+6500;
    status.textContent=text;
    syncStrip();
  }
  function button(label,t,body,primary){
    return action(label,()=>command(t,body),primary);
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
  const atPickup=stop=>Math.abs(player.y)<1&&Math.hypot(player.x-stop.x,player.z-stop.walkZ)<4.1;
  function routeCard(from,to){
    return h('div.ride-route',h('div',h('small','Pickup'),h('strong',stopLabel(from))),
      h('div',h('small','Destination'),h('strong',stopLabel(to))));
  }
  function mapView(from,to){
    const canvas=h('canvas.ride-map',{width:560,height:220,'aria-label':'Route from '+stopLabel(from)+' to '+stopLabel(to)});
    const stops=[rideStops[from],rideStops[to]];
    const left=Math.min(...stops.map(p=>p.x))-17, right=Math.max(...stops.map(p=>p.x))+13;
    const X=x=>25+(x-left)*510/(right-left), Z=z=>108+(z-stops[0].z)*9;
    const colors=['#146951','#ce5736'];
    const paths=rideRoute(from,to);
    map={canvas,draw(car){
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='#e3ebdf';ctx.fillRect(0,0,560,220);
      ctx.fillStyle='#f6f3e7';ctx.fillRect(0,52,560,113);
      ctx.fillStyle='#d7dece';
      for(let x=24;x<560;x+=62){ctx.fillRect(x,12,38,24);ctx.fillRect(x+17,183,36,23);}
      ctx.strokeStyle='#d3d7c7';ctx.setLineDash([8,7]);ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(0,Z(13.2));ctx.lineTo(560,Z(13.2));ctx.stroke();ctx.setLineDash([]);
      ctx.strokeStyle='#146951';ctx.lineWidth=6;ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath();
      paths.forEach(([x,z],i)=>i?ctx.lineTo(X(x),Z(z)):ctx.moveTo(X(x),Z(z)));ctx.stroke();
      const pin=(x,y,color,size)=>{ctx.beginPath();ctx.arc(x,y,size,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='#fffdf2';ctx.lineWidth=3;ctx.stroke();};
      stops.forEach((p,i)=>pin(X(p.x),Z(p.z),colors[i],10));
      if(car)pin(X(car.x),Z(car.z),'#252442',9);
      ctx.font='700 17px system-ui';ctx.fillStyle='#53675a';ctx.textAlign='center';ctx.fillText('Junction Road',280,145);
    }};
    map.draw(targets.find(v=>v.id===ride?.id));
    return canvas;
  }
  function showRides(){
    if(!dialog.open||!screen.isConnected)return;
    map=null;telemetry=null;
    const focused=document.activeElement?.getAttribute('aria-label');
    if(!me){clear(screen,h('h2','Rides'),h('p','Join the shared street to book or drive.'));return;}
    if(ride){
      const driver=ride.role==='driver',stop=rideStops[ride.from];
      const ready=ride.phase==='waiting'&&!driver, start=ride.phase==='boarded'&&driver;
      const go=action('Walk to pickup',()=>{
        if(routeTo(ride.from))dialog.close();
        else notice('Move onto a walking path to get directions, or head to '+stop.name+'.');
      },true);
      const headings={matching:'Finding a taxi',pickup:'Taxi on the way',waiting:'Taxi at pickup',boarded:driver?'Rider on board':'You’re on board',moving:'On the way'};
      const instructions={
        matching:'Looking for drivers in this street.',
        pickup:driver?'Meet your rider at the pickup point.':'Head to your pickup point while the taxi approaches.',
        waiting:driver?'Waiting for the rider to board.':'Your taxi is at the pickup point.',
        boarded:driver?'Take the wheel once you reach the pickup.':'Waiting for '+ride.driver+'.',
        moving:driver?'Hold W, push the stick forward, or hold Drive. Release to brake.':'You can close the phone and watch the ride.',
      };
      telemetry=h('span.ride-telemetry');
      const primary=ride.phase==='moving'?action(driver?'Return to driving':'Return to ride',()=>dialog.close(),true):
        ready&&atPickup(stop)?button('Board taxi','ride-board',{},true):
        start&&atPickup(stop)?button('Take the wheel','ride-start',{},true):
        ride.phase==='pickup'||ready||start?go:null;
      const endLabel=ride.phase==='moving'?'End ride':'Cancel ride';
      clear(screen,h('div.ride-heading',h('h2',headings[ride.phase]),telemetry),mapView(ride.from,ride.to),routeCard(ride.from,ride.to),
        ride.phase!=='matching'?h('div.ride-vehicle',h('div',h('small',driver?'Rider':'Driver'),h('strong',driver?ride.rider:ride.driver)),
          h('div',h('small','City taxi'),h('strong.ride-plate',ridePlate(ride.id)))):null,
        h('p.ride-instruction',instructions[ride.phase]),h('div.ride-fare',h('small','Demo fare'),h('strong',cedis(ride.fare))),
        h('div.phone-buttons',cancelling?h('div.ride-confirm',h('p',endLabel+'?'),
          action('Keep ride',()=>{cancelling=false;showRides();}),button('Yes, '+endLabel.toLowerCase(),'ride-cancel')):
          [primary,action(endLabel,()=>{cancelling=true;showRides();})]));
      updateRideMap();
      return;
    }
    bookFrom ||= closestStop();
    if(review){
      const request=action(pending?'Requesting…':'Request taxi',()=>{
        if(pending)return;
        pending=true;
        command('ride-book',{from:bookFrom,to:bookTo});
        showRides();
      },true);
      request.disabled=pending;
      clear(screen,h('h2','Review your ride'),mapView(bookFrom,bookTo),routeCard(bookFrom,bookTo),
        h('div.ride-fare',h('div',h('strong','City taxi'),h('small','Demo fare · No charge')),h('strong',cedis(rideFare(bookFrom,bookTo)))),
        h('div.phone-buttons',request,action('Change stops',()=>{review=false;showRides();})));
      return;
    }
    const driver=button(duty?'Go off duty':'Drive a taxi','ride-duty',{enabled:!duty});
    const next=action('Review ride',()=>{review=true;receipt=null;showRides();},true);
    next.disabled=!bookTo||bookTo===bookFrom;
    clear(screen,h('h2',duty?'Driver desk':'Where to?'),
      receipt&&!duty?h('div.ride-fare',h('div',h('small','Ride complete'),h('strong',stopLabel(receipt.to))),h('strong',cedis(receipt.fare))):null,
      duty?h('p.ride-duty',offers.length?'Ride requests in this street':'On duty · Waiting for ride requests'):
      h('div.phone-form',select('Destination',bookTo,value=>{bookTo=value;showRides();}),
        select('Pickup',bookFrom,value=>{bookFrom=value;showRides();}),next),
      ...offers.map(offer=>h('div.phone-offer',h('strong',offer.rider),routeCard(offer.from,offer.to),h('span',cedis(offer.fare)+' demo fare'),
        button('Accept ride','ride-accept',{id:offer.id},true))),driver);
    if(focused)screen.querySelector('select[aria-label="'+CSS.escape(focused)+'"]')?.focus();
  }
  function syncStrip(){
    const isDriving=ride?.phase==='moving'&&ride.role==='driver';
    pedal.hidden=!isDriving;
    board.hidden=!ride||ride.phase!=='waiting'||ride.role==='driver'||!atPickup(rideStops[ride.from]);
    strip.hidden=!ride&&!offers.length&&noticeTime<=performance.now();
    rideStatus.textContent=ride?(ride.phase==='moving'?stopLabel(ride.to):ride.phase==='waiting'?'Taxi at pickup':'Ride to '+stopLabel(ride.to)):
      offers.length?'Taxi request available':status.textContent;
    handset.alert(strip.hidden?'':rideStatus.textContent);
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
        model=roadCar(copy,{length:3.94,color:0x587c70,number:ridePlate(id),taxi:true});
        await seatDriver(model,'neighbor');
      }else model.setPlate(ridePlate(id));
      if(vehicles.get(id)!==entry){spare.push(model);return;}
      entry.model=model;
      scene.add(model.group);
    }catch(error){console.warn('Taxi model unavailable',error);}
  }
  function updateVehicles(next){
    targets=next;
    const now=performance.now();
    for(const [id,entry] of vehicles){
      if(next.some(vehicle=>vehicle.id===id))continue;
      if(entry.model){entry.model.group.removeFromParent();spare.push(entry.model);}
      vehicles.delete(id);
    }
    for(const vehicle of next){
      if(!vehicles.has(vehicle.id))void createVehicle(vehicle.id);
      const entry=vehicles.get(vehicle.id);
      const previous=entry.latest;
      if(previous&&now-previous.at<350)entry.previous=previous;
      else entry.previous=null;
      entry.latest={at:now,...vehicle};
    }
  }
  function ownCar(){return me===null?null:targets.find(v=>v.driver===me||v.rider===me);}
  function updateRideMap(){
    if(!map?.canvas.isConnected||!dialog.open||!ride)return;
    const car=targets.find(v=>v.id===ride.id);
    map.draw(car);
    if(telemetry)telemetry.textContent=car?.remaining>0?(ride.phase==='moving'?car.remaining+' m to go':car.remaining+' m away'):'';
  }
  return {
    open:handset.open,back:handset.back,radioPlaying:handset.radioPlaying,
    inCar:id=>targets.some(vehicle=>vehicle.rider===id||vehicle.driver===id),
    welcome(id){
      const car=ownCar();
      if(car&&ride)position(rideStops[ride.from].x,rideStops[ride.from].walkZ,Math.PI/2,'exit');
      me=id;ride=null;offers=[];duty=false;held=false;assigned=false;review=false;cancelling=false;pending=false;
      updateVehicles([]);syncStrip();showRides();
      if(id!==null)command('ride-sync');
    },
    receive(message){
      if(message.t==='ride-state'){
        if(message.ride?.phase!==ride?.phase){cancelling=false;if(message.ride)review=false;}
        pending=false;
        duty=message.duty;ride=message.ride;offers=message.offers;
        syncStrip();showRides();
      }else if(message.t==='ride-note'){pending=false;notice(message.message);showRides();}
      else if(message.t==='ride-vehicles'){updateVehicles(message.vehicles);updateRideMap();}
      else if(message.t==='ride-exit'){
        if(message.completed){receipt=ride;bookFrom='';bookTo='';}
        assigned=false;held=false;
        position(message.x,message.z,Math.PI/2,'exit');
      }
    },
    step(dt,input){
      const car=ownCar();
      if(!car){assigned=false;return false;}
      if(ride?.role==='driver'){
        const throttle=held||input;
        lastInput+=dt;
        if(throttle!==previous||lastInput>.23){command('ride-control',{throttle});lastInput=0;previous=throttle;}
      }
      return true;
    },
    render(dt,hour){
      handset.tick();
      if(ride?.phase==='waiting'&&ride.role!=='driver'){
        const show=atPickup(rideStops[ride.from]);
        if(board.hidden===show){board.hidden=!show;showRides();}
      }
      const viewTime=performance.now()-135;
      for(const car of targets){
        const entry=vehicles.get(car.id),model=entry?.model;
        if(!model)continue;
        const {group}=model;
        const latest=entry.latest, previous=entry.previous??latest;
        const alpha=THREE.MathUtils.clamp((viewTime-previous.at)/Math.max(1,latest.at-previous.at),0,1.25);
        const x=THREE.MathUtils.lerp(previous.x,latest.x,alpha), z=THREE.MathUtils.lerp(previous.z,latest.z,alpha);
        const delta=latest.yaw-previous.yaw;
        const yaw=previous.yaw+Math.atan2(Math.sin(delta),Math.cos(delta))*Math.min(1,alpha);
        if(!entry.drawn){entry.drawn=true;group.position.set(x,-.067,z);group.rotation.y=yaw;entry.opening=0;}
        group.position.x=THREE.MathUtils.damp(group.position.x,x,24,dt);
        group.position.z=THREE.MathUtils.damp(group.position.z,z,24,dt);
        const turn=Math.atan2(Math.sin(yaw-group.rotation.y),Math.cos(yaw-group.rotation.y));
        group.rotation.y+=turn*(1-Math.exp(-dt*18));
        entry.opening=THREE.MathUtils.damp(entry.opening,Number(car.door),7,dt);
        model.setDoor?.(entry.opening);
        model.lights(car.speed<.2,hour<6||hour>18);
        for(const {pivot,radius} of model.wheels)pivot.rotation.x=(pivot.rotation.x+car.speed*dt/radius)%(Math.PI*2);
      }
      const car=ownCar();
      if(car){
        const entry=vehicles.get(car.id), model=entry?.drawn?entry.model:null;
        position(model?.group.position.x??car.x,model?.group.position.z??car.z,model?.group.rotation.y??car.yaw,assigned?'aboard':'board');
        assigned=true;
      }
      if(noticeTime&&noticeTime<=performance.now()){noticeTime=0;syncStrip();}
    },
  };
}
