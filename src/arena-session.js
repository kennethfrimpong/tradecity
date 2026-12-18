import {resultStamp} from './daily-games-ui.js';
import {gameArt} from './game-art.js';
import {rankButton,fullBoard,rankStats} from './competition.js';
import {matchClock,arenaResult} from './arena-network.js';
import {h} from './business/kit.js';
import {roomCodeLink} from './room-code.js';
import {flourish} from './finish-flourish.js';
import {maxSeats,tableGames,turnGames,pulseInterval} from './arena-stations.js';
import './arena-session.css';

const button=(label,onclick,main=false,disabled=false)=>h('button',{type:'button',onclick,disabled,className:main?'arena-main':''},label);
const set=(el,text)=>{if(el.textContent!==text)el.textContent=text;};
const params=new URLSearchParams(location.search);

export function arenaSession({station,dialog,send,room,connected,release,launch,resultMusic}){
  const {kind,name,arrival}=station;
  const key='tradecity.match.'+kind;
  let board,showRanks=false;
  let state,active=false,solo=false,watching=false,seq=0,lastDrive=-Infinity,queued=false,notice='',waiting=false;
  let banner,players,clock,curtain,retry,finished,reel,stamp,disposed=false;
  let invite=params.get('arrival')===arrival?params.get('match')||'':'';
  const timeline=matchClock(),now=timeline.now;
  const tx=(op,data={})=>send({t:'park-arena',op,kind,id:state?.id,round:state?.round,seq:++seq,...data});
  const remember=token=>{try{if(token)sessionStorage.setItem(key,token);else sessionStorage.removeItem(key);}catch{}};
  function join(watch=false){
    if(waiting||!connected||disposed||solo||state)return;
    watching=watch;
    let token;try{token=sessionStorage.getItem(key);}catch{}
    waiting=tx('join',{invite,watch,token:watch?undefined:token});
    clearTimeout(retry);
    retry=setTimeout(()=>{
      if(!waiting||disposed)return;
      waiting=false;notice='Could not join. Check your connection and try again.';draw();
    },4500);
    notice=waiting?'Connecting…':'Room unavailable.';draw();
  }
  function share(){
    const url=roomCodeLink('/?city=tradecity&online=1&play=1&enter=1&arrival='+arrival+'&match='+state.id,room()?.code);
    const field=h('input',{readOnly:true,hidden:true,value:url,'aria-label':'Match invite'});
    const copy=button('Copy match invite',async()=>{
      try{await navigator.clipboard.writeText(url);copy.textContent='Copied';}
      catch{field.hidden=false;field.focus();field.select();}
    });
    return h('div.arena-invite',copy,field);
  }
  function draw(){
    if(active||solo||disposed)return;
    dialog.dataset.sport='arena-lobby';
    const over=state?.phase==='finished',host=state&&state.seat>=0&&state.seat===state.host;
    const capacity=maxSeats(kind);
    const desc=tableGames.includes(kind)?'Head to head · First to 5':
      kind==='beat'?'Five shared beats · Highest score wins':kind==='boat'?'11 gates · First across the line':
      kind==='darts'?'101 · Double out in four visits':kind==='hoops'?'Five shots each · Moving basket':'Four stages · Highest score wins';
    const exit=button(state?'Leave':'Close',()=>dialog.close());
    const count=state?.offline.filter(x=>!x).length;
    const rows=state?.results??state?.names.map((_,i)=>({i}));
    const list=rows&&h('ol',rows.map(({i,dnf,time,score,gates})=>h('li',{className:i===state.seat?'arena-self':''},
      h('span',state.names[i]+(state.seat===i?' · You':'')),
      h('b',over?(dnf?(kind==='boat'?gates+' gates':'Left'):kind==='boat'?time.toFixed(2)+' s':score+' pts'):i===state.host?'Host':'Ready'))));
    const primary=!state?button('Play with friends',()=>join(),true,!connected||waiting):host?
      button(over?'Play again':'Start match',()=>tx('start'),true,count<2):null;
    const status=notice||(!connected?'Connect to a room to play with friends.':state&&!host?'Waiting for the host':state&&count<2?(over?'Leave to open a new lobby.':'Invite a friend to join.'):'');
    const top=over?state.results[0]:null;
    const result=over&&arenaResult(kind,state.results,state.seat);
    const title=over?top.dnf?'No finishers':result.draw?'Draw':state.names[top.i]+' wins':name;
    dialog.replaceChildren(h('section.arena-sheet',{dataset:{finished:String(!!over)}},
      h('header',h('small',over?name:state?'Room  '+(room()?.code||''):'1 – '+capacity+' players'),exit),
      h('div.arena-card-title',h('div',h('h2',{id:'park-event-title'},title),h('p',desc)),gameArt(kind)),
      list||h('details.arena-rules',h('summary','How to play'),h('p',station.rules)),status?h('p',{role:'status'},status):null,
      h('div.arena-choices',primary,!state?button('Practice',()=>{solo=true;launch(null);},false,waiting):!over?share():null,
        !state&&connected?button('Watch match',()=>join(true),false,waiting):null),
      board?.rankedBoard&&(!state||over)?h('div.arena-board',
        over&&state.seat>=0?h('p',rankStats(board,board.placement,true,'Worldwide this week').map(([n,label])=>label+' '+n).join(' · ')):null,
        rankButton(board,connected,()=>{showRanks=!showRanks;draw();
          dialog.querySelector('.arena-board .table-ranking')?.focus();},showRanks?'Hide rankings':'Weekly rankings'),
        showRanks?fullBoard(board):null):null));
    if(!dialog.contains(document.activeElement)||document.activeElement===dialog)
      (primary&&!primary.disabled?primary:dialog.querySelector('.arena-choices button:enabled')||exit).focus();
    if(over&&finished!==state.round){
      finished=state.round;
      if(state.seat>=0){
        const {outcome}=result;
        if(outcome!=='win')flourish(dialog,outcome);
        stamp=state.results.some(row=>row.i===state.seat&&!row.dnf)?resultStamp(kind):null;
        reel=resultMusic?.(outcome,{stats:rows.map(({i,score,dnf,time})=>
          [dnf?'DNF':kind==='boat'?time.toFixed(2)+' s':score+' pts',i===state.seat?'You':state.names[i]])});
      }
    }
    // A standings response can redraw the card during the walk to the aisle.
    if(over&&state.seat>=0&&stamp)dialog.querySelector('.arena-card-title')?.after(stamp);
    if(over&&state.seat>=0&&reel)dialog.querySelector('.arena-card-title')?.after(reel);
  }
  const link={
    get state(){return state;},now,
    get mine(){return state.seat<0?0:state.seat;},
    get ready(){return state.seat>=0&&!state.settle&&now()>=(state.ready??state.start)&&(!turnGames.includes(kind)||state.current===state.seat);},
    play(data){if(link.ready)tx('play',{...data,turn:state.turn});},
    tap(turn){if(link.ready)tx('tap',{turn});},
    drive(x,y,hit=false,gas=false,brake=false){
      if(!link.ready)return;
      queued||=hit;
      if(now()-lastDrive<105)return;
      tx('drive',{x,y,hit:queued,gas,brake});
      queued=false;lastDrive=now();
    },
  };
  function paint(){
    if(!active)return;
    const t=now(),before=Math.ceil((state.start-t)/1000);
    const who=state.seat<0?'Watching':state.seat===state.current?'Your turn':state.names[state.current]+'’s turn';
    const next=state.ready-t,left=Math.ceil((30000+next)/1000);
    const message=before>0?'Starts in '+before:state.settle?'Final play':
      turnGames.includes(kind)?(next>0?'':who+' · '+Math.max(0,left)+'s'):
      kind==='beat'?'Beat '+Math.min(5,1+Math.floor((t-state.start)/pulseInterval))+' / 5':
      state.seat<0?'Watching':kind==='boat'?'Race · '+Math.ceil(Math.max(0,150-(t-state.start)/1000))+'s':'';
    set(clock,message);curtain.hidden=before<=0;
    if(before>0)set(curtain,String(before));
  }
  function receive(msg){
    if(disposed)return;
    if(msg.t==='park-board'){
      if(!solo&&msg.game===kind&&(!state||state.phase==='finished'&&msg.saved!==undefined)){board=msg;draw();}
      return;
    }
    if(solo){if(msg.id)send({t:'park-arena',op:'leave',id:msg.id});return;}
    if(msg.error){
      waiting=false;notice=msg.error;
      if(msg.error.includes('expired'))invite='';
      if(active||msg.closed){release();state=null;active=false;}
      draw();return;
    }
    if(msg.kind!==kind||state&&msg.id!==state.id)return;
    waiting=false;clearTimeout(retry);notice='';
    const was=state;state=msg;
    if(msg.token)remember(msg.token);
    watching=msg.seat<0;
    timeline.sync(msg.time,msg.rttMs,!active||was?.round!==msg.round);
    if(msg.phase!=='playing'){
      if(active){release();active=false;}
      draw();return;
    }
    if(!active){
      board=null;reel=stamp=null;showRanks=false;active=true;seq=0;lastDrive=-Infinity;queued=false;launch(link);
      players=h('span');clock=h('strong');
      banner=h('aside.arena-live',clock,players);
      curtain=h('strong.arena-count');
      dialog.append(banner,curtain);dialog.focus();
    }
    set(players,msg.names.map((name,i)=>(msg.offline[i]?name.slice(0,13)+' (offline) · ':i===msg.seat?'You · ':name.slice(0,13)+' · ')+msg.scores[i]).join('     '));
    paint();
  }
  draw();
  if(connected)tx('rank');
  if(invite&&connected)retry=setTimeout(()=>join(),350);
  return {receive,paint,connection(ready){
    connected=ready;
    if(solo)return;
    if(!ready){
      clearTimeout(retry);waiting=false;
      if(state){
        watching=state.seat<0;
        invite=state.phase==='finished'?'':state.id;
        release();active=false;state=null;
      }
      notice='Reconnecting…';
    }else notice='';
    if(ready&&!state)tx('rank');
    if(ready&&invite&&!state){clearTimeout(retry);waiting=false;retry=setTimeout(()=>join(watching),450);}
    draw();
  },dispose(){
    disposed=true;clearTimeout(retry);
    if(state){tx('leave');if(state.seat>=0)remember(null);}
    delete dialog.dataset.sport;dialog.replaceChildren();
  }};
}
