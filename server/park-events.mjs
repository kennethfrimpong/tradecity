import { cartFromSeat,initialGolfCarts,inCourseWing,golfHeight, golfWorldPoint, lakesideHoles, onLakeside } from '../src/lakeside-golf-rules.js';
import { npcRankingMode } from '../src/npc-difficulty.js';
import { randomInt } from 'node:crypto';
import { atEvent, eventCapacity, eventIds, isGolf, isParkTableEvent, onPuttingCourse, parkEventTable, piloloScope, piloloScopes, shotPace, supportsSolo } from '../src/recreation-layout.js';
import { insidePark, mazeWalls, pondBands } from '../src/accra-park-layout.js';
import { eventSnapshot, finishHunt, npcAction, parkOpponent, playEvent, startEvent, takeStick } from '../src/park-event-rules.js';

const lobbyLife=5*60_000, roundLife=35*60_000;
const huntObstacles=[...mazeWalls,...pondBands.map(band=>({...band,w:Math.max(0,band.w-.8),d:band.d+.04}))
  .filter(band=>Math.abs(band.z-163.4)>1.16)];
const boardModes=['solo','npc','multiplayer'];

function clearSegment(a,b){
  const distance=Math.hypot(b[0]-a[0],b[2]-a[2]),steps=Math.ceil(distance/.35);
  for(let i=1;i<=steps;i++){
    const x=a[0]+(b[0]-a[0])*i/steps,z=a[2]+(b[2]-a[2])*i/steps;
    if(huntObstacles.some(o=>Math.abs(x-o.x)<o.w/2-.075&&Math.abs(z-o.z)<o.d/2-.065))return false;
  }
  return true;
}
export const rankingKey=player=>player.recreationId??'guest:'+player.name?.toLowerCase();

export function createParkEvents({send,record,requestBoard,boardAudio,audience,now=Date.now,random=()=>randomInt(0,1000000)/1000000}){
  const push=(player,message)=>send(player.socket,message);
  const note=(player,reason)=>push(player,{t:'park-note',reason});
  const sessions=room=>room.parkEvents??=new Set();
  const busy=p=>p.inTaxi||p.dispatchCrew||p.terraceTable||p.mazeRun||p.mazeLobby;
  const tableAt=(p,game)=>p.at&&parkEventTable(game,p.at[0],p.at[2],p.at[1],3.2)?.tableId;
  const nearby=(p,game,table)=>p.at&&!busy(p)&&(isParkTableEvent(game)?tableAt(p,game)===table&&Boolean(table):atEvent(game,p.at[0],p.at[2],p.at[1],3.5));
  const names=session=>[...session.people.map(p=>p.name),...(session.mode==='npc'?[parkOpponent[session.game]]:[])];
  const rankKeys=room=>[...room.players.values()].filter(p=>p.name).map(rankingKey);
  function sendBoard(p,game,mode){
    requestBoard(p,game,mode,rankKeys(p.room));
  }
  function sync(p){
    push(p,{t:'park-lobbies',games:[...sessions(p.room)].filter(session=>session.mode==='multiplayer')
      .map(session=>({game:session.game,table:session.table,count:session.people.length,playing:Boolean(session.state)}))});
  }
  function announce(room){for(const p of room.players.values())sync(p);}
  function publish(session,time=now()){
    for(const [seat,p] of session.people.entries())push(p,{t:'park-state',game:session.game,table:session.table,mode:session.mode,
      phase:!session.state?'lobby':session.state.winner===null?'playing':'finished',
      seat,searchArea:session.searchArea,roundKey:session.state?.started,looks:session.people.map(p=>p.look),challenge:Boolean(session.physicalSeats),names:names(session),host:seat===0,state:session.state&&eventSnapshot(session.state,seat,time)});
    if(session.table&&session.state)audience?.changed(session);
  }
  function remove(session,reason){
    if(session.table)audience?.end(session,reason);
    sessions(session.room).delete(session);
    for(const p of session.people){
      if(p.parkEvent===session)p.parkEvent=null;
      if(reason)push(p,{t:'park-state',phase:'idle',game:session.game,reason});
    }
    if(session.mode==='multiplayer')announce(session.room);
  }
  function leave(p,resign=false){
    const session=p.parkEvent;
    if(!session)return;
    const {state}=session;
    // Choosing to leave a ranked head-to-head match concedes it; a dropped connection does not.
    if(resign&&state&&state.winner===null&&session.mode==='multiplayer'&&session.people.length===2&&state.score.length===2&&
      !isGolf(session.game)&&session.game!=='pilolo'){
      state.winner=1-session.people.indexOf(p);
      state.result=`${p.name??'Your opponent'} resigned`;
      state.revision++;
      change(session,now());
      return;
    }
    if(session.state||session.people.length===1)remove(session,session.state&&session.mode==='multiplayer'?'A player left the game.':null);
    else {
      session.people=session.people.filter(person=>person!==p);p.parkEvent=null;
      publish(session);
      announce(session.room);
    }
  }
  function begin(session,time){
    const seats=session.mode==='npc'?2:session.mode==='solo'&&!isGolf(session.game)?2:session.people.length;
    session.state=startEvent(session.game,session.mode,time,random,seats,session.difficulty,session.searchArea);
    session.shotAt=time;
    session.expires=session.state.started+(session.game==='pilolo'?piloloScopes[session.state.area].minutes*60_000:roundLife);
    session.botAt=time+680;
    if(session.table&&session.mode!=='npc')boardAudio?.(session.room,session.table,session.game);
    if(session.game==='pilolo')session.progress=new Map(session.people.map(p=>[p,{position:p.at,time,credit:1.4}]));
    publish(session,time);
  }
  function recordFinish(session,time){
    const {state,game,mode,people}=session;
    const ms=Math.max(0,time-state.started);
    const entry=(members,points)=>({members:members.map(rankingKey),names:members.map(p=>p.name),points,ms});
    let results;
    if(isGolf(game))results=people.map((p,i)=>entry([p],100-state.score[i]));
    else if(game==='pilolo'&&state.area!=='lawn')return;
    else if(game==='pilolo')results=[entry(people,state.winner===0?4:3)];
    else if(mode==='solo')results=[entry(people,state.score[0])];
    else results=people.map((p,i)=>entry([p],state.winner===i?3:state.winner===-1?1:0));
    record(people,game,npcRankingMode(mode,state.difficulty),results,rankKeys(session.room));
  }
  function change(session,time){
    if(session.table)boardAudio?.(session.room,session.table,session.game,session.state);
    publish(session,time);
    if(session.state.winner!==null){
      recordFinish(session,time);
      remove(session);
    }
  }
  function receive(player,message){
    const {t,game,mode}=message,room=player.room,current=player.parkEvent,time=now();
    if(t==='park-sync')return sync(player);
    if(t==='park-board'){
      if(eventIds.includes(game)&&boardModes.includes(mode)&&time-(player.parkBoardAsked??-Infinity)>=120){
        player.parkBoardAsked=time;sendBoard(player,game,npcRankingMode(mode,message.difficulty));
      }
      return;
    }
    if(t==='park-leave'){
      leave(player,message.resign===true);return push(player,{t:'park-state',phase:'idle',game:current?.game});
    }
    if(t==='park-play'){
      if(current)return note(player,'Leave your current game first.');
      if(!eventIds.includes(game))return note(player,'This park game is unavailable.');
      if(!boardModes.includes(mode))return;
      if(mode==='solo'&&!supportsSolo(game))return note(player,'Choose an NPC or play with people nearby.');
      const table=tableAt(player,game);
      if((message.table&&message.table!==table)||!nearby(player,game,table))return note(player,'Walk up to the activity marker first.');
      if(table&&([...room.players.values()].some(p=>p!==player&&p.chair?.table===table)||
        [...sessions(room)].some(s=>s.table===table&&(s.mode!=='multiplayer'||mode!=='multiplayer'))))return note(player,'This table is in use.');
      if(table)player.chair=null;
      if(mode==='multiplayer'){
        const open=[...sessions(room)].find(session=>session.game===game&&session.table===table&&session.mode===mode);
        if(open?.people.length>=eventCapacity(game)||open?.state)return note(player,table?'This table is in use.':'A match is already running in this room.');
        if(open?.people.some(p=>rankingKey(p)===rankingKey(player)))return note(player,'Use a separate player profile to join this match.');
        const session=open??{room,game,table,mode,people:[],expires:time+lobbyLife,state:null,searchArea:piloloScope(message.searchArea)};
        session.people.push(player);player.parkEvent=session;sessions(room).add(session);
        publish(session,time);announce(room);
      } else {
        const session={room,game,table,mode,people:[player],difficulty:message.difficulty,searchArea:piloloScope(message.searchArea)};
        player.parkEvent=session;sessions(room).add(session);begin(session,time);
      }
      return;
    }
    if(!current)return;
    if(t==='park-start'&&!current.state&&current.people[0]===player){
      if(current.people.length<2)return note(player,'Wait for your friend to join.');
      if(current.people.some(p=>!nearby(p,current.game,current.table)))return note(player,'Meet by the activity marker before starting.');
      if(current.game==='pilolo')current.searchArea=piloloScope(message.searchArea??current.searchArea);
      begin(current,time);announce(room);return;
    }
    const state=current.state;
    if(!state||state.winner!==null)return;
    if(current.game==='pilolo'){
      if(t==='park-hunt-end'&&nearby(player,'pilolo')&&finishHunt(state,time))change(current,time);
      if(t==='park-stick'&&Number.isInteger(message.index)&&player.at){
        const point=state.sticks[message.index];
        if(point&&Math.abs(player.at[1])<.55&&Math.hypot(player.at[0]-point[0],player.at[2]-point[1])<1.45
          &&takeStick(state,message.index,time))change(current,time);
      }
      return;
    }
    if(t!=='park-move'||message.revision!==state.revision||time<current.shotAt)return;
    const seat=current.people.indexOf(player);
    if(current.game==='golf'){
      if(seat!==state.turn||!player.at)return;
      const [px,py,pz]=player.at;
      const hole=lakesideHoles[state.hole],ball=state.positions[seat];
      const [x,z]=golfWorldPoint(hole,...ball);
      if(!onLakeside(px,pz)||Math.hypot(x-px,z-pz)>3.45||Math.abs(py-golfHeight(hole,...ball))>1.8){
        return note(player,'Move closer to your ball before swinging.');
      }
    }else{
      const onCourse=current.game==='mini-golf'&&player.at&&onPuttingCourse(player.at[0],player.at[2],player.at[1]);
      if(!nearby(player,current.game,current.table)&&!onCourse)return;
    }
    if(playEvent(state,seat,message,random,current.room.golfCarts)){
      current.shotAt=time+shotPace(current.game,state);
      current.botAt=time+Math.max(530,shotPace(current.game,state))+(current.game==='eight-ball'?2600:0);
      change(current,time);
    }
  }
  function track(p,pose){
    const [px,,pz,yaw,,rider]=pose;
    if(rider>=10&&rider<=12&&(onLakeside(px,pz)||inCourseWing(px,pz))){
      p.room.golfCarts??=initialGolfCarts();
      p.room.golfCarts[rider-10]=cartFromSeat(px,pz,yaw);
    }
    const session=p.parkEvent, progress=session?.progress?.get(p);
    if(!progress)return;
    const time=now(),[x,y,z]=pose;
    const distance=Math.hypot(x-progress.position[0],z-progress.position[2]);
    const credit=Math.min(1.5,progress.credit+Math.min(4,(time-progress.time)/1000)*5.55);
    const area=session.state.area;
    if(area==='lawn'&&!insidePark(x,z)||Math.abs(y)>1.4||distance>credit+.07||!clearSegment(progress.position,pose)){
      remove(session,'The hunt ended when a player left the search route.');return;
    }
    progress.credit=Math.max(0,credit-distance);
    progress.position=pose;progress.time=time;
  }
  function tick(room,time){
    for(const session of (room.parkEvents??[])){
      if(time>=session.expires){remove(session,'This game timed out. Start a new round when you’re ready.');continue;}
      const {state}=session;
      if(!state)continue;
      if(session.mode!=='npc'||time<session.botAt)continue;
      const move=npcAction(state,random);
      if(move&&playEvent(state,1,move,random,room.golfCarts)){
        session.shotAt=time+shotPace(session.game,state);
        // The NPC's own shot plays out (with its cue strike) before the player is up.
        session.botAt=time+Math.max(620,shotPace(session.game,state))+(session.game==='eight-ball'?2600:0);change(session,time);
      }
    }
  }
  return { receive,tick,track,leave };
}
