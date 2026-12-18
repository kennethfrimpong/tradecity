import {regionOptions,ruleStrip,boardView} from './board-rules-ui.js';
import {fullBoard} from './competition.js';
import {commentatorLabel,commentaryOptions,commentaryMode,setCommentaryMode} from './commentary.js';
import {ludoDestinations} from './ludo-destinations.js';
import {ludoFinish,ludoStandings} from './ludo-story.js';
import {ludoEvent,ludoCaption} from './game-calls.js';
import {pulse} from './game-touch.js';
import {sponsorDetails} from './match-offers.js';
import {teach} from './first-play.js';
import { owareBoard } from './oware-seeds.js';
export { owareBoard };
import { calibrateNpcMatch, npcDifficultyPicker, npcMatchNote, npcMatchSettings } from './npc-difficulty-ui.js';
import { tradeCityMark } from './tradecity-mark.js';
import { corners, printTrack, inks, cornerInset } from './ludo-print.js';
import { ludoPlacements } from './ad-board-layout.js';
import { gameSponsor } from './game-advertising.js';
import { diceFlick,replayToss } from './ludo-dice-physics.js';
import { rollTray } from './ludo-dice-ui.js';
import {tableArtwork,tableLobby} from './terrace-lobby.js';
import { matchLineup, matchOutcome, resultAction, resultPresenter } from './match-presentation.js';
import { matchFeedback } from './game-sound-cues.js';
import { h } from './business/kit.js';
import { uiIcon } from './ui-icons.js';
import { activityInvite } from './activity-invite.js';
import { nearestParkTable,parkTableArrivalId } from './accra-park-layout.js';
import { ludoFlags, ludoScore, playableDice, ludoRoute, endTimedLudo, forcedLudoMove, ludoMoves, ludoCaptures, ludoTravel, ludoDuration, owareMoveDuration, gameNames, ludoCell, ludoColors, ludoSafeCells, newTableGame, npcTableMove, tableMove, tableSeats, tableSnapshot } from './terrace-rules.js';
import { chessManImage } from './chess-men.js';
import './recreation-ui.css';
import './table-polish.css';

const gameIds = Object.keys(gameNames);
const control = (text, onclick, primary = false, disabled = false) =>
  h('button',{type:'button', className:primary?'rec-primary':'rec-control',onclick,disabled},text);
const cellClass = index => 'rec-color-'+index;
const rulesCopy={
  chess:'Choose a piece to see its legal moves. Checkmate wins. The board handles special moves, promotion and drawn positions. Each player has 10 minutes, with 5 seconds added after each move in a shared match. Running out of time loses, unless your opponent has too little left to checkmate.',
  oware:'Pick a pit in your row. Sow one seed per pit. If the final seed leaves two or three in an opposing pit, capture those seeds and adjacent qualifying pits behind it. Feed an empty opposing row when you can; if you can’t, the game ends and each side keeps the seeds on its own row. A capture that would empty the opponent’s row is skipped. Win with 25 seeds. A position repeated three times ends the game the same way.',
  ludo:'Roll a six to leave the yard and roll again on a six. Three sixes in a row end the turn. Land on an opponent to send their piece back, except on starred squares. Stack your pieces to block opponents. Starting squares are open to capture. Reach home with an exact roll. Tap Roll dice. A single move plays automatically. Follow the dots. Tap a destination or choose a piece. If a square shows multiple numbers, choose one of those pieces below. Sidekick across the lane as you pass a lone rival. Backkick by exact count on the common track. A gold star protects its occupant. After ten seconds the computer chooses at a fork.',
};
const pieceName={k:'king',q:'queen',r:'rook',b:'bishop',n:'knight',p:'pawn'};
const letter=index=>'abcdefgh'[index];
const files='abcdefgh';
const squareMove=(from,to,seat)=>{
  const sign=seat===0?1:-1;
  return [(files.indexOf(from[0])-files.indexOf(to[0]))*sign,(Number(to[1])-Number(from[1]))*sign];
};

export function chessBoard(round,seat,origin,choose,animate){
  const squares=round.board.map((piece,index)=>{
    const x=index%8,y=Math.floor(index/8);
    return {piece,x,y,square:letter(x)+(8-y)};
  });
  if(seat===1)squares.reverse();
  const destinations=new Set(round.legal.filter(move=>move.from===origin).map(move=>move.to));
  const sources=new Set(round.legal.map(move=>move.from));
  const playing=round.turn===seat&&round.winner===null;
  return h('div.chess-board',{'aria-label':'Chess board'},squares.map(({piece,x,y,square})=>{
    const moving=animate&&round.last?.to===square;
    const delta=moving?squareMove(round.last.from,square,seat):null;
    return h('button.chess-square',{
      type:'button',disabled:!playing||(!destinations.has(square)&&!sources.has(square)),
      dataset:{dark:Boolean((x+y)%2),piece:piece?.color??'',move:square,target:destinations.has(square),
        last:[round.last?.from,round.last?.to].includes(square),check:round.check&&piece?.type==='k'&&piece.color===(round.turn===0?'w':'b')},
      'aria-label':piece?`${square} ${piece.color==='w'?'white':'black'} ${pieceName[piece.type]}`:square,
      'aria-pressed':origin===square,onclick:()=>choose(square),
    },piece?h('span.chess-man',{dataset:{moving},style:delta?`--square-x:${delta[0]*100}%;--square-y:${delta[1]*100}%`:undefined},
      h('img.chess-piece',{src:chessManImage(piece.type,piece.color),alt:'',draggable:false})):null,
    (seat===0?x===0:x===7)?h('span.chess-rank',String(8-y)):null,
    (seat===0?y===7:y===0)?h('span.chess-file',letter(x)):null);
  }));
}

export const displayClock=ms=>{
  const seconds=Math.ceil(Math.max(0,ms)/1000);
  return `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;
};

export function recreationHeader(dialog, place, title, id, extras, options=[]) {
  const caption=extras?.querySelector?.('.rec-table-caption');
  const menu=options.length?h('details.rec-game-menu'):null;
  if(menu)menu.append(h('summary',{'aria-label':'Match options',title:'Match options'},uiIcon('more')),
    h('div.rec-game-menu-actions',options.map(([label,icon,run])=>
      h('button',{type:'button',onclick:()=>{menu.open=false;run();}},uiIcon(icon),label))));
  return h('header.rec-head',h('div.rec-title',h('p',place),h('h1',{id,tabIndex:-1},title)),
    h('div.rec-head-actions',extras,menu,
      h('button.rec-close',{type:'button',onclick:()=>dialog.close(),'aria-label':'Close '+title,title:'Close'},uiIcon('close'))),
    caption);
}

export function drawRecreation(dialog, place, title, id, extras, options, ...content) {
  const toggle=boardView(dialog,dialog.dataset.boardGame);
  const layout=JSON.stringify([place,title,Boolean(toggle),Boolean(extras),...options.map(([label])=>label)]);
  const header=dialog.firstElementChild;
  if(header?.dataset?.layout!==layout){
    const next=recreationHeader(dialog,place,title,id,extras,options);
    if(toggle)next.querySelector('.rec-head-actions').prepend(toggle);
    next.dataset.layout=layout;
    dialog.replaceChildren(next,...content);
    return;
  }
  while(header.nextSibling)header.nextSibling.remove();
  dialog.append(...content);
}

export function weeklyScoreRows(board,empty='No completed matches this week.'){
  if(!board)return h('p.rec-muted','Loading standings…');
  if(board.rankedBoard)return h('div.rec-content',fullBoard(board));
  return h('div.rec-content',h('p.rec-muted','Worldwide · Week of '+board.week),
    board.city.length?h('ol.park-rank-list',board.city.map(row=>
      h('li',h('span','#'+row.rank+' '+row.names.join(' + ')),h('b',row.points+' pts')))):h('p',empty));
}

const trackImage=new Map();
function ludoPrint(region){
  if(!trackImage.has(region)){
    const canvas=h('canvas',{width:900,height:900});
    printTrack(canvas.getContext('2d'),0,60,region);
    trackImage.set(region,canvas.toDataURL());
  }
  return h('img.ludo-print',{src:trackImage.get(region),alt:'',draggable:false});
}

function pieceButton(seat,index,label,onclick){
  return h('button.ludo-token.'+cellClass(seat),{type:'button','aria-label':label,onclick},
    h('span.ludo-pawn',{'aria-hidden':'true'},index+1));
}

export function ludoBoard(round, seat, playing, move, animate) {
  const cell = (cls,[x,y],props={},...children) => h(cls,{style:`--x:${x};--y:${y}`,...props},children);
  const yardNames=h('div.ludo-yards',corners.map(([x,y],i)=>h('div.ludo-yard.'+cellClass(i),
    {style:`--x:${x};--y:${y};--edge:${cornerInset/6*100}%`},gameSponsor(ludoPlacements[i].id))));
  for(const [i,el] of [...yardNames.children].entries())sponsorDetails(el.firstElementChild,ludoPlacements[i],round.turn!==seat&&round.winner===null);
  const track=ludoPrint(ludoFlags(round).stars?'GH':'NG');
  const centre=cell('i.ludo-goal',[6,6],{},h('img',{src:tradeCityMark,alt:''}));
  const paths=h('div.ludo-path');
  const options=playing&&seat===round.turn?ludoMoves(round).map(m=>({...m,take:ludoCaptures(round,m.destination).length>0})):[];
  const isStar=([x,y])=>ludoFlags(round).stars&&ludoSafeCells.some(([sx,sy])=>sx===x&&sy===y);
  const describe=m=>m.reverse?'Backkick':m.side!=null?'Sidekick':m.take?'Capture ahead':'Forward';
  let pending, openEnd;
  function go(m){
    clearTimeout(pending);
    if(paths.isConnected)move('token',m.index,!!m.reverse,m.side);
  }
  function chooseEnd(button,moves){
    if(moves.length===1)return go(moves[0]);
    const match=paths.closest('.rec-match');
    const tray=match?.querySelector('.ludo-moves');
    if(!tray)return;
    const toggle=openEnd?.button===button;
    openEnd?.restore();
    if(toggle)return;
    // Keep the square a single target. Even a folded phone can then offer
    // full-size counters, each bound to its own route and capture metadata.
    const previous=[...tray.childNodes], hint=match.querySelector('.rec-turn span');
    const message=hint?.textContent;
    const restore=()=>{
      openEnd=null;
      button.setAttribute('aria-expanded','false');
      tray.replaceChildren(...previous);
      delete tray.dataset.choosing;
      if(hint)hint.textContent=message;
      button.focus({preventScroll:true});
    };
    openEnd={button,restore};
    button.setAttribute('aria-expanded','true');
    tray.dataset.choosing='true';
    if(hint)hint.textContent='Which piece should land here?';
    tray.replaceChildren(...moves.map(m=>pieceButton(seat,m.index,describe(m)+' with piece '+(m.index+1),()=>go(m))),control('Back',restore));
    tray.firstElementChild.focus({preventScroll:true});
  }
  function showRoutes(choices){
    const steps=new Map(),ends=ludoDestinations(seat,choices);
    for(const m of choices){
      const from=round.tokens[seat][m.index];
      const route=ludoRoute({...m,from,to:m.destination});
      for(const p of route.slice(1,-1)){
        const point=ludoCell(seat,p,m.index);
        steps.set(point.join('-'),cell('i.ludo-step',point,{dataset:{reverse:!!m.reverse},'aria-hidden':'true'}));
      }
    }
    for(const key of ends.keys())steps.delete(key);
    paths.replaceChildren(...steps.values());
    for(const [key,byPiece] of ends){
      const moves=[...byPiece.values()];
      const first=moves[0],point=ludoCell(seat,first.destination,first.index);
      const numbers=moves.map(m=>m.index+1);
      const safe=isStar(point);
      const title=moves.map(m=>describe(m)+' · piece '+(m.index+1)).join(' or ')+(safe?' · protected star':'');
      paths.append(cell('button.ludo-end',point,{type:'button',title,'aria-label':title,
        'aria-expanded':moves.length>1?'false':undefined,onclick:event=>chooseEnd(event.currentTarget,moves),
        dataset:{end:key,take:first.take,safe,count:numbers.length}},
        numbers.length===1?numbers[0]:numbers.map(n=>h('span.ludo-mini',{'aria-hidden':'true'},n))));
    }
  }
  showRoutes(options);
  function select(index){
    openEnd?.restore();
    clearTimeout(pending);
    const board=paths.parentElement;
    const tray=board.closest('.rec-match')?.querySelector('.ludo-moves');
    for(const el of board.querySelectorAll('button.ludo-token'))
      el.setAttribute('aria-pressed',String(el.dataset.move==='token'+index));
    const choices=options.filter(m=>m.index===index);
    if(choices.length===1){go(choices[0]);return;}
    if(!choices.length||!tray)return;
    showRoutes(choices);
    const from=round.tokens[seat][index], fork=choices.find(m=>m.side!=null);
    const node=board.querySelector('[data-move=token'+index+']').parentElement;
    board.querySelectorAll('.ludo-position').forEach(el=>el.getAnimations().forEach(a=>a.cancel()));
    if(fork&&!choices.some(m=>m.reverse)&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const [x,y]=ludoCell(seat,from,index);
      const frames=Array.from({length:fork.side-from+1},(_,i)=>{
        const [u,v]=ludoCell(seat,from+i,index);
        return {transform:'translate('+((u-x)*100)+'%,'+((v-y)*100)+'%)'};
      });
      node.animate(frames,{duration:200*(frames.length-1),fill:'forwards'});
    }
    tray.replaceChildren(...choices.map(m=>{
      const label=describe(m)+(choices.length>2&&m.side!=null?' +'+(m.side-from):'');
      const button=control(label,()=>go(m),m===choices[0]);
      button.classList.add('ludo-fork');
      button.dataset.capture=String(m.take);
      return button;
    }));
    const countdown=h('small','10s');
    tray.append(countdown);
    let n=10;
    const wait=()=>{
      if(!countdown.isConnected)return;
      countdown.textContent=--n+'s';
      if(n)pending=setTimeout(wait,1000);
      else go(choices.find(m=>m.side!=null)??choices[0]);
    };
    pending=setTimeout(wait,1000);
  }
  const placed = new Map();
  const pieces = round.tokens.flatMap((tokens,owner)=>tokens.map((value,index)=>{
    const last=round.last;
    const moving=animate&&last?.seat===owner&&last.index===index;
    const point=ludoCell(owner,moving&&last.banked?last.to:value,index);
    const key=point.join(',');
    const count=placed.get(key)??0;
    placed.set(key,count+1);
    const active=playing&&seat===owner&&round.turn===seat&&round.legal.includes(index);
    if(value===56&&!moving)return null;
    const safe=isStar(point);
    const content=h('span.ludo-pawn',{'aria-hidden':'true'},index+1,
      safe?h('span.ludo-safe-star',{title:'Safe from capture'},'★'):null);
    const label=ludoColors[owner]+' token '+(index+1)+(safe?', protected by a star':'');
    const token=cell('span.ludo-position',point,{dataset:{overlap:count},style:`--x:${point[0]};--y:${point[1]};--stack:${count};--ink:${inks[owner]}`},
      active?h('button.ludo-token.'+cellClass(owner),{type:'button',dataset:{move:'token'+index},onclick:()=>select(index),
        'aria-label':'Move '+label},content):
        h('span.ludo-token.'+cellClass(owner),{'aria-label':label},content));
    const captured=animate&&last?.returns?.find(r=>r.seat===owner&&r.index===index);
    const travel=(moving||captured)?ludoTravel(last):0;
    if(moving){
      const route=ludoRoute(last);
      for(const [n,pos] of route.slice(1).entries()){
        const [x,y]=ludoCell(owner,pos,index);
        const delay=travel*(n+1)/(route.length-1);
        paths.append(cell('i.counter-track',[x,y],{style:'--x:'+x+';--y:'+y+';--ink:'+inks[owner]+';--at:'+delay+'ms',
          dataset:{final:pos===value},'aria-hidden':'true'}));
      }
    }
    if((moving||captured)&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const duration=travel;
      const from=captured?captured.from:last.from;
      const route=captured?[from,value]:ludoRoute(last),steps=route.length-1;
      const frames=[];
      const frame=(x,y,scale,offset)=>({transform:'translate('+((x-point[0])*100)+'%,'+((y-point[1])*100)+'%) scale('+scale+')',offset});
      for(let step=0;step<steps;step++){
        const [x,y]=ludoCell(owner,route[step],index);
        const [nx,ny]=captured?point:ludoCell(owner,route[step+1],index);
        frames.push(frame(x,y,1,step/steps),
          frame((x+nx)/2,(y+ny)/2-(captured?1.3:from===-1?.75:.21),captured?1.25:1.1,(step+.48)/steps),
          frame(nx,ny,.96,(step+.97)/steps));
      }
      frames.push(frame(...point,1,1));
      token.style.zIndex=captured?'6':'5';
      if(moving&&last.banked)token.animate([frame(...point,1,0),frame(7,7,0,1)],{duration:500,delay:duration,fill:'forwards'});
      token.animate(frames,{duration:captured?530:duration,delay:captured?duration:0,fill:'backwards'});
    }
    const caption=moving&&ludoCaption(ludoEvent(round));
    if(caption){
      const burst=cell('i.ludo-burst',point,{style:'--x:'+point[0]+';--y:'+point[1]+';animation-delay:'+travel+'ms'},caption);
      paths.append(burst);
      if(last.home||last.captured)paths.append(cell('i.counter-spark',point,{style:'--x:'+point[0]+';--y:'+point[1]+';animation-delay:'+travel+'ms','aria-hidden':'true'}));
    }
    return token;
  }));
  return h('div.ludo-board',{'aria-label':'Ludo board'},track,yardNames,centre,pieces,paths);
}

const diceFaces=[[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]];
export function ludoDie(value,animate){
  return h('div.ludo-die',{'aria-label':value?`Dice ${value}`:'Dice ready',dataset:{rolled:animate}},
    value?diceFaces[value].map(pip=>h('i',{style:`grid-area:${Math.floor(pip/3)+1}/${pip%3+1}`})):h('span','–'));
}

export function createTerraceUI({localPieces,watchMatch,button, dialog, player, room, send, onOpen,onClose, controls, practice, stand, say, localAudio, seedSound, resultMusic,cue}) {
  let connected=false, tables=[], selected='oware', online=null, solo=null, timer, notice='', rules=false, ranking=false, board=null;
  let tableId=null,chessFrom=null,promotions=[],clockOffset=0,drawnRevision=0;
  const result=resultPresenter(resultMusic);
  const feedback=matchFeedback(cue);
  let ludoUntil=0,ludoTimer,minutes=0,playback=0;
  const voicePicker=()=>selected==='ludo'?h('label.ludo-limit.ludo-voice',commentatorLabel(),
    h('select',{onchange:e=>setCommentaryMode(e.target.value)},
      commentaryOptions().map(([value,label])=>h('option',{value,selected:commentaryMode()===value},label)))):null;
  let region='GH',chosen;
  try{if(localStorage.getItem('tradecity.ludoRegion')==='NG')region='NG';}catch{}
  let custom;
  const currentRules=()=>solo?.round??online?.round??(online?.phase==='lobby'?online:null)??tables.find(t=>t.table===tableId)??{region,preset:custom?.preset};
  const currentRegion=()=>currentRules().region??region;
  const choice=()=>selected==='ludo'?custom?.token??region:undefined;
  const expiredSetup=()=>{
    if(selected!=='ludo'||!custom||custom.expires>Date.now())return false;
    notice='Select your saved setup again to start this match.';
    draw();return true;
  };
  const regionPicker=(locked=false)=>selected==='ludo'?regionOptions(currentRules(),locked,(code,ticket)=>{
    region=code;custom=ticket;notice='';
    try{localStorage.setItem('tradecity.ludoRegion',region);}catch{}
    if(online?.host&&online.phase==='lobby')action('region',{region:choice()});
    else draw();
  }):null;
  let quip,quipTimer,finishLine;
  function caption(text){
    // Share the existing status line so a reaction never shifts the board or covers a control.
    const slot=dialog.querySelector('.rec-turn > span');
    if(!slot||slot.textContent&&!slot.classList.contains('call-caption'))return;
    quip={text,revision:drawnRevision};
    slot.textContent=text;
    slot.classList.add('call-caption');
    clearTimeout(quipTimer);
    quipTimer=setTimeout(()=>{
      quip=null;
      const current=dialog.querySelector('.rec-turn > .call-caption');
      if(current){current.textContent=current.dataset.hint||'';current.classList.remove('call-caption');}
    },2300);
  }
  const limitPicker=()=>selected==='ludo'?h('label.ludo-limit','Match length',h('select',{onchange:e=>minutes=Number(e.target.value)},
    [0,15,30,60].map(n=>h('option',{value:String(n),selected:minutes===n},n?n+' minutes':'Untimed')))):null;
  let difficulty, recommendation,sowStart=-Infinity,sowTimer,seatTimer;
  function clearSeatRequest(){
    clearTimeout(seatTimer);
    seatTimer=null;
  }
  function finishPractice(round){
    recommendation=calibrateNpcMatch(selected,round,difficulty)??recommendation;
  }
  const myTable=()=>online?.phase&&online.phase!=='idle';
  const nearby=()=>nearestParkTable(player.x,player.z,player.y,2.12,table=>gameIds.includes(table.id));
  // Leaving a live ranked match between two people concedes it, so the button says so.
  const resigns=()=>Boolean(!solo&&online?.phase==='playing'&&!online.practice&&online.players?.length===2);
  // Resigning takes a second tap within three seconds, so a stray tap can't throw a match.
  let confirmUntil=0;
  const quitLabel=()=>solo||online?.practice?'End practice':resigns()?(Date.now()<confirmUntil?'Tap again to resign':'Resign'):'Leave match';
  const quit=()=>{
    if(solo){reset();draw();return;}
    if(resigns()&&Date.now()>=confirmUntil){confirmUntil=Date.now()+3000;draw();setTimeout(draw,3050);return;}
    confirmUntil=0;action('leave',{resign:resigns()});
  };
  const action=(type,fields={})=>{if(!send({t:'table-'+type,...fields})){notice='Connect to the shared street to play with friends.';draw();}};
  function reset() { chosen=null;quip=null;clearTimeout(quipTimer);playback++;clearSeatRequest();clearTimeout(ludoTimer);ludoUntil=0;clearTimeout(sowTimer);sowStart=-Infinity;clearTimeout(timer);if(solo)practice.end();solo=null;online=null;notice='';chessFrom=null;promotions=[];drawnRevision=0;board=null;difficulty=null;recommendation=null; }
  const toss=input=>()=>{
    const seed=crypto.getRandomValues(new Uint32Array(1))[0],flick=diceFlick(input??[55,-25]);
    const {face,duration}=replayToss(seed,flick);
    return {face,launch:{seed,flick,duration}};
  };
  function soloTurn() {
    if(!solo || solo.round.winner!==null || !dialog.open)return;
    const forced=solo.round.turn===0?forcedLudoMove(solo.round):null;
    if(solo.round.turn===0&&!forced)return;
    const revision=solo.round.revision;
    timer=setTimeout(()=>{
      if(!solo||!dialog.open||solo.round.revision!==revision)return;
      const seat=solo.round.turn;
      tableMove(solo.round,seat,forced??npcTableMove(solo.round),toss());
      const round=tableSnapshot(solo.round);
      localAudio?.(tableId,selected,round);
      if(round.winner!==null){finishPractice(round);say(tableId,'finish',seat);}
      draw();
      soloTurn();
    },solo.round.game==='oware'?owareMoveDuration(solo.round.last)+740:solo.round.game==='ludo'?ludoDuration(solo.round.last)+(forced?320:700):1120);
  }
  function startSolo(){
    if(expiredSetup())return;
    reset();
    difficulty=npcMatchSettings(selected);
    if(practice.online?.(tableId,selected,difficulty.level,minutes,choice())){
      notice='Taking your seat…';
      seatTimer=setTimeout(()=>{
        clearSeatRequest();
        if(online||solo)return;
        practice.end();
        notice='The table didn’t respond. Try again.';
        draw();
      },8000);
      draw();
      return;
    }
    if(selected==='ludo'&&custom){notice='Connect to play custom rules.';draw();return;}
    practice.start(tableId,()=>{
      solo={expires:selected==='ludo'&&minutes?Date.now()+minutes*60000:null,round:newTableGame(selected,tableSeats(selected),undefined,difficulty.level,region),players:selected==='ludo'?['You','Kojo','Abena','Kofi']:['You',selected==='chess'?'Nana Kofi':'Auntie Esi']};
      if(solo.expires)solo.round.minutes=minutes;
      localPieces?.(tableId,tableSnapshot(solo.round));
      say(tableId,'start',1);
      draw();
    });
  }
  function submit(move){
    if(performance.now()<ludoUntil)return;
    if(selected==='oware'&&performance.now()-sowStart<owareMoveDuration((solo?.round??online?.round)?.last))return;
    if(solo){
      if(tableMove(solo.round,0,move,toss(move.flick))){
        localAudio?.(tableId,selected,tableSnapshot(solo.round));
        if(solo.round.winner!==null){finishPractice(solo.round);say(tableId,'finish',1);}
        draw();soloTurn();
      }
    } else action('move',{...move,revision:online?.round?.revision});
  }
  const turn=(kind,index,reverse=false,side)=>submit({kind,index,side,...(chosen?{die:chosen}:{}),...(reverse?{reverse:true}:{})});
  function playChessMove(move){chessFrom=null;promotions=[];submit(move);}
  function selectChessSquare(round,square){
    const moves=round.legal.filter(move=>move.from===chessFrom&&move.to===square);
    if(moves.length===1){playChessMove(moves[0]);return;}
    if(moves.length>1)promotions=moves;
    else {chessFrom=chessFrom===square?null:square;promotions=[];}
    draw();
  }
  function home(){
    const lobby=tables.find(table=>table.table===tableId);
    return tableLobby({board,connected,
      primary:lobby?.playing?control('Watch match',()=>watchMatch(dialog,tableId),true):control(lobby?`Join · ${lobby.occupied} waiting`:'Play nearby',()=>{if(lobby||!expiredSetup())action('join',{game:selected,table:tableId,region:lobby?undefined:choice()});},true,
        !connected||Boolean(seatTimer)),
      practice:lobby?.playing?null:control('Play vs NPCs',startSolo,false,Boolean(seatTimer)),
      settings:lobby?.playing?[]:[regionPicker(!!lobby),limitPicker(),voicePicker(),npcDifficultyPicker(selected)],
      invite:connected?activityInvite(room(),parkTableArrivalId(tableId),'Table invite link',true):null,
      help:()=>{rules=true;draw();},
      openRanks:()=>{ranking=true;if(connected)action('board',{game:selected});draw();}});

  }
  function lobby(){
    return h('div.rec-content',h('p.rec-lede',online.host?'Ask friends in this room to join at the table.':'Your host will start the match.'),
      h('ol.rec-players',online.players.map((name,seat)=>h('li',`${name}${seat===online.seat?' (you)':''}`))),
      activityInvite(room(),parkTableArrivalId(tableId),'Games Terrace invite link'),
      regionPicker(!online.host),online.host?limitPicker():null,voicePicker(),
      online.host?control('Start match',()=>action('start',{fill: true,minutes}),true,online.players.length<2):null,
      selected==='ludo'&&online.host?h('p.rec-muted','NPCs take any empty seats.'):null,
      control('Leave table',()=>action('leave')));
  }
  function play(){
    let round = solo ? tableSnapshot(solo.round): online.round;
    const animate=round.revision!==drawnRevision;
    if(animate){quip=null;chosen=null;finishLine=null;}
    const dice=playableDice(round);
    if(chosen&&dice.includes(chosen)){
      round={...round,die:chosen};
      round.legal=[...new Set(ludoMoves(round).map(m=>m.index))];
    }
    drawnRevision=round.revision;
    const players = solo?.players ?? online.players;
    const seat = solo ? 0 : online.seat;
    const isOware = selected==='oware';
    const isChess = selected==='chess';
    const playing = round.winner===null;
    const name=i=>i===seat?'You':players[i];
    const status=round.turn===seat?'Your turn':name(round.turn)+' is playing';
    const last=round.last;
    const hint=selected==='ludo'&&round.turn===seat&&round.die?forcedLudoMove(round)?'Moving your piece…':dice.length>1?'Pick a die, then a piece':!ludoFlags(round).stars?'Move '+round.die+' · Red captures':'Red captures · ★ protects':isChess?[round.result??(round.check?'Check':null),last?.san].filter(Boolean).join(' · '):last?.thirdSix?`${name(last.seat)} rolled three sixes. Turn over.`:last?.skipped?`${name(last.seat)} rolled ${last.pair?.join(' + ')??last.roll} and passed.`:
      selected==='ludo'&&ludoCaption(ludoEvent(round))?name(last.seat)+' · '+ludoCaption(ludoEvent(round)):
      last?.captured?`${name(last.seat)} captured ${last.captured}${isOware?' seeds':' pieces'}.`:
      last?.home?`${name(last.seat)} brought a piece home.`:'';
    const values=players.map((_,index)=>isChess?round.clock
      ?h('span.chess-clock',{dataset:{clock:index}},displayClock(round.clock.remaining[index])):index===0?'White':'Black'
      :isOware?`${round.score[index]} seeds`:[h('i.ludo-swatch.'+cellClass(index),{title:ludoColors[index],'aria-label':ludoColors[index]}),
        ludoScore(round,index)]);
    if(animate&&isChess&&last?.san?.includes('=')&&playing)cue?.('promotion',{call:'chess-promotion'});
    if(isOware&&animate&&last?.before){
      sowStart=performance.now();clearTimeout(sowTimer);
      sowTimer=setTimeout(draw,owareMoveDuration(last)+16);
    }
    if(selected==='ludo'&&animate&&last){
      const duration=ludoDuration(last);
      ludoUntil=performance.now()+duration;
      const call=ludoEvent(round);
      const id=++playback,started=performance.now();
      const at=(delay,callback)=>setTimeout(()=>{
        if(id===playback&&dialog.open&&!document.hidden&&selected==='ludo'&&!rules&&!ranking&&
          performance.now()-started-delay<180)callback();
      },delay);
      if(last.index!=null){
        const route=ludoRoute(last), travel=ludoTravel(last), mine=last.seat===seat;
        const lost=last.capturedSeats?.includes(seat);
        route.slice(1).forEach((pos,i)=>at(travel*(i+1)/(route.length-1),()=>{
          const pan=(ludoCell(last.seat,pos,last.index)[0]-7)*.05;
          cue?.('counter',{step:i+1,pan,caption:call==='ludo-win'?text=>{finishLine=text;caption(text);}:caption,
            call:pos===last.to?call:null});
          if(pos===last.to&&(last.home||last.captured)){
            cue?.(last.home?'home':lost?'setback':'knock',{pan});
            if(mine||lost)pulse(last.home?'home':'capture');
          }else if(mine)pulse('step');
        }));
      }else if(last.thirdSix){
        at(duration-194,()=>cue?.('game-call',{call,caption}));
      }else if((last.roll===6||last.pair?.includes(6))&&!last.skipped){
        at(duration-194,()=>{cue?.('six',{call,caption});if(last.seat===seat)pulse('roll');});
      }
      clearTimeout(ludoTimer);ludoTimer=setTimeout(draw,duration+15);
    }
    const rolling=selected==='ludo'&&performance.now()<ludoUntil;
    const sowing=isOware&&performance.now()-sowStart<owareMoveDuration(last);
    if(!playing&&!sowing&&!rolling){
      const outcome=matchOutcome(round.winner,seat,players);
      return result(solo??online.roundKey??`${tableId}:${online.time}`,{...outcome,game:selected,story:{look:online?.looks?.[seat],cue,region:round.region,preset:round.preset,
          results:selected==='ludo'?{...ludoStandings(round),seat,looks:online?.looks}:null,
          ludo:selected==='ludo'&&outcome.tone==='win'?{...ludoFinish(round,seat),timedOut:round.timedOut,finishLine}:null},
        detail:round.result??outcome.detail,stats:players.map((label,index)=>[isChess&&round.clock?displayClock(round.clock.remaining[index]):values[index],name(index)]),
        ranked:!solo&&!online.practice&&!online.unranked,board,rank:solo||online?.practice||online?.unranked?null:board?.placement,
        note:npcMatchNote(round,recommendation),
        actions:[resultAction(solo||online?.practice?'Play again':'Back to table',solo||online?.practice?'replay':'back',()=>{
          if(solo||online?.practice){startSolo();return;}
          stand?.();reset();draw();
        },true),resultAction('Rankings','ranks',()=>{ranking=true;if(connected)action('board',{game:selected});draw();})]});
    }
    const assisted=online?.assisted??[];
    const plainHint=assisted.length?'AI playing for '+assisted.map(i=>players[i]).join(', '):!sowing&&!rolling?hint:'';
    const reaction=selected==='ludo'&&quip?.revision===round.revision&&!assisted.length&&
      (rolling||round.turn!==seat||!round.die)&&commentaryMode()!=='off'?quip.text:null;
    const showPieces=!rolling&&round.turn===seat&&round.die!=null&&!forcedLudoMove(round);
    return h('div.rec-content.rec-match',
      h('div.rec-match-lead',matchLineup({players,looks:online?.looks,seat,round:rolling?{...round,turn:last.seat,last:last.index!=null?last:null}:round,values,animate,practice:!!solo||online?.practice}),
        h('div.rec-turn',{role:'status'},h('strong',rolling?name(last.seat)+(last.launch?' · rolling':' · moving'):sowing?name(last.seat)+' · sowing':status),h(reaction?'span.call-caption':'span',{dataset:{hint:plainHint}},reaction??plainHint),
          selected==='ludo'?h('small.ludo-time'):null)),
      h('div.rec-play-area',isChess?chessBoard(round,seat,chessFrom,square=>selectChessSquare(round,square),animate):
        isOware?owareBoard(round,seat,playing,turn,sowing,seedSound,sowStart):ludoBoard(round,seat,playing&&!rolling&&!forcedLudoMove(round),turn,animate)),
      isChess&&promotions.length?h('div.chess-promotion',h('strong','Promote to'),
        promotions.map(move=>control(pieceName[move.promotion],()=>playChessMove(move)))):null,
      selected==='ludo'&&playing?h('div.ludo-controls',
        round.region==='NG'&&round.dice.length&&!rolling?h('div.ludo-pair',round.dice.map((die,i)=>h('button',{
          type:'button','aria-label':'Move '+die+' spaces','aria-pressed':String(round.die===die&&(!i||die!==round.dice[0])),
          disabled:round.turn!==seat||!dice.includes(die)||!!i&&round.dice[0]===die,
          onclick:()=>{chosen=die;draw();dialog.querySelector('.ludo-pair [aria-pressed=true]')?.focus({preventScroll:true});}
        },String.fromCodePoint(0x267f+die)))):rollTray({pair:round.region==='NG',request:()=>submit({kind:'roll'}),enabled:!rolling&&round.turn===seat&&round.die===null,last,animate}),
        assisted.includes(seat)?control('Take over',()=>action('resume'),true):showPieces?h('div.ludo-moves',
          round.legal.map(index=>pieceButton(seat,index,'Move piece '+(index+1),
            ()=>dialog.querySelector('[data-move=token'+index+']')?.click()))):null):null,
      ruleStrip(selected,round),
      resultAction(quitLabel(),'exit',quit));
  }
  function draw(){
    if(!dialog.open)return;
    feedback.update(solo??online?.roundKey,solo?.round??online?.round,solo?0:online?.seat);
    dialog.dataset.boardGame=selected;
    dialog.dataset.tableView=String(!rules&&!ranking&&(solo?solo.round.winner===null:online?.phase==='playing'));
    const focused=document.activeElement;
    const focus=focused?.dataset.move;
    const live=dialog.dataset.tableView==='true';
    const homePage=!ranking&&!rules&&!solo&&!online?.round&&online?.phase!=='lobby';
    dialog.dataset.terracePanel=ranking?'ranks':homePage?'home':'other';
    const leave=quit;
    const rulesPage=()=>{rules=true;draw();};
    const rankPage=()=>{ranking=true;if(connected)action('board',{game:selected});draw();};
    const matchOptions=live?[
      ['How to play','book',rulesPage],['Rankings','ranks',rankPage],
      [quitLabel(),'exit',leave],
    ]:[];
    const gameTitle=gameNames[selected];
    drawRecreation(dialog,ranking?gameTitle:`Games Terrace · Table ${tableId?.split('-').at(-1).toUpperCase()??'A'}`,ranking?'Leaderboard':gameTitle,'terrace-title',controls?.(),matchOptions,
      ranking?(connected?weeklyScoreRows(board):h('div.rec-content',h('p','Connect to see the weekly standings.'))):
      rules?h('div.rec-content',voicePicker(),ruleStrip(selected,currentRules()),
        h('p',selected==='ludo'&&currentRules().preset?'Roll a six to enter. Bring all four pieces home by exact count. Only the displayed rules are active.':selected==='ludo'&&currentRegion()==='NG'?'Roll two dice. A six brings a piece out. Pick either playable die and use both whenever possible, on one piece or two. Only double six earns another roll. Move forward and finish by exact count. A capture sends your rival to the yard and your piece straight home. No safe stars. Opposing stacks block you. Get all four home to win.':rulesCopy[selected]),
        control('Back to game',()=>{rules=false;draw();},true)):
        solo||online?.round?play():online?.phase==='lobby'?lobby():home(),
      h('footer.rec-footer',ranking?control('Back to game',()=>{ranking=false;draw();}):!rules&&!homePage&&(solo?.round??online?.round)?.winner==null?[
        control('How to play',()=>{rules=true;draw();}),
        (solo||online)?control('Rankings',()=>{ranking=true;if(connected)action('board',{game:selected});draw();}):null]:null,
        h('span',{role:'status'},notice)));
    const header=dialog.firstElementChild;
    if((homePage||ranking)&&!header.querySelector('.table-art'))header.append(tableArtwork(selected,ranking));
    if(!homePage&&!ranking)header.querySelector('.table-art')?.remove();
    if(focus) Array.from(dialog.querySelectorAll('[data-move]')).find(n=>n.dataset.move===focus&&!n.disabled)?.focus({preventScroll:true});
  }
  function open(){
    const table=nearby();
    if(dialog.open||!table||myTable()&&online.phase!=='finished'&&table.tableId!==tableId)return;
    if(!canResume()||tableId!==table.tableId){reset();selected=table.id;tableId=table.tableId;}
    if(custom?.expires<=Date.now()&&!canResume())custom=null;
    rules=false;ranking=false;
    onOpen();
    dialog.showModal();
    draw();
    dialog.querySelector('h1')?.focus();
    clearTimeout(timer);
    soloTurn();
    if(connected){action('sync');action('board',{game:selected});}
    if(!canResume())teach(selected);
  }
  function canResume(){return solo!==null||myTable();}
  button.onclick=open;
  dialog.addEventListener('venue-landed',()=>{
    // The server already released this match when the final move landed.
    if(online?.phase==='finished'||solo?.round.winner!=null)reset();
  });
  dialog.addEventListener('close',()=>{clearTimeout(timer);onClose();});
  return {
    leave(reason=''){
      if(!canResume())return;
      if(solo)reset();
      else if(myTable()){if(online.phase!=='finished')action('leave');online=null;}
      notice=reason;
      draw();
    },
    update(){
      const table=nearby();
      button.hidden=!table||Boolean(myTable()&&online.phase!=='finished'&&table.tableId!==tableId);
      if(table)button.lastElementChild.textContent=(canResume()&&table.tableId===tableId?'Open ':'Play ')+table.name;
    },
    tick(){
      if(solo?.expires&&solo.round.winner===null&&Date.now()>=solo.expires&&performance.now()>=ludoUntil){
        clearTimeout(timer);endTimedLudo(solo.round);draw();
      }
      const round=online?.round;
      const clock=dialog.querySelector('.ludo-time');
      if(clock){
        const left=(solo?.expires??online?.expires)-(Date.now()+(solo?0:clockOffset));
        const ai=Math.ceil((online?.deadline-Date.now()-clockOffset)/1000);
        const text=[left>0?displayClock(left):'',ai>0&&ai<=10&&round?.turn===online?.seat?'AI in '+ai+'s':''].filter(Boolean).join(' · ');
        if(clock.textContent!==text)clock.textContent=text;
      }
      if(!dialog.open||!round?.clock||round.winner!==null||rules||ranking)return;
      const time=Date.now()+clockOffset;
      if(round.turn===online.seat)feedback.countdown(Math.ceil((round.clock.remaining[online.seat]-(time-round.clock.since))/1000));
      for(const clock of dialog.querySelectorAll('[data-clock]')){
        const seat=Number(clock.dataset.clock);
        const next=displayClock(round.clock.remaining[seat]-(round.turn===seat?time-round.clock.since:0));
        if(clock.textContent!==next)clock.textContent=next;
      }
    },
    connection(active){
      if(seatTimer){clearSeatRequest();notice='The room connection changed.';}
      if(online && online.phase!=='finished'){online=null;notice='The room connection changed.';}
      connected=active;tables=[];
      if(active){
        action('sync');
        if(dialog.open&&!solo)action('board',{game:selected});
      }
      draw();
    },
    receive(message){
      if(message.t==='table-tables'){
        tables=message.tables;
        if(online?.phase==='playing'||ranking||rules)return;
      }
      if(message.t==='table-note'){clearSeatRequest();notice=message.reason;}
      if(message.t==='table-board'){
        if(message.game!==selected||online?.phase==='playing'&&message.saved===undefined)return;
        const browsing=ranking&&board?.rankedBoard&&!board.unavailable&&message.saved===undefined&&
          dialog.querySelector('.rank-scopes [aria-pressed=true]')?.dataset.scope!=='world';
        board=message;
        if(browsing)return;
      }
      if(message.t==='table-state'){
        clearSeatRequest();
        if(message.phase==='idle'){const sitting=Boolean(online);online=null;notice=message.reason??'';if(sitting)stand?.();}
        else {
          if(message.round?.revision!==online?.round?.revision){chessFrom=null;promotions=[];}
          if(message.time!==undefined)clockOffset=message.time-Date.now();
          const before=online;
          if(message.phase==='playing'&&online?.phase!=='playing'){board=null;chosen=null;drawnRevision=0;}
          online=message;selected=message.game;tableId=message.table??tableId;notice='';
          if(message.practice){
            if(message.phase==='finished'&&(before?.phase!=='finished'||before.roundKey!==message.roundKey)){
              finishPractice(message.round);say(tableId,'finish',1);
            }else if(message.phase==='playing'&&!before?.round)say(tableId,'start',1);
          }
          if(message.challenge&&message.phase==='playing'&&!dialog.open&&canResume())open();
        }
      }
      draw();
    },
    info:()=>({connected,selected,solo:solo&&tableSnapshot(solo.round),online}),
  };
}
