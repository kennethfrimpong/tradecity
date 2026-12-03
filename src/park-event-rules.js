import { dailyHides, parkDay } from './recreation-layout.js';
import { dameLegal, dominoMoves, initDame, initDominoes, moveDame, moveDomino } from './park-table-rules.js';

export const swingPeriod=1750, swingLimit=5;
export const penaltyZones=['Upper left','Upper middle','Upper right','Lower left','Lower middle','Lower right'];
export const chaskeleZones=['Left lane','Centre lane','Right lane'];
export const beatOffsets=[0,1000,1940,2880,3740,4600,5400,6200,6950,7700,8400,9100];
const totalPilolo=4;

export const meterPhase=(time,start)=>((Math.max(0,time-start)%swingPeriod)/swingPeriod);

export function startEvent(game,mode,time,random=Math.random) {
  let round;
  if(game==='dame')round=initDame(mode);
  else if(game==='dominoes')round=initDominoes(mode,random);
  else if(game==='pilolo')round={sticks:dailyHides(parkDay(time)),found:0,day:parkDay(time)};
  else if(game==='ampe')round={choices:[null,null],count:0,streak:0,best:0,last:null,beats:[],downbeat:time+1700};
  else if(game==='chaskele')round={last:null,window:time+1000,throws:[0,0],targets:[1]};
  else if(game==='penalties')round={last:null,shots:[0,0],choices:[null,null],window:time+1000};
  return {mode,turn:0,score:[0,0],winner:null,started:time, ...round,game,revision:0};
}

function finishComparison(state){
  state.winner=state.score[0]===state.score[1]?-1:state.score[0]>state.score[1]?0:1;
}
function ampe(state,seat,move,time) {
  if(state.mode==='solo'){
    if(move.kind!=='beat')return false;
    const next=beatOffsets.findIndex((beat,i)=>!state.beats.includes(i)&&Math.abs(state.downbeat+beat-time)<=215);
    if(next<0)return false;
    const error=Math.abs(state.downbeat+beatOffsets[next]-time);
    const hit=error<96?100:65;
    state.streak=state.beats.at(-1)===next-1?state.streak+1:1;
    state.best=Math.max(state.best,state.streak);
    state.beats.push(next);state.score[0]+=hit;
    state.last={points:hit};
    if(state.beats.length===beatOffsets.length)state.winner=0;
    return true;
  }
  if(move.kind!=='foot'||![0,1].includes(move.index)||state.choices[seat]!==null)return false;
  state.choices[seat]=move.index;
  if(state.choices.some(value=>value===null))return true;
  const same=state.choices[0]===state.choices[1], matching=state.count%2;
  const point=same?matching:1-matching;
  state.score[point]++;
  state.last={feet:state.choices,point};
  state.choices=[null,null];state.count++;
  if(state.count===8)finishComparison(state);
  return true;
}
function chaskele(state,seat,move,time,random) {
  if(seat!==state.turn||move.kind!=='swing'||![0,1,2].includes(move.index)||time<state.window)return false;
  const accuracy=Math.abs(.5-meterPhase(time,state.window));
  const target=state.targets[0];
  const points=accuracy<.09?(target===move.index?100:55):accuracy<.20?(target===move.index?62:29):0;
  state.score[seat]+=points;state.throws[seat]++;
  state.last={seat,points,position:move.index,target,accuracy:Math.round((1-accuracy*2)*100)};
  state.window=time+850;
  if(state.mode==='solo'){
    if(state.throws[0]===swingLimit)state.winner=0;
    else state.targets=[Math.floor(random()*3)];
  } else if(state.throws.every(t=>t===swingLimit))finishComparison(state);
  else state.turn=1-seat;
  // Both competitors receive the same target for each pair of attempts.
  if(state.mode!=='solo'&&state.turn===0)state.targets=[Math.floor(random()*3)];
  return true;
}
function scorePenalty(state,kicker,goal,shot,save) {
  state.shots[kicker]++;
  if(goal)state.score[kicker]++;
  state.last={seat:kicker,goal,shot,save};
  state.choices=[null,null];
  if(state.mode==='solo') {
    if(state.shots[0]===swingLimit)state.winner=0;
    return;
  }
  state.turn=1-kicker;
  if(state.shots[0]===state.shots[1]&&state.shots[0]>=5&&
    (state.score[0]!==state.score[1]||state.shots[0]===10))finishComparison(state);
}
export const targetZone=(time,start)=>Math.floor(Math.max(0,time-start)/790)%6;
function penalties(state,seat,move,time) {
  if(move.kind!=='goal-zone'||!Number.isInteger(move.index)||move.index<0||move.index>=6)return false;
  if(state.mode==='solo'){
    if(seat!==0||time<state.window)return false;
    const target=targetZone(time,state.window);
    scorePenalty(state,0,move.index===target,move.index,null);
    state.window=time+850;
    return true;
  }
  if(state.choices[seat]!==null)return false;
  state.choices[seat]=move.index;
  if(state.choices.some(choice=>choice===null))return true;
  const kicker=state.turn, shot=state.choices[kicker], save=state.choices[1-kicker];
  scorePenalty(state,kicker,shot!==save,shot,save);
  return true;
}
export function playEvent(state,seat,move,time,random=Math.random){
  if(state.winner!==null||!Number.isInteger(seat)||seat<0||seat>(state.mode==='solo'?0:1))return false;
  let ok=false;
  switch(state.game){
    case 'dame':ok=moveDame(state,seat,move);break;
    case 'dominoes':ok=moveDomino(state,seat,move);break;
    case 'ampe':ok=ampe(state,seat,move,time);break;
    case 'chaskele':ok=chaskele(state,seat,move,time,random);break;
    case 'penalties':ok=penalties(state,seat,move,time);break;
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
export function expireTimedRound(state,time){
  if(state.game!=='ampe'||state.mode!=='solo'||state.winner!==null||time<state.downbeat+beatOffsets.at(-1)+220)return false;
  state.winner=0;state.revision++;
  return true;
}

export function npcAction(state,time,random=Math.random) {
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
  if(state.game==='ampe'&&state.choices[1]===null)return {kind:'foot',index:Math.floor(random()*2)};
  if(state.game==='chaskele'&&state.turn===1){
    const phase=meterPhase(time,state.window);
    if(time>=state.window&&phase>=.48&&phase<=.64)return {kind:'swing',index:random()<.66?state.targets[0]:Math.floor(random()*3)};
  }
  if(state.game==='penalties'&&state.choices[1]===null)return {kind:'goal-zone',index:Math.floor(random()*6)};
  return null;
}

export function eventSnapshot(state,seat,time){
  const {choices,seen,hands,bag,sticks,...rest}=state;
  const view={...rest,time,locked:choices?.map(value=>value!==null)};
  if(state.game==='dame')view.legal=state.turn===seat&&state.winner===null?dameLegal(state.board,seat,state.mode==='solo'):[];
  if(state.game==='dominoes'){
    view.hand=[...hands[seat]];view.counts=hands.map(hand=>hand.length);
    view.bag=bag?.length??0;
    view.legal=state.turn===seat&&state.winner===null?dominoMoves(state,seat):[];
  }
  if(state.game==='pilolo'){
    view.sticks=sticks;
    view.rival=state.mode==='npc'?rivalSticks(state,time):null;
  }
  return view;
}
