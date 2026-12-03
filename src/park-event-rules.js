import { legalMarketCards, marketBot, kiteCalabash, moveMarket } from './kite-calabash-rules.js';
import { dotsBoard, dotsBot, moveDots } from './dots-rules.js';
import { movePool, poolBot, poolRack } from './park-pool-rules.js';
import { golfBot, golfRound, moveGolf } from './park-golf-rules.js';
import { dailyHides, parkDay } from './recreation-layout.js';
import { dameLegal, dominoMoves, initDame, initDominoes, moveDame, moveDomino } from './park-table-rules.js';

const totalPilolo=4;
export const parkOpponent={dame:'Nana Kofi',dominoes:'Auntie Esi',pilolo:'Akua',
  'kite-calabash':'Auntie Esi',dots:'Nana Kofi','eight-ball':'Nana Kofi','mini-golf':'Akua'};
export const modernEventGames=['kite-calabash','dots','eight-ball','mini-golf'];

export function startEvent(game,mode,time,random=Math.random,seats=mode==='solo'&&game==='mini-golf'?1:2) {
  let round;
  if(game==='dame')round=initDame(mode);
  else if(game==='dominoes')round=initDominoes(mode,random);
  else if(game==='kite-calabash')round=kiteCalabash(seats,random);
  else if(game==='dots')round=dotsBoard();
  else if(game==='eight-ball')round=poolRack(random);
  else if(game==='mini-golf')round=golfRound(seats);
  else if(game==='pilolo')round={sticks:dailyHides(parkDay(time)),found:0,day:parkDay(time)};
  else throw new RangeError('Unknown park game: '+game);
  return {mode,turn:0,score:Array(seats).fill(0),winner:null,started:time, ...round,game,revision:0};
}

export function playEvent(state,seat,move,random=Math.random){
  if(state.winner!==null||!Number.isInteger(seat)||seat<0||seat>=(state.mode==='solo'?1:state.score.length))return false;
  let ok=false;
  switch(state.game){
    case 'dame':ok=moveDame(state,seat,move);break;
    case 'dominoes':ok=moveDomino(state,seat,move);break;
    case 'kite-calabash':ok=moveMarket(state,seat,move,random);break;
    case 'dots':ok=moveDots(state,seat,move);break;
    case 'eight-ball':ok=movePool(state,seat,move);break;
    case 'mini-golf':ok=moveGolf(state,seat,move);break;
  }
  if(ok)state.revision++;
  return ok;
}
export function takeStick(state,index,time) {
  if(state.game!=='pilolo'||state.winner!==null||index<0||index>=totalPilolo||state.found&(1<<index))return false;
  state.found|=1<<index;
  state.score[0]++;
  state.last={index,time};
  state.revision++;
  return true;
}
export function rivalSticks(state,time){
  return Math.min(totalPilolo,Math.floor(Math.max(0,time-state.started)/18000));
}
export function finishHunt(state,time){
  if(state.winner!==null||state.found!==15)return false;
  state.score[1]=state.mode==='npc'?rivalSticks(state,time):0;
  state.winner=state.mode==='npc'&&time-state.started>86000?1:0;
  state.revision++;
  return true;
}
export function npcAction(state,random=Math.random) {
  if(state.turn!==1)return null;
  if(state.game==='kite-calabash')return marketBot(state,1);
  if(state.game==='dots')return dotsBot(state,random);
  if(state.game==='eight-ball')return poolBot(state,1,random);
  if(state.game==='mini-golf')return golfBot(state,1,random);
  const pick=moves=>moves[Math.floor(random()*moves.length)];
  if(state.game==='dame'&&state.turn===1){
    const moves=dameLegal(state.board,1);
    const move=pick(moves.filter(m=>m.path.at(-1)>=90).length?moves.filter(m=>m.path.at(-1)>=90):moves);
    return move&&{kind:'dame',from:move.from,path:move.path};
  }
  if(state.game==='dominoes'&&state.turn===1){
    const moves=dominoMoves(state,1);
    return moves.sort((a,b)=>b.index-a.index)[0]??{kind:state.bag.length?'draw':'pass'};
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
    view.canDraw=Boolean(bag.length||discard.length>1||!state.market.some(id=>id!=null));
    if(seat!==null)view.hand=hands[seat].slice();
    view.legal=seat===null?[]:legalMarketCards(state,seat);
  }
  if(state.game==='pilolo'){
    view.sticks=sticks;
    view.rival=state.mode==='npc'?rivalSticks(state,time):null;
  }
  return view;
}
