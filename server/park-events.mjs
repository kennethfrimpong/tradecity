import { laneAt } from '../src/sports-layout.js';
import { raceLaps } from '../src/palm-circuit.js';
import { nextBowler } from '../src/sunset-lanes.js';
import { cartFromSeat,initialGolfCarts,inCourseWing,golfHeight, golfWorldPoint, lakesideHoles, onLakeside } from '../src/lakeside-golf-rules.js';
import { npcRankingMode } from '../src/npc-difficulty.js';
import { randomInt } from 'node:crypto';
import { advanceRace,drive } from '../src/palm-circuit.js';
import { isSport, atEvent, eventCapacity, eventIds, isGolf, isParkTableEvent, onPuttingCourse, parkEventTable, piloloScope, piloloScopes, shotPace, supportsSolo } from '../src/recreation-layout.js';
import { insidePark, mazeWalls, pondBands } from '../src/accra-park-layout.js';
import { eventSnapshot, thinkingTime,finishHunt, npcAction, parkOpponent, playEvent, startEvent, takeStick } from '../src/park-event-rules.js';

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
export const rankingKey=player=>player.account?'account:'+player.account:player.recreationId??'guest:'+player.name?.toLowerCase();

export function createParkEvents({send,verdict,countGame,record,requestBoard,boardAudio,audience,now=Date.now,random=()=>randomInt(0,1000000)/1000000}){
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
  function broadcastSports(room,time){
    const nearby=[...room.players.values()].filter(p=>p.at&&p.at[2]>157);
    if(!nearby.length)return;
    const games=[...sessions(room)].filter(s=>s.state&&isSport(s.game));
    for(const p of nearby){
      const playing=games.filter(s=>s!==p.parkEvent&&(s.game==='kart'?
        p.at[0]<60:Math.hypot(p.at[0]-81,p.at[2]-250)<70));
      if(!playing.length&&!p.watchedSports)continue;
      p.watchedSports=playing.length>0;
      push(p,{t:'park-grounds',time,games:playing.map(s=>({
        ids:s.people.map(p=>p.id),names:names(s),state:s.state
      }))});
    }
  }
  function sync(p){
    push(p,{t:'park-lobbies',games:[...sessions(p.room)].filter(session=>isSport(session.game)||session.mode==='multiplayer'||session.table&&session.mode==='npc')
      .map(session=>({game:session.game,lane:session.lane,laps:session.laps,table:session.table,count:session.people.length,playing:Boolean(session.state)}))});
  }
  function announce(room){for(const p of room.players.values())sync(p);}
  function publish(session,time=now()){
    for(const [seat,p] of session.people.entries())push(p,{t:'park-state',game:session.game,table:session.table,mode:session.mode,
      phase:!session.state?'lobby':session.state.winner===null?'playing':'finished',
      seat,lane:session.lane,laps:session.laps,ids:session.people.map(p=>p.id),searchArea:session.searchArea,roundKey:session.state?.started,looks:session.people.map(p=>p.look),challenge:Boolean(session.physicalSeats),names:names(session),host:seat===0,state:session.state&&eventSnapshot(session.state,seat,time)});
    if(session.table&&session.state)audience?.changed(session);
  }
  function remove(session,reason){
    if(session.table)audience?.end(session,reason);
    sessions(session.room).delete(session);
    for(const p of session.people){
      if(p.parkEvent===session)p.parkEvent=null;
      if(reason)push(p,{t:'park-state',phase:'idle',game:session.game,reason});
    }
    if(isSport(session.game)||session.mode==='multiplayer'||session.table&&session.mode==='npc')announce(session.room);
  }
  function leave(p,resign=false){
    const session=p.parkEvent;
    if(!session)return;
    const {state}=session;
    // Keep the remaining players on the track or lane if a friend drops out.
    if(state&&isSport(session.game)&&session.mode==='multiplayer'&&session.people.length>1){
      const seat=session.people.indexOf(p);
      session.people.splice(seat,1);p.parkEvent=null;
      state.score.splice(seat,1);
      if(session.game==='kart')state.cars.splice(seat,1);
      else{
        state.cards.splice(seat,1);
        if(seat<state.turn)state.turn--;
        else if(seat===state.turn)nextBowler(state);
        state.last=null;
        session.shotAt=now();
      }
      state.revision++;
      change(session,now());
      return;
    }
    // Choosing to leave a ranked head-to-head match concedes it; a dropped connection does not.
    if(resign&&state&&state.winner===null&&session.mode==='multiplayer'&&session.people.length===2&&state.score.length===2&&
      !isSport(session.game)&&!isGolf(session.game)&&session.game!=='pilolo'){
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
    const seats=session.mode==='npc'?2:session.mode==='solo'&&!isSport(session.game)&&!isGolf(session.game)?2:session.people.length;
    session.state=startEvent(session.game,session.mode,time,random,seats,session.difficulty,session.searchArea,session);
    countGame?.(session.game,'started');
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
    if(game==='kart'&&state.laps!==3)return;
    if(isSport(game)){
      results=people.flatMap((p,i)=>game==='kart'&&state.cars[i].finish===null?[]:[entry([p],state.score[i])]);
      if(!results.length)return;
    }else if(isGolf(game))results=people.map((p,i)=>entry([p],100-state.score[i]));
    else if(game==='pilolo'&&state.area!=='lawn')return;
    else if(game==='pilolo')results=[entry(people,state.winner===0?4:3)];
    else if(mode==='solo')results=[entry(people,state.score[0])];
    else results=people.map((p,i)=>entry([p],state.winner===i?3:state.winner===-1?1:0));
    record(people,game,npcRankingMode(mode,state.difficulty),results,rankKeys(session.room));
  }
  function change(session,time){
    const {game,state,people}=session;
    if(state.winner!=null){
      const dnf=game==='kart'&&state.cars.every(c=>c.finish===null);
      verdict?.(game,people,(_,i)=>dnf?'loss':state.winner===-1?'draw':
        state.winner===(game==='pilolo'?0:i)?'win':'loss');
    }
    if(session.table)boardAudio?.(session.room,session.table,session.game,session.state);
    publish(session,time);
    if(session.state.winner!==null){
      if(session.game==='bowling'&&session.state.last){
        // Preserve the last delivery for the aisle audience before freeing the lane.
        broadcastSports(session.room,time);
      }
      countGame?.(session.game,'finished');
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
      const lane=game==='bowling'?laneAt(player.at?.[0],player.at?.[2]):undefined;
      const laps=raceLaps(message.laps);
      if((message.table&&message.table!==table)||!nearby(player,game,table))return note(player,'Walk up to the activity marker first.');
      if(table&&([...room.players.values()].some(p=>p!==player&&p.chair?.table===table)||
        [...sessions(room)].some(s=>s.table===table&&(s.mode!=='multiplayer'||mode!=='multiplayer'))))return note(player,'This table is in use.');
      if(table)player.chair=null;
      const venue=[...sessions(room)].find(s=>s.game===game&&s.lane===lane&&isSport(game));
      if(venue&&(mode!=='multiplayer'||venue.mode!==mode||venue.state))return note(player,game==='kart'?'The circuit is in use. Watch from the grandstand.':'This lane is occupied. Choose another lane.');
      if(mode==='multiplayer'){
        const open=[...sessions(room)].find(session=>session.game===game&&session.lane===lane&&session.table===table&&session.mode===mode);
        if(open?.people.length>=eventCapacity(game)||open?.state)return note(player,table?'This table is in use.':'A match is already running in this room.');
        if(open?.people.some(p=>rankingKey(p)===rankingKey(player)))return note(player,'Use a separate player profile to join this match.');
        const session=open??{room,game,lane,laps,table,mode,people:[],expires:time+lobbyLife,state:null,searchArea:piloloScope(message.searchArea)};
        session.people.push(player);player.parkEvent=session;sessions(room).add(session);
        publish(session,time);announce(room);
      } else {
        const session={room,game,lane,laps,table,mode,people:[player],difficulty:message.difficulty,searchArea:piloloScope(message.searchArea)};
        player.parkEvent=session;sessions(room).add(session);begin(session,time);
        if(isSport(game)||table&&mode==='npc')announce(room);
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
    if(current.game==='kart'){
      if(t==='park-drive'&&nearby(player,'kart')){
        const seat=current.people.indexOf(player);
        if(seat<0||!Number.isFinite(message.steer)||Math.abs(message.steer)>1||
          typeof message.gas!=='boolean'||typeof message.brake!=='boolean'||message.gas&&message.brake)return;
        current.controls??=new Map();
        const prev=current.controls.get(player);
        if(prev&&prev.round===state.started&&(time-prev.time<25||
          prev.seq!=null&&(!Number.isSafeInteger(message.seq)||message.seq<=prev.seq)))return;
        if(message.seq!=null&&(!Number.isSafeInteger(message.seq)||message.seq<0||message.round!==state.started))return;
        current.controls.set(player,{seq:message.seq,time,round:state.started});
        drive(state,seat,message,time);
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
      if(current.game!=='pilolo')current.expires=time+roundLife;
      if(current.game==='bowling')state.last.at=time;
      current.shotAt=time+shotPace(current.game,state);
      current.botAt=time+Math.max(530,thinkingTime(current.game,state.revision),shotPace(current.game,state))+(current.game==='eight-ball'?2600:0);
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
    if(room.parkEvents?.size||room.sportsActive){
      const racing=[...room.parkEvents].some(s=>s.game==='kart'&&s.state);
      if(time>=(room.nextSpectators??0)){
        room.nextSpectators=time+(racing?95:450);
        broadcastSports(room,time);
        room.sportsActive=[...room.parkEvents].some(s=>isSport(s.game));
      }
    }
    for(const session of (room.parkEvents??[])){
      if(time>=session.expires){remove(session,'This game timed out. Start a new round when you’re ready.');continue;}
      const {state}=session;
      if(!state)continue;
      if(session.game==='kart'){
        if(advanceRace(state,time))change(session,time);
        continue;
      }
      if(session.mode!=='npc'||time<session.botAt)continue;
      const move=npcAction(state,random);
      if(move&&playEvent(state,1,move,random,room.golfCarts)){
        if(session.game==='bowling')state.last.at=time;
        session.shotAt=time+shotPace(session.game,state);
        // The NPC's own shot plays out (with its cue strike) before the player is up.
        session.botAt=time+Math.max(620,thinkingTime(session.game,state.revision),shotPace(session.game,state))+(session.game==='eight-ball'?2600:0);change(session,time);
      }
    }
  }
  return { receive,tick,track,leave };
}
