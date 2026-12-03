import * as THREE from 'three';
import { h } from './business/kit.js';
import { atEvent,eventIds,eventModes,events,isParkTableEvent,modeLabel,parkEventTable } from './recreation-layout.js';
import { parkTableArrivalId } from './accra-park-layout.js';
import { beatOffsets,chaskeleZones,eventSnapshot,expireTimedRound,finishHunt,meterPhase,npcAction,penaltyZones,playEvent,startEvent,takeStick,targetZone } from './park-event-rules.js';
import { dots } from './park-table-rules.js';
import { actor } from './visit-people.js';
import { activityInvite,recreationHeader } from './terrace-ui.js';
import './park-events-ui.css';

const action=(text,onclick,style='',disabled=false,key)=>h('button',{className:style==='primary'?'rec-primary':'rec-control',
  type:'button',onclick,disabled,dataset:key?{eventKey:key}:undefined},text);
const instructions={
  dame:'Move diagonally. Captures are compulsory in a match. Find the longest capture chain. Men can capture backwards, and kings travel along diagonals.',
  dominoes:'Play a tile on either open end with matching pips. If neither end matches, draw until a tile fits or the pile is empty. Empty your hand first.',
  pilolo:'Find the four sticks on the park paths, then return to this sign. In a team, both players contribute to the same hunt.',
  ampe:'In a duel, one player tries to match feet and the other tries to differ. Both choose before the feet are revealed. Rotate roles after every round. In solo, clap as each beat lands.',
  chaskele:'Pick the marked lane as the swing passes through the centre of the meter. The closest swings score most. Each player gets five swings.',
  penalties:'The shooter picks a zone while the keeper chooses where to dive. Both choices stay hidden until the kick. Swap roles after every kick. In solo, shoot at the moving target.',
};
const soloNames={dame:'Capture puzzles',dominoes:'Tile puzzles',pilolo:'Solo hunt',ampe:'Rhythm practice',chaskele:'Solo target round',penalties:'Moving target practice'};

function damePanel(view,seat,selected,move,choose){
  const board=view.board, legal=view.legal, path=selected;
  const available=new Set(path.length?
    legal.filter(m=>m.from===path[0]&&path.slice(1).every((value,i)=>m.path[i]===value)).map(m=>m.path[path.length-1]):
    legal.map(m=>m.from));
  const order=Array.from({length:100},(_,i)=>seat===1?99-i:i);
  return h('section.dame-grid',{'aria-label':'Dame board'},order.map(index=>{
    const row=Math.floor(index/10), dark=(row+index%10)%2, piece=board[index];
    const enabled=available.has(index)||path[0]===index;
    const token=piece?h('span.dame-piece',{dataset:{side:piece>0?'light':'dark'}},Math.abs(piece)===2?'♛':''):null;
    const title=`${String.fromCharCode(65+index%10)}${10-row}`+(piece?(piece>0?', Ivory':', Green')+(Math.abs(piece)===2?' king':' piece'):'');
    if(!dark)return h('span.dame-square',{'aria-hidden':'true'});
    return h('button.dame-square',{type:'button',disabled:!enabled,'aria-label':title,dataset:{eventKey:'dame-'+index,selected:path.includes(index)},
      onclick:()=>{
        if(path[0]===index)return choose([]);
        if(!path.length)return choose([index]);
        const next=[...path,index];
        if(legal.some(m=>m.from===path[0]&&m.path.length===next.length-1&&m.path.every((value,i)=>value===next[i+1]))){
          choose([],false);move({kind:'dame',from:path[0],path:next.slice(1)});
        } else choose(next);
      }},token);
  }));
}
const pipPositions=[[0,0],[2,2],[0,2],[2,0],[0,1],[2,1],[1,1]];
function pips(value){
  const indexes=value===1?[6]:value===2?[0,1]:value===3?[0,1,6]:value===4?[0,1,2,3]:value===5?[0,1,2,3,6]:value===6?[0,1,2,3,4,5]:[];
  return h('span.domino-half',{'aria-hidden':'true'},indexes.map(i=>h('i',{style:`grid-column:${pipPositions[i][0]+1};grid-row:${pipPositions[i][1]+1}`})));
}
const domino=(tile)=>h('span.domino-tile',{'aria-label':tile.join(' and ')},tile.map(pips));
function dominoPanel(view,seat,move,selected,choose){
  const canMove=view.winner===null&&view.turn===seat;
  const ends=view.ends;
  const options=view.legal.filter(m=>m.index===selected);
  return h('div.park-dominoes',
    h('div.domino-ends',h('span',ends?'Left end '+ends[0]:'Open table'),h('span',ends?'Right end '+ends[1]:'')),
    view.chain.length?h('div.domino-chain',{'aria-label':'Latest tiles in the chain'},view.chain.slice(-12).map(domino)):null,
    h('div.domino-hand',{'aria-label':'Your tiles'},view.hand.map(index=>h('button.domino-choice',{type:'button',disabled:!canMove||!view.legal.some(m=>m.index===index),
      'aria-label':dots[index].join(' and '),dataset:{eventKey:'domino-'+index,selected:index===selected},onclick:()=>{
        const moves=view.legal.filter(m=>m.index===index);
        if(moves.length===1){choose(null,false);move(moves[0]);}else choose(index);
      }},domino(dots[index])))),
    options.length>1?h('div.park-event-actions',options.map(option=>action(option.end?'Place right':'Place left',()=>{choose(null,false);move(option);},'primary'))):null,
    view.mode!=='solo'?h('small',`Opponent has ${view.counts[1-seat]} tiles · Draw pile ${view.bag}`):null,
    canMove&&!view.legal.length&&view.mode!=='solo'?action(view.bag?'Draw one':'Pass turn',()=>move({kind:view.bag?'draw':'pass'}),'primary'):null,
    canMove&&view.mode==='solo'?action('Next layout',()=>move({kind:'next'})):null);
}
const courtControls=(zones,move,disabled=false)=>h('div.park-event-actions.zone-controls',zones.map((label,index)=>
  action(label,()=>move(index),'primary',disabled,'zone-'+index)));

function fieldPanel(view,seat,move){
  const live=view.winner===null;
  if(view.game==='ampe'){
    if(view.mode==='solo')return h('div.ampe-stage',
      h('div.ampe-beat',{'aria-hidden':'true'},h('i'),h('span.ampe-pulse')),
      h('output.beat-count',{role:'status'},view.last?.points===100?'On beat':view.last?.points?'Close':'Get ready'),
      action('Clap',()=>move({kind:'beat'}),'primary',!live,'clap'));
    return h('div.ampe-stage',
      h('div.ampe-feet',h('div',{dataset:{foot:view.last?.feet[0]??''}},h('i'),h('i')),h('div',{dataset:{foot:view.last?.feet[1]??''}},h('i'),h('i'))),
      h('p',view.locked?.[seat]?'Your foot is set. Waiting for the other player.':
        (seat===view.count%2?'Match their foot.':'Choose a different foot.')+` Round ${Math.min(8,view.count+1)} of 8.`),
      courtControls(['Left foot','Right foot'],index=>move({kind:'foot',index}),!live||view.locked?.[seat]));
  }
  if(view.game==='chaskele')return h('div.chaskele-stage',
    h('div.chaskele-meter',{'aria-label':'Swing timing'},h('i'),h('b')),
    h('p',view.last?`${view.last.points} points · ${view.last.accuracy}% timing`:'Swing when the marker is in the centre.'),
    h('div.chaskele-targets',chaskeleZones.map((zone,index)=>h('button',{type:'button',disabled:!live||view.turn!==seat,
      dataset:{target:view.targets[0]===index, eventKey:'zone-'+index, hit:view.last?.target===index&&view.last?.position===index&&view.last.points>0},
      onclick:()=>move({kind:'swing',index})},h('i',{'aria-hidden':'true'}),h('small',zone)))));
  const keeper=view.mode!=='solo'&&view.turn!==seat;
  return h('div.penalty-stage',
    h('div.penalty-goal',{'aria-label':keeper?'Goalkeeper zones':'Shooting zones'},penaltyZones.map((zone,index)=>h('button.penalty-zone',{
      type:'button','aria-label':zone,dataset:{zone:index,eventKey:'shot-'+index,last:view.last?.shot===index?view.last.goal?'goal':'saved':''},
      disabled:!live||view.locked?.[seat],onclick:()=>move({kind:'goal-zone',index})},h('span',zone))),
      view.last?h('i.penalty-ball',{'aria-hidden':'true',style:`--kick-x:${view.last.shot%3};--kick-y:${Math.floor(view.last.shot/3)}`}):null),
    h('p',view.locked?.[seat]?'Choice set. Waiting for the other player.':keeper?'Choose where to dive.':view.mode==='solo'?'Shoot at the highlighted corner.':'Choose where to shoot.'),
    view.last?h('span.penalty-result',view.last.goal?'Goal!':view.mode==='solo'?'Missed target':'Saved!'):null);
}

export function createParkEventUI({button,dialog,strip,collect,player,send,room,onOpen,onClose,canOpen}){
  let connected=false,selected='dame',active=null,offline=null,board=null,mode='solo',tab='play',scope='city',notice='',lobbies=[];
  let tableId;
  let selectDame=[],selectDomino=null,offset=0,botAt=0,sticks=[],offlineView;
  let worldScene,findRoute,rivalActor,rivalLoading=false,rivalRoute=null,rivalStarted=null;
  const target=new THREE.Vector3();
  let rivalTime=0;
  const playState=()=>{
    if(!offline)return active?.state;
    if(offlineView?.revision!==offline.revision)offlineView=eventSnapshot(offline,0,Date.now());
    return offlineView;
  };
  const eventNow=()=>Date.now()+offset;
  const request=(t,fields={})=>send({t:'park-'+t,...fields});
  const tableAt=id=>parkEventTable(id,player.x,player.z,player.y)?.tableId;
  const stateMode=()=>offline?.mode??active?.mode;
  const fresh=()=>{active=null;offline=null;offlineView=null;notice='';selectDame=[];selectDomino=null;};
  const missed=()=>{notice='The round is waiting for a room connection.';draw();};
  const names=()=>active?.names??(offline?.mode==='npc'?['You','Park opponent']:['You']);
  const start=next=>{
    fresh();mode=next;
    if(connected){if(!request('play',{game:selected,table:tableId,mode:next}))missed();return;}
    if(next==='multiplayer')return;
    offline=startEvent(selected,next,Date.now());
    botAt=Date.now()+530;
    if(selected==='pilolo')dialog.close();
    draw();
  };
  let boardTimer;
  const boardRequest=()=>{
    board=null;clearTimeout(boardTimer);
    if(connected)boardTimer=setTimeout(()=>request('board',{game:selected,mode}),155);
  };
  function changeTab(next){
    tab=next;notice='';
    if(next==='board')boardRequest();
    draw();
  }
  function move(fields){
    const view=playState();
    if(!view)return;
    if(offline){
      if(playEvent(offline,0,fields,Date.now())){
        botAt=Date.now()+530;
        draw();
      }
    }else if(!request('move',{...fields,revision:view.revision,exchange:view.count??view.shots?.reduce((a,b)=>a+b,0)}))missed();
  }
  function leaderboard(){
    const controls=h('div.park-filter',eventModes.map(id=>h('button',{type:'button','aria-pressed':id===mode,
      onclick:()=>{mode=id;boardRequest();draw();}},modeLabel[id])));
    const scopeButtons=h('div.park-filter', [['city','Accra'],['room','This room']].map(([id,label])=>
      h('button',{type:'button','aria-pressed':id===scope,onclick:()=>{scope=id;draw();}},label)));
    const rows=board?.[scope];
    return h('div.rec-content',controls,scopeButtons,
      h('p.rec-muted',!connected?'Connect to the shared street for weekly rankings.':board?'Week of '+board.week:'Loading standings…'),
      rows?.length?h('ol.park-rank-list',rows.map(r=>h('li',h('span',`#${r.rank} ${r.names.join(' + ')}`),
        h('b',selected==='pilolo'?formatTime(r.ms):r.points+' pts')))):board?h('p','No results in this group yet.'):null);
  }
  const formatTime=ms=>`${Math.floor(ms/60000)}:${String(Math.floor(ms/1000)%60).padStart(2,'0')}`;
  function menu(){
    const lobby=lobbies.find(l=>l.game===selected&&l.table===tableId);
    return h('div.rec-content',h('p.rec-lede',events[selected].summary),
      action(soloNames[selected],()=>start('solo'),'primary'),
      action('Play against an NPC',()=>start('npc')),
      action(lobby&&!lobby.playing?`Join friend · ${lobby.count}/2`:'Play with a friend',()=>start('multiplayer'),'',!connected||Boolean(lobby?.playing)),
      !connected?h('p.rec-muted','Practice is available offline. Connect for ranked results and friends.'):null);
  }
  function lobby(){
    return h('div.rec-content',h('p',active.host?'Share the invite and meet here.':'Waiting for the host to start.'),
      h('ol.rec-players',active.names.map(name=>h('li',name))),
      activityInvite(room(),tableId?parkTableArrivalId(tableId):'park-'+selected,'Park game room invite'),
      active.host?action('Start match',()=>request('start'),'primary',active.names.length<2):null,
      action('Leave lobby',()=>request('leave')));
  }
  function match(){
    const view=playState(), seat=active?.seat??0, playing=view.winner===null;
    const isHunt=selected==='pilolo';
    const solo=view.mode==='solo';
    const opponent=names()[1];
    const title=playing?isHunt?'Find the marked sticks':
      selected==='ampe'||selected==='penalties'?'Round in play':view.turn===seat?'Your turn':opponent+' is playing':
      view.winner===-1?'Draw':solo||isHunt&&view.winner===0?'Challenge complete':view.winner===seat?'You win':(opponent??'The rival')+' wins';
    const board=selected==='dame'?damePanel(view,seat,selectDame,move,(path,redraw=true)=>{selectDame=path;if(redraw)draw();}):
      selected==='dominoes'?dominoPanel(view,seat,move,selectDomino,(tile,redraw=true)=>{selectDomino=tile;if(redraw)draw();}):
      isHunt?h('p',`${view.score[0]} of 4 found${playing?' · Return to the Great Lawn sign once all four are collected.':''}`):
      fieldPanel(view,seat,move);
    const scores=!isHunt?h('div.rec-score',names().map((name,i)=>h('div',{dataset:{turn:playing&&view.turn===i}},
      h('small',i===seat?'You':name),h('strong',view.score[i])))):null;
    return h('div.rec-content.rec-match',
      scores,h('div.rec-turn',{role:'status'},h('strong',title),view.last?.points&&!isHunt&&selected==='dame'?h('span',view.last.points+' captures'):null),board,
      playing&&isHunt?action('Back to the park',()=>dialog.close(),'primary'):null,
      playing?action(offline?'End practice':'Leave game',()=>{if(offline){fresh();draw();}else request('leave');}):
        action('Play again',()=>{fresh();tab='play';draw();},'primary'));
  }
  function draw(){
    if(!dialog.open)return;
    const focus=document.activeElement?.dataset.eventKey;
    const venue=tableId?`${events[selected].venue} · Table ${tableId.at(-1).toUpperCase()}`:events[selected].venue;
    dialog.replaceChildren(recreationHeader(dialog,venue,events[selected].name,'park-event-title'),
      h('nav.park-filter.park-event-tabs', [['play','Play'],['board','Rankings'],['rules','Rules']].map(([id,label])=>
        h('button',{type:'button','aria-pressed':tab===id,onclick:()=>changeTab(id)},label))),
      tab==='board'?leaderboard():tab==='rules'?h('div.rec-content',h('p',instructions[selected])):
        active?.phase==='lobby'?lobby():playState()?match():menu(),
      h('footer.rec-footer',h('span',{role:'status'},notice)));
    if(focus)Array.from(dialog.querySelectorAll('[data-event-key]')).find(el=>el.dataset.eventKey===focus&&!el.disabled)?.focus();
  }
  function nearby(){
    return eventIds.find(id=>isParkTableEvent(id)?tableAt(id):atEvent(id,player.x,player.z,player.y));
  }
  function open(){
    if(dialog.open||!canOpen())return;
    const closeGame=nearby();
    if(!closeGame&&!offline&&!active)return;
    const nextTable=tableAt(closeGame);
    if(closeGame&&(closeGame!==selected||nextTable!==tableId)&&(active?.phase==='finished'||offline?.winner!=null))fresh();
    if(!offline&&!active){selected=closeGame??selected;tableId=nextTable;}
    tab='play';onOpen();dialog.showModal();draw();
    dialog.querySelector('h1')?.focus();
    if(connected)request('sync');
  }
  function collectOrFinish(){
    const state=playState();
    if(!state||selected!=='pilolo'||state.winner!==null)return;
    if(state.found===15&&atEvent('pilolo',player.x,player.z,player.y)){
      if(offline){finishHunt(offline,Date.now());open();}else request('hunt-end');
      return;
    }
    const index=stickNear(state);
    if(index<0)return;
    if(offline)takeStick(offline,index,Date.now());else request('stick',{index});
  }
  const stickNear=state=>Math.abs(player.y)<.55?state.sticks.findIndex(([x,z],i)=>!(state.found&(1<<i))&&
    Math.hypot(x-player.x,z-player.z)<1.32):-1;
  button.onclick=open;strip.onclick=open;collect.onclick=collectOrFinish;
  dialog.addEventListener('close',onClose);
  function mount(place,route){
    worldScene=place;findRoute=route;
    const shaft=new THREE.CylinderGeometry(.037,.05,.62,8),ribbon=new THREE.CylinderGeometry(.051,.051,.11,8);
    const wood=new THREE.MeshStandardMaterial({color:'#b47d43'}),gold=new THREE.MeshStandardMaterial({color:'#f4b94a',emissive:'#a26417',emissiveIntensity:.43});
    sticks=Array.from({length:4},()=>{
      const group=new THREE.Group(), pole=new THREE.Mesh(shaft,wood),tip=new THREE.Mesh(ribbon,gold);
      pole.position.y=.32;tip.position.y=.55;group.add(pole,tip);group.visible=false;place.add(group);return group;
    });
  }
  function animateRival(view,time){
    const dt=Math.min(.07,Math.max(0,(time-rivalTime)/1000));rivalTime=time;
    if(view?.game!=='pilolo'||view.mode!=='npc'||view.winner!==null){
      if(rivalActor)rivalActor.group.visible=false;
      return;
    }
    if(!rivalActor&&!rivalLoading){
      rivalLoading=true;
      actor(worldScene,'reader','Idle',{gait:'quick'}).then(person=>{
        person.group.visible=false;rivalActor=person;
      }).catch(()=>{});
    }
    if(rivalStarted!==view.started){
      rivalStarted=view.started;
      const stops=[events.pilolo.point,...view.sticks,events.pilolo.point];
      rivalRoute=stops.slice(1).map((point,index)=>{
        const path=findRoute?.(stops[index],{point},true)??[];
        let length=0;
        const markers=path.map(([x,z],i)=>{
          if(i)length+=Math.hypot(x-path[i-1][0],z-path[i-1][1]);
          return {x,z,length};
        });
        return {markers,length};
      });
    }
    if(!rivalActor)return;
    const seconds=Math.max(0,(time-view.started)/1000), leg=Math.min(4,Math.floor(seconds/18));
    const route=rivalRoute[leg],distance=Math.min(1,(seconds-leg*18)/(leg===4?14:18))*route.length;
    const marker=route.markers.findIndex(point=>point.length>=distance&&point.length>0);
    if(marker<1){rivalActor.group.visible=false;return;}
    const before=route.markers[marker-1], after=route.markers[marker];
    const blend=(distance-before.length)/(after.length-before.length);
    target.set(THREE.MathUtils.lerp(before.x,after.x,blend),.012,THREE.MathUtils.lerp(before.z,after.z,blend));
    const group=rivalActor.group;
    group.position.copy(target);group.rotation.y=Math.atan2(before.x-after.x,before.z-after.z);
    group.visible=true;rivalActor.animate(dt,seconds>86?0:Math.min(4.9,route.length/(leg===4?14:18)));
  }
  function tick(){
    const time=offline?Date.now():eventNow();
    if(offline&&offline.winner===null){
      if(expireTimedRound(offline,time))draw();
      else if(offline.mode==='npc'&&time>=botAt){
        const command=npcAction(offline,time);
        if(command&&playEvent(offline,1,command,time)){botAt=time+620;draw();}
      }
    }
    const view=playState(), hunt=view?.game==='pilolo'&&view.winner===null;
    animateRival(view,time);
    if(sticks.length)for(const [i,node] of sticks.entries()){
      node.visible=Boolean(hunt&&!(view.found&(1<<i)));
      if(node.visible){const [x,z]=view.sticks[i];node.position.set(x,0,z);}
    }
    strip.hidden=!hunt;
    collect.hidden=!hunt||!(stickNear(view)>=0||view.found===15&&atEvent('pilolo',player.x,player.z,player.y));
    if(hunt){
      const count=view.score[0],rival=view.mode==='npc'?Math.min(4,Math.floor((time-view.started)/18000)):null;
      const label=count===4?'Return to the Great Lawn sign':`Pilolo · ${count}/4 · ${formatTime(Math.max(0,time-view.started))}${rival===null?'':' · Rival '+rival+'/4'}`;
      if(strip.textContent!==label)strip.textContent=label;
      collect.lastElementChild.textContent=count===4?'Finish hunt':'Pick up stick';
    }
    if(!dialog.open||!view||tab!=='play')return;
    const meter=dialog.querySelector('.chaskele-meter b');
    if(meter)meter.style.left=100*meterPhase(time,view.window)+'%';
    if(view.game==='ampe'&&view.mode==='solo'){
      const cue=dialog.querySelector('.ampe-beat');
      const nearest=Math.min(...beatOffsets.map(beat=>Math.abs(time-view.downbeat-beat)));
      if(cue)cue.style.setProperty('--beat',Math.max(0,1-nearest/420));
    }
    if(view.game==='penalties'&&view.mode==='solo'){
      const target=targetZone(time,view.window);
      for(const zone of dialog.querySelectorAll('.penalty-zone'))zone.dataset.target=Number(zone.dataset.zone)===target;
    }
  }
  return {
    mount,tick,
    update(){
      const close=nearby();
      button.hidden=!close;
      if(close)button.lastElementChild.textContent=(active?.phase==='playing'||offline&&offline.winner===null)?'Resume '+events[selected].name:'Play '+events[close].name;
    },
    connection(ready){
      connected=ready;lobbies=[];
      if(active&&active.phase!=='finished'){active=null;notice='The room connection changed.';}
      if(ready)request('sync');
      draw();
    },
    receive(message){
      if(message.t==='park-lobbies')lobbies=message.games;
      else if(message.t==='park-note')notice=message.reason;
      else if(message.t==='park-board'){
        if(message.game===selected&&message.mode===mode)board=message;
        if(message.saved===false)notice='The ranking could not be saved.';
      }else if(message.t==='park-state'){
        if(message.phase==='idle'){active=null;notice=message.reason??'';}
        else {
          const previous=active?.phase;
          active=message;selected=message.game;mode=message.mode;tableId=message.table;
          if(message.state)offset=message.state.time-Date.now();
          selectDame=[];selectDomino=null;
          if(message.game==='pilolo'&&message.phase==='playing'&&previous!=='playing'&&dialog.open)dialog.close();
          if(message.phase==='finished'&&!dialog.open&&canOpen())open();
        }
      }
      draw();
    },
    info:()=>({connected,selected,state:playState(),active}),
  };
}
