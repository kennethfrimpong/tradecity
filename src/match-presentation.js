import {afterMatch} from './match-offers.js';
import {flourish} from './finish-flourish.js';
import { characterPortrait } from './character-portraits.js';
import { uiIcon } from './ui-icons.js';
import { gameSponsor } from './game-advertising.js';
import { h } from './business/kit.js';
import './match-presentation.css';
import { markAdBreak, prepareGameAd } from './h5-game-ads.js';

export { characterPortrait as matchPortrait } from './character-portraits.js';
const playerLook=()=>{
  try {return JSON.parse(localStorage.getItem('tradecity.profile')??'null')?.look;}catch{return null;}
};
const castLooks={'Nana Kofi':2,'Auntie Esi':1,Kojo:0,Abena:4,Kofi:6,Akua:8};

export function matchLineup({players,looks=[],seat,round,values,animate,practice=false}) {
  const last=round.last;
  return h('div.match-lineup',{dataset:{count:players.length}},
    players.map((name,index)=>{
      const current=round.turn===index;
      const acted=last?.seat===index;
      const reaction=acted&&(last.home?'Piece home':last.captured||last.captures?'Capture':
        last.promotes||last.promotion?'Promoted':last.roll?'Rolled '+last.roll:last.tile?'Tile placed':null);
      const missed=last?.capturedSeats?.includes(index);
      const mood=reaction|| (missed?'Back to start':current?(index===seat?'Ready':'Thinking'):'Watching');
      const look=looks[index]??(index===seat?playerLook():(practice||looks.length>0&&index>=looks.length)?castLooks[name]:undefined);
      const photo=characterPortrait(look);
      const initials=name.trim().split(/\s+/).slice(0,2).map(word=>[...word][0]).join('').toUpperCase();
      return h('article.match-player',{dataset:{current,emotion:missed?'loss':acted&&(last.home||last.captured)?'win':'',reaction:Boolean(animate&&(reaction||missed)),mood:Boolean(reaction||missed),side:index}},
        h('div.match-face',photo?h('img',{src:photo,alt:'',draggable:false}):h('span',{'aria-hidden':'true'},initials)),
        h('div.match-player-info',h('strong',index===seat?'You':name),h('small',mood)),
        h('span.match-player-value',values[index]));
    }));
}

export function matchOutcome(winner,seat,players,complete=false){
  if(winner===-1)return {tone:'draw',title:'Draw',detail:'The match ended level.'};
  if(complete)return {tone:'complete',title:'Challenge complete'};
  return winner===seat?{tone:'win',title:'Victory',detail:players.length===2?`You beat ${players[1-seat]}.`:undefined}:
    {tone:'loss',title:'Defeat',detail:`${players[winner]??'Your opponent'} won the match.`};
}

export function resultAction(label, icon, onclick, primary=false, disabled=false) {
  return h(primary?'button.rec-primary':'button.rec-control',{type:'button',onclick,disabled},uiIcon(icon),label);
}

let offerUsername;
export function onGuestWin(offer){offerUsername=offer;}
function guestWinPrompt(){
  if(!offerUsername)return null;
  try{
    if(sessionStorage.getItem('tradecity.winnerPrompt'))return null;
    sessionStorage.setItem('tradecity.winnerPrompt','1');
  }catch{}
  const offer=offerUsername;
  offerUsername=null;
  return h('button.rec-control',{type:'button',onclick:event=>{
    event.currentTarget.hidden=true;
    offer();
  }},'Claim a username so friends can find you');
}

export function resultPresenter(playMusic) {
  let shown, hero, round, prompt,offer;
  return (key,{tone,title,detail,stats=[],rank,ranked,board,rankLabel='Accra weekly rank',actions=[],note,game})=>{
    const reveal=shown!==key;
    if(reveal){
      shown=key;
      round={};
      if(game)prepareGameAd(round);
      playMusic?.(tone);
    }
    if(reveal){
      hero=matchReveal(tone,title,detail);
      hero.dataset.game=game;
      const label={ludo:'Ludo · Home stretch',chess:'Chess · Final position',oware:'Mancala · Seed count',golf:'Lakeside · Clubhouse',seek:'City Hunter · Hunt report','eight-ball':'8-Ball · Rack complete',dame:'Checkers · Final board',maze:'Maze · Finish line',pilolo:'Pilolo · Search report'}[game];
      if(label)hero.prepend(h('strong.result-sport',label));
      offer=afterMatch(game,ranked&&game!=='pilolo'&&game!=='maze');
      prompt=tone==='win'?guestWinPrompt():null;
      const current=hero;
      requestAnimationFrame(()=>flourish(current.closest('dialog'),tone));
    }
    const standing= rank?.rank ? [`#${rank.rank}`,rankLabel] : !ranked ? ['Practice','Leaderboard'] :
      board?.saved===false ? ['Unavailable',rankLabel] : board?.saved===true ? ['Outside ranked places',rankLabel] :
      board ? ['—',rankLabel] : ['Updating…',rankLabel];
    return markAdBreak(h('section.match-result',{dataset:{tone},'aria-label':title},
      hero,
      h('div.match-result-body',
        h('dl.match-result-stats',[...stats,standing].map(([value,label])=>h('div',h('dt',label),h('dd',value)))),
        note?h('aside.match-result-note',uiIcon('spark'),h('div',h('strong',note.title),h('span',note.detail))):null,
        h('div.match-result-actions',actions),offer,prompt,gameSponsor('park-game-results'))),round,game);
  };
}

export function matchReveal(tone,title,detail) {
  const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  const win=tone==='win'||tone==='complete';
  const colors=['#FF62A1','#FFD65E','#6FF0EB','#A3F19D','#B9A4FF'];
  const effect=motion?h('div.match-finale',{'aria-hidden':'true',dataset:{effect:win?'confetti':tone}},
    win?Array.from({length:38},(_,i)=>h('i',{style:
      `--x:${(i*37)%100}%;--lag:${(i%8)*45}ms;--spin:${i*47}deg;--drift:${(i%9-4)*17}px;--paper:${colors[i%colors.length]}`})):
      [h('i'),h('i')]):null;
  if(effect)setTimeout(()=>effect.remove(),2500);
  return h('div.match-result-hero',effect,h('span.match-result-icon',{'aria-hidden':'true'},
    {win:'✦',complete:'✦',loss:'↓',draw:'='}[tone]),h('h2',title),detail?h('p',detail):null);
}

const gameMarks={kart:'⚑',bowling:'●',dots:'▦','eight-ball':'❽','mini-golf':'⚑',chess:'♞',oware:'● ● ●',ludo:'⚄',dame:'●',dominoes:'⚂',pilolo:'✦',maze:'▥',seek:'◒',golf:'⚑'};
export function gameLobby({game,detail,primary,secondary=[],invite,board,rankings,connected,scoreLabel=points=>points+' pts',mode='Weekly standings'}) {
  const rows=board?.city??board?.solo;
  // Every action gets an icon, and the first one you can actually use is the bright one.
  const buttons=[primary,...[secondary].flat()].filter(el=>el?.tagName==='BUTTON');
  const lead=buttons.find(button=>!button.disabled)??buttons[0];
  buttons.forEach((button,index)=>{
    button.classList.toggle('game-lobby-lead',button===lead);
    if(!button.querySelector('.ui-icon'))button.prepend(uiIcon(button===primary?'friends':index<=1?'play':'spark'));
  });
  if(rankings?.tagName==='BUTTON'&&!rankings.querySelector('.ui-icon'))rankings.prepend(uiIcon('ranks'));
  const share=invite?.querySelector?.('button');
  if(share&&!share.querySelector('.ui-icon'))share.prepend(uiIcon('link'));
  return h('div.game-lobby',{dataset:{game}},
    h('div.game-lobby-play',
      h('div.game-lobby-cover',h('span',{'aria-hidden':'true'},gameMarks[game]),h('p',detail),h('i.game-lobby-decoration',{'aria-hidden':'true'})),
      h('div.game-lobby-choices',primary,secondary,invite)),
    h('aside.game-lobby-ranks',{dataset:{live:Boolean(connected)}},h('h2',mode),
      h('p',board?.placement?.rank?`You’re #${board.placement.rank} this week`:
        !connected?'Connect to see standings.':!board?'View this week’s results':rows?.length?'Global':'No ranked finishes yet.'),
      rows?.length?h('ol',rows.slice(0,3).map((row,index)=>h('li',{value:row.rank??index+1},
        h('span',row.names.join(' + ')),row.points!=null?h('b',scoreLabel(row.points)):null))):null,
      h('div.game-lobby-rank-action',rankings)));
}
