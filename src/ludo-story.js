import {ludoProgress} from './terrace-rules.js';

// Store one attractive play in memory. Save no names, room codes, account
// identifiers or location in the shareable version.
export function bestMoment(current,round,seat){
  const m=round.last;
  if(!m||m.index==null||round.revision===current?.revision)return current;
  const score=(m.captured?6:m.home?3:0)+(m.side!=null||m.to<m.from?3:0)+(seat===m.seat?2:0);
  if(current&&score<current.score)return current;
  return {score,revision:round.revision,region:round.region,
    tokens:round.tokens.map(t=>[...t]),move:{...m},seat};
}

export function nextStreak(previous,tone){
  return tone==='loss'?Math.min(5,1+(Number.isInteger(previous)&&previous>=0?previous:0)):0;
}
export function storyPlan(tone,level,guard=Math.floor(Math.random()*8)){
  if(tone==='win')return {win:true,level:0,title:'Terrace champion'};
  if(tone!=='loss')return null;
  const title=['','The short way out','Past the gates','Express departure','Next district','Out of town'][level];
  return {win:false,level,title,guard};
}

// The counter that actually ended the game belongs on top, even when
// another counter had a higher number. A timed win can have no pieces home.
export function ludoFinish(round,seat){
  const last=round.last?.seat===seat?round.last.index:null;
  const home=round.tokens[seat].flatMap((pos,i)=>pos===56&&i!==last?[i+1]:[]);
  if(last!=null&&round.tokens[seat][last]===56)home.push(last+1);
  return {seat,home,pair:round.region==='NG'};
}

// Order the final board by the same two measures the clock uses. Only the
// server's winner gets the trophy, including games ended by resignation.
export function ludoStandings(round){
  const rows=round.tokens.map((pieces,seat)=>({seat,...ludoProgress(pieces)}));
  rows.sort((a,b)=>Number(b.seat===round.winner)-Number(a.seat===round.winner)||
    b.home-a.home||b.spaces-a.spaces);
  const [first,second]=rows;
  let margin;
  if(round.timedOut&&second&&round.winner>=0){
    const homes=first.home-second.home;
    const diff=homes||first.spaces-second.spaces;
    margin=diff+' '+(homes?'piece':'space')+(diff===1?'':'s');
  }
  return {rows,margin,winner:round.winner,timed:!!round.timedOut};
}
