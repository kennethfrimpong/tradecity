import { h } from './business/kit.js';
import { roomCodeLink } from './room-code.js';
import { nearParkTable } from './accra-park-layout.js';
import { gameNames, ludoCell, ludoColors, ludoHomes, ludoSafeCells, ludoTrack, newTableGame, npcTableMove, tableMove, tableSnapshot } from './terrace-rules.js';
import './recreation-ui.css';

const gameIds = Object.keys(gameNames);
const control = (text, onclick, primary = false, disabled = false) =>
  h('button',{type:'button', className:primary?'rec-primary':'rec-control',onclick,disabled},text);
const cellClass = index => 'rec-color-'+index;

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
  const myTable=()=>online?.phase&&online.phase!=='idle';
  const near=game=>nearParkTable(game,player.x,player.z,player.y);
  const action=(type,fields={})=>{if(!send({t:'table-'+type,...fields})){notice='Connect to the shared street to play with friends.';draw();}};
  function reset() { clearTimeout(timer);solo=null;online=null;notice=''; }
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
    solo={round:newTableGame(selected,selected==='oware'?2:4),players:selected==='oware'?['You','Auntie Esi']:['You','Kojo','Abena','Kofi']};
    draw();
  }
  function turn(kind,index){
    if(solo){
      if(tableMove(solo.round,0,{kind,index},()=>1+Math.floor(Math.random()*6))){draw();soloTurn();}
    } else action('move',{kind,index,revision:online?.round?.revision});
  }
  function home(){
    const lobby=tables.find(table=>table.game===selected);
    return h('div.rec-content',
      h('p.rec-lede',selected==='oware'?'Sow seeds across the board and capture them in pairs or threes.':'Bring your four pieces around the board and into home.'),
      control('Play against NPCs',startSolo,true),
      control(lobby&&!lobby.playing?`Join friends · ${lobby.occupied} at the table`:'Play with friends',()=>action('join',{game:selected}),false,
        !connected||Boolean(lobby?.playing)),
      !connected?h('p.rec-muted','You can play NPCs while offline.'):null,
      lobby?.playing?h('p.rec-muted','A shared match is in progress.'):null);
  }
  function lobby(){
    return h('div.rec-content',h('p.rec-lede',online.host?'Ask friends in this room to join at the table.':'Your host will start the match.'),
      h('ol.rec-players',online.players.map((name,seat)=>h('li',`${name}${seat===online.seat?' (you)':''}`))),
      activityInvite(room(),'games-terrace','Games Terrace invite link'),
      online.host?control('Start match',()=>action('start',{fill: true}),true,online.players.length<2):null,
      selected==='ludo'&&online.host?h('p.rec-muted','NPCs take any empty seats.'):null,
      control('Leave table',()=>action('leave')));
  }
  function play(){
    const round = solo ? tableSnapshot(solo.round): online.round;
    const players = solo?.players ?? online.players;
    const seat = solo ? 0 : online.seat;
    const isOware = selected==='oware';
    const playing = round.winner===null;
    const name=i=>i===seat?'You':players[i];
    let status;
    if(!playing)status=round.winner===-1?'Draw':round.winner===seat?'You win':name(round.winner)+' wins';
    else status=round.turn===seat?'Your turn':name(round.turn)+' is playing';
    const last=round.last;
    const hint=last?.skipped?`${name(last.seat)} rolled ${last.roll} and passed.`:
      last?.captured?`${name(last.seat)} captured ${last.captured}${isOware?' seeds':' pieces'}.`:
      last?.home?`${name(last.seat)} brought a piece home.`:'';
    return h('div.rec-content.rec-match',
      h('div.rec-score',players.map((label,i)=>h('div',{className:isOware?'':cellClass(i),dataset:{turn:String(playing&&round.turn===i)}},
        h('small',i===seat?'You':label),h('strong',isOware?round.score[i]:round.tokens[i].filter(value=>value===56).length+'/4')))),
      h('div.rec-turn',{role:'status'},h('strong',status),hint?h('span',hint):null),
      isOware?owareBoard(round,seat,playing,turn):ludoBoard(round,seat,playing,turn),
      !isOware&&playing?h('div.ludo-controls',
        h('div.ludo-die',{'aria-label':'Dice'},round.die??last?.roll??'–'),
        control('Roll dice',()=>turn('roll'),true,round.turn!==seat||round.die!==null),
        round.turn===seat&&round.die!==null?h('div.ludo-moves',round.legal.map(index=>control('Piece '+(index+1),()=>turn('token',index)))):null):null,
      !playing?control('Back to tables',()=>{reset();draw();},true):
        control(solo?'End practice':'Leave match',()=>{if(solo){reset();draw();}else action('leave');}));
  }
  function draw(){
    if(!dialog.open)return;
    const focus=document.activeElement?.dataset.move;
    dialog.replaceChildren(recreationHeader(dialog,'Games Terrace',gameNames[selected],'terrace-title'),
      ranking?(connected?weeklyScoreRows(board):h('div.rec-content',h('p','Connect to see the weekly standings.'))):
      rules?h('div.rec-content',h('p',selected==='oware'
        ?'Pick a pit in your row. Sow one seed per pit. If the final seed leaves two or three in an opposing pit, capture those seeds and adjacent qualifying pits behind it. Feed an empty opposing row when you can. A capture that empties the opponent’s row is skipped. Win with 25 seeds.'
        :'Roll a six to leave the yard and roll again on a six. Three sixes in a row end the turn. Land on an opponent to send their piece back, except on starred squares. Reach home with an exact roll. This table uses classic forward captures.'),
        control('Back to game',()=>{rules=false;draw();},true)):
        solo||online?.round?play():online?.phase==='lobby'?lobby():home(),
      h('footer.rec-footer',ranking?control('Back to game',()=>{ranking=false;draw();}):!rules?[
        control('How to play',()=>{rules=true;draw();}),
        control('Rankings',()=>{ranking=true;board=null;if(connected)action('board',{game:selected});draw();})]:null,
        h('span',{role:'status'},notice)));
    if(focus) Array.from(dialog.querySelectorAll('[data-move]')).find(n=>n.dataset.move===focus&&!n.disabled)?.focus();
  }
  function open(){
    if(!canResume()){
      const game=gameIds.find(near);
      if(!game)return;
      selected=game;reset();
    }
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
      const game=canResume()?selected:gameIds.find(near);
      button.hidden=!game || !near(game);
      if(game)button.lastElementChild.textContent=(canResume()?'Open ':'Play ')+gameNames[game];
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
        else {online=message;selected=message.game;notice='';}
      }
      draw();
    },
    info:()=>({connected,selected,solo:solo&&tableSnapshot(solo.round),online}),
  };
}
