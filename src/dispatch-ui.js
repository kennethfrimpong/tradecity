import { gameLobby,resultAction, resultPresenter } from './match-presentation.js';
import * as THREE from 'three';
import { cedis, h } from './business/kit.js';
import { atDispatch, dispatchLane, dispatchPavement, dispatchStops } from './dispatch-route.js';
import { activityInvite, recreationHeader, weeklyScoreRows } from './terrace-ui.js';
import { trotro } from './street-minibus.js';
import { actor } from './visit-people.js';

const control = (label,onclick,primary=false,disabled=false) =>
  h('button',{type:'button',className:primary?'rec-primary':'rec-control',onclick,disabled},label);
const roles=['driver','mate'];
const controlName={driver:'Driver',mate:'Mate'};

export function createDispatchUI({button,dialog,hud,player,scene,physics,send,room,onOpen,onClose,position,resultMusic,cue}) {
  let state=null, role=null, bus=null, connected=false, model, collider, lastInput=0, lastSend=0, held=0;
  let notice='', result=null, ranking=false, board=null, old, latest, applied=false, cast=[], castLoading=false, lastPose=null;
  const present=resultPresenter(resultMusic);
  const active=()=>Boolean(role&&state&&state.phase!=='lobby');
  const sendAction=action=>send({t:'dispatch-action',action});
  const routeLine=(stop=-1)=>h('ol.dispatch-stops',{'aria-label':'Route 01 stops'},dispatchStops.map(({name},index)=>
    h('li',{dataset:{visited:index<stop},'aria-current':index===stop?'step':undefined},h('i',{'aria-hidden':'true'}),h('span',name))));
  function draw(){
    if(!dialog.open)return;
    const heading=recreationHeader(dialog,'Route 01 · Junction Road','Trotro Dispatch','dispatch-title');
    let content;
    if(ranking)content=connected?weeklyScoreRows(board,'No crews have completed a ranked shift this week.'):h('div.rec-content',h('p','Connect to see the weekly standings.'));
    else if(result){
      content=present(result,{tone:'complete',game:'trotro_dispatch',title:'Route complete',ranked:true,board,rank:board?.placement,rankLabel:'Accra weekly crew rank',
        stats:[[result.boarded,'Passengers'],[cedis(result.fares),'Demo fares'],[result.hardBrakes,'Hard brakes']],
        actions:[resultAction('Back to the street','back',()=>{result=null;dialog.close();},true),resultAction('Rankings','ranks',()=>{
          ranking=true;if(connected)send({t:'dispatch-board'});draw();
        })]});
    } else if(active()) {
      content=h('div.rec-content',h('p','End the shift for both crew members?'),
        control('Keep going',()=>dialog.close(),true),control('End shift',()=>{send({t:'dispatch-leave'});dialog.close();}));
    } else {
      const openShift=!state||state.phase==='lobby';
      const crew=h('div.dispatch-roles',roles.map((key,i)=>h('section',
          h('h2',controlName[key]),h('p',key==='driver'?'Move the bus and brake at each stop.':'Call the route, board passengers, collect fares and signal the driver.'),
          state?.names[i]?h('b',state.names[i]+(role===key?' (you)':'')):
            control('Choose '+controlName[key],()=>send({t:'dispatch-claim',role:key}),false,!connected||!openShift))));
      content=gameLobby({game:'dispatch',detail:'Run Junction Road as driver and mate.',connected,board,mode:'Weekly crew standings',
        primary:crew,secondary:[routeLine(),role==='driver'?control('Start shift',()=>send({t:'dispatch-start'}),true,!state?.names.every(Boolean)):null,
          role==='mate'?h('p.rec-muted','The driver starts when both players are here.'):null,role?control('Leave crew',()=>send({t:'dispatch-leave'})):null],
        invite:connected&&openShift?activityInvite(room(),'trotro-dispatch','Trotro Dispatch invite link'):null,
        rankings:control('Full standings',()=>{ranking=true;if(connected)send({t:'dispatch-board'});draw();})});
    }
    dialog.replaceChildren(heading,content,h('footer.rec-footer',
      ranking?control('Back to dispatch',()=>{ranking=false;draw();}):!active()?control('Rankings',()=>{
        ranking=true;board=null;if(connected)send({t:'dispatch-board'});draw();
      }):null,h('span',{role:'status'},notice)));
  }
  function open(){
    if(dialog.open)return;
    ranking=false;onOpen();dialog.showModal();if(connected&&!board)send({t:'dispatch-board'});draw();
    dialog.querySelector('h1')?.focus();
  }
  function press(label,input){
    const node=control(label,()=>{},input===1);
    const release=()=>{if(held===input)held=0;node.setAttribute('aria-pressed','false');};
    node.setAttribute('aria-pressed','false');
    node.addEventListener('pointerdown',event=>{node.setPointerCapture(event.pointerId);held=input;node.setAttribute('aria-pressed','true');});
    for(const event of ['pointerup','pointercancel','lostpointercapture','blur'])node.addEventListener(event,release);
    for(const [event,fn] of [['keydown',()=>{held=input;node.setAttribute('aria-pressed','true');}],['keyup',release]]){
      node.addEventListener(event,e=>{if(e.code==='Space'||e.key==='Enter'){e.preventDefault();fn();}});
    }
    return node;
  }
  const brake=press('Brake',-1), accelerator=press('Accelerate',1);
  const crewLabel=h('small'),destination=h('strong'),drivingDetail=h('span'),telemetry=h('output');
  const passengers=h('span.dispatch-count');
  const controls=h('div.dispatch-controls');
  const route=h('div.dispatch-current-route');
  const banner=h('div.dispatch-banner',h('div',crewLabel,destination),telemetry,
    h('button.dispatch-end',{type:'button','aria-label':'Shift options',onclick:open},'⋯'));
  const detail=h('p.dispatch-detail',drivingDetail,' ',passengers);
  function drawHud(){
    hud.hidden=!active();
    if(!active()){hud.replaceChildren();held=0;return;}
    if(!banner.isConnected)hud.replaceChildren(banner,route,detail,controls);
    const {phase,stop,open:door,waiting,calls,off,unpaid,ready,served,signal,signalled,count}=state;
    crewLabel.textContent=controlName[role]+' · Route 01';
    destination.textContent=(phase==='driving'?'Next · ':'')+dispatchStops[stop].name;
    if(route.dataset.stop!==String(stop)){route.dataset.stop=String(stop);route.replaceChildren(routeLine(stop));}
    drivingDetail.textContent=phase==='driving'?signal||'':'At the stop';
    passengers.textContent=count+' onboard'+(role==='mate'?' · '+cedis(state.fares)+' demo fares':'');
    const action=(label,type,disabled=false)=>control(label,()=>sendAction(type),true,disabled);
    if(role==='driver'&&(phase==='driving'||ready&&served)){
      // The stop-to-drive update must keep the pressed touch button in the document.
      if(controls.firstElementChild!==brake)controls.replaceChildren(brake,accelerator);
      return;
    }
    held=0;
    let actions;
    if(role==='driver')actions=[h('span.dispatch-instruction',signal||'Waiting for the mate to clear the stop.')];
    else if(phase==='driving')actions=[unpaid?action('Collect '+cedis(unpaid*250),'fares'):null,
      action('Call next stop','signal',signalled)];
    else if (served && ready) actions=[h('span.dispatch-instruction','Ready to depart.')];
    else if(off)actions=[door?action('Let '+off+' off','alight'):action('Open door','floor')];
    else if(waiting&&!calls)actions=[action('Call destination','call')];
    else if(waiting)actions=[door?action('Board '+waiting,'board'):action('Open door','floor')];
    else if(door)actions=[action('Close door','floor')];
    else actions=[unpaid?action('Collect '+cedis(unpaid*250),'fares'):null,
      action(stop===dispatchStops.length-1?'Finish shift':'Signal ready','ready',Boolean(unpaid))];
    controls.replaceChildren(...actions.filter(Boolean));
  }
  function buildModel(){
    if(model)return;
    model=trotro({color:0xd7c69e,routeName:'MALL  •  EAST JUNCTION',number:'GT 4501 A'});
    model.group.userData.vehicle=true;
    model.group.rotation.y=Math.PI/2;
    model.group.visible=false;
    scene.add(model.group);
    collider=physics.movingObstacle(-110,-80,model.length,model.w,model.height);
  }
  function warmCast(){
    if(castLoading)return;
    castLoading=true;
    Promise.all(['neighbor','visitor','reader','customer','browser','visitor','customer','reader'].map(async (look,i)=>{
      const person=await actor(scene,look,'Idle',{rides:true,gait:i%2?'stroll':'measured'});
      person.group.visible=false;
      person.contact.visible=false;
      person.body.traverse(mesh=>{if(mesh.isMesh)mesh.castShadow=false;});
      return {person};
    })).then(people=>{cast=people;}).catch(error=>console.warn('Dispatch passengers could not load:',error));
  }
  function drawCast(dt,visual){
    for(const [index,{person}] of cast.entries()){
      const slot=index-2;
      const rider=slot>=0&&slot<bus.riders;
      const queued=bus.phase==='stop'&&slot>=bus.riders&&slot<bus.riders+bus.waiting;
      const inBus=index<2||rider;
      const {group}=person;
      group.visible=inBus||queued;
      if(!group.visible) continue;
      const destination=dispatchStops[bus.stop];
      if(inBus){
        const row=slot<0?0:1+Math.floor(slot/2);
        const xOffset=slot===-2?1.14:slot===-1?.05:-.45-(row-1)*.48;
        const side=slot===-2?-.35:slot===-1?.47:slot%2===0?-.39:.32;
        group.position.set(visual.x+xOffset,.45,dispatchLane+side);
        group.rotation.y=-Math.PI/2;
        person.animate(dt,0,0,1);
      } else {
        group.position.set(destination.x+.15+(slot-bus.riders)*.57,.006,dispatchPavement+.28+(slot%2)*.24);
        group.rotation.y=.45;
        person.animate(dt,0);
      }
    }
  }
  function vehicle(next){
    bus=next;
    if(bus){
      buildModel();
      warmCast();
      const time=performance.now();
      old=latest&&time-latest.at<340?latest:null;
      latest={...bus,at:time};
      updateHudTelemetry();
    } else {
      if(model){model.group.visible=false;collider(-110,-80,true);}
      for(const {person} of cast)person.group.visible=false;
      old=latest=null;
      lastPose=null;
    }
  }
  function updateHudTelemetry(){
    if(!active()||!bus)return;
    const stop=dispatchStops[bus.stop];
    const remaining=Math.max(0,Math.round(stop.x-bus.x));
    telemetry.textContent=bus.phase==='driving'?`${Math.round(bus.speed*3.6)} km/h · ${remaining} m`:'Stopped';
  }
  function render(dt,hour){
    if(!bus||!model)return;
    const blend=old?THREE.MathUtils.clamp((performance.now()-120-old.at)/(latest.at-old.at||1),0,1):1;
    const x=old?THREE.MathUtils.lerp(old.x,latest.x,blend):latest.x;
    const speed=old?THREE.MathUtils.lerp(old.speed,latest.speed,blend):latest.speed;
    model.group.visible=true;
    model.group.position.set(x,-.067,dispatchLane);
    model.opening=THREE.MathUtils.damp(model.opening,bus.open?1:0,5,dt);
    model.setDoor(model.opening);
    model.lights(bus.braking,hour>=18.6||hour<6);
    if(lastPose!==null)for(const {pivot,radius} of model.wheels)pivot.rotation.x=(pivot.rotation.x+(x-lastPose)/radius)%(Math.PI*2);
    lastPose=x;
    collider(x,dispatchLane);
    drawCast(dt,{x,speed});
    if(active()){
      position(x,dispatchLane,Math.PI/2,applied?'aboard':'board');
      applied=true;
    }
  }
  function update(){
    button.hidden=active()||!(atDispatch(player.x,player.z,player.y)||result);
    button.lastElementChild.textContent=result?'Shift results':'Trotro Dispatch';
  }
  button.onclick=open;
  window.addEventListener('blur',()=>{held=0;});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)held=0;});
  dialog.addEventListener('close',onClose);
  return {
    connection(available){
      if(active()&&bus)position(bus.x,dispatchPavement,Math.PI/2,'exit');
      state=null;role=null;held=0;applied=false;vehicle(null);connected=available;
      draw();drawHud();
      if(available)send({t:'dispatch-sync'});
    },
    receive(message){
      if(message.t==='dispatch-state'){
        const aboard=active();
        if(aboard&&message.state&&message.role===role){
          if(message.state.fares>state.fares)cue?.('fare');
          if(state.phase==='driving'&&message.state.phase==='stop')cue?.('stop');
        }
        state=message.state;role=message.role;
        if(!aboard&&active()&&dialog.open)dialog.close();
        draw();drawHud();updateHudTelemetry();
      } else if(message.t==='dispatch-board'){board=message;draw();}
      else if(message.t==='dispatch-bus')vehicle(message.bus);
      else if(message.t==='dispatch-note'){notice=message.reason;draw();}
      else if(message.t==='dispatch-exit'){
        if(applied||bus)position(message.x,message.z,Math.PI/2,'exit');
        applied=false;result=message.summary;notice=message.reason??'';
        const wasOpen=dialog.open;
        if((result||notice)&&!wasOpen)open();
        if(wasOpen)draw();
      }
    },
    step(dt,input,paused){
      if(!active()||!bus)return false;
      if(role==='driver'){
        const next=paused?0:held||input;
        lastSend+=dt;
        if(next!==lastInput||lastSend>.16){send({t:'dispatch-control',input:next});lastInput=next;lastSend=0;}
      }
      return true;
    },
    sound:()=>bus&&{id:90,x:bus.x,z:dispatchLane,speed:bus.speed,pace:6.6,trotro:true,door:model?.opening??0,blocked:bus.braking},
    inCar:id=>Boolean(bus&&(bus.driver===id||bus.mate===id)),
    obstacle:()=>bus&&{x:model.group.position.x,z:dispatchLane,length:model.length,dir:1,speed:bus.speed},
    render,update,info:()=>({connected,role,state,bus,result}),
  };
}
