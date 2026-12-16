import {pulse} from './game-touch.js';
import * as THREE from 'three';
import { scoutFrame,golfDrag } from './golf-scout.js';
import { golfSwing } from './lakeside-course-life.js';
import { actor } from './visit-people.js';
import { dressStreetPerson } from './street-wardrobe.js';
import { h } from './business/kit.js';
import { ballRadius,golfClubs,golfClubFor,golfHeight,golfSurface,groundAt,lakesideHoles,simulateGolfShot } from './lakeside-golf-rules.js';
import { ballPoint,shotArt } from './lakeside-shot-art.js';
import './lakeside-golf.css';

const rad=Math.PI/180,clamp=THREE.MathUtils.clamp;
const deltaAngle=a=>((a+540)%360)-180;
const scoreName=n=>({'-3':'Albatross','-2':'Eagle','-1':'Birdie',0:'Par',1:'Bogey',2:'Double bogey'}[n]??(n>0?'+'+n:String(n)));
const button=(label,fn)=>h('button',{type:'button',onclick:fn},label);
const fmt=n=>n>0?'+'+n:n===0?'E':String(n);
function stance(ball,dx,dz){
  const yaw=Math.atan2(-dz,-dx);
  return {x:ball.x-Math.sin(yaw)*.74,z:ball.z+Math.cos(yaw)*.74,yaw};
}
function swingAngle(t,putt){
  const amplitude=putt?.35:1.8;
  if(t<.66)return amplitude*Math.sin(t/.66*Math.PI/2);
  if(t<=1)return amplitude*Math.cos((t-.66)/.34*Math.PI/2);
  return -amplitude*Math.sin(Math.min(1,(t-1)/.48)*Math.PI/2);
}

export function createLakesideGolfView(scene,player,goTo,leave,golfer,services){
  const scope=new AbortController(),events={signal:scope.signal},reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let view,seat,move,names,locked=false,key,club='iron',angle=0,power=80,spin=0,curve=0;
  let wasDriving=false,detail=false,magnification=1,lie,second;
  const readyToAim=()=>addressing||aerial;
  function choose(id){
    if(id==='putter'&&lie==='sand')return;
    club=id;dirty=true;setTools(false);refresh();
  }
  let addressing=false,aerial=false,assisted=false,gaugeStart=null,windup=null,replay=null,dirty=true;
  try{assisted=localStorage.getItem('tc.golf.oneTap')==='yes';}catch{}
  let npc,npcClub,npcLoading=false,disposed=false,rigClub,wearer,ready=false,drag,previousTime=0,notice='';
  const group=new THREE.Group();scene.add(group);
  const art=shotArt(group),geo=new THREE.SphereGeometry(ballRadius,16,12);
  const balls=['#fff9ea','#ffc950','#dba4fc','#76eee0'].map(color=>{
    const ball=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:.33,emissive:color,emissiveIntensity:.36}));group.add(ball);return ball;
  });
  const holeLabel=h('strong'),phase=h('span',{role:'status'}),windLabel=h('span.golf-wind'),readout=h('output'),scores=h('ul');
  const bag=h('div.golf-bag',{'aria-label':'Club bag'},Object.entries(golfClubs).map(([id,c])=>{
    const b=button(c.short,()=>choose(id));b.dataset.club=id;b.title=c.name;
    b.setAttribute('aria-label',c.name+' '+(c.carry||c.roll)+' metres');
    b.append(h('small',(c.carry||c.roll)+' m'));return b;
  }));
  const overview=button('Course view',()=>{
    aerial=!aerial;detail=false;magnification=1;gaugeStart=null;drag=second=null;refresh();
  });
  function zoomBy(factor){
    magnification=clamp(magnification*factor,.7,3);
    zoomLevel.textContent=Math.round(magnification*100)+'%';
  }
  const zoomLevel=h('output','100%');
  const zoom=button('Green',()=>{detail=!detail;magnification=1;refresh();});
  const forecast=h('span.golf-forecast');
  const fine=()=>club==='putter'?.2:1;
  const approach=button('Go to ball',()=>{
    if(addressing){addressing=false;gaugeStart=null;aerial=false;}
    else{
      const ball=ballPoint(lakesideHoles[view.hole],...view.positions[seat]),s=playerStance();
      addressing=goTo(s.x,s.z,ball.y,s.yaw);aerial=false;
    }
    refresh();
  });
  function adjust(a,p){
    angle=Math.round(deltaAngle(angle+a*lakesideHoles[view.hole].direction)*10)/10;power=clamp(Math.round(power+p),1,100);dirty=true;refresh();
  }
  function cycle(value){return value===0?.65:value>0?-.65:0;}
  const shape=button('Straight',()=>{curve=cycle(curve);dirty=true;refresh();});
  const rotation=button('Neutral spin',()=>{spin=cycle(spin);dirty=true;refresh();});
  const assist=button('One-tap swing',()=>{assisted=!assisted;gaugeStart=null;try{localStorage.setItem('tc.golf.oneTap',assisted?'yes':'no');}catch{}refresh();});
  const meter=h('div.golf-meter',{'aria-hidden':'true'},h('b'));
  const icon=path=>{
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const line=document.createElementNS(svg.namespaceURI,'path');
    line.setAttribute('d',path);svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.append(line);return svg;
  };
  const flag=icon('M7 20V3l11 4-11 4M4 21h7');
  const mapIcon=icon('M2 5l7-2 6 3 7-2v15l-7 2-6-3-7 2zM9 3v15m6 3V6');
  const clubIcon=icon('M19 2L9 19 Q8 22 4 21Q1 20 3 17L10 17M16 8l3-6');
  const swingIcon=icon('M4 15a8 8 0 1 1 16 0M8 21h8M12 17v4M9 11l2 2 4-5');
  const powerText=h('strong'),yardage=h('span'),bearing=h('span');
  const stats=h('div.shot-data',powerText,yardage,bearing);
  const clubText=h('strong');

  const swing=button('Swing',begin);swing.className='lakeside-swing';
  const trim=(text,label,fn)=>{const b=button(text,fn);b.setAttribute('aria-label',label);return b;};
  const scoutTools=h('div.golf-zoom',trim('−','Zoom out',()=>zoomBy(.8)),zoomLevel,trim('+','Zoom in',()=>zoomBy(1.25)),zoom);
  overview.className='golf-map';approach.className='golf-return';
  const keysHint=h('small.golf-shortcuts',matchMedia('(pointer:fine)').matches?'A/D aim · W/S power · Space swing':'Drag to aim · Pinch course view to zoom');
  const trims=h('div.golf-trims',
    trim('‹','Aim left',()=>adjust(-fine(),0)),trim('›','Aim right',()=>adjust(fine(),0)),forecast,
    trim('−','Less power',()=>adjust(0,-1)),trim('+','More power',()=>adjust(0,1)));
  const setting=h('details.golf-settings',h('summary','Shot setup'),h('div',rotation,shape,assist),
    h('small','Drag sideways to aim and up for power. Use A/D and ↑/↓ on a keyboard. Time contact in the gold zone. Putts take one tap.'));
  const pinMark=h('span.scout-mark','Pin'),ballMark=h('span.scout-mark','Ball');
  const cursor=new THREE.Vector3();
  function projectMark(mark,point){
    cursor.copy(point).project(services.camera);
    mark.hidden=cursor.z>1||cursor.z< -1||Math.abs(cursor.x)>.96||Math.abs(cursor.y)>.96;
    if(!mark.hidden)mark.style.transform='translate('+Math.round((1+cursor.x)*innerWidth/2)+'px,'+Math.round((1-cursor.y)*innerHeight/2)+'px)';
  }
  const compact=matchMedia('(max-width: 700px), (max-height: 540px), (pointer:coarse)');
  const menu=h('details.golf-round-menu',h('summary',{'aria-label':'Round options'},'•••'),
    h('div',button('Walk course',()=>{menu.open=false;approach.click();}),h('strong','Scorecard'),h('ul'),button('Leave round',leave)));
  const more=button('Club',()=>setTools(!element.hasAttribute('data-tools')));
  more.className='golf-tools';
  more.setAttribute('aria-label','Choose club and adjust shot');
  more.setAttribute('aria-expanded','false');
  function setTools(open){
    element.toggleAttribute('data-tools',open);
    more.setAttribute('aria-expanded',String(open));
    if(!open)setting.open=false;
  }
  menu.addEventListener('toggle',()=>{if(menu.open)setTools(false);});
  window.addEventListener('pointerdown',e=>{
    if(!menu.contains(e.target))menu.open=false;
    if(!element.contains(e.target))setTools(false);
  },{...events,capture:true});
  const element=h('section.lakeside-golf',{'aria-label':'Lakeside Golf controls'},ballMark,pinMark,
    h('div.round-strip',flag,h('div.lakeside-hole',holeLabel,phase),menu),
    h('div.golf-wind-dial',icon('M12 2l7 18-7-4-7 4z'),windLabel),
    h('div.golf-nav',overview,approach),scoutTools,
    h('div.club-dock',more,stats),h('div.swing-dial',swing,meter),
    h('div.club-sheet',h('div.golf-readings',readout),bag,trims,setting),keysHint);
  function updateReadings(){
    powerText.textContent=power+'%';
    bearing.textContent=angle+'°';
    yardage.textContent=forecast.textContent.replace('Est. ','');
    stats.dataset.warning=forecast.dataset.warning;
    readout.textContent=golfClubs[club].name+' · '+power+'% · '+angle+'°';
    element.style.setProperty('--power',power+'%');
    const w=view?.wind?.[view?.hole];
    if(w)windLabel.previousElementSibling.style.transform='rotate('+(w.angle-(lakesideHoles[view.hole].direction<0?180-angle:angle))+'deg)';
  }
  document.body.append(element);document.body.dataset.lakesideRound='true';
  const cameraRig={position:new THREE.Vector3(),target:new THREE.Vector3(),up:new THREE.Vector3(0,1,0),golf:true,fov:55,far:520};
  const dest=new THREE.Vector3(),look=new THREE.Vector3();let cameraActive=false;
  function playerStance(){
    const hole=lakesideHoles[view.hole];
    return stance(ballPoint(hole,...view.positions[seat]),Math.cos(angle*rad)*hole.direction,Math.sin(angle*rad));
  }
  function refresh(){
    element.toggleAttribute('data-aerial',aerial);
    element.toggleAttribute('data-timing',gaugeStart!==null);
    if(aerial||gaugeStart!==null||!addressing)setTools(false);
    clubText.textContent=golfClubs[club].short;
    more.replaceChildren(clubIcon,clubText);
    scoutTools.hidden=!aerial;zoomBy(1);zoom.textContent=detail?'Ball + pin':'Green';overview.textContent=aerial?'Back':'Course view';overview.prepend(mapIcon);overview.setAttribute('aria-pressed',String(aerial));
    approach.textContent=addressing?'Walk course':'Go to ball';
    approach.classList.toggle('is-away',!addressing);
    const pt=bag.querySelector('[data-club=putter]');
    pt.disabled=lie==='sand';pt.title=pt.disabled?'Use a wedge in sand':'Putter';
    swing.textContent=gaugeStart!==null?'Strike':club==='putter'?'Putt':'Swing';
    swing.prepend(swingIcon);
    assist.setAttribute('aria-pressed',String(assisted));
    shape.textContent=curve===0?'Straight':curve>0?'Fade':'Draw';
    rotation.textContent=spin===0?'Neutral spin':spin>0?'Backspin':'Topspin';
    for(const b of bag.children)b.setAttribute('aria-pressed',String(b.dataset.club===club));
    updateReadings();
    meter.hidden=gaugeStart===null;
  }
  function timing(now){return (1-Math.cos((now-gaugeStart)/1100*2*Math.PI))*.5;}
  function begin(){
    if(!ready||windup||!addressing||services.driving()||services.paused())return;
    aerial=false;setTools(false);
    const now=performance.now();
    const timed=!assisted&&club!=='putter';
    if(timed&&gaugeStart===null){gaugeStart=now;refresh();return;}
    const miss=timed?timing(now)-.75:0;
    const shot={kind:'swing',club,power:clamp(Math.round(power*(1-Math.abs(miss)*.19)),1,100),
      angle:Math.round(deltaAngle(angle+miss*(club==='putter'?4:11))*10)/10,spin,curve};
    windup={start:now,impact:club==='putter'?410:680,shot,key,sent:false};gaugeStart=null;refresh();
    services.sound('whoosh',club==='putter'?.18:.6);
  }
  const canvas=services.canvas;
  canvas.addEventListener('wheel',e=>{
    if(!aerial||services.paused())return;
    e.stopImmediatePropagation();e.preventDefault();zoomBy(Math.exp(-e.deltaY*.0016));
  },{capture:true,passive:false,...events});
  canvas.addEventListener('pointerdown',e=>{
    if(!readyToAim()||(!aerial&&!ready)||e.button!==0||windup||gaugeStart!==null||services.paused())return;
    if(drag){
      if(!aerial||second)return;
      e.preventDefault();e.stopImmediatePropagation();canvas.setPointerCapture(e.pointerId);
      second={id:e.pointerId,x:e.clientX,y:e.clientY};
      drag.gap=Math.max(1,Math.hypot(drag.x-second.x,drag.y-second.y));return;
    }
    e.preventDefault();e.stopImmediatePropagation();canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,angle,power};
  },{capture:true,...events});
  canvas.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId&&second?.id!==e.pointerId)return;
    e.stopImmediatePropagation();
    const point=drag.id===e.pointerId?drag:second;
    point.x=e.clientX;point.y=e.clientY;
    if(second){
      const d=Math.max(1,Math.hypot(drag.x-second.x,drag.y-second.y));
      zoomBy(d/drag.gap);drag.gap=d;return;
    }
    if(!ready)return;
    const delta=golfDrag(e.clientX-drag.x0,drag.y0-e.clientY,club==='putter');
    angle=Math.round(deltaAngle(drag.angle+delta.angle*lakesideHoles[view.hole].direction)*10)/10;
    power=clamp(Math.round(drag.power+delta.power),1,100);dirty=true;refresh();
  },{capture:true,...events});
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{
    if(drag?.id===e.pointerId||second?.id===e.pointerId){drag=second=null;e.stopImmediatePropagation();}
  },{capture:true,...events});
  window.addEventListener('keydown',e=>{
    if(!readyToAim()||!ready||windup||services.paused()||e.altKey||e.ctrlKey||e.metaKey)return;
    const k=e.key.toLowerCase();
    const keys={s:[0,-1],w:[0,1],a:[-1,0],d:[1,0],arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,1],arrowdown:[0,-1]};
    if(!keys[k]&&(k!==' '||e.target.closest?.('button,summary,input')))return;
    e.preventDefault();e.stopImmediatePropagation();
    if(keys[k]&&gaugeStart===null)adjust(keys[k][0]*fine(),keys[k][1]);else if(keys[k])return;else if(!e.repeat)begin();
  },{capture:true,...events});
  async function loadOpponent(){
    npcLoading=true;
    try{
      const person=await actor(scene,'customer','Idle',{gait:'stroll',playerPace:true});
      if(disposed){person.dispose();return;}
      dressStreetPerson(person,{top:'#445f77',bottom:'#dbc9a6',hair:'cap',hairColor:0xefcb72});
      npc=person;npcClub=golfSwing(person);
      const origin=ballPoint(lakesideHoles[view.hole],...view.positions[1]);
      npc.group.position.copy(origin);npc.group.position.z+=1.5;
      npc.group.name='Akua · Lakeside Golf';
    }catch(e){console.warn('Golf opponent model could not load',e);}
  }
  function update(state,options){
    view=state;({seat,move,names,locked}=options);
    if(state.mode==='npc'&&!npcLoading)void loadOpponent();
    const hole=lakesideHoles[state.hole];
    const nextKey=state.hole+':'+state.turn+':'+state.revision;
    if(key!==nextKey){
      if(replay){finishReplay();replay=null;}
      const first=key===undefined;
      key=nextKey;gaugeStart=null;dirty=true;drag=second=null;magnification=1;aerial=false;detail=false;spin=curve=0;
      const [x,z]=state.positions[seat],dx=hole.cup[0]-x,dz=hole.cup[1]-z,dist=Math.hypot(dx,dz);
      angle=Math.round(Math.atan2(dz,dx)/rad*10)/10;lie=golfSurface(hole,x,z);club=golfClubFor(dist,lie);
      power=clamp(Math.round(dist/((golfClubs[club].carry+golfClubs[club].roll)*(lie==='sand'||lie==='rough'?.69:1))*100),1,100);
      const w=state.wind?.[state.hole];services.setWind(w);
      windLabel.textContent=w?['E','SE','S','SW','W','NW','N','NE'][(Math.round(w.angle/45)+8)%8]+' '+w.speed+' m/s':'Calm';
      holeLabel.textContent=hole.name+' · '+(state.hole+1)+'/3 · Par '+hole.par;
      scores.replaceChildren(...state.cards.map((card,i)=>{
        const relative=card.reduce((sum,v,j)=>sum+v-lakesideHoles[j].par,0);
        return h('li',h('b',names[i]??'Player'),h('span',card.map((v,j)=>scoreName(v-lakesideHoles[j].par)).join(' · ')+(card.length?' · ':'')+fmt(relative)));
      }));
      menu.querySelector('ul').replaceChildren(...Array.from(scores.children,row=>row.cloneNode(true)));
      menu.open=false;setTools(false);
      if(state.last&&options.animate){
        const last=state.last,holeInfo=lakesideHoles[last.hole],sim=simulateGolfShot(holeInfo,last.start,last,true);
        const pre=state.mode==='npc'&&last.seat===1?(1000+(last.approach??0)):0;
        replay={last,hole:holeInfo,sim,pre,start:performance.now(),event:0,index:0,launched:false};
        if(last.seat===seat)addressing=false;
      }else if(first){
        const b=ballPoint(hole,x,z);
        addressing=state.turn===seat&&Math.hypot(b.x-player.x,b.z-player.z)<2&&!services.driving();
      }
      refresh();
    }
  }
  function tickNpc(dt,playing,now){
    if(!npc)return;
    const botShot=playing?.last.seat===1?playing:null;
    const hole=botShot?.hole??lakesideHoles[view.hole],start=botShot?.last.start??view.positions[1];
    const heading=botShot?.last.angle??Math.atan2(hole.cup[1]-start[1],hole.cup[0]-start[0])/rad;
    const s=stance(ballPoint(hole,...start),Math.cos(heading*rad)*hole.direction,Math.sin(heading*rad));
    if(!botShot&&view.turn!==1){
      // Stand behind the tee line and leave the active golfer a clear swing.
      s.x-=Math.cos(heading*rad)*hole.direction*2.2;s.z+=1;
    }
    const p=npc.group.position,dx=s.x-p.x,dz=s.z-p.z,d=Math.hypot(dx,dz);
    const travel=Math.min(d,dt*(botShot?6:3.1));
    if(d>.01){p.x+=dx/d*travel;p.z+=dz/d*travel;}
    p.y=groundAt(p.x,p.z);
    const yaw=d>.32?Math.atan2(-dx,-dz):-s.yaw;
    npc.group.rotation.y+=Math.atan2(Math.sin(yaw-npc.group.rotation.y),Math.cos(yaw-npc.group.rotation.y))*(1-Math.exp(-10*dt));
    npc.animate(dt,travel/Math.max(.001,dt));
    const weapon=botShot?.last.club??golfClubFor(Math.hypot(hole.cup[0]-start[0],hole.cup[1]-start[1]));
    const t=botShot?Math.max(0,1+(now-botShot.start-botShot.pre)/1000):0;
    npcClub.pose(t>1.65?0:swingAngle(t,weapon==='putter'),{club:weapon,address:d<.35?1:.18,follow:t>1?1:0});
  }
  function frame(){
    if(!view)return null;
    const now=performance.now(),dt=clamp((now-(previousTime||now-16))/1000,.001,.1);previousTime=now;
    const hole=lakesideHoles[view.hole],own=ballPoint(hole,...view.positions[seat]);
    const playing=replay&&now-replay.start<replay.pre+replay.sim.duration?replay:null;
    if(!playing&&replay){finishReplay();replay=null;}
    tickNpc(dt,playing,now);
    const distance=Math.hypot(player.x-own.x,player.z-own.z);
    ready=view.turn===seat&&view.winner===null&&!locked&&!playing&&!services.driving()&&!services.paused();
    const driving=services.driving();
    if(driving&&aerial){aerial=false;refresh();}
    if(wasDriving&&!driving&&distance<3.1&&ready){addressing=true;refresh();}
    wasDriving=driving;
    if((driving||distance>3.2)&&addressing){addressing=false;gaugeStart=null;refresh();}
    const mode=driving?'driving':addressing||playing||windup||aerial?'shot':'walking';
    if(document.body.dataset.golfActivity!==mode)document.body.dataset.golfActivity=mode;
    const hud=playing||windup?'flight':aerial?'map':!ready?'waiting':addressing?'aim':'walk';
    if(element.dataset.hud!==hud){
      element.dataset.hud=hud;
      menu.querySelector('button').hidden=hud!=='aim';
      if(hud!=='aim')setTools(false);
    }
    approach.disabled=!ready||!!windup;swing.disabled=!ready||!addressing||!!windup;

    overview.disabled=!!playing||!!windup||driving;
    trims.hidden=!readyToAim()||!ready||!!windup||gaugeStart!==null;
    bag.inert=setting.inert=!ready||!!windup||gaugeStart!==null;
    const active=playing?.last.start??view.positions[view.turn];
    const activeHole=playing?.hole??hole;
    const remaining=Math.hypot(activeHole.cup[0]-active[0],activeHole.cup[1]-active[1]);
    const height=golfHeight(activeHole,...activeHole.cup)-golfHeight(activeHole,...active);
    const msg=playing?(now-playing.start<playing.pre?(playing.pre-(now-playing.start)>1000?'Akua walks to the ball':'Akua addresses the ball'):'Shot in play'):windup?'Swinging':
      (view.turn===seat?'':(names[view.turn]??'Opponent')+' · ')+golfSurface(activeHole,...active)+' · '+remaining.toFixed(remaining<10?1:0)+' m to pin · '+(height>=0?'↑':'↓')+Math.abs(height).toFixed(1)+' m · '+view.strokes[view.turn]+(view.strokes[view.turn]===1?' stroke':' strokes');
    const status=(playing?'':notice)+msg;if(phase.textContent!==status)phase.textContent=status;
    if(gaugeStart!==null){
      const t=timing(now);
      meter.lastChild.style.transform='rotate('+(-135+270*t)+'deg)';
      meter.classList.toggle('on-target',Math.abs(t-.75)<.07);
    }
    balls.forEach((b,i)=>{
      b.visible=i<view.positions.length&&!view.done[i]&&(!playing||playing.last.hole===view.hole);
      if(b.visible)b.position.copy(ballPoint(hole,...view.positions[i]));
    });
    art.preview.visible=ready&&readyToAim()&&!windup;
    if(art.preview.visible&&dirty){
      const start=view.positions[seat];
      const sim=simulateGolfShot(hole,start,{club,angle,power,spin,curve,carts:services.carts(),wind:view.wind?.[view.hole]},true);
      art.plot(hole,sim,club==='putter');dirty=false;
      const end=sim.frames.at(-1),travel=Math.hypot(end[0]-start[0],end[2]-start[1]);
      forecast.textContent=sim.penalty?(sim.surface==='water'?'Water':'Out of bounds'):'Est. '+travel.toFixed(travel<15?1:0)+' m';
      forecast.dataset.warning=String(sim.penalty);
      updateReadings();
    }
    art.tick(now);
    const shot=playing?.last;
    let focus=own,dx=Math.cos(angle*rad)*hole.direction,dz=Math.sin(angle*rad);
    if(playing){
      const {sim}=playing;
      const elapsed=Math.max(0,now-playing.start-playing.pre)/1000;
      const frames=sim.frames;
      while(playing.index+1<frames.length&&frames[playing.index+1][3]<=elapsed)playing.index++;
      const a=frames[playing.index],b=frames[playing.index+1]??a,f=clamp((elapsed-a[3])/(b[3]-a[3]||1),0,1);
      focus=ballPoint(playing.hole,a[0]+(b[0]-a[0])*f,a[2]+(b[2]-a[2])*f,a[1]+(b[1]-a[1])*f);
      balls[shot.seat].visible=true;balls[shot.seat].position.copy(focus);
      if(!playing.launched&&now>=playing.start+playing.pre){
        services.sound(shot.club,.4+shot.power*.006);if(shot.seat===seat)pulse(shot.club==='putter'?'step':'score');playing.launched=true;
        if(shot.club!=='putter')art.burst(golfSurface(playing.hole,...shot.start)==='sand'?'sand':'turf',focus);
      }
      while(playing.event<sim.events.length&&sim.events[playing.event].t<=elapsed)effect(sim.events[playing.event++]);
      if(!reduced.matches)art.trail(playing.hole,frames,playing.index,focus);
      dx=Math.cos(shot.angle*rad)*playing.hole.direction;dz=Math.sin(shot.angle*rad);
    }else art.clearTrail();
    // Maintain a readable projected diameter. The collider and simulated trajectory stay regulation size.
    const visibleBall=playing?.last.seat??seat;
    for(let i=0;i<balls.length;i++){
      const ball=balls[i];
      if(!ball.visible)continue;
      const d=services.camera.position.distanceTo(ball.position);
      const pixels=compact.matches?12:8;
      const desired=d*Math.tan((services.camera.fov||55)*rad/2)*pixels/Math.max(1,innerHeight);
      const scale=i===visibleBall&&!aerial&&(playing||!view.done[i])?clamp(desired/ballRadius,1,compact.matches?5:3):1;
      ball.scale.setScalar(scale);
      ball.position.y+=(scale-1)*ballRadius;
    }
    const portrait=innerWidth<innerHeight*.85;
    cameraRig.fov=portrait&&!aerial?62:55;
    pinMark.hidden=ballMark.hidden=true;
    if(aerial){
      const start=ballPoint(activeHole,...active),pin=ballPoint(activeHole,...activeHole.cup);
      projectMark(pinMark,pin);
      if(!detail||remaining<=12)projectMark(ballMark,start);
      const scout=scoutFrame(start,pin,innerWidth,innerHeight,detail,magnification);
      dest.set(...scout.eye);look.set(...scout.look);
    }else if(playing||addressing&&ready||windup){
      const putting=(shot?.club??club)==='putter';
      const bunker=!playing&&lie==='sand';
      const flight=playing&&playing.launched&&!putting&&remaining>14;
      const behind=flight?7:putting?clamp(remaining*.45,1.85,3.1):5.4,side=flight?.7:portrait?.54:1.05;
      dest.set(focus.x-dx*behind-dz*side,0,focus.z-dz*behind+dx*side);
      dest.y=Math.max(groundAt(dest.x,dest.z),focus.y)+(flight?3.3:bunker?3.2:putting?1.04:1.85);
      // Leave space below the ball for the club bag on portrait phones.
      const lift=flight?.25:bunker?(portrait?-.84:.46):portrait?(putting?-.95:-.56):putting?.32:1.4;
      look.set(focus.x+dx*(flight?2:5),focus.y+lift,focus.z+dz*(flight?2:5));
    }else{cameraActive=false;return null;}
    if(!cameraActive){
      cameraRig.position.copy(services.camera.position);
      services.camera.getWorldDirection(cameraRig.target).multiplyScalar(5).add(cameraRig.position);
      cameraActive=true;
    }
    const blend=reduced.matches?1:1-Math.exp(-dt*(aerial?2.7:playing?6:8));
    cameraRig.position.lerp(dest,blend);cameraRig.target.lerp(look,blend);
    return cameraRig;
  }
  function effect(e){
    services.sound(e.kind,.72);art.burst(e.kind,new THREE.Vector3(e.x,e.y,e.z));
  }
  function finishReplay(){
    while(replay.event<replay.sim.events.length)effect(replay.sim.events[replay.event++]);
    const {last,sim,hole}=replay;
    notice=last.penalty?(last.surface==='water'?'Water · bank drop':'Out · replay from last lie')+' (+1 penalty). ':'';
    if(last.holed||!last.penalty&&Math.hypot(sim.position[0]-hole.cup[0],sim.position[1]-hole.cup[1])<2){
      services.celebrate();services.sound('cheer',.65);
      if(last.seat===seat){
        if(last.holed)pulse('home');
        services.sportBus?.()?.callGame?.(last.holed?'golf-in':'golf-close');
      }
      if(last.seat===1&&npc)npc.playEmote?.('wave');
    }else if(last.penalty&&last.seat===1)npc?.playEmote?.('call');
  }
  function pose(){
    const avatar=golfer();
    if(!avatar)return;
    if(!rigClub||avatar!==wearer){rigClub?.dispose();rigClub=golfSwing(avatar,club);wearer=avatar;}
    if(!windup&&!(ready&&addressing)){rigClub.carry(club,services.driving());return;}
    const t=windup?(performance.now()-windup.start)/windup.impact:0,chosen=windup?.shot.club??club;
    rigClub.pose(swingAngle(t,chosen==='putter'),{club:chosen,ball:!windup?ballPoint(lakesideHoles[view.hole],...view.positions[seat]):null,follow:clamp((t-1)*2,0,1)});
    if(windup&&!windup.sent&&t>=1){
      windup.sent=true;
      if(view.turn===seat&&windup.key===key&&ready)move(windup.shot);
    }
    if(windup&&t>=1.5)windup=null;
  }
  let padAngle=0,padPower=0;
  return {update,frame,pose,
    clearPad(){keysHint.textContent='A/D aim · W/S power · Space swing';padAngle=padPower=0;},
    gamepad(p){
      if(services.paused()||services.driving())return false;
      const help='L aim / power · '+p.glyph(4)+' '+p.glyph(5)+' club · '+p.glyph(3)+' view · '+p.glyph(2)+' ball · '+p.glyph(7)+' swing';
      if(keysHint.textContent!==help)keysHint.textContent=help;
      if(p.down(9)){leave();return true;}
      if(p.down(2)){approach.click();return true;}
      if(p.down(3)){overview.click();return true;}
      if(!readyToAim())return false;
      if(p.back){if(aerial)overview.click();else approach.click();return true;}
      if(aerial&&p.zoom)zoomBy(Math.exp(-p.zoom*p.dt*1.6));
      if(ready&&!windup&&gaugeStart===null){
        if(p.down(4)||p.down(5)){
          const ids=Object.keys(golfClubs).filter(id=>id!=='putter'||lie!=='sand');
          choose(ids[(ids.indexOf(club)+(p.down(4)?-1:1)+ids.length)%ids.length]);
        }
        padAngle+=p.x*p.dt*52*fine();padPower-=p.y*p.dt*49;
        const a=Math.trunc(padAngle*10)/10,w=Math.trunc(padPower);
        if(a||w){padAngle-=a;padPower-=w;adjust(a,w);}
      }
      if(p.press)begin();
      return true;
    },
    stance:()=>addressing&&ready&&!services.driving()?playerStance():null,
    dispose(){
      disposed=true;scope.abort();rigClub?.dispose();npcClub?.dispose();npc?.dispose();
      group.removeFromParent();group.traverse(o=>{o.geometry?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose();});
      element.remove();delete document.body.dataset.lakesideRound;delete document.body.dataset.golfActivity;
    },
  };
}
