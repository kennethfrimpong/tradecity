import {
  atMazeFinish, atMazeStart, inMazeCourse, mazeCheckpointCount, mazeCourse, mazeMarkerAt, mazeWalls, mazeWaymarks,
} from '../src/accra-park-layout.js';
import { MAX_GAIT_SPEED } from './protocol.mjs';

const MAX_TIME=8*60_000;
const MIN_TEAM=2, MAX_TEAM=4;
const MAX_METRES_PER_MS=(MAX_GAIT_SPEED+.45)/1000;
const ALL=(1<<mazeCheckpointCount)-1;
const onGround=pose=>pose&&Math.abs(pose[1])<.55;
const atStart=p=>onGround(p.at)&&atMazeStart(p.at[0],p.at[2]);
const count=mask=>mask.toString(2).replaceAll('0','').length;

// Interior wall checks use a small tolerance for quantized network positions.
function crossesHedge(a,b) {
  const steps=Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/.19);
  for(let i=1;i<=steps;i++){
    const x=a[0]+(b[0]-a[0])*i/steps, z=a[2]+(b[2]-a[2])*i/steps;
    if(mazeWalls.some(w=>Math.abs(x-w.x)<w.w/2-.045 && Math.abs(z-w.z)<w.d/2-.045))return true;
  }
  return false;
}

export function createParkMaze({send,countGame, requestBoard, record, now=Date.now}) {
  const notify=(player,message)=>send(player.socket,{t:'maze-state',...message});
  const current=(player)=>player.mazeRun ?? player.mazeLobby;
  function lobbyState(lobby){
    for(const player of lobby.players){
      notify(player,{phase:'lobby',mode:'team',host:player===lobby.host,players:[...lobby.players].map(p=>p.name)});
    }
  }
  function leaveLobby(player) {
    const lobby=player.mazeLobby;
    if(!lobby)return;
    lobby.players.delete(player);player.mazeLobby=null;
    if(!lobby.players.size){lobby.room.mazeLobby=null;return;}
    if(lobby.host===player)lobby.host=lobby.players.values().next().value;
    lobbyState(lobby);
  }
  function state(run,phase='running') {
    const ms=phase==='finished'?run.ended-run.started:Math.max(0,now()-run.started);
    for(const player of run.players.keys()){
      notify(player,{phase,mode:run.mode,ms,marks:run.marks,mask:run.mask,collected:count(run.mask),finishers:run.finishers.size,size:run.players.size});
    }
  }
  function start(players,mode) {
    const started=now();
    const run={started,mode,marks:mazeWaymarks(started),mask:0,finishers:new Set(),players:new Map()};
    for(const p of players){
      leaveLobby(p);
      run.players.set(p,{last:p.at,time:started,credit:1.05});
      p.mazeRun=run;
    }
    countGame?.('maze','started');
    state(run);return run;
  }
  function cancel(run,reason) {
    for(const p of run.players.keys()){
      p.mazeRun=null;notify(p,{phase:'stopped',reason});
    }
  }
  function finish(run) {
    countGame?.('maze','finished');
    run.ended=now();
    for(const p of run.players.keys())p.mazeRun=null;
    state(run,'finished');
    const players=[...run.players.keys()];
    record({course:mazeCourse,mode:run.mode,ms:run.ended-run.started,names:players.map(p=>p.name)},players);
  }
  function error(player,reason) {send(player.socket,{t:'maze-note',reason});}
  function receive(player,message) {
    const {t}=message;
    if(t==='maze-board'){
      if(now()-(player.mazeAskedAt??-Infinity)>=750){player.mazeAskedAt=now();requestBoard(player);}
      return;
    }
    if(t==='maze-leave'){
      leaveLobby(player);
      if(player.mazeRun)cancel(player.mazeRun, player.mazeRun.mode==='team'?'A teammate left the run.':'Run ended.');
      else notify(player,{phase:'idle'});
      return;
    }
    if(t==='maze-status'){
      const match=player.room.mazeLobby;
      send(player.socket,{t:'maze-lobby',available:Boolean(match && match.players.size<MAX_TEAM)});
      return;
    }
    if(!atStart(player)||player.inTaxi){error(player,'Stand by the maze entrance to play.');return;}
    if(t==='maze-solo'&&!current(player)){start([player],'solo');return;}
    if(t==='maze-team'&&!current(player)){
      const room=player.room;
      const lobby=room.mazeLobby ??= {room, host:player, players:new Set()};
      if(lobby.players.size>=MAX_TEAM){error(player,'This team is full.');return;}
      lobby.players.add(player);player.mazeLobby=lobby;lobbyState(lobby);return;
    }
    if(t==='maze-go'&&player.mazeLobby?.host===player){
      const lobby=player.mazeLobby;
      if(lobby.players.size<MIN_TEAM){error(player,'At least two players must join the team.');return;}
      if(![...lobby.players].every(p=>atStart(p)&&!p.inTaxi)){error(player,'Everyone needs to be at the entrance.');return;}
      start([...lobby.players],'team');
    }
  }
  function track(player,pose) {
    const run=player.mazeRun;
    if(!run)return;
    const time=now(), progress=run.players.get(player), [x,y,z]=pose;
    const elapsed=time-progress.time;
    const jump=Math.hypot(x-progress.last[0],z-progress.last[2]);
    const allowance=Math.min(progress.credit+elapsed*MAX_METRES_PER_MS,5.8);
    if(!inMazeCourse(x,z)||Math.abs(y)>.78||jump>allowance+.02||crossesHedge(progress.last,pose)){
      cancel(run,'A runner left the course. Start again at the entrance.');return;
    }
    progress.last=pose;progress.time=time;progress.credit=Math.max(0,allowance-jump);
    if(!onGround(pose))return;
    const index=mazeMarkerAt(x,z,run.marks);
    if(index>=0 && !(run.mask & (1<<index))){
      run.mask |= 1<<index;state(run);
    }
    if(run.mask===ALL&&atMazeFinish(x,z)&&!run.finishers.has(player)){
      run.finishers.add(player);
      if(run.finishers.size===run.players.size)finish(run);
      else state(run);
    }
  }
  return {receive,track,
    expire(player,time){
      if(player.mazeRun&&time-player.mazeRun.started>MAX_TIME)cancel(player.mazeRun,'Time is up. Try another run.');
    },
    leave(player){
      leaveLobby(player);
      if(player.mazeRun)cancel(player.mazeRun,player.mazeRun.mode==='team'?'A teammate disconnected.':'Your connection ended.');
    },
  };
}
