import {ludoScore} from './terrace-rules.js';
import {boardView,ruleStrip} from './board-rules-ui.js';
import { rollTray } from './ludo-dice-ui.js';
import { ballPanel, dotsPanel, newGameStats } from './park-new-game-ui.js';
import { h } from './business/kit.js';
import { parkGameTables } from './accra-park-layout.js';
import { chessBoard, ludoBoard, ludoDie, owareBoard, displayClock, recreationHeader } from './terrace-ui.js';
import { damePanel, dominoPanel } from './park-events-ui.js';

export function createTableWatchUI({dialog,send,controls,onOpen,onClose,seedSound}) {
  let table, view, clockOffset=0;
  function draw() {
    const state=view?.state;
    const animate=state?.revision!==Number(dialog.dataset.revision) && Boolean(dialog.querySelector('.rec-watch-board'));
    dialog.dataset.revision=state?.revision??'';
    const names=view?.names??[];
    const game=table.id;
    const stop=h('button.rec-control',{type:'button',onclick:()=>dialog.close()},'Back to terrace');
    let content, status='Joining live match…';
    if(state){
      status=view.phase==='finished'?(state.winner===-1?'Draw':names[state.winner]+' wins'):
        names[state.turn]+(game==='chess'&&state.check?' is in check':' to play');
      const noop=()=>{};
      const board=game==='chess'?chessBoard(state,0,null,noop,animate):
        game==='oware'?owareBoard(state,0,false,noop,animate,seedSound):
        game==='ludo'?ludoBoard(state,0,false,noop,animate):
        game==='dame'?damePanel(state,0,[],noop,noop,animate):
        game==='dominoes'?dominoPanel(state,null,noop,null,noop,animate):
        game==='dots'?dotsPanel(state,null,noop):
        ballPanel(state,null,noop,{angle:0,power:50},animate,false);
      const score=index=>game==='oware'?state.score[index]+' banked':
        game==='ludo'?ludoScore(state,index)+(state.timedOut?'':' home'):
        game==='dominoes'?state.counts[index]+' tiles':
        game==='chess'?(index===0?'White':'Black'):game==='dame'?(index===0?'Ivory':'Green'):newGameStats(state)[index];
      content=h('div.rec-watch-board.rec-match',
        h('div.rec-match-lead',h('div.rec-score',names.map((name,index)=>h('div',{dataset:{turn:view.phase==='playing'&&index===state.turn}},
          h('small',name),h('strong',score(index)),state.clock?h('time.chess-clock',{dataset:{watchClock:index}}):null))),
        h('div.rec-turn',{'aria-live':'polite'},h('strong',status),state.last?.san&&h('span',state.last.san))),
        h('div.rec-play-area',board),ruleStrip(game,state),game==='ludo'&&h('div.ludo-controls',(!animate||!state.last?.launch)&&(state.dice?.length?state.dice:[state.die??state.last?.roll]).map(die=>ludoDie(die,false)),rollTray({pair:state.region==='NG',enabled:false,last:state.last,animate})));
    }else content=h('p',{role:'status'},view?.reason??status);
    dialog.dataset.boardGame=game;
    dialog.dataset.tableView=String(Boolean(state));
    const section=h('div.rec-content',content);
    const previous=dialog.querySelector('.rec-content');
    if(previous)previous.replaceWith(section);
    else dialog.replaceChildren(
      recreationHeader(dialog,'Watching · Table '+table.station,table.name,'watch-title',controls?.()),
      section,h('footer.rec-footer',stop));
    const actions=dialog.querySelector('.rec-head-actions');
    const toggle=boardView(dialog,game);
    const current=actions.querySelector('.board-toggle');
    if(!toggle)current?.remove();
    else if(!current)actions.prepend(toggle);
    tick();
  }
  function tick(){
    const state=view?.state;
    if(!dialog.open||!state?.clock)return;
    const time=Date.now()+clockOffset;
    for(const clock of dialog.querySelectorAll('[data-watch-clock]')){
      const index=Number(clock.dataset.watchClock);
      const value=displayClock(state.clock.remaining[index]-(state.winner===null&&state.turn===index?time-state.clock.since:0));
      if(clock.textContent!==value)clock.textContent=value;
    }
  }
  dialog.addEventListener('close',()=>{
    send({t:'chair-unwatch'});
    table=null;
    view=null;
    delete dialog.dataset.revision;
    onClose();
  });
  return {
    open(id){
      const target=parkGameTables.find(layout=>layout.tableId===id);
      if(!target||dialog.open)return;
      table=target;
      view=null;
      dialog.replaceChildren();
      onOpen();
      dialog.showModal();
      draw();
      dialog.querySelector('h1').focus();
      if(!send({t:'chair-watch',table:id})){
        view={reason:'Room connection lost.'};
        draw();
      }
    },
    receive(message){
      if(!dialog.open||message.table!==table?.tableId)return;
      view=message;
      if(message.time)clockOffset=message.time-Date.now();
      draw();
    },
    disconnect(){
      if(dialog.open){view={reason:'Room connection lost.'};draw();}
    },
    tick,
    table:()=>table?.tableId,
    info:()=>view,
  };
}
