import { readFileSync, renameSync, writeFileSync } from 'node:fs';

export function roomAnalytics(path) {
  let days = [];
  if(path){
    try {
      const stored=JSON.parse(readFileSync(path,'utf8'));
      if(Array.isArray(stored))days=stored.slice(-90);
    } catch(error) {
      if(error.code!=='ENOENT')console.warn('Could not read room analytics.');
    }
  }
  let lastSaved=0, dirty=false;
  let workers=new Map();

  function save(){
    if(!path||!dirty)return;
    try {
      writeFileSync(path+'.tmp',JSON.stringify(days),{mode:0o600});
      renameSync(path+'.tmp',path);
      dirty=false;
    } catch { console.warn('Could not save room analytics.'); }
  }

  function observe(health, counters){
    if(!health.ok)return;
    const date=new Date(health.at).toISOString().slice(0,10);
    if(days.at(-1)?.date!==date){
      days.push({date,peakPlayers:0,peakRooms:0,roomsOpened:0,joins:0,countries:{}});
      days=days.slice(-90);
      dirty=true;
    }
    const day=days.at(-1);
    // A missing series means the date predates instrumentation.
    if(!day.entries){day.entries={};day.games={};dirty=true;}
    if(health.players>day.peakPlayers||health.rooms>day.peakRooms)dirty=true;
    day.peakPlayers=Math.max(day.peakPlayers,health.players);
    day.peakRooms=Math.max(day.peakRooms,health.rooms);
    for(const [id,stats] of counters){
      const previous=workers.get(id);
      const opened=Math.max(0,stats.roomStarts-(previous?.roomStarts??0));
      day.roomsOpened+=opened;
      if(opened)dirty=true;
      for(const series of ['entries','games']){
        for(const [name,total] of Object.entries(stats[series]??{})){
          const increase=total-(previous?.[series]?.[name]??0);
          if(increase<=0)continue;
          day[series][name]=(day[series][name]??0)+increase;
          dirty=true;
        }
      }
      for(const [country,total] of Object.entries(stats.countryJoins)){
        const increase=total-(previous?.countryJoins[country]??0);
        if(increase<=0)continue;
        day.countries[country]=(day.countries[country]??0)+increase;
        day.joins+=increase;
        dirty=true;
      }
    }
    workers=new Map(counters);
    if(health.at-lastSaved>=60_000){save();lastSaved=health.at;}
  }

  return { observe, save, history:()=>days };
}
