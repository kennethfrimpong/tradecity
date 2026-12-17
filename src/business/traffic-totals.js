// Joins, first positions and matches are independent counters. Never join
// these totals to a visitor record, or infer a unique person from a session.
export function trafficTotals(rows,traffic,{from,to,countries,selected}){
  const daily=[],geo=new Map(),games=new Map();
  let allowed=0,essential=0,peakPlayers=0,peakRooms=0,roomsOpened=0,enteredSince;
  const days=new Map();
  for(let at=Date.parse(from);at<=Date.parse(to);at+=86400000){
    const day=new Date(at).toISOString().slice(0,10);
    const row={day,requests:0,joins:0,entries:0};
    daily.push(row);days.set(day,row);
  }
  function add(day,code,field,count){
    if(!count||countries&&!countries.includes(code))return;
    if(!geo.has(code))geo.set(code,{country:code,requests:0,joins:0,entries:0});
    geo.get(code)[field]+=count;
    if(!selected||selected===code)day[field]+=count;
  }
  for(const r of rows){
    const day=days.get(r.day);
    if(!day)continue;
    allowed+=r.allowed;essential+=r.essential;
    add(day,r.country,'requests',r.requests);
  }
  for(const r of traffic??[]){
    const day=days.get(r.date);
    if(!day)continue;
    peakPlayers=Math.max(peakPlayers,r.peakPlayers);
    peakRooms=Math.max(peakRooms,r.peakRooms);
    roomsOpened+=r.roomsOpened??0;
    if(r.entries)enteredSince??=r.date;
    for(const [code,n] of Object.entries(r.countries))add(day,code,'joins',n);
    for(const [code,n] of Object.entries(r.entries??{}))add(day,code,'entries',n);
    for(const [key,n] of Object.entries(r.games??{})){
      const cut=key.lastIndexOf('-'),game=key.slice(0,cut),field=key.slice(cut+1);
      if(!['started','finished'].includes(field))continue;
      if(!games.has(game))games.set(game,{game,started:0,finished:0});
      games.get(game)[field]+=n;
    }
  }
  const total=field=>daily.reduce((sum,r)=>sum+r[field],0);
  const decisions=allowed+essential;
  return {daily,geo:[...geo.values()],games:[...games.values()].sort((a,b)=>b.started-a.started||b.finished-a.finished),
    allowed,essential,rate:decisions?Math.round(1000*allowed/decisions)/10:null,
    requests:total('requests'),joins:traffic?total('joins'):null,entries:enteredSince?total('entries'):null,
    peakPlayers,peakRooms,roomsOpened,enteredSince};
}
