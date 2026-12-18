import {ludoReport} from './ludo-report.js';
import {resultStamp} from './daily-games-ui.js';
import {venueResult} from './venue-show.js';
import {gameArt} from './game-art.js';
import {gameSettings,rankButton,rankStats} from './competition.js';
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
  let shown, hero, round, prompt,offer,reel,stamp;
  return (key,{tone,title,detail,stats=[],rank,ranked,board,rankLabel='Worldwide this week',actions=[],note,game,story})=>{
    const reveal=shown!==key;
    if(reveal){
      shown=key;
      round={};
      if(game)prepareGameAd(round);
      playMusic?.(tone);
    }
    if(reveal){
      if(game==='chess'&&detail==='Checkmate'&&tone==='win')story?.cue?.('game-call',{call:'chess-mate'});
      stamp=game?resultStamp(game):null;
      reel=game?venueResult(game,tone,{...story,stats,detail,title,look:story?.look??playerLook()??0}):null;
      if(!story?.results){
        hero=matchReveal(tone,reel?'Match report':title,detail,!reel);
        hero.dataset.game=game;
        const label={ludo:'Ludo · Home stretch',chess:'Chess · Final position',oware:'Mancala · Seed count',golf:'Lakeside · Clubhouse',hide_and_seek:'City Hunter · Hunt report','eight-ball':'8-Ball · Rack complete',dame:'Checkers · Final board',hedge_maze:'Maze · Finish line',pilolo:'Pilolo · Search report'}[game];
        if(label)hero.prepend(h('strong.result-sport',label));
      }
      offer=afterMatch(game,ranked&&game!=='pilolo'&&game!=='maze');
      prompt=tone==='win'?guestWinPrompt():null;
      const current=hero;
      if(!reel&&!story?.results)requestAnimationFrame(()=>flourish(current.closest('dialog'),tone));
    }
    const standings=story?.preset?[[story.preset.name,'Custom · Unranked']]:rankStats(board,rank,ranked,rankLabel);
    if(game==='ludo'&&story?.results){
      const report=ludoReport({story,stats,standings,actions,offer,stamp,prompt,note,detail,castLooks});
      return markAdBreak(h('section.match-result.ludo-final',{dataset:{tone,reveal},'aria-label':'Ludo results'},reel,report),round,game);
    }
    return markAdBreak(h('section.match-result',{dataset:{tone,reveal},'aria-label':title},
      hero,reel,
      h('div.match-result-body',
        h('dl.match-result-stats',[...stats,...standings].map(([value,label])=>h('div',h('dt',label),h('dd',value)))),
        note?h('aside.match-result-note',uiIcon('spark'),h('div',h('strong',note.title),h('span',note.detail))):null,
        h('div.match-result-actions',actions),stamp,offer,prompt,gameSponsor('park-game-results'))),round,game);
  };
}

export function matchReveal(tone,title,detail,animate=true) {
  const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  const win=tone==='win'||tone==='complete';
  const colors=['#FF62A1','#FFD65E','#6FF0EB','#A3F19D','#B9A4FF'];
  const effect=motion&&animate?h('div.match-finale',{'aria-hidden':'true',dataset:{effect:win?'confetti':tone}},
    win?Array.from({length:38},(_,i)=>h('i',{style:
      `--x:${(i*37)%100}%;--lag:${(i%8)*45}ms;--spin:${i*47}deg;--drift:${(i%9-4)*17}px;--paper:${colors[i%colors.length]}`})):
      [h('i'),h('i')]):null;
  if(effect)setTimeout(()=>effect.remove(),2500);
  return h('div.match-result-hero',effect,h('span.match-result-icon',{'aria-hidden':'true'},
    {win:'✦',complete:'✦',loss:'↓',draw:'='}[tone]),h('h2',title),detail?h('p',detail):null);
}

export function gameLobby({game,headline,detail,primary,secondary=[],invite,teamIndex=0,board,openRanks,connected,mode='Weekly rankings'}) {
  const options=secondary.filter(Boolean);
  const buttons=[primary,...options.filter(el=>el.tagName==='BUTTON')];
  const lead=buttons.find(el=>!el.disabled);
  buttons.forEach((button,i)=>{
    button.classList.toggle('table-lead',button===lead);
    button.classList.toggle('game-lobby-lead',button===lead);
    button.prepend(uiIcon(i===teamIndex?'friends':i<2?'play':'spark'));
  });
  const settings=gameSettings(options.filter(el=>el.matches('label:has(select)')));
  const notes=options.filter(el=>!buttons.includes(el)&&!settings.includes(el));
  // Keep sharing attached to the team action, including in solo-first games.
  if(invite?.matches('.rec-share')){
    buttons[teamIndex]=h('div.team-actions',buttons[teamIndex],invite);
  }
  return h('div.game-lobby.event-menu',{dataset:{game}},
    h('div.game-lobby-play',
      h('div.game-lobby-cover',h('p',headline?h('strong',headline):null,detail),gameArt(game)),
      h('div.game-lobby-choices.table-home',
        h('div.table-choices',buttons),notes,
        settings.length?h('div.table-settings',settings):null,
        rankButton(board,connected,openRanks,mode))));
}
