import { parkGameTables } from './accra-park-layout.js';
import { boardReaction, boardSound, commentatorLines, gameEffects } from './recreation-sound.js';

export function createParkGameAudio(audio, listener, spectators, rivals, localComment) {
  const lastReaction = new Map();
  const timers = new Set();
  const commentTimes = new Map();
  let lastComment = -Infinity, warmed = false, nextMurmur = 0;
  let tracked = new Map();

  function warm() {
    if(warmed||!audio.enabled)return;
    warmed=true;
    audio.preload(Object.keys(gameEffects));
  }
  const closeTo = (x,z,range) => Math.abs(listener.y)<1.4&&Math.hypot(listener.x-x,listener.z-z)<range;
  function cue(name, x, z, gain, reach) {
    if(closeTo(x,z,reach))audio.cueAt(name,x,z,{gain,reach});
  }
  function later(delay,callback) {
    const id=setTimeout(()=>{timers.delete(id);callback();},delay);
    timers.add(id);
  }
  function reaction(key,x,z,kind,comment) {
    if(!audio.enabled||!closeTo(x,z,16))return;
    const now=performance.now();
    const nearby=spectators(x,z);
    const real=rivals(x,z);
    const total=nearby+real;
    const final=['finish','draw','maze','pilolo','seek','dispatch'].includes(comment);
    if(total>0&&now-(lastReaction.get(key)??-Infinity)>(final?1800:5300)){
      lastReaction.set(key,now);
      cue('game-crowd-'+kind,x,z, Math.min(.85,.18+total*.085), 13);
    }
    if(!comment||now-lastComment<(final?3500:12000)||
      now-(commentTimes.get(comment)??-Infinity)<(comment==='check'?45000:18000))return;
    lastComment=now;
    commentTimes.set(comment,now);
    if(!localComment?.(key,comment)&&commentatorLines['game-commentator-'+comment]){
      later(total?670:180,()=>cue('game-commentator-'+comment,x,z, .79, 15));
    }
  }
  function board(tableId, effect, moment) {
    const table=parkGameTables.find(entry=>entry.tableId===tableId);
    if(!table||!closeTo(table.x,table.z,17))return;
    warm();
    if(effect&&Object.hasOwn(gameEffects,effect))cue(effect,table.x,table.z,.72,6.2);
    if(Array.isArray(moment)&&['cheer','boo','laugh'].includes(moment[0]))reaction(tableId,table.x,table.z,...moment);
    if(moment==='start'&&spectators(table.x,table.z)+rivals(table.x,table.z)>=2){
      reaction(tableId,table.x,table.z,'watch','start');
    }
  }
  function highlight(id,state, point) {
    const previous=tracked.get(id);
    tracked.set(id,state);
    if(!previous||previous===state)return;
    const [x,z]=point;
    if(state==='running'||state==='seeking')cue('game-activity-start',x,z,.60,17);
    if(state==='finished')reaction(id,x,z,'cheer',id);
  }
  return {
    board,
    local(table,game,round){board(table,boardSound(game,round),boardReaction(game,round));},
    activities({maze,pilolo,seek,dispatch}){
      if(!audio.enabled)return;
      highlight('maze',maze.phase,[listener.x,listener.z]);
      highlight('seek',seek.state?.phase,[listener.x,listener.z]);
      highlight('dispatch',dispatch.result?'finished':dispatch.state?.phase,[listener.x,listener.z]);
      const found=pilolo.selected==='pilolo'?pilolo.state?.sticks?.filter(stick=>stick.found).length??pilolo.state?.score?.[0]:undefined;
      const previous=tracked.get('sticks');
      if(found!==previous){
        tracked.set('sticks',found);
        if(found>previous){cue('game-activity-found',listener.x,listener.z,.72,5);if(found===4)reaction('pilolo',listener.x,listener.z,'cheer','pilolo');}
      }
    },
    cancel(){
      for(const id of timers)clearTimeout(id);
      timers.clear();
      tracked=new Map();
    },
    tick(isActive){
      if(!warmOrNear()||performance.now()<nextMurmur)return;
      nextMurmur=performance.now()+8500+Math.random()*3500;
      const active=parkGameTables.find(table=>isActive(table.tableId)&&closeTo(table.x,table.z,9)&&spectators(table.x,table.z)+rivals(table.x,table.z)>=3);
      if(active)cue('game-crowd-watch',active.x,active.z,.22,12);
    },
  };
  function warmOrNear(){
    if(!audio.enabled||!parkGameTables.some(table=>closeTo(table.x,table.z,24)))return false;
    warm();
    return true;
  }
}
