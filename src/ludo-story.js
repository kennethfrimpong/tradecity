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
export function storyPlan(tone,level,mode,guard=Math.floor(Math.random()*8)){
  if(tone==='win')return {win:true,level:0,title:'Terrace champion'};
  if(tone!=='loss'||mode!=='banter')return null;
  const title=['','The short way out','Past the gates','Express departure','Next district','Out of town'][level];
  return {win:false,level,title,guard,spectator:8+guard%2};
}
