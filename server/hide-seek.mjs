import { courtyard } from '../src/palm-court-layout.js';
import { crouchPose, hideGame, hideRoles, hideTime, hiderStarts, huntCover, huntShutters, inHideArena,
  nearHideGate, seekCapacity, seekTime, seekerStart, segmentBlocked, spectatorStart } from '../src/hide-seek-layout.js';
import { rankingKey } from './park-events.mjs';

const cover=huntCover(courtyard);
const eye=at=>at[1]+((at[5]>>1)===crouchPose?.99:1.52);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
const lobbyLife=8*60_000;
const isPlaying=round=>round?.phase==='hiding'||round?.phase==='seeking';
const activeHiders=round=>[...round.players].filter(([p,s])=>p!==round.seeker&&!s.tagged);
export const huntActive=player=>isPlaying(player?.hunt);

export function canSeeHuntPlayer(viewer,subject,reach=23) {
  if(!viewer||!subject||distance(viewer,subject)>reach||Math.abs(viewer[1]-subject[1])>1.14)return false;
  const origin=[viewer[0],eye(viewer),viewer[2]], height=eye(subject);
  return [height,height-.38].some(y=>!segmentBlocked(origin,[subject[0],y,subject[2]],cover));
}

export function huntScope(player) {
  const round=player?.hunt;
  if(!isPlaying(round))return null;
  if(player===round.seeker)return 'seeker';
  return round.players.get(player)?.tagged?'watching':'hider';
}

export function huntVoicePair(a,b) {
  const left=huntScope(a),right=huntScope(b);
  return !left&&!right||left!==null&&left===right&&a.hunt===b.hunt;
}

export function huntCanSend(viewer,other) {
  if(viewer===other)return true;
  const own=huntScope(viewer), theirs=huntScope(other);
  if(!own&&!theirs)return true;
  if(!own||!theirs||viewer.hunt!==other.hunt||theirs==='watching')return false;
  const round=viewer.hunt;
  if(round.phase==='hiding'&&(own==='seeker'||theirs==='seeker'))return false;
  const source=own==='watching'?round.seeker:viewer;
  return source===other||canSeeHuntPlayer(source.at,other.at);
}

export function createHideSeek({send,record,requestBoard,onIsolation,now=Date.now}){
  const push=(p,m)=>send(p.socket,m);
  const note=(p,reason)=>push(p,{t:'seek-note',reason});
  const keys=room=>[...room.players.values()].filter(p=>p.name).map(rankingKey);
  const blocked=p=>p.inTaxi||p.dispatchCrew||p.terraceTable||p.parkEvent||p.mazeRun||p.mazeLobby;
  const atGate=p=>p.at&&!blocked(p)&&nearHideGate(p.at[0],p.at[2],p.at[1]);
  const roster=room=>{
    const round=room.hunt;
    const info=round?{phase:round.phase,seats:round.players.size}:null;
    for(const p of room.players.values())push(p,{t:'seek-lobby',info});
  };
  function publish(round){
    const remaining=activeHiders(round).length;
    for(const p of round.players.keys()){
      const live=isPlaying(round), role=live?huntScope(p):p===round.seeker?'seeker':'hider';
      push(p,{t:'seek-state',phase:round.phase,role,remaining,time:now(),until:round.until,host:round.host===p,
        round:round.number, hunter:round.seeker?.id, total:round.players.size, result:round.result,
        names:live?undefined:[...round.players.keys()].map(player=>player.name)});
    }
  }
  function place(p,point){
    const [x,z]=point;
    p.at=[x,0,z,0,0,1];
    const state=p.hunt.players.get(p);
    state.updated=now();state.credit=1.1;state.placing=true;
    p.room.dirty=true;
    push(p,{t:'seek-place',x,z,spawn:true});
  }
  function resetRound(round,time){
    const ordered=[...round.players.keys()];
    const last=ordered.indexOf(round.seeker);
    round.seeker=ordered[(last+1)%ordered.length];
    round.phase='hiding';round.until=time+hideTime;round.number++;
    round.started=null;round.result=null;round.nearTag=false;
    for(const p of ordered)round.players.set(p,{tagged:false,lastNoise:0,lastShutter:0,corrected:0});
    publish(round);
    let hider=0;
    for(const p of ordered)place(p,p===round.seeker?seekerStart:hiderStarts[hider++]);
    onIsolation?.(round.room);
    roster(round.room);
  }
  function closeRound(round,winner,time,save=true,reason){
    if(!isPlaying(round))return;
    const seeker=round.seeker;
    const hunted=round.players.size-1;
    const tagged=[...round.players.values()].filter(s=>s.tagged).length;
    const rounds={winner,tagged,hunted,reason};
    round.result=rounds;
    round.phase='finished';round.until=time+lobbyLife;
    if(save&&round.started!==null){
      const row=(p,points,ms)=>({members:[rankingKey(p)],names:[p.name],points,ms});
      const ms=Math.max(0,Math.min(seekTime,time-round.started));
      record([seeker],hideGame,'seeker',[row(seeker,Math.round(tagged*100/Math.max(1,hunted)),ms)],keys(round.room));
      const hiders=[...round.players].filter(([p])=>p!==seeker);
      record(hiders.map(([p])=>p),hideGame,'hider',hiders.map(([p,state])=>{
        const survived=state.tagged?state.taggedAt-round.started:seekTime;
        return row(p,state.tagged?Math.round(survived*70/seekTime):100,seekTime-Math.max(0,survived));
      }),keys(round.room));
    }
    publish(round);
    for(const p of round.players.keys())place(p, [24.2+(p.id%3-1)*.7,31.3+(p.id%2)*.82]);
    round.room.dirty=true;onIsolation?.(round.room);roster(round.room);
  }
  function nearest(round){
    const seeker=round.seeker;
    if(!seeker?.at)return null;
    return activeHiders(round).map(([p])=>p).filter(p=>p.at&&canSeeHuntPlayer(seeker.at,p.at,1.72)).sort((a,b)=>
      distance(seeker.at,a.at)-distance(seeker.at,b.at))[0]??null;
  }
  function setTag(round,enabled){
    if(round.nearTag===enabled)return;
    round.nearTag=enabled;
    push(round.seeker,{t:'seek-tag-ready',enabled});
  }
  function leave(p){
    const round=p.hunt;
    if(!round)return;
    if(isPlaying(round)){
      // A departure changes the ranked field. Return the full roster to an unranked result.
      closeRound(round,null,now(),false,'A player left. This round was cancelled.');
    }
    round.players.delete(p);p.hunt=null;p.room.dirty=true;
    if(round.host===p)round.host=round.players.keys().next().value;
    if(!round.players.size)round.room.hunt=null;
    else {
      // Preserve the rotation when the last seeker leaves the lobby.
      if(round.seeker===p)round.seeker=null;
      publish(round);
    }
    push(p,{t:'seek-state',phase:'idle'});
    roster(round.room);
  }
  function receive(p,m){
    const room=p.room,round=p.hunt,time=now();
    if(m.t==='seek-sync')return push(p,{t:'seek-lobby',info:room.hunt?{phase:room.hunt.phase,seats:room.hunt.players.size}:null});
    if(m.t==='seek-board'){
      if(hideRoles.includes(m.role)&&time-(p.seekAsked??-Infinity)>=120){
        p.seekAsked=time;
        requestBoard(p,hideGame,m.role,keys(room));
      }
      return;
    }
    if(m.t==='seek-leave')return leave(p);
    if(m.t==='seek-join'){
      if(round)return;
      if(!atGate(p))return note(p,'Meet beside the Hide & Seek sign in Market Lane.');
      const lobby=room.hunt??{room,phase:'lobby',players:new Map(),host:p,until:time+lobbyLife,number:0};
      if(isPlaying(lobby)||lobby.players.size>=seekCapacity)return note(p,'This round is already underway or full.');
      if([...lobby.players.keys()].some(other=>rankingKey(p)===rankingKey(other)))return note(p,'Use a separate player profile for each player.');
      room.hunt=lobby;p.hunt=lobby;lobby.players.set(p,{});publish(lobby);roster(room);
      return;
    }
    if(!round)return;
    if(m.t==='seek-start'&&round.host===p&&!isPlaying(round)){
      if(round.players.size<2)return note(p,'Wait for at least one friend at the sign.');
      if([...round.players.keys()].find(other=>!atGate(other)))return note(p,'Everyone needs to stand by the sign.');
      resetRound(round,time);
      return;
    }
    if(m.t!=='seek-tag'||round.phase!=='seeking'||p!==round.seeker||time>=round.until||time-(p.seekTagAt??-Infinity)<220)return;
    p.seekTagAt=time;
    const target=nearest(round);
    if(!target)return setTag(round,false);
    const state=round.players.get(target);
    state.tagged=true;state.taggedAt=time;
    setTag(round,false);
    if(!activeHiders(round).length)closeRound(round,'seeker',time);
    else {
      publish(round);
      place(target,spectatorStart);onIsolation?.(room);
    }
  }
  function noise(p,state,time,speed,old,next){
    const range=speed>3.5?12:speed>1.35?7:3;
    const shutter=speed>1.7&&time-state.lastShutter>4200&&huntShutters.some(([x,z])=>Math.hypot(x-next[0],z-next[2])<1.15);
    if(!shutter&&(speed<.5||distance(old,next)<.025||time-state.lastNoise<(speed>3.5?290:465)))return;
    state.lastNoise=time;
    if(shutter)state.lastShutter=time;
    for(const viewer of p.hunt.players.keys()){
      if(viewer===p||huntScope(viewer)==='watching'||!viewer.at||distance(viewer.at,next)>(shutter?15:range))continue;
      const behind=!canSeeHuntPlayer(viewer.at,next,20);
      // Sound gives a direction. Exact hidden coordinates and identities stay out of the cue.
      push(viewer,{t:'seek-sound',type:shutter?'shutter':speed>3.5?'run':'step',
        x:Math.round(next[0]*2)/2,z:Math.round(next[2]*2)/2,quiet:behind||speed<1.35});
    }
  }
  function position(p,position,time){
    const round=p.hunt, state=round.players.get(p), old=p.at;
    const [x,y,z,yaw,speed,pose=0]=position;
    if(state.tagged||p===round.seeker&&round.phase==='hiding')return null;
    if(state.placing){
      if(!old||distance(old,position)>.95)return null;
      state.placing=false;
    }
    const crouched=pose===crouchPose;
    const pace=crouched?1.95:5.45;
    const allowed=Math.min(1.7,state.credit+Math.max(0,time-state.updated)/1000*pace);
    const travel=distance(old,position);
    const minHeight=Math.min(old[1]+((old[5]>>1)===crouchPose?1.01:1.44),y+(crouched?1.01:1.44));
    const move=[x,y,z,yaw,Math.min(speed,crouched?1.65:5.1),(crouched?crouchPose:0)<<1];
    const crosses=travel>.02&&[.23,minHeight].some(height=>
      segmentBlocked([old[0],height,old[2]],[x,height,z],cover,.065));
    if(!inHideArena(x,z)||Math.abs(y)>.39||travel>allowed+.09||crosses){
      if(time-state.corrected>420){
        state.corrected=time;
        push(p,{t:'seek-place',x:old[0],z:old[2]});
      }
      return null;
    }
    state.updated=time;state.credit=Math.max(0,allowed-travel);
    if(round.phase==='seeking')noise(p,state,time,move[4],old,move);
    return move;
  }
  function tick(room,time){
    const round=room.hunt;
    if(!round)return;
    if(round.phase==='hiding'&&time>=round.until){
      round.phase='seeking';round.started=time;round.until=time+seekTime;
      publish(round);room.dirty=true;roster(room);
    }
    if(round.phase==='seeking'){
      if(time>=round.until){closeRound(round,'hiders',time);return;}
      setTag(round,Boolean(nearest(round)));
    }
    if(!isPlaying(round)&&time>=round.until){
      for(const p of round.players.keys()){
        p.hunt=null;push(p,{t:'seek-state',phase:'idle',reason:'This lobby expired.'});
      }
      room.hunt=null;roster(room);
    }
  }
  return {receive,tick,leave,position};
}
