import {h} from './business/kit.js';
import {uiIcon} from './ui-icons.js';
import {gameSettings,rankButton} from './competition.js';
import {chessManImage} from './chess-men.js';
import cup from './assets/terrace-cup.svg';
import './terrace-lobby.css';

export function tableArtwork(game,standings){
  const art=h('div.table-art',{'aria-hidden':'true'});
  if(standings)art.append(h('img',{src:cup,alt:''}));
  else if(game==='chess')art.append(...['n','r'].map((piece,i)=>h('img',{src:chessManImage(piece,i?'b':'w'),alt:''})));
  else if(game==='oware')art.append(...Array.from({length:6},()=>h('i')));
  return art;
}

export function tableLobby({board,connected,primary,practice,settings,invite,help,openRanks}){
  primary.prepend(uiIcon('friends'));
  practice?.prepend(uiIcon('play'));
  if(!primary.disabled||!practice)primary.classList.add('table-lead');
  else practice.classList.add('table-lead');
  const tip=h('button.table-help',{type:'button',onclick:help},uiIcon('book'),'How to play');
  const share=invite?.matches('.rec-share')?invite:null;
  const play=h('div.table-choices',
    share?h('div.team-actions',primary,share):primary,
    practice?h('div.team-actions',practice,tip):tip);
  const lines=gameSettings(settings);
  const rankings=rankButton(board,connected,openRanks);
  return h('div.table-home',play,
    lines.length?h('div.table-settings',lines):h('p','This table is in use. Visit another table to play.'),
    rankings);
}
