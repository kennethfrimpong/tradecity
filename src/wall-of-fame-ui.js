import { h } from './business/kit.js';
import { wallOfFamePlace } from './accra-park-layout.js';
import { fameGames, fameModes, fameScore } from './wall-of-fame-data.js';
import { recreationHeader } from './terrace-ui.js';
import { uiIcon } from './ui-icons.js';
import './wall-of-fame.css';

export function createFameWall({dialog,player,send,canOpen,onOpen,onClose}) {
  let connected=false, board=null, game=null, mode=null, nextRead=0, wall;
  const controls=h('div.fame-filters');
  const content=h('div.fame-main');
  const definition=()=>fameGames.find(item=>item.id===game);
  const groups=id=>board?.games?.find(item=>item.id===id)?.groups;
  const nearest=()=>Math.abs(player.y)<.65&&Math.hypot(player.x-wallOfFamePlace.point[0],player.z-wallOfFamePlace.point[1])<2.0;
  function fetchBoard(time=Date.now()){
    if(!connected||time<nextRead)return;
    if(send({t:'fame-board',updated:board?.updated}))nextRead=time+(board?18000:4000);
  }
  function choose(next){
    game=next;
    mode=definition()?.modes.find(key=>groups(game)?.[key]?.length)??definition()?.modes[0];
    draw();
    controls.querySelector('select')?.focus();
  }
  const option=(value,text)=>h('option',{value},text);
  function draw(preserveFilters=false){
    if(!dialog.open)return;
    const gameSelect=h('select',{'aria-labelledby':'wall-fame-game-label',onchange:event=>choose(event.target.value||null)},
      option('','All games'),fameGames.map(({id,name})=>option(id,name)));
    gameSelect.value=game??'';
    let modeSelect;
    if(game && definition().modes.length>1){
      modeSelect=h('select',{onchange:event=>{mode=event.target.value;draw();controls.querySelector('#wall-fame-mode')?.focus();},id:'wall-fame-mode','aria-labelledby':'wall-fame-mode-label'},
        definition().modes.map(id=>option(id,fameModes[id])));
      modeSelect.value=mode;
    }
    if(!preserveFilters)controls.replaceChildren(h('label',h('span',{id:'wall-fame-game-label'},'Game'),gameSelect),
      modeSelect?h('label',h('span',{id:'wall-fame-mode-label'},'Mode'),modeSelect):null);
    if(!board){
      content.replaceChildren(h('p.fame-empty',{role:'status'},connected?'Loading this week’s rankings…':'Connect to the shared street to see rankings.'));
      return;
    }
    const week=new Intl.DateTimeFormat('en-GH',{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(board.week+'T00:00:00Z'));
    const caption=h('p.fame-week',uiIcon('ranks'),h('span','Accra · Week of '+week),
      !connected?h('span.fame-stale','Offline'):null);
    if(!game){
      const tiles=fameGames.map(({id,name,modes})=>{
        const group=modes.find(key=>groups(id)?.[key]?.length);
        const leader=group&&groups(id)[group][0];
        return h('button.fame-tile',{type:'button',onclick:()=>choose(id)},
          h('strong',name), leader?h('span',leader.names.join(' + ')):null,
          leader?h('small',fameModes[group]+' · '+fameScore(id,leader)):null);
      });
      content.replaceChildren(caption,h('div.fame-grid',tiles));
      return;
    }
    const rows=groups(game)?.[mode]??[];
    content.replaceChildren(caption,rows.length?h('ol.fame-rows',rows.map(row=>
      h('li',h('span.fame-position',{title:'Rank '+row.rank},'#'+row.rank),h('strong',row.names.join(' + ')),
        h('span',fameScore(game,row))))):h('p.fame-empty','No ranked finishes in this group yet.'));
  }
  function open(){
    if(dialog.open||!nearest()||!canOpen())return;
    onOpen();
    dialog.replaceChildren(recreationHeader(dialog,'Games Terrace','Wall of Fame','wall-fame-title',uiIcon('ranks')),controls,content);
    dialog.showModal();
    draw();
    dialog.querySelector('h1')?.focus();
    fetchBoard();
  }
  dialog.addEventListener('close',onClose);
  return {
    near:nearest, open,
    connection(ready){connected=ready;nextRead=0;draw();},
    receive({board:next}){
      if(!next)return;
      board=next;
      wall?.setBoard(next);
      if(dialog.open)draw(controls.contains(document.activeElement));
    },
    mount(surface){wall=surface; if(board)wall.setBoard(board);},
    tick(time){
      if(dialog.open||Math.hypot(player.x-wallOfFamePlace.point[0],player.z-wallOfFamePlace.point[1])<22){
        fetchBoard(time);
        wall?.tick(time);
      }
    },
  };
}
