import {fullBoard} from './competition.js';
import {pulse} from './game-touch.js';
import {teach} from './first-play.js';
import { gameLobby,resultAction, resultPresenter } from './match-presentation.js';
import { h } from './business/kit.js';
import { roomCodeLink } from './room-code.js';
import { atMazeFinish, atMazeStart, inMazeCourse, mazeCheckpointCount, mazeMarkerAt, mazeWaymarks } from './accra-park-layout.js';
import './park-maze-ui.css';

const ready={phase:'idle'};
const totalMask=(1<<mazeCheckpointCount)-1;
const format=ms=>{
  const centiseconds=Math.floor(ms/10);
  return `${Math.floor(centiseconds/6000)}:${String(Math.floor(centiseconds/100)%60).padStart(2,'0')}.${String(centiseconds%100).padStart(2,'0')}`;
};

export function createMazeUI({button,dialog,strip,player,send,room,onOpen,onClose,canOpen,resultMusic,cue}) {
  let state=ready, board=null, connected=false, selected='solo', tab='play', notice='', practice=null, finishBoard=null;
  let markers;
  const result=resultPresenter(resultMusic);
  const close=()=>dialog.close();
  const elapsed=()=>state.ms+(state.phase==='running'?performance.now()-state.at:0);
  const control=(label,action,primary=false,disabled=false)=>h('button',{type:'button',className:primary?'maze-primary':'maze-secondary',onclick:action,disabled},label);
  const action=(type)=>{notice='';if(!send({t:'maze-'+type})){notice='Connecting to the shared street.';draw();}};
  const currentState=()=>practice?.state ?? state;
  const waymarks=Array.from({length:mazeCheckpointCount},()=>h('i'));
  strip.classList.add('run-progress');
  strip.append(h('span.waymark-count',{'aria-hidden':'true'},waymarks));

  function boardView(){
    const section=h('section.maze-board',{ 'aria-label':'Weekly leaderboard'},
      h('div.maze-tabs',{'aria-label':'Leaderboard mode'},['solo','team'].map(mode=>
        h('button',{type:'button','aria-pressed':String(selected===mode),onclick:()=>{selected=mode;draw();dialog.querySelector('.maze-tabs [aria-pressed="true"]')?.focus();}},mode==='solo'?'Solo':'Teams'))));
    if(!connected){section.append(h('p.maze-detail','Connect to the shared street to see ranked times.'));return section;}
    if(!board){section.append(h('p.maze-detail','Loading times…'));return section;}
    if(board.divisions){section.append(fullBoard(board.divisions[selected]));return section;}
    const rows=board[selected];
    section.append(h('p.maze-detail','Week of '+new Intl.DateTimeFormat('en-GH',{day:'numeric',month:'long',timeZone:'UTC'}).format(new Date(board.week))),
      rows.length?h('ol.maze-times',rows.map(row=>h('li',h('span',row.names.join(' + ')),h('time',format(row.ms))))):h('p.maze-empty','No finishes yet. Set the first time.'));
    return section;
  }

  function copyInvite(){
    const code=room()?.code;
    if(!code)return;
    const url=new URL(location.pathname,location.origin);
    for(const [key,value] of Object.entries({city:'tradecity',arrival:'accra-park',enter:'1'}))url.searchParams.set(key,value);
    const link=roomCodeLink(url,code);
    const field=dialog.querySelector('input');
    if(field){field.value=link;field.hidden=false;field.focus();field.select();}
    navigator.clipboard?.writeText(link).then(()=>{const message=dialog.querySelector('.maze-notice');if(message)message.textContent='Invite link copied.';}).catch(()=>{});
  }
  function playView() {
    const run=currentState();
    if(run.phase==='finished'){
      return result(run,{tone:'complete',game:'hedge_maze',title:'Maze complete',stats:[[format(run.ms),'Finish time'],[`${run.collected}/${mazeCheckpointCount}`,'Waymarks']],
        ranked:!practice,board:finishBoard,rank:finishBoard?.placement,
        actions:[resultAction('Another run','replay',()=>{practice=null;state=ready;draw();},true),resultAction('Leaderboard','ranks',()=>switchTab('board'))]});
    }
    if(run.phase==='running'){
      return h('div.maze-block',h('p',`${run.collected} of ${mazeCheckpointCount} waymarks found.`),
        control('Resume run',close,true),control('End run',()=>{if(practice){practice=null;state=ready;draw();}else action('leave');}));
    }
    if(run.phase==='lobby'){
      return h('div.maze-block',h('h2','Your team'), h('p.maze-detail',`${run.players.length} / 4 players at the maze lobby`),
        h('ul.maze-runners',run.players.map(name=>h('li',name))),
        run.host ? control('Start team run',()=>action('go'),true,run.players.length<2) : h('p.maze-detail','The host starts once everyone is at the entrance.'),
        control('Leave team',()=>action('leave')), inviteControls());
    }
    const near=atMazeStart(player.x,player.z);
    return gameLobby({game:'maze',headline:near?'Beat the clock':'Another run?',detail:near?'Find three brass waymarks, then reach the finish gate.':'Return to the maze entrance to start.',
      connected,board:board?.divisions?.solo??board,mode:'Weekly solo times',
      primary:control(connected?'Start solo':'Start solo practice',()=>{
        if(connected)action('solo');
        else {practice={start:performance.now(),mask:0,state:{phase:'running',mode:'solo',collected:0,marks:mazeWaymarks()}};close();}
      },true,!near),secondary:[control('Play with friends',()=>action('team'),false,!near||!connected)],
      invite:connected&&near?inviteControls():null,openRanks:()=>switchTab('board')});
  }
  function inviteControls(){
    if(!room()?.code)return null;
    return h('div.maze-share',control('Copy friend invite',copyInvite),h('input',{readOnly:true,hidden:true,'aria-label':'Maze invite link'}));
  }
  function switchTab(next){
    tab=next;
    if(next==='board'&&connected)send({t:'maze-board'});
    draw();dialog.querySelector('.maze-nav [aria-pressed="true"]')?.focus();
  }
  function draw(){
    if(!dialog.open)return;
    const pressed=name=>String(name===tab);
    dialog.replaceChildren(
      h('header.maze-head',h('div',h('p','Accra Park'),h('h1',{id:'maze-title',tabIndex:-1},'Hedge maze')),
        h('button.maze-close',{type:'button',onclick:close,'aria-label':'Close hedge maze'},'×')),
      h('nav.maze-nav',{'aria-label':'Hedge maze'},
        h('button',{type:'button','aria-pressed':pressed('play'),onclick:()=>switchTab('play')},'Play'),
        h('button',{type:'button','aria-pressed':pressed('board'),onclick:()=>switchTab('board')},'Leaderboard')),
      tab==='board'?boardView():playView(),
      h('p.maze-notice',{role:'status'},notice || state.reason || ''),
    );
  }
  function show(next='play'){
    tab=next;
    if(!dialog.open){onOpen();dialog.showModal();}
    if(next==='play'&&connected&&!board)send({t:'maze-board'});
    draw();
    dialog.querySelector('h1').focus();
  }
  button.onclick=()=>{notice='';show();if(dialog.open&&!practice&&state.phase!=='running')teach('maze');};
  strip.onclick=()=>{if(!dialog.open&&canOpen())show();};
  dialog.addEventListener('close',onClose);
  function mark(n){
    pulse('step');
    cue?.('streak',{step:n,finish:n===mazeCheckpointCount});
  }
  function receive(message){
    if(message.t==='maze-board'){
      board=message;
      if(message.saved!==undefined)finishBoard=message;
      draw();
    }else if(message.t==='maze-note'){
      notice=message.reason;draw();
    }else if(message.t==='maze-state'){
      const previous=state.phase;
      if(previous==='running'&&message.collected>state.collected)mark(message.collected);
      if(previous==='running'&&message.phase==='finished')cue?.('game-call',{call:'maze-finish'});
      state={...message,at:performance.now()};
      notice='';
      // The HUD loop pauses while a dialog is open, and the results dialog opens right now,
      // so settle the strip here instead of leaving "Go to the finish gate" behind it.
      if(!practice)strip.hidden=state.phase!=='running';
      if(state.phase==='running'&&previous!=='running'){finishBoard=null;if(dialog.open)close();}
      else if(state.phase==='finished'&&canOpen())show();
      else draw();
    }
  }
  function update(now){
    const {x,z,y}=player;
    if(practice?.state.phase==='running'){
      if(!inMazeCourse(x,z)||now-practice.start>480000)practice=null;
      else{
        const mark=Math.abs(y)<.55?mazeMarkerAt(x,z,practice.state.marks):-1;
        if(mark>=0&&!(practice.mask&(1<<mark))){
          practice.mask|=1<<mark;
          mark(practice.state.collected+1);
        }
        practice.state.collected=practice.mask.toString(2).replaceAll('0','').length;
        if(practice.mask===totalMask&&atMazeFinish(x,z)){
          cue?.('game-call',{call:'maze-finish'});
          practice.state.phase='finished';practice.state.ms=now-practice.start;
          if(canOpen())show();
        }
      }
    }
    const run=currentState(), near=atMazeStart(x,z), finish=atMazeFinish(x,z);
    button.hidden=run.phase==='running'||!((near||finish)&&Math.abs(y)<.55);
    markers?.(run.phase==='running'?run.marks:null,practice?.mask??run.mask??0);
    const label=finish?'Maze results':'Hedge maze';
    if(button.lastElementChild.textContent!==label)button.lastElementChild.textContent=label;
    strip.hidden=run.phase!=='running';
    if(!strip.hidden){
      const time=format(practice?now-practice.start:elapsed());
      const copy=run.collected===mazeCheckpointCount ? (run.mode==='team'&&run.finishers? `Finish together • ${run.finishers}/${run.size} at gate` : 'Go to the finish gate') :
        `${run.collected} / ${mazeCheckpointCount} waymarks`;
      const [display,status]=strip.children;
      if(display.textContent!==time)display.textContent=time;
      if(status.textContent!==copy)status.textContent=copy;
      waymarks.forEach((mark,index)=>{mark.dataset.found=String(index<run.collected);});
    }
  }
  return {receive,update,connection(active){
    connected=active;
    if(!active){board=null;if(state.phase==='running'||state.phase==='lobby')state={phase:'stopped',reason:'The room connection ended.'};}
    draw();
  },setMarkers:update=>{markers=update;},info:()=>({...currentState(),connected,board})};
}
