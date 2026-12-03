import { h } from './business/kit.js';
import { roomCodeLink } from './room-code.js';
import { nearestParkTable,parkTableArrivalId } from './accra-park-layout.js';
import { gameNames, ludoCell, ludoColors, ludoHomes, ludoSafeCells, ludoTrack, newTableGame, npcTableMove, tableMove, tableSeats, tableSnapshot } from './terrace-rules.js';
import './recreation-ui.css';

const gameIds = Object.keys(gameNames);
const control = (text, onclick, primary = false, disabled = false) =>
  h('button',{type:'button', className:primary?'rec-primary':'rec-control',onclick,disabled},text);
const cellClass = index => 'rec-color-'+index;
const summaries={chess:'Play a 10-minute game with a five-second increment, or practice with a park regular.',
  oware:'Sow seeds across the board and capture them in pairs or threes.',ludo:'Bring your four pieces around the board and into home.'};
const rulesCopy={
  chess:'Choose a piece to see its legal moves. Checkmate wins. The board handles special moves, promotion and drawn positions. Each player has 10 minutes, with 5 seconds added after each move in a shared match.',
  oware:'Pick a pit in your row. Sow one seed per pit. If the final seed leaves two or three in an opposing pit, capture those seeds and adjacent qualifying pits behind it. Feed an empty opposing row when you can. A capture that empties the opponent’s row is skipped. Win with 25 seeds.',
  ludo:'Roll a six to leave the yard and roll again on a six. Three sixes in a row end the turn. Land on an opponent to send their piece back, except on starred squares. Reach home with an exact roll. This table uses classic forward captures.',
};
const pieceGlyph={k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'};
const pieceName={k:'king',q:'queen',r:'rook',b:'bishop',n:'knight',p:'pawn'};
const letter=index=>'abcdefgh'[index];

function chessBoard(round,seat,origin,choose){
  const squares=round.board.map((piece,index)=>{
    const x=index%8,y=Math.floor(index/8);
    return {piece,x,y,square:letter(x)+(8-y)};
  });
  if(seat===1)squares.reverse();
  const destinations=new Set(round.legal.filter(move=>move.from===origin).map(move=>move.to));
  const sources=new Set(round.legal.map(move=>move.from));
  const playing=round.turn===seat&&round.winner===null;
  return h('div.chess-board',{'aria-label':'Chess board'},squares.map(({piece,x,y,square})=>h('button.chess-square',{
    type:'button',disabled:!playing||(!destinations.has(square)&&!sources.has(square)),
    dataset:{dark:Boolean((x+y)%2),piece:piece?.color??'',move:square,target:destinations.has(square),last:[round.last?.from,round.last?.to].includes(square)},
    'aria-label':piece?`${square} ${piece.color==='w'?'white':'black'} ${pieceName[piece.type]}`:square,
    'aria-pressed':origin===square,onclick:()=>choose(square),
  },piece?h('span.chess-piece',pieceGlyph[piece.type]):null,
    (seat===0?x===0:x===7)?h('span.chess-rank',String(8-y)):null,
    (seat===0?y===7:y===0)?h('span.chess-file',letter(x)):null)));
}

const displayClock=ms=>{
  const seconds=Math.ceil(Math.max(0,ms)/1000);
  return `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;
};

export function recreationHeader(dialog, place, title, id) {
  return h('header.rec-head',h('div',h('p',place),h('h1',{id,tabIndex:-1},title)),
    h('button.rec-close',{type:'button',onclick:()=>dialog.close(),'aria-label':'Close '+title},'×'));
}

export function weeklyScoreRows(board,empty='No completed matches this week.'){
  if(!board)return h('p.rec-muted','Loading standings…');
  return h('div.rec-content',h('p.rec-muted','Accra · Week of '+board.week),
    board.city.length?h('ol.park-rank-list',board.city.map(row=>
      h('li',h('span','#'+row.rank+' '+row.names.join(' + ')),h('b',row.points+' pts')))):h('p',empty));
}

export function activityInvite(room, arrival, label) {
  if(!room?.code)return h('p.rec-muted','Share the street invite from Room options.');
  const url=new URL(location.origin+location.pathname);
  for(const [key,value] of Object.entries({city:'tradecity',arrival,enter:'1'}))url.searchParams.set(key,value);
  const link=roomCodeLink(url,room.code);
  const field=h('input',{readOnly:true,hidden:true,value:link,'aria-label':label});
  const status=h('span',{role:'status'});
  return h('div.rec-share',control('Copy room invite',async () => {
    try { await navigator.clipboard.writeText(link); status.textContent='Invite copied.'; }
    catch { field.hidden=false;field.focus();field.select(); }
  }),status,field);
}

function owareBoard(round, seat, playing, move) {
  const upper=seat===0?1:0;
  function row(owner, reverse) {
    const ids=Array.from({length:6},(_,i)=>owner*6+(reverse?5-i:i));
    return h('div.oware-row',ids.map(index=>{
      const count=round.pits[index];
      const enabled=playing&&round.turn===seat&&round.legal.includes(index);
      return h('button.oware-pit',{type:'button',disabled:!enabled,
        'aria-label':`Pit ${index%6+1}, ${count} seeds`,dataset:{move:'pit'+index},onclick:()=>move('pit',index)},
        h('span.oware-seeds',{'aria-hidden':'true'},Array.from({length:Math.min(14,count)},(_,i)=>h('i',{style:`--seed:${i%4};--row:${Math.floor(i/4)}`}))),
        h('b',count));
    }));
  }
  return h('div.oware-board',{'aria-label':'Oware board'},row(upper,seat===0),row(seat,seat!==0));
}

function ludoBoard(round, seat, playing, move) {
  const cell = (cls,[x,y],props={},...children) => h(cls,{style:`--x:${x};--y:${y}`,...props},children);
  const yards=[[0,0],[9,0],[9,9],[0,9]];
  const yardNames = h('div.ludo-yards',{'aria-hidden':'true'},yards.map((point,i)=>cell('i.ludo-yard.'+cellClass(i),point)));
  const track = [...ludoTrack.map(point => cell('i.ludo-cell',point)),
    ...ludoSafeCells.map(point=>cell('i.ludo-star',point,{},'✦')),
    ...ludoHomes.flatMap((lane,index)=>lane.map(point=>cell('i.ludo-cell.ludo-home.'+cellClass(index),point))),
    cell('i.ludo-goal',[6,6],{},'✦')];
  const placed = new Map();
  const pieces = round.tokens.flatMap((tokens,owner)=>tokens.map((value,index)=>{
    const point=ludoCell(owner,value,index);
    const key=point.join(',');
    const count=placed.get(key)??0;
    placed.set(key,count+1);
    const active=playing&&seat===owner&&round.turn===seat&&round.legal.includes(index);
    if(value===56)return null;
    return cell('span.ludo-position',point,{dataset:{overlap:count},style:`--x:${point[0]};--y:${point[1]};--stack:${count}`},
      active?h('button.ludo-token.'+cellClass(owner),{type:'button',dataset:{move:'token'+index},onclick:()=>move('token',index),
        'aria-label':`Move ${ludoColors[owner]} token ${index+1}`},index+1):
        h('span.ludo-token.'+cellClass(owner),{'aria-label':`${ludoColors[owner]} token ${index+1}`},index+1));
  }));
  return h('div.ludo-board',{'aria-label':'Ludo board'},yardNames,h('div.ludo-track',{'aria-hidden':'true'},track),pieces);
}

export function createTerraceUI({button, dialog, player, room, send, onOpen,onClose}) {
  let connected=false, tables=[], selected='oware', online=null, solo=null, timer, notice='', rules=false, ranking=false, board=null;
  let tableId=null,chessFrom=null,promotions=[],clockOffset=0;
  const myTable=()=>online?.phase&&online.phase!=='idle';
  const nearby=()=>nearestParkTable(player.x,player.z,player.y,2.12,table=>gameIds.includes(table.id));
  const action=(type,fields={})=>{if(!send({t:'table-'+type,...fields})){notice='Connect to the shared street to play with friends.';draw();}};
  function reset() { clearTimeout(timer);solo=null;online=null;notice='';chessFrom=null;promotions=[]; }
  function soloTurn() {
    if(!solo || solo.round.winner!==null || solo.round.turn===0 || !dialog.open)return;
    timer=setTimeout(()=>{
      if(!solo||!dialog.open)return;
      tableMove(solo.round,solo.round.turn,npcTableMove(solo.round),()=>1+Math.floor(Math.random()*6));
      draw();
      soloTurn();
    },650);
  }
  function startSolo(){
    reset();
    solo={round:newTableGame(selected,tableSeats(selected)),players:selected==='ludo'?['You','Kojo','Abena','Kofi']:['You',selected==='chess'?'Nana Kofi':'Auntie Esi']};
    draw();
  }
  function submit(move){
    if(solo){
      if(tableMove(solo.round,0,move,()=>1+Math.floor(Math.random()*6))){draw();soloTurn();}
    } else action('move',{...move,revision:online?.round?.revision});
  }
  const turn=(kind,index)=>submit({kind,index});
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
    return h('div.rec-content',
      h('p.rec-lede',summaries[selected]),
      control('Play against NPCs',startSolo,true),
      control(lobby&&!lobby.playing?`Join friends · ${lobby.occupied} at the table`:'Play with friends',()=>action('join',{game:selected,table:tableId}),false,
        !connected||Boolean(lobby?.playing)),
      !connected?h('p.rec-muted','You can play NPCs while offline.'):null,
      lobby?.playing?h('p.rec-muted','A shared match is in progress.'):null);
  }
  function lobby(){
    return h('div.rec-content',h('p.rec-lede',online.host?'Ask friends in this room to join at the table.':'Your host will start the match.'),
      h('ol.rec-players',online.players.map((name,seat)=>h('li',`${name}${seat===online.seat?' (you)':''}`))),
      activityInvite(room(),parkTableArrivalId(tableId),'Games Terrace invite link'),
      online.host?control('Start match',()=>action('start',{fill: true}),true,online.players.length<2):null,
      selected==='ludo'&&online.host?h('p.rec-muted','NPCs take any empty seats.'):null,
      control('Leave table',()=>action('leave')));
  }
  function play(){
    const round = solo ? tableSnapshot(solo.round): online.round;
    const players = solo?.players ?? online.players;
    const seat = solo ? 0 : online.seat;
    const isOware = selected==='oware';
    const isChess = selected==='chess';
    const playing = round.winner===null;
    const name=i=>i===seat?'You':players[i];
    let status;
    if(!playing)status=round.winner===-1?'Draw':round.winner===seat?'You win':name(round.winner)+' wins';
    else status=round.turn===seat?'Your turn':name(round.turn)+' is playing';
    const last=round.last;
    const hint=isChess?[round.result??(round.check?'Check':null),last?.san].filter(Boolean).join(' · '):last?.skipped?`${name(last.seat)} rolled ${last.roll} and passed.`:
      last?.captured?`${name(last.seat)} captured ${last.captured}${isOware?' seeds':' pieces'}.`:
      last?.home?`${name(last.seat)} brought a piece home.`:'';
    return h('div.rec-content.rec-match',
      h('div.rec-score',players.map((label,i)=>h('div',{className:isChess||isOware?'':cellClass(i),dataset:{turn:String(playing&&round.turn===i)}},
        h('small',i===seat?'You':label),isChess?round.clock?h('strong.chess-clock',{dataset:{clock:i}},displayClock(round.clock.remaining[i])):h('strong',i===0?'White':'Black'):
          h('strong',isOware?round.score[i]:round.tokens[i].filter(value=>value===56).length+'/4')))),
      h('div.rec-turn',{role:'status'},h('strong',status),hint?h('span',hint):null),
      isChess?chessBoard(round,seat,chessFrom,square=>selectChessSquare(round,square)):
        isOware?owareBoard(round,seat,playing,turn):ludoBoard(round,seat,playing,turn),
      isChess&&promotions.length?h('div.chess-promotion',h('strong','Promote to'),
        promotions.map(move=>control(pieceName[move.promotion],()=>playChessMove(move)))):null,
      selected==='ludo'&&playing?h('div.ludo-controls',
        h('div.ludo-die',{'aria-label':'Dice'},round.die??last?.roll??'–'),
        control('Roll dice',()=>turn('roll'),true,round.turn!==seat||round.die!==null),
        round.turn===seat&&round.die!==null?h('div.ludo-moves',round.legal.map(index=>control('Piece '+(index+1),()=>turn('token',index)))):null):null,
      !playing?control('Back to tables',()=>{reset();draw();},true):
        control(solo?'End practice':'Leave match',()=>{if(solo){reset();draw();}else action('leave');}));
  }
  function draw(){
    if(!dialog.open)return;
    const focus=document.activeElement?.dataset.move;
    dialog.replaceChildren(recreationHeader(dialog,`Games Terrace · Table ${tableId?.split('-').at(-1).toUpperCase()??'A'}`,gameNames[selected],'terrace-title'),
      ranking?(connected?weeklyScoreRows(board):h('div.rec-content',h('p','Connect to see the weekly standings.'))):
      rules?h('div.rec-content',h('p',rulesCopy[selected]),
        control('Back to game',()=>{rules=false;draw();},true)):
        solo||online?.round?play():online?.phase==='lobby'?lobby():home(),
      h('footer.rec-footer',ranking?control('Back to game',()=>{ranking=false;draw();}):!rules?[
        control('How to play',()=>{rules=true;draw();}),
        control('Rankings',()=>{ranking=true;board=null;if(connected)action('board',{game:selected});draw();})]:null,
        h('span',{role:'status'},notice)));
    if(focus) Array.from(dialog.querySelectorAll('[data-move]')).find(n=>n.dataset.move===focus&&!n.disabled)?.focus();
  }
  function open(){
    const table=nearby();
    if(!table||myTable()&&online.phase!=='finished'&&table.tableId!==tableId)return;
    if(!canResume()||tableId!==table.tableId){selected=table.id;tableId=table.tableId;reset();}
    rules=false;ranking=false;
    onOpen();
    dialog.showModal();
    draw();
    dialog.querySelector('h1')?.focus();
    clearTimeout(timer);
    soloTurn();
    if(connected)action('sync');
  }
  function canResume(){return solo!==null||myTable();}
  button.onclick=open;
  dialog.addEventListener('close',()=>{clearTimeout(timer);onClose();});
  return {
    update(){
      const table=nearby();
      button.hidden=!table||Boolean(myTable()&&online.phase!=='finished'&&table.tableId!==tableId);
      if(table)button.lastElementChild.textContent=(canResume()&&table.tableId===tableId?'Open ':'Play ')+table.name;
    },
    tick(){
      const round=online?.round;
      if(!dialog.open||!round?.clock||round.winner!==null||rules||ranking)return;
      const time=Date.now()+clockOffset;
      for(const clock of dialog.querySelectorAll('[data-clock]')){
        const seat=Number(clock.dataset.clock);
        const next=displayClock(round.clock.remaining[seat]-(round.turn===seat?time-round.clock.since:0));
        if(clock.textContent!==next)clock.textContent=next;
      }
    },
    connection(active){
      if(online && online.phase!=='finished'){online=null;notice='The room connection changed.';}
      connected=active;tables=[];
      if(active) action('sync');
      draw();
    },
    receive(message){
      if(message.t==='table-tables')tables=message.tables;
      if(message.t==='table-note')notice=message.reason;
      if(message.t==='table-board'&&message.game===selected)board=message;
      if(message.t==='table-state'){
        if(message.phase==='idle'){online=null;notice=message.reason??'';}
        else {
          if(message.round?.revision!==online?.round?.revision){chessFrom=null;promotions=[];}
          if(message.time!==undefined)clockOffset=message.time-Date.now();
          online=message;selected=message.game;tableId=message.table??tableId;notice='';
        }
      }
      draw();
    },
    info:()=>({connected,selected,solo:solo&&tableSnapshot(solo.round),online}),
  };
}
