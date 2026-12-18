import { groundAt } from '../src/lakeside-golf-rules.js';
import { lift } from '../src/mall-layout.js';
import { courtyard } from '../src/palm-court-layout.js';
import cityCover from './city-cover.json' with {type:'json'};
import { captures,huntRadius,hunterScale,hunterSizes,wallRun,wallFrame,monsters,groundLie,isRestPose,crouchPose, hideGame, hideRoles, hideTime, hiderStarts, huntCover, huntShutters, inHideArena,
  nearHideGate, seekCapacity, seekTime, seekerStart, segmentBlocked, spectatorStart } from '../src/hide-seek-layout.js';
import { rankingKey } from './park-events.mjs';

// Static boxes exported from the same Three.js scene builder used by Rapier.
// Query only cells along the local sight or motion segment.
const cells=new Map();
function cellsFor(x,z,X,Z,fn){
  for(let i=Math.floor(Math.min(x,X)/8);i<=Math.floor(Math.max(x,X)/8);i++)
    for(let j=Math.floor(Math.min(z,Z)/8);j<=Math.floor(Math.max(z,Z)/8);j++)fn(i*256+j);
}
for(const box of [...huntCover(courtyard),...cityCover.cover,...cityCover.upper]){
  const [x,z,w,d]=box;
  cellsFor(x-w/2,z-d/2,x+w/2,z+d/2,k=>{
    if(!cells.has(k))cells.set(k,[]);
    cells.get(k).push(box);
  });
}
// Walking only. Allow kerbs, slopes and the moving mall lift, not mid-air paths.
function supported(x,y,z){
  if(x<0&&z>90&&z<177&&Math.abs(groundAt(x,z)-y)<.42)return true;
  if(Math.abs(y)<.32)return true;
  if(x>=lift.left&&x<=lift.right&&z>=lift.front&&z<=lift.back&&y>=0&&y<8.58)return true;
  if(cityCover.upper.some(([X,Z,w,d,,top])=>Math.abs(y-top)<.32&&Math.abs(x-X)<w/2+.28&&Math.abs(z-Z)<d/2+.28))return true;
  return cityCover.slopes.some(({x0,x1,y0,y1,z:Z,width})=>{
    const u=(x-x0)/(x1-x0);
    return Math.abs(z-Z)<width/2+.28&&u>=-.05&&u<=1.05&&Math.abs(y-y0-u*(y1-y0))<.34;
  });
}
function blockedPath(a,b,padding=0){
  let blocked=false;
  cellsFor(a[0],a[2],b[0],b[2],key=>{
    if(!blocked&&cells.has(key))blocked=segmentBlocked(a,b,cells.get(key),padding);
  });
  return blocked;
}
const seekerOf=(round,p)=>round.seekers?.has(p)??p===round.seeker;
const powering=(state,time)=>state.powerAt<=time&&state.powerUntil>time;
const eye=at=>at[1]+(at[6]??((at[5]>>1)===groundLie?.34:isRestPose(at[5]>>1)?.84:(at[5]>>1)===crouchPose?.99:1.52));
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
const scaleOf=p=>hunterScale(p.hunt.players.get(p)?.size,p.at[0],p.at[2]);
const shortReach=p=>scaleOf(p)===hunterSizes.small?1.25:1.65;
function eyesAt(p){
  const at=p.at,shape=p.hunt?.players.get(p)?.creature;
  if(!seekerOf(p.hunt,p)||!at||!Object.hasOwn(monsters,shape))return at;
  // Use the animal’s head height, never its camera or its moving limbs.
  return [...at.slice(0,6),monsters[shape].eye*scaleOf(p)];
}
// NPCs only exist inside their owner's unranked round. Re-plan around walls
// at most once a second. A bounded local search keeps work per hunt finite.
const clearRun=(a,b)=>[.35,1.06].every(y=>!blockedPath([a[0],y,a[2]],[b[0],y,b[2]],-.21));
function botStep(start,goal){
  if(clearRun(start,goal))return goal;
  const cells=[{at:start,x:0,z:0}],seen=new Set([0]);
  let best=distance(start,goal),step=null;
  for(let i=0;i<cells.length&&i<340;i++){
    const node=cells[i];
    for(const [u,v] of [[1,0],[0,1],[-1,0],[0,-1],[1,-1],[-1,1],[1,1],[-1,-1]]){
      const x=node.x+u,z=node.z+v,key=x*1024+z;
      if(seen.has(key))continue;
      const at=[start[0]+x,0,start[2]+z];
      if(!inHideArena(at[0],at[2])||!clearRun(node.at,at))continue;
      seen.add(key);
      const first=node.first??at,d=distance(at,goal);
      if(d<best){best=d;step=first;}
      if(d<1)return first;
      cells.push({at,x,z,first});
    }
  }
  return step;
}
// Explore connected ground, never teleport to a point behind a solid wall.
// A short occlusion ray favours a recess close to the bot over a distant
// building that happens to hide an otherwise exposed road.
function escapeRoute(start,viewer,bearing,panic){
  const away=panic?Math.atan2(start[2]-viewer[2],start[0]-viewer[0]):bearing;
  const queue=[{at:start,x:0,z:0,depth:0}],seen=new Set([0]);
  const originDistance=distance(start,viewer),forwardX=Math.cos(away),forwardZ=Math.sin(away);
  const preference=Math.floor(bearing*100000);
  let best=null,score=-Infinity;
  for(let i=0;i<queue.length&&i<400;i++){
    const node=queue[i];
    for(const [dx,dz] of [[1,0],[0,1],[-1,0],[0,-1],[1,-1],[-1,1],[1,1],[-1,-1]]){
      const x=node.x+dx,z=node.z+dz,k=x*1024+z;
      if(seen.has(k))continue;
      const X=start[0]+x*1.3,Z=start[2]+z*1.3;
      const at=[X,groundAt(X,Z),Z,0,0,crouchPose<<1];
      if(!inHideArena(X,Z)||!clearRun(node.at,at))continue;
      seen.add(k);
      const next={at,x,z,parent:node,depth:node.depth+1};
      queue.push(next);
      const dist=distance(viewer,at);
      if(next.depth<3||dist<Math.max(.01,Math.min(5,originDistance)))continue;
      const near=[X+(viewer[0]-X)*3/dist,eye(at),Z+(viewer[2]-Z)*3/dist];
      const snug=blockedPath([X,eye(at),Z],near);
      const hidden=snug&&!canSeeHuntPlayer(viewer,at,600);
      // Vary the choice among safe pockets per round. Keep pursuit routes
      // biased away from the hunter, even if a nearer hiding spot exists.
      const variation=hidden&&!panic?((Math.imul(k^preference,0x9e3779b1)>>>24)/32):0;
      const value=(hidden?50:0)+variation+x*forwardX+z*forwardZ-next.depth*.36;
      if(value>score){best=next;score=value;}
    }
  }
  const route=[];
  while(best?.parent){route.push(best.at);best=best.parent;}
  return route;
}
function hideStep(p,state,viewer,time){
  const a=p.at,d=distance(a,viewer);
  // A distant stationary hider only needs a periodic exposure check.
  if(state.route?.length===0&&!state.step&&d>25&&time<state.checkAt)return false;
  state.checkAt=time+400;
  const seen=canSeeHuntPlayer(viewer,[...a.slice(0,5),crouchPose<<1],600);
  if((seen&&d<22)||d<4)state.panicUntil=time+3200;
  const panic=time<state.panicUntil;
  const route=state.route;
  if(route?.length&&distance(a,route.at(-1))<.12)route.pop();
  if(!route?.length&&!seen&&d>4&&route){
    state.step=null;
    return false;
  }
  if(!route||time>=state.nextScan&&(!route.length||panic&&seen)){
    state.route=escapeRoute(a,viewer,p.bearing,panic);
    state.nextScan=time+1400;
  }
  // Smooth stair-step grid paths only where a direct walk is clear.
  while(state.route.length>1&&clearRun(a,state.route.at(-2)))state.route.pop();
  state.step=state.route.at(-1);
  return panic;
}
function practiceTick(round,time){
  const owner=round.host;
  const dt=Math.min(.16,Math.max(0,(time-round.lastStep)/1000));
  round.lastStep=time;
  for(const [p,state] of round.players){
    if(!p.bot||state.tagged)continue;
    const hunting=seekerOf(round,p);
    if(hunting&&round.phase==='hiding')continue;
    const a=p.at;
    const visible=canSeeHuntPlayer(eyesAt(p),owner.at,17);
    const flee=!hunting&&hideStep(p,state,eyesAt(owner),time);
    if(hunting){
      if(visible||!state.goal||time>state.nextScan){
        state.goal=owner.at.slice();state.nextScan=time+3700;if(visible&&clearRun(a,state.goal))state.step=state.goal;
      }
    }else if(!state.step){
      if(a[4]||a[5]!==crouchPose<<1)round.room.dirty=true;
      a[4]=0;a[5]=crouchPose<<1;continue;
    }
    if(hunting&&(!state.step||time>=state.rethink||distance(a,state.step)<.12&&distance(a,state.goal)>.12&&state.moving)){
      state.step=botStep(a,state.goal)??a.slice();state.rethink=time+1000;
    }
    const b=state.step,d=distance(a,b),speed=hunting?(powering(state,time)?monsters[state.creature].speed:visible?4.45:3.1):flee?4.85:3.65;
    if(d<.12){
      state.moving=false;
      a[4]=0;a[5]=hunting?0:crouchPose<<1;
      if(state.rethink<=time)state.rethink=time+1000;
      continue;
    }
    state.moving=true;
    const fraction=Math.min(1,dt*speed/d);
    a[3]=Math.atan2(a[0]-b[0],a[2]-b[2]);a[4]=speed;a[5]=0;
    a[0]+=(b[0]-a[0])*fraction;a[2]+=(b[2]-a[2])*fraction;
    a[1]=groundAt(a[0],a[2]);round.room.dirty=true;
  }
}
const lobbyLife=8*60_000;
const isPlaying=round=>round?.phase==='hiding'||round?.phase==='seeking';
const activeHiders=round=>[...round.players].filter(([p,s])=>!seekerOf(round,p)&&!s.tagged);
export const huntActive=player=>isPlaying(player?.hunt);

export function canSeeHuntPlayer(viewer,subject,reach=42) {
  if(!viewer||!subject||distance(viewer,subject)>reach||Math.abs(viewer[1]-subject[1])>1.14)return false;
  const origin=[viewer[0],eye(viewer),viewer[2]], height=eye(subject);
  return [height,height-.38].some(y=>!blockedPath(origin,[subject[0],Math.max(subject[1]+.14,y),subject[2]]));
}

export function huntScope(player) {
  const round=player?.hunt;
  if(!isPlaying(round))return null;
  if(seekerOf(round,player))return 'seeker';
  return round.players.get(player)?.tagged?'watching':'hider';
}

export function huntVoicePair(a,b) {
  const left=huntScope(a),right=huntScope(b);
  return !left&&!right||left!==null&&left!=='watching'&&left===right&&a.hunt===b.hunt;
}

export function huntCanSend(viewer,other) {
  if(viewer===other)return true;
  const own=huntScope(viewer), theirs=huntScope(other);
  if(!own&&!theirs)return true;
  if(!own||!theirs||viewer.hunt!==other.hunt||theirs==='watching')return false;
  const round=viewer.hunt;
  if(round.phase==='hiding'&&(own==='seeker'||theirs==='seeker'))return false;
  if(own==='watching')return other===round.seeker;
  if(round.players.get(other)?.run&&distance(viewer.at,other.at)<23){
    const a=eyesAt(viewer),b=other.at;
    return !blockedPath([a[0],eye(a),a[2]],[b[0],b[1]+.4,b[2]]);
  }
  return canSeeHuntPlayer(eyesAt(viewer),eyesAt(other));
}

export function createHideSeek({send,verdict,countGame,record,requestBoard,onIsolation,now=Date.now,random=Math.random}){
  const push=(p,m)=>{if(!p.bot)send(p.socket,m);};
  const note=(p,reason)=>push(p,{t:'seek-note',reason});
  const keys=room=>[...room.players.values()].filter(p=>p.name).map(rankingKey);
  const blocked=p=>p.inTaxi||p.dispatchCrew||p.terraceTable||p.parkEvent||p.mazeRun||p.mazeLobby;
  const atGate=p=>p.at&&!blocked(p)&&nearHideGate(p.at[0],p.at[2],p.at[1]);
  const idleRound=room=>[...(room.hunts??[])].find(r=>!r.practice&&!isPlaying(r)&&r.players.size<seekCapacity);
  const roster=room=>{
    const round=idleRound(room)??room.hunt;
    const info=round?{phase:round.phase,seats:round.players.size}:null;
    for(const p of room.players.values())push(p,{t:'seek-lobby',info});
  };
  function publish(round){
    const remaining=activeHiders(round).length;
    for(const p of round.players.keys()){
      const live=isPlaying(round),role=live?huntScope(p):seekerOf(round,p)?'seeker':'hider';
      const hunters=Array.from(round.seekers??[],hunter=>{
        const {creature,size,powerAt,powerUntil}=round.players.get(hunter)??{};
        return {id:hunter.id,creature,size,powerAt,powerUntil};
      });
      push(p,{t:'seek-state',practice:!!round.practice,phase:round.phase,role,remaining,time:now(),until:round.until,host:round.host===p,
        round:round.number, hunter:round.seeker?.id,hunters,self:p.id, total:round.players.size, result:round.result,
        names:live?undefined:[...round.players.keys()].map(player=>player.name)});
    }
  }
  function place(p,point){
    const [x,z]=point;
    p.at=[x,0,z,0,0,1];
    const state=p.hunt.players.get(p);
    state.fallSince=null;state.updated=now();state.credit=1.1;state.placing=true;
    p.room.dirty=true;
    push(p,{t:'seek-place',x,z,spawn:true});
  }
  function resetRound(round,time){
    const ordered=[...round.players.keys()];
    const last=ordered.indexOf(round.seeker);
    round.seeker=round.practice?ordered[round.practice==='hider'?1:0]:ordered[(last+1)%ordered.length];
    round.seekers=new Set([round.seeker]);
    if(ordered.length>=5)round.seekers.add(ordered[(last+2)%ordered.length]);
    countGame?.('hunt','started');
    round.phase='hiding';round.lastStep=time;round.until=time+(round.practice?(round.practice==='seeker'?4100:18000):hideTime);round.number++;
    round.started=null;round.hintAt=round.signalAt=0;round.result=null;round.nearTag=false;
    // Explicit favourites take precedence. Fill free animal slots without duplicates.
    const animals=Object.keys(monsters);
    for(let i=animals.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [animals[i],animals[j]]=[animals[j],animals[i]];
    }
    const reserved=new Set([...round.seekers].map(p=>round.players.get(p).choice));
    const available=animals.filter(kind=>!reserved.has(kind));
    for(const p of ordered){
      const choice=round.players.get(p).choice;
      const creature=choice&&choice!=='animal'?choice:seekerOf(round,p)?available.shift():undefined;
      round.players.set(p,{creature,choice,size:'big',tagged:false,lastNoise:0,lastShutter:0,corrected:0});
    }
    publish(round);
    let hider=0;
    // Practice seekers also have to search. Stagger the three NPCs across
    // walkable avenues rather than materialising them under the hunter.
    const practiceStarts=[[94,144],[128.5,235],[30,206]];
    for(const p of ordered)place(p,round.practice?(p.bot&&round.practice==='seeker'?practiceStarts[hider++]:seekerStart):p===round.seeker?seekerStart:seekerOf(round,p)?[seekerStart[0]-7,seekerStart[1]]:hiderStarts[hider++]);
    onIsolation?.(round.room);
    roster(round.room);
  }
  function closeRound(round,winner,time,save=true,reason){
    if(!isPlaying(round))return;
    const seeker=round.seeker;
    const hunted=round.players.size-round.seekers.size;
    const tagged=[...round.players.values()].filter(s=>s.tagged).length;
    const rounds={winner,tagged,hunted,reason};
    round.result=rounds;
    if(winner)countGame?.('hunt','finished');
    round.phase='finished';round.until=time+lobbyLife;
    if(winner)verdict?.('hide_and_seek',[...round.players.keys()],p=>
      (seekerOf(round,p)?'seeker':'hiders')===winner?'win':'loss');
    if(!round.practice&&save&&round.started!==null){
      const row=(p,points,ms)=>({members:[rankingKey(p)],names:[p.name],points,ms});
      const ms=Math.max(0,Math.min(seekTime,time-round.started));
      record([...round.seekers],hideGame,'seeker',[...round.seekers].map(p=>row(p,Math.round(tagged*100/Math.max(1,hunted)),ms)),keys(round.room));
      const hiders=[...round.players].filter(([p])=>!seekerOf(round,p));
      record(hiders.map(([p])=>p),hideGame,'hider',hiders.map(([p,state])=>{
        const survived=state.tagged?state.taggedAt-round.started:seekTime;
        return row(p,state.tagged?Math.round(survived*70/seekTime):100,seekTime-Math.max(0,survived));
      }),keys(round.room));
    }
    publish(round);
    for(const p of round.players.keys())place(p, [92+(p.id%3-1)*.7,218.25+(p.id%2)*.82]);
    round.room.dirty=true;onIsolation?.(round.room);roster(round.room);
  }
  function reachOf(seeker,state,time){
    if(scaleOf(seeker)<1)return shortReach(seeker);
    return powering(state,time)?monsters[state.creature].reach:2.18;
  }
  function canCapture(seeker,target,reach){
    const contact=[...seeker.at.slice(0,6),1.12];
    return canSeeHuntPlayer(eyesAt(seeker),target.at,reach)&&canSeeHuntPlayer(contact,target.at,reach);
  }
  function nearest(round,seeker,time=now()){
    const state=round.players.get(seeker);
    if(!seeker?.at||state.run||state.cast||time<state.recover)return null;
    const reach=scaleOf(seeker)<1?shortReach(seeker):
      state.powerAt>time?2.18:captures[state.creature].reach;
    return activeHiders(round).map(([p])=>p).filter(p=>p.at&&canCapture(seeker,p,reach))
      .sort((a,b)=>distance(seeker.at,a.at)-distance(seeker.at,b.at))[0]??null;
  }
  function caught(round,seeker,target,time){
    const status=round.players.get(target);
    // Only the two participants receive the presentation cue. No coordinates.
    for(const p of [seeker,target])push(p,{t:'seek-captured',kind:round.players.get(seeker).creature,
      incoming:p===target,target:target.id,scale:scaleOf(seeker)});
    status.tagged=true;status.taggedAt=time;
    setTag(round,seeker,false);
    if(!activeHiders(round).length)closeRound(round,'seeker',time,!round.practice);
    else{
      publish(round);
      place(target,spectatorStart);onIsolation?.(round.room);
    }
  }
  function cast(round,seeker,target,time){
    const state=round.players.get(seeker),spec=captures[state.creature];
    const contact=distance(seeker.at,target.at)<=reachOf(seeker,state,time);
    if(contact&&!seeker.bot){
      push(seeker,{t:'seek-cast',kind:state.creature,duration:225,incoming:false,
        from:seeker.at.slice(0,3),to:target.at.slice(0,3)});
      return caught(round,seeker,target,time);
    }
    const duration=spec.windup+(seeker.bot?420:0);
    state.cast={target,end:time+duration,origin:seeker.at.slice(0,3),spot:target.at.slice(0,3)};
    state.recover=time+duration+spec.recover;setTag(round,seeker,false);
    // Only the two participants receive this already-visible contact.
    for(const p of [seeker,target])push(p,{t:'seek-cast',kind:state.creature,duration,incoming:p===target,
      from:state.cast.origin,to:state.cast.spot});
  }
  function resolveCast(round,seeker,time){
    const state=round.players.get(seeker),shot=state.cast;
    if(!shot||time<shot.end)return;
    state.cast=null;
    const {target,spot,origin}=shot;
    const status=round.players.get(target);
    // Measure a dodge against the moving hunter. A straight 6.1 m/s
    // chase covers 3.9 m during a spider cast, even without a boost.
    const following=target.at && !seeker.bot &&
      distance(seeker.at,target.at)<=distance(origin,spot)+.2 &&
      (target.at[0]-spot[0])*(seeker.at[0]-origin[0])+
      (target.at[2]-spot[2])*(seeker.at[2]-origin[2])>0;
    const dodge=following?Math.hypot((target.at[0]-spot[0])-(seeker.at[0]-origin[0]),
      (target.at[2]-spot[2])-(seeker.at[2]-origin[2])):Infinity;
    if(!status||status.tagged||!target.at||state.run||
      (distance(spot,target.at)>1.78&&dodge>1.78)||Math.abs(spot[1]-target.at[1])>1.1||
      !canCapture(seeker,target,scaleOf(seeker)<1?shortReach(seeker):captures[state.creature].reach+.35)||
      !canSeeHuntPlayer(origin,target.at,captures[state.creature].reach+.35+(following?Math.min(3.4,distance(origin,seeker.at)):0))){
      push(seeker,{t:'seek-evaded'});return;
    }
    caught(round,seeker,target,time);
  }
  function signal(round,viewer,others,isHider,time,wide){
    if(viewer.bot||!viewer.at)return;
    const target=others.filter(p=>p.at&&!round.players.get(p).run)
      .sort((a,b)=>distance(a.at,viewer.at)-distance(b.at,viewer.at))[0];
    if(!target)return;
    const d=distance(viewer.at,target.at),radius=isHider?huntRadius.hider:huntRadius.seeker;
    // Never relay exact coordinates, distances or identities from this scan.
    if(d>radius){
      if(!isHider&&wide){
        const [x,,z]=target.at;
        const zone=z>276&&x>195?'East Beach':z>276&&x>137?'East Field':z>194?x<20?'Motor Park':'Sunset district':
          z>91?x<0?'Lakeside':'Park':z>66?'Garden district':x>37?'East Junction':x>14?'Market Lane':z>21?'Mall district':'Junction Road';
        // Coarse district only. Give direction once the hunter enters range.
        push(viewer,{t:'seek-trail',zone});
      }
      return;
    }
    const bearing=Math.round(Math.atan2(target.at[0]-viewer.at[0],viewer.at[2]-target.at[2])*4/Math.PI);
    const close=canSeeHuntPlayer(eyesAt(viewer),target.at,9);
    const band=d<6?4:d<11?3:d<18?2:d<30?1:0;
    const vertical=target.at[1]-viewer.at[1];
    push(viewer,{t:'seek-trail',bearing,band,near:d<25,close,vertical:Math.abs(vertical)>2?Math.sign(vertical):0});
  }
  function setTag(round,seeker,enabled){
    const state=round.players.get(seeker);
    if(state.nearTag===enabled)return;
    state.nearTag=enabled;
    push(seeker,{t:'seek-tag-ready',enabled});
  }
  function leave(p){
    const round=p.hunt;
    if(!round)return;
    if(isPlaying(round)){
      // A departure changes the ranked field. Return the full roster to an unranked result.
      closeRound(round,null,now(),false,'A player left. This round was cancelled.');
    }
    if(round.practice)round.players.clear();
    round.players.delete(p);p.hunt=null;p.room.dirty=true;
    if(round.host===p)round.host=round.players.keys().next().value;
    round.seekers?.delete(p);
    if(!round.players.size){
      round.room.hunts.delete(round);
      round.room.hunt=idleRound(round.room)??[...round.room.hunts].at(-1)??null;
    }
    else {
      // Preserve the rotation when the last seeker leaves the lobby.
      if(round.seeker===p)round.seeker=null;
      publish(round);
    }
    push(p,{t:'seek-state',phase:'idle'});
    roster(round.room);
  }
  function armPower(round,p,time){
    const state=round.players.get(p),spec=monsters[state.creature];
    if(state.run||time<(state.cooldown??0))return;
    state.powerAt=time+spec.delay;state.powerUntil=state.powerAt+spec.duration;state.cooldown=time+spec.cooldown;
    publish(round);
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
    if(m.t==='seek-practice'&&!round&&atGate(p)&&hideRoles.includes(m.role)){
      const practice={room,phase:'lobby',players:new Map(),host:p,number:0,practice:m.role};
      const choice=Object.hasOwn(monsters,m.kind)?m.kind:'animal';
      practice.players.set(p,{choice});p.hunt=practice;
      for(let i=0;i<(m.role==='hider'?1:3);i++){
        const bot={room,bot:true,hunt:practice,name:['Ama','Kojo','Esi'][i]+' · NPC',look:i+1,
          id:0xfffffff0+i,bearing:Math.PI*(1.02+i*.46+random()*.23)};
        practice.players.set(bot,{choice:m.role==='hider'?choice:'animal'});
      }
      (room.hunts??=new Set()).add(practice);resetRound(practice,time);
      return;
    }
    if(m.t==='seek-join'){
      if(round)return;
      if(!atGate(p))return note(p,'Meet at the City Hunter arch by Sunset Arena or the Market Lane sign.');
      const lobby=idleRound(room)??{room,phase:'lobby',players:new Map(),host:p,until:time+lobbyLife,number:0};
      if(isPlaying(lobby)||lobby.players.size>=seekCapacity)return note(p,'This round is already underway or full.');
      if([...lobby.players.keys()].some(other=>rankingKey(p)===rankingKey(other)))return note(p,'Use a separate player profile for each player.');
      (room.hunts??=new Set()).add(lobby);room.hunt=lobby;p.hunt=lobby;lobby.players.set(p,{});publish(lobby);roster(room);
      return;
    }
    if(!round)return;
    if(m.t==='seek-creature'&&!isPlaying(round)&&typeof m.kind==='string'&&(m.kind==='animal'||Object.hasOwn(monsters,m.kind))){
      round.players.get(p).choice=m.kind;return;
    }
    if(round.phase==='seeking'&&seekerOf(round,p)&&time<round.until){
      const state=round.players.get(p);
      if(m.t==='seek-size'){
        if(state.run||state.cast||time<state.resizeAt||typeof m.size!=='string'||
            !Object.hasOwn(hunterSizes,m.size)||state.size===m.size)return;
        state.size=m.size;state.resizeAt=time+500;
        setTag(round,p,false);
        publish(round);
        return;
      }
      if(m.t==='seek-climb'){
        if(state.run||state.cast||time<state.nextRun||time<state.powerUntil)return;
        const run=wallRun(...p.at.slice(0,3),time);
        if(!run)return;
        const {x,y,z}=wallFrame(run,run.start+500);
        if(blockedPath([p.at[0],.6,p.at[2]],[x,y+.6,z],-.22))return;
        state.run=run;state.nextRun=run.end+4500;
        setTag(round,p,false);
        // Send the path only to the climber. Other players only get the usual
        // line-of-sight snapshots, never the destination behind cover.
        push(p,{t:'seek-climb',run,time});return;
      }
      if(m.t==='seek-rally'){
        if(round.seekers.size<2||time<state.nextCall)return;
        state.nextCall=time+12000;
        for(const ally of round.seekers){
          const dx=p.at[0]-ally.at[0],dz=p.at[2]-ally.at[2];
          push(ally,{t:'seek-rally',sent:ally===p,bearing:Math.round(Math.atan2(dx,-dz)*4/Math.PI)});
        }
        return;
      }
    }
    if(m.t==='seek-power'&&round.phase==='seeking'&&seekerOf(round,p)&&time<round.until){
      armPower(round,p,time);return;
    }
    if(m.t==='seek-start'&&round.host===p&&!isPlaying(round)){
      if(round.players.size<2)return note(p,'Wait for at least one friend at the sign.');
      if([...round.players.keys()].find(other=>!other.bot&&!atGate(other)))return note(p,'Everyone needs to stand by the sign.');
      resetRound(round,time);
      return;
    }
    if(m.t!=='seek-tag'||round.phase!=='seeking'||!seekerOf(round,p)||time>=round.until||time-(p.seekTagAt??-Infinity)<220)return;
    p.seekTagAt=time;
    const target=nearest(round,p);
    if(!target){
      setTag(round,p,false);
      const hunter=round.players.get(p);
      push(p,{t:'seek-miss',reason:hunter.run?'Land before capturing':hunter.cast||time<hunter.recover?'Recovering · try again shortly':'Move closer with a clear view'});
      return;
    }
    cast(round,p,target,time);
  }
  function noise(p,state,time,speed,old,next){
    const range=speed>3.5?12:speed>1.35?7:3;
    const shutter=speed>1.7&&time-state.lastShutter>4200&&huntShutters.some(([x,z])=>Math.hypot(x-next[0],z-next[2])<1.15);
    if(!shutter&&(speed<.5||distance(old,next)<.025||time-state.lastNoise<(speed>3.5?290:465)))return;
    state.lastNoise=time;
    if(shutter)state.lastShutter=time;
    for(const viewer of p.hunt.players.keys()){
      if(viewer===p||huntScope(viewer)==='watching'||!viewer.at||distance(viewer.at,next)>(shutter?15:range))continue;
      const behind=!canSeeHuntPlayer(eyesAt(viewer),next,20);
      // Sound gives a direction. Exact hidden coordinates and identities stay out of the cue.
      const angle=Math.round(Math.atan2(next[2]-viewer.at[2],next[0]-viewer.at[0])*4/Math.PI)*Math.PI/4;
      const radius=distance(viewer.at,next)<3?2:range*.69;
      push(viewer,{t:'seek-sound',type:shutter?'shutter':speed>3.5?'run':'step',
        x:viewer.at[0]+Math.cos(angle)*radius,z:viewer.at[2]+Math.sin(angle)*radius,quiet:behind||speed<1.35});
    }
  }
  function position(p,position,time){
    const round=p.hunt, state=round.players.get(p), old=p.at;
    if(state.run)return null;
    const [x,y,z,yaw,speed,pose=0]=position;
    if(![x,y,z,yaw,speed].every(Number.isFinite)||!old||speed<0||speed>5.1||
      ![0,3,crouchPose,13,14].includes(pose)||state.tagged||seekerOf(round,p)&&round.phase==='hiding')return null;
    if(state.placing){
      if(distance(old,position)>.95){
        if(time-state.corrected>=420){
          state.corrected=time;
          push(p,{t:'seek-place',x:old[0],y:old[1],z:old[2],spawn:true});
        }
        return null;
      }
      state.placing=false;
    }
    const crouched=pose===crouchPose;
    const rest=isRestPose(pose);
    const pace=rest?0:crouched?1.95:seekerOf(round,p)?(powering(state,time)?monsters[state.creature].speed+.55:6.55):5.45;
    const allowed=Math.min(rest?.015:pace>7?3:1.7,state.credit+Math.max(0,time-state.updated)/1000*pace);
    const travel=distance(old,position);
    const minHeight=Math.min(old[1]+((old[5]>>1)===crouchPose?1.01:1.44),y+(crouched?1.01:1.44));
    const move=[x,y,z,yaw,Math.min(speed,crouched?1.65:5.1),(rest?pose:crouched?crouchPose:0)<<1];
    const crosses=travel>0&&travel<=allowed+.01&&[Math.max(old[1],y)+.32,minHeight].some(height=>
      blockedPath([old[0],height,old[2]],[x,height,z],.012));
    const floor=supported(x,y,z),drop=old[1]-y;
    // Rapier falls at up to 6.2 m/s. A ledge descent can span many packets
    // without touching a floor. It must keep descending and cannot pass a slab.
    const descending=drop>0&&old[1]>.03&&y>=-.12&&
      drop<=.085+6.3*Math.min(.55,Math.max(.016,(time-state.updated)/1000))&&
      (state.fallSince!=null||supported(old[0],old[1],old[2]))&&
      (floor||time-(state.fallSince??time)<2400)&&
      !blockedPath([x,old[1]+.015,z],[x,y+.015,z],.012);
    const grounded=floor&&Math.abs(drop)<=Math.min(1,.22+travel*.8)&&
      (state.fallSince==null||drop>=0);
    if(!inHideArena(x,z)||!(grounded||descending)||travel>allowed+.001||crosses){
      if(time-state.corrected>420){
        state.corrected=time;
        push(p,{t:'seek-place',x:old[0],y:old[1],z:old[2]});
      }
      return null;
    }
    state.fallSince=floor?null:state.fallSince??time;
    state.updated=time;state.credit=Math.max(0,allowed-travel);
    if(round.phase==='seeking')noise(p,state,time,Math.min(6,travel/Math.max(.04,(time-(state.lastStep??time-100))/1000)),old,move);
    state.lastStep=time;
    return move;
  }
  function tick(room,time){
    for(const round of room.hunts??[])tickRound(round,time);
  }
  function tickRound(round,time){
    const room=round.room;
    if(round.practice&&isPlaying(round))practiceTick(round,time);
    if(round.phase==='hiding'&&time>=round.until){
      round.phase='seeking';round.started=time;round.until=time+seekTime;
      // The blindfold suppressed motion packets until the start bell.
      for(const hunter of round.seekers)round.players.get(hunter).placing=false;
      publish(round);room.dirty=true;roster(room);
    }
    if(round.phase==='seeking'){
      if(time>=round.until){closeRound(round,'hiders',time);return;}
      for(const seeker of round.seekers){
        const state=round.players.get(seeker);
        if(state.run){
          const {x,y,z,yaw}=wallFrame(state.run,time);
          const ended=time>=state.run.end;
          seeker.at=[x,y,z,-yaw,ended?0:5,0];room.dirty=true;
          if(!ended)continue;
          state.run=null;state.updated=time;state.credit=.6;
          push(seeker,{t:'seek-place',x,y,z,landed:true});
        }
        resolveCast(round,seeker,time);
        if(round.phase!=='seeking')return;
        const target=nearest(round,seeker,time);
        if(seeker.bot&&target){cast(round,seeker,target,time);continue;}
        if(seeker.bot&&time-round.started>1800&&canSeeHuntPlayer(eyesAt(seeker),round.host.at,13)){
          armPower(round,seeker,time);
        }
        setTag(round,seeker,Boolean(target));
      }
      if(time>=round.signalAt){
        round.signalAt=time+300;
        const wide=time>=round.hintAt;
        if(wide)round.hintAt=time+12000;
        const hiders=activeHiders(round).map(([p])=>p);
        for(const p of round.seekers)signal(round,p,hiders,false,time,wide);
        for(const p of hiders)signal(round,p,[...round.seekers],true,time,false);
      }
    }
    if(!isPlaying(round)&&time>=round.until){
      for(const p of round.players.keys()){
        p.hunt=null;push(p,{t:'seek-state',phase:'idle',reason:'This lobby expired.'});
      }
      room.hunts.delete(round);room.hunt=idleRound(room)??[...room.hunts].at(-1)??null;roster(room);
    }
  }
  return {receive,tick,leave,position};
}
