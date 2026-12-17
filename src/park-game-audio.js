import {commentaryVolume} from './sound-levels.js';
import { parkGameTables } from './accra-park-layout.js';
import { contactDelay, boardReaction, boardSound, gameEffects } from './recreation-sound.js';

export function createParkGameAudio(audio, listener, spectators, rivals, localComment) {
  const lastReaction = new Map();
  const timers = new Set();
  const commentTimes = new Map();
  let lastComment = -Infinity, warmed = false, nextMurmur = 0;
  let tracked = new Map();

  function warm() {
    if(warmed||!audio.enabled)return;
    warmed=true;
    audio.preload(Object.keys(gameEffects).filter(name=>!name.startsWith('game-crowd-')));
  }
  const closeTo = (x,z,range) => Math.abs(listener.y)<1.4&&Math.hypot(listener.x-x,listener.z-z)<range;
  function cue(name, x, z, gain, reach) {
    if(!closeTo(x,z,reach))return;
    const crowd=name.startsWith('game-crowd-');
    if(crowd&&!audio.hasCue?.(name)){
      if(name==='game-crowd-gasp')name='game-crowd-boo';
      if(name==='game-crowd-clap')name='emote-clap';
    }
    audio.cueAt(name,x,z,{gain,reach,rate:crowd?.955+Math.random()*.09:1});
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
    const final=['finish','draw','maze','pilolo','seek'].includes(comment);
    if(total>0&&now-(lastReaction.get(key)??-Infinity)>(final?1800:5300)){
      lastReaction.set(key,now);
      cue('game-crowd-'+kind,x,z, Math.min(.85,.18+total*.085), 13);
    }
    // The seated player's call already lands on the final piece.
    if(comment==='finish'&&document.querySelector('#terrace-dialog[open][data-board-game="ludo"] .rec-match'))return;
    if(!commentaryVolume()||!comment||now-lastComment<(final?3500:12000)||
      now-(commentTimes.get(comment)??-Infinity)<(comment==='check'?45000:18000))return;
    lastComment=now;
    commentTimes.set(comment,now);
    if(!localComment?.(key,comment)){
      later(total?670:180,()=>{
        if(closeTo(x,z,15))audio.feedback('game-call',{call:'park-'+comment});
      });
    }
  }
  function board(tableId, effect, moment, delay=0) {
    if(delay>0){
      const at=performance.now()+delay;
      later(delay,()=>{if(!document.hidden&&performance.now()-at<200)board(tableId,effect,moment);});
      return;
    }
    const table=parkGameTables.find(entry=>entry.tableId===tableId);
    if(!table||!closeTo(table.x,table.z,17))return;
    warm();
    if(effect&&!(effect==='game-oware-seeds'&&document.querySelector('dialog[open] .oware-board'))&&Object.hasOwn(gameEffects,effect))cue(effect,table.x,table.z,.72,6.2);
    if(Array.isArray(moment)&&['cheer','boo','laugh','clap','gasp'].includes(moment[0]))reaction(tableId,table.x,table.z,...moment);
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
    local(table,game,round){board(table,boardSound(game,round),boardReaction(game,round),contactDelay(game,round));},
    activities({maze,seek}){
      if(!audio.enabled)return;
      highlight('maze',maze.phase,[listener.x,listener.z]);
      highlight('seek',seek.state?.phase,[listener.x,listener.z]);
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
