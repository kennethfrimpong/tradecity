import { gameLobby,matchLineup, matchOutcome, resultPresenter } from './match-presentation.js';
import * as THREE from 'three';
import { h } from './business/kit.js';
import { atEvent,eventIds,eventModes,events,isParkTableEvent,modeLabel,parkEventTable } from './recreation-layout.js';
import { parkTableArrivalId } from './accra-park-layout.js';
import { eventSnapshot,finishHunt,npcAction,playEvent,startEvent,takeStick } from './park-event-rules.js';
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
};
const soloNames={dame:'Capture puzzles',dominoes:'Tile puzzles',pilolo:'Solo hunt'};

export function damePanel(view,seat,selected,move,choose,animate){
  const board=view.board, legal=view.legal, path=selected;
  const available=new Set(path.length?
    legal.filter(m=>m.from===path[0]&&path.slice(1).every((value,i)=>m.path[i]===value)).map(m=>m.path[path.length-1]):
    legal.map(m=>m.from));
  const order=Array.from({length:100},(_,i)=>seat===1?99-i:i);
  return h('section.dame-grid',{'aria-label':'Dame board'},order.map(index=>{
    const row=Math.floor(index/10), dark=(row+index%10)%2, piece=board[index];
    const enabled=available.has(index)||path[0]===index;
    const token=piece?h('span.dame-piece',{dataset:{side:piece>0?'light':'dark',king:Math.abs(piece)===2}},h('i',{'aria-hidden':'true'})):null;
    if(token&&animate&&view.last?.to===index&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const sign=seat===0?1:-1;
      const path=[view.last.from,...(view.last.path??[index])];
      token.animate(path.map(at=>({transform:`translate(${((at%10)-(index%10))*125*sign}%,${(Math.floor(at/10)-row)*125*sign}%)`})),
        {duration:Math.min(460,170+path.length*90),easing:'ease-out'});
    }
    const title=`${String.fromCharCode(65+index%10)}${10-row}`+(piece?(piece>0?', Ivory':', Green')+(Math.abs(piece)===2?' king':' piece'):'');
    if(!dark)return h('span.dame-square',{'aria-hidden':'true'});
    return h('button.dame-square',{type:'button',disabled:!enabled,'aria-label':title,dataset:{eventKey:'dame-'+index,selected:path.includes(index),
      target:path.length>0&&available.has(index),last:index===view.last?.from||index===view.last?.to,capture:view.last?.taken?.includes(index)??false},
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
const domino=(tile,fresh=false)=>h('span.domino-tile',{'aria-label':tile.join(' and '),dataset:{fresh}},tile.map(pips));
export function dominoPanel(view,seat,move,selected,choose,animate){
  const canMove=view.winner===null&&view.turn===seat;
  const ends=view.ends;
  const options=view.legal.filter(m=>m.index===selected);
  const recent=view.last?.tile&&(view.last.end===0?0:view.chain.length-1);
  const chain=view.chain.length?h('div.domino-chain',{'aria-label':'Tile chain',tabIndex:0},view.chain.map((tile,index)=>domino(tile,animate&&index===recent))):null;
  if(chain)requestAnimationFrame(()=>{if(chain.isConnected&&recent!==0)chain.scrollLeft=chain.scrollWidth;});
  return h('div.park-dominoes',
    h('div.domino-layout',
      h('div.domino-ends',h('span',ends?['Left ',h('b',ends[0])]:h('b','Open table')),ends?h('span','Right ',h('b',ends[1])):null),
      chain),
    seat===null?null:h('div.domino-hand',{'aria-label':'Your tiles'},view.hand.map(index=>h('button.domino-choice',{type:'button',disabled:!canMove||!view.legal.some(m=>m.index===index),
      'aria-label':dots[index].join(' and '),dataset:{eventKey:'domino-'+index,selected:index===selected},onclick:()=>{
        const moves=view.legal.filter(m=>m.index===index);
        if(moves.length===1){choose(null,false);move(moves[0]);}else choose(index);
      }},domino(dots[index])))),
    options.length>1?h('div.park-event-actions',options.map(option=>action(option.end?'Place right':'Place left',()=>{choose(null,false);move(option);},'primary'))):null,
    seat===null?h('small','Draw pile '+view.bag):view.mode!=='solo'?h('small',`Opponent has ${view.counts[1-seat]} tiles · Draw pile ${view.bag}`):null,
    canMove&&!view.legal.length&&view.mode!=='solo'?action(view.bag?'Draw one':'Pass turn',()=>move({kind:view.bag?'draw':'pass'}),'primary'):null,
    canMove&&view.mode==='solo'?action('Next layout',()=>move({kind:'next'})):null);
}
export function createParkEventUI({button,dialog,strip,collect,player,send,room,onOpen,onClose,canOpen,controls,localSeat,say,stand,localAudio,resultMusic}){
  let connected=false,selected='dame',active=null,offline=null,board=null,mode='solo',tab='play',scope='city',notice='',lobbies=[];
  let tableId;
  const result=resultPresenter(resultMusic);
  let selectDame=[],selectDomino=null,offset=0,botAt=0,sticks=[],offlineView,drawnRevision=0;
  let worldScene,findRoute,rivalActor,rivalLoading=false,rivalRoute=null,rivalStarted=null;
  const target=new THREE.Vector3();
  const huntClock=h('time'),huntStatus=h('span'),huntMarks=Array.from({length:4},()=>h('i'));
  strip.replaceChildren(huntClock,huntStatus,h('span.pilolo-marks',{'aria-hidden':'true'},huntMarks));
  let rivalTime=0;
  const playState=()=>{
    if(!offline)return active?.state;
    if(offlineView?.revision!==offline.revision)offlineView=eventSnapshot(offline,0,Date.now());
    return offlineView;
  };
  const eventNow=()=>Date.now()+offset;
  const request=(t,fields={})=>send({t:'park-'+t,...fields});
  const tableAt=id=>parkEventTable(id,player.x,player.z,player.y)?.tableId;
  const fresh=()=>{board=null;active=null;offline=null;offlineView=null;notice='';selectDame=[];selectDomino=null;drawnRevision=0;};
  const missed=()=>{notice='The round is waiting for a room connection.';draw();};
  const names=()=>active?.names??(offline?.mode==='npc'?['You',selected==='dame'?'Nana Kofi':selected==='dominoes'?'Auntie Esi':'Akua']:['You']);
  const start=next=>{
    fresh();mode=next;
    if(connected){if(!request('play',{game:selected,table:tableId,mode:next}))missed();return;}
    if(next==='multiplayer')return;
    offline=startEvent(selected,next,Date.now());
    botAt=Date.now()+530;
    if(selected==='pilolo')dialog.close();
    else { localSeat(tableId, next==='npc'); if(next==='npc')say(tableId,'start',1); }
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
      if(playEvent(offline,0,fields)){
        botAt=Date.now()+530;
        if(tableId)localAudio?.(tableId,selected,playState());
        draw();
      }
    }else if(!request('move',{...fields,revision:view.revision}))missed();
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
    return gameLobby({game:selected,detail:events[selected].summary,connected,board,
      primary:action(lobby&&!lobby.playing?`Join table · ${lobby.count} waiting`:'Play with someone nearby',()=>start('multiplayer'),'primary',!connected||Boolean(lobby?.playing)),
      secondary:[action('Play against an NPC',()=>start('npc')),action(soloNames[selected],()=>start('solo'))],
      invite:connected?activityInvite(room(),tableId?parkTableArrivalId(tableId):'park-'+selected,'Game invite link'):null,
      rankings:action('Full standings',()=>changeTab('board'))});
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
    const animate=drawnRevision!==view.revision;
    drawnRevision=view.revision;
    const isHunt=selected==='pilolo';
    const solo=view.mode==='solo';
    const opponent=names()[1];
    if(!playing){
      const outcome=matchOutcome(view.winner,seat,names(),solo||isHunt&&view.winner===0);
      return result(active?.roundKey??offline??`${selected}:${view.started}`,{...outcome,
        stats:isHunt?[[`${view.score[0]}/4`,'Sticks found'],[formatTime(Math.max(0,(view.ended??view.time)-view.started)),'Time']]:
          names().map((name,index)=>[view.score[index],index===seat?'You':name]),
        ranked:!!active,board,rank:board?.placement,actions:[
          action(view.mode==='multiplayer'?'Back to play':'Play again',()=>{
            if(view.mode==='multiplayer'||isHunt){fresh();stand();tab='play';draw();}else start(view.mode);
          },'primary'),action('Rankings',()=>changeTab('board'))]});
    }
    const title=isHunt?'Find the marked sticks':view.turn===seat?'Your turn':opponent+' is playing';
    const board=selected==='dame'?damePanel(view,seat,selectDame,move,(path,redraw=true)=>{selectDame=path;if(redraw)draw();},animate):
      selected==='dominoes'?dominoPanel(view,seat,move,selectDomino,(tile,redraw=true)=>{selectDomino=tile;if(redraw)draw();},animate):
      h('p',`${view.score[0]} of 4 found${playing?' · Return to the Great Lawn sign once all four are collected.':''}`);
    const scores=!isHunt?matchLineup({players:names(),looks:active?.looks,seat,round:view,values:view.score,animate,
      practice:view.mode!=='multiplayer'}):null;
    return h('div.rec-content.rec-match',
      scores,h('div.rec-turn',{role:'status'},h('strong',title),view.last?.points&&!isHunt&&selected==='dame'?h('span',view.last.points+' captures'):null),board,
      playing&&isHunt?action('Back to the park',()=>dialog.close(),'primary'):null,
      action(offline?'End practice':'Leave game',()=>{if(offline){fresh();stand();draw();}else request('leave');}));
  }
  function draw(){
    if(!dialog.open)return;
    dialog.dataset.boardGame=selected;
    dialog.dataset.tableView=String(tab==='play'&&Boolean(tableId)&&playState()?.winner===null);
    const focus=document.activeElement?.dataset.eventKey;
    const venue=tableId?`${events[selected].venue} · Table ${tableId.at(-1).toUpperCase()}`:events[selected].venue;
    dialog.replaceChildren(recreationHeader(dialog,venue,events[selected].name,'park-event-title',tableId&&controls?.()),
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
    if(connected){request('sync');if(!active&&!offline){mode='multiplayer';boardRequest();}}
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
    const shaft=new THREE.CylinderGeometry(.024,.035,.48,9);
    const band=new THREE.CylinderGeometry(.032,.032,.04,9);
    const wood=new THREE.MeshStandardMaterial({color:'#b28755',roughness:.7});
    const cloth=new THREE.MeshStandardMaterial({color:'#eeb661',roughness:.84});
    const darkThread=new THREE.MeshStandardMaterial({color:'#5b382c',roughness:.94});
    sticks=Array.from({length:4},(_,index)=>{
      const group=new THREE.Group(), handle=new THREE.Group(), pole=new THREE.Mesh(shaft,wood);
      pole.position.y=.24;handle.add(pole);
      for(let i=0;i<3;i++){
        const wrap=new THREE.Mesh(band,i===1?darkThread:cloth);
        wrap.position.y=.352+i*.038;handle.add(wrap);
      }
      handle.position.y=.035;handle.rotation.set(.25,0,1.17);group.rotation.y=index*2.02;
      group.add(handle);group.visible=false;place.add(group);return group;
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
      if(offline.mode==='npc'&&time>=botAt){
        const command=npcAction(offline);
        if(command&&playEvent(offline,1,command)){
          botAt=time+620;
          if(tableId)localAudio?.(tableId,selected,playState());
          if(tableId&&offline.winner!==null)say(tableId,'finish',1);
          else if(tableId&&(offline.last?.captures||offline.last?.tile))say(tableId,'move',1);
          draw();
        }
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
      const label=count===4?'Return to the Pilolo sign':`Pilolo${rival===null?'':' · Rival '+rival+'/4'}`;
      const clock=formatTime(Math.max(0,time-view.started));
      if(huntStatus.textContent!==label)huntStatus.textContent=label;
      if(huntClock.textContent!==clock)huntClock.textContent=clock;
      huntMarks.forEach((mark,index)=>{mark.dataset.found=String(index<count);});
      const accessible=`${label} · ${count} of 4 sticks`;
      if(strip.getAttribute('aria-label')!==accessible)strip.setAttribute('aria-label',accessible);
      collect.lastElementChild.textContent=count===4?'Finish hunt':'Pick up stick';
    }
  }
  return {
    mount,tick,
    leaveTable(){
      if(!tableId)return;
      if(active&&active.phase!=='finished')request('leave');
      fresh();
    },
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
        if(message.phase==='idle'){const wasTable=Boolean(active?.table);active=null;notice=message.reason??'';if(wasTable)stand();}
        else {
          const previous=active?.phase;
          if(message.phase==='playing'&&previous!=='playing')board=null;
          active=message;selected=message.game;mode=message.mode;tableId=message.table;
          if(message.state)offset=message.state.time-Date.now();
          selectDame=[];selectDomino=null;
          if(message.table && message.mode==='npc' && message.phase==='playing'){
            if(previous!=='playing')say(message.table,'start',1);
            else if(message.state?.last?.seat===1&&(message.state.last.captures||message.state.last.tile))say(message.table,'move',1);
          }
          if(message.table && message.mode==='npc' && message.phase==='finished')say(message.table,'finish',1);
          if(message.challenge&&message.phase==='playing'&&!dialog.open&&canOpen())open();
          if(message.game==='pilolo'&&message.phase==='playing'&&previous!=='playing'&&dialog.open)dialog.close();
          if(message.phase==='finished'&&!dialog.open&&canOpen())open();
        }
      }
      draw();
    },
    info:()=>({connected,selected,state:playState(),active}),
  };
}
