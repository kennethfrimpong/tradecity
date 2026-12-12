import { defaultNpcLevel, npcLevel, rankBotMoves } from './npc-difficulty.js';
import { legalMarketCards, marketBot, kiteCalabash, moveMarket } from './kite-calabash-rules.js';
import { dotsBoard, dotsBot, moveDots } from './dots-rules.js';
import { movePool, poolBot, poolRack } from './park-pool-rules.js';
import { golfBot, golfRound, moveGolf } from './park-golf-rules.js';
import { lakesideBot, lakesideRound, playLakesideGolf } from './lakeside-golf-rules.js';
import { race } from './palm-circuit.js';
import { bowling,bowl,bowlingBot } from './sunset-lanes.js';
import { isSport, isGolf, pickPiloloSticks, piloloCountdown, piloloScope } from './recreation-layout.js';
import { dameLegal, dominoMoves, dots as dominoTiles, initDame, initDominoes, moveDame, moveDomino } from './park-table-rules.js';

export const piloloComplete=state=>state.found===(1<<state.sticks.length)-1;
export const parkOpponent={kart:'Kojo',bowling:'Abena',dame:'Nana Kofi',dominoes:'Auntie Esi',pilolo:'Akua',
  'kite-calabash':'Auntie Esi',dots:'Nana Kofi','eight-ball':'Nana Kofi','mini-golf':'Akua',golf:'Akua'};
export const modernEventGames=['kite-calabash','dots','eight-ball','mini-golf','golf'];

export function startEvent(game,mode,time,random=Math.random,seats=mode==='solo'&&(isGolf(game)||isSport(game))?1:2,difficulty=defaultNpcLevel, searchArea,options={}) {
  let round;
  if(game==='kart')round=race(seats,time,options.laps);
  else if(game==='bowling')round={...bowling(seats),lane:options.lane??5};
  else if(game==='dame')round=initDame(mode);
  else if(game==='dominoes')round=initDominoes(mode,random);
  else if(game==='kite-calabash')round=kiteCalabash(seats,random);
  else if(game==='dots')round=dotsBoard();
  else if(game==='eight-ball')round=poolRack(random);
  else if(game==='mini-golf')round=golfRound(seats);
  else if(game==='golf')round=lakesideRound(seats,random);
  else if(game==='pilolo'){
    const area=mode==='npc'?'lawn':piloloScope(searchArea);
    round={sticks:pickPiloloSticks(area,random),found:0,area,started:time+piloloCountdown};
  }
  else throw new RangeError('Unknown park game: '+game);
  return {mode,turn:0,score:Array(seats).fill(0),winner:null,started:time, ...round,game,revision:0,
    ...(mode==='npc'?{difficulty:npcLevel(difficulty)}:{})};
}

export function playEvent(state,seat,move,random=Math.random,carts){
  if(state.winner!==null||!Number.isInteger(seat)||seat<0||seat>=(state.mode==='solo'?1:state.score.length))return false;
  let ok=false;
  switch(state.game){
    case 'bowling':ok=bowl(state,seat,move);break;
    case 'dame':ok=moveDame(state,seat,move);break;
    case 'dominoes':ok=moveDomino(state,seat,move);break;
    case 'kite-calabash':ok=moveMarket(state,seat,move,random);break;
    case 'dots':ok=moveDots(state,seat,move);break;
    case 'eight-ball':ok=movePool(state,seat,move);break;
    case 'mini-golf':ok=moveGolf(state,seat,move);break;
    case 'golf':ok=playLakesideGolf(state,seat,move,carts);break;
  }
  if(ok)state.revision++;
  return ok;
}
export function takeStick(state,index,time) {
  if(!Number.isInteger(index)||state.game!=='pilolo'||state.winner!==null||time<state.started||index<0||index>=state.sticks.length||state.found&(1<<index))return false;
  state.found|=1<<index;
  state.score[0]++;
  state.last={index,time};
  state.revision++;
  return true;
}
const huntPace = {easy:[23_000,17_000],medium:[18_000,14_000],advanced:[14_000,11_000]};
export const piloloPace = state => huntPace[npcLevel(state.difficulty)];

export function rivalSticks(state,time){
  return Math.min(state.sticks.length,Math.floor(Math.max(0,time-state.started)/piloloPace(state)[0]));
}
export function finishHunt(state,time){
  if(state.winner!==null||!piloloComplete(state)||time<state.started)return false;
  state.score[1]=state.mode==='npc'?rivalSticks(state,time):0;
  state.ended=time;
  const [leg, back] = piloloPace(state);
  state.winner=state.mode==='npc'&&time-state.started>state.sticks.length*leg+back?1:0;
  state.revision++;
  return true;
}
export function thinkingTime(game,revision){
  const base={'kite-calabash':1250,dominoes:1040,dots:880,dame:1300}[game];
  return base?base+((revision*137)%390):0;
}
export function npcAction(state,random=Math.random) {
  if(state.turn!==1)return null;
  const level = npcLevel(state.difficulty);
  if(state.game==='bowling')return bowlingBot(state,random,level);
  const pick = choices => choices[Math.floor(random()*choices.length)];
  if(state.game==='kite-calabash'){
    const move = marketBot(state,1,level);
    if(level==='easy' && move.kind==='card')move.card=pick(legalMarketCards(state,1));
    return move;
  }
  if(state.game==='dots')return dotsBot(state,random,level);
  if(state.game==='eight-ball')return poolBot(state,1,random,level);
  if(state.game==='mini-golf')return golfBot(state,1,random,level);
  if(state.game==='golf')return lakesideBot(state,1,random,level);
  if(state.game==='dame'){
    const moves=dameLegal(state.board,1);
    const rank = move => {
      const end=move.path.at(-1);
      const promotes=state.board[move.from]===-1 && end>=90;
      const advance=state.board[move.from]===-1 ? (Math.floor(end/10)-Math.floor(move.from/10))*.11 : 0;
      const board=[...state.board];
      board[move.from]=0;
      for(const captured of move.taken)board[captured]=0;
      board[end]=promotes?-2:state.board[move.from];
      const repeated=state.seen.get(board.join(',')+':0')??0;
      if(level==='medium')return (promotes?2:0)+advance-repeated*.5;
      const replies=dameLegal(board,0);
      if(!replies.length)return 30;
      const exposure=Math.max(...replies.map(reply=>reply.taken.reduce((sum,i)=>sum+(board[i]===-2?2.4:1),0)));
      const kings=move.taken.filter(i=>state.board[i]===2).length;
      return (promotes?2.4:0)+advance+kings*.8-exposure*1.55-repeated*.65;
    };
    const move=level==='easy'?pick(moves):rankBotMoves(moves,rank,random)[0];
    return move?{kind:'dame',from:move.from,path:move.path}:null;
  }
  if(state.game==='dominoes'){
    const moves=dominoMoves(state,1);
    if(!moves.length)return {kind:state.bag.length?'draw':'pass'};
    if(level==='easy')return pick(moves);
    const hand=state.hands[1];
    return rankBotMoves(moves,move=>{
      const id=move.index, [a,b]=dominoTiles[id];
      if(level==='medium')return a+b;
      const open=state.ends?.[move.end];
      const fresh=a===open?b:a;
      const follow=hand.filter(other=>other!==id&&dominoTiles[other].includes(fresh)).length;
      return a+b+follow*2;
    },random)[0];
  }
  return null;
}

export function eventSnapshot(state,seat,time){
  const {seen,hands,bag,sticks,discard,passes,...rest}=state;
  const view={...rest,time};
  if(state.game==='dame')view.legal=state.turn===seat&&state.winner===null?dameLegal(state.board,seat,state.mode==='solo'):[];
  if(state.game==='dominoes'){
    if(seat!==null)view.hand=[...hands[seat]];
    view.counts=hands.map(hand=>hand.length);
    view.bag=bag?.length??0;
    view.legal=state.turn===seat&&state.winner===null?dominoMoves(state,seat):[];
  }
  if(state.game==='kite-calabash'){
    view.top=discard.at(-1);
    view.counts=hands.map(hand=>hand.length);
    view.deckCount=bag.length||discard.length-1;
    view.canDraw=view.deckCount>0||(!state.market.some(id=>id!=null)&&!legalMarketCards(state,state.turn).length);
    if(seat!==null)view.hand=hands[seat].slice();
    view.legal=seat===null?[]:legalMarketCards(state,seat);
  }
  if(state.game==='pilolo'){
    view.sticks=sticks;
    view.rival=state.mode==='npc'?rivalSticks(state,time):null;
  }
  return view;
}
