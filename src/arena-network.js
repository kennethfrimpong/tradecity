// Estimate the server clock at delivery, never from the player's wall clock.
// A queued snapshot can be old. A short rolling window favours the freshest
// observation and avoids rewinding the countdown when packets arrive in bursts.
export function matchClock(read=()=>performance.now()){
  let offset,shown=-Infinity,observations=[];
  return {
    sync(serverTime,roundTrip,reset=false){
      const local=read(),transit=Number.isFinite(roundTrip)?Math.min(110,Math.max(0,roundTrip/2)):0;
      const candidate=serverTime+transit-local;
      if(reset||offset===undefined||candidate-offset>5000){
        observations=[];shown=-Infinity;offset=candidate;
      }
      observations.push({local,candidate});
      while(observations.length>1&&observations[0].local<local-2500)observations.shift();
      const best=observations.reduce((best,o)=>Math.max(best,o.candidate),-Infinity);
      offset+=Math.max(-4,best-offset);
    },
    now(){shown=Math.max(shown,read()+offset);return shown;}
  };
}

export function arenaResult(kind,results,seat){
  const first=results[0];
  const leaders=results.filter(row=>!row.dnf&&(kind==='boat'?row.time===first.time:row.score===first.score));
  const draw=leaders.length>1;
  const outcome=!leaders.some(row=>row.i===seat)?'loss':draw?'draw':'win';
  return {draw,outcome};
}
