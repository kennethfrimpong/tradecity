import {randomUUID} from 'node:crypto';
import {stationNear,tableGames,turnGames,maxSeats,pulseInterval,pulsePosition} from '../src/arena-stations.js';
import {arcadeMotion,dartBed,visitResult,hoopPath,hoopStep,basketAt} from '../src/arcade-motion.js';
import {fieldRound} from '../src/east-field.js';
import {newRun,boatStep,gates} from '../src/regatta-motion.js';

// Server-authoritative rounds. The wire protocol carries controls, never totals.
const valid=(n,limit=1)=>Number.isFinite(n)&&Math.abs(n)<=limit;
const blank=()=>({x:0,y:0,gas:false,brake:false});
const present=(p,kind)=>{
  if(!p.at)return false;
  const [x,y,z]=p.at;
  return stationNear({x,y,z})?.kind===kind;
};
function entrant(p){
  return {player:p,name:p.name,token:randomUUID(),seq:-1,input:blank(),score:0,turn:0,bed:0,visit:1,left:101,start:101,field:fieldRound(),done:false};
}
function scoreAttempt(r,a,m,now,timeout){
  const event={id:r.turn,seat:r.current,miss:timeout};
  let wait=1650;
  if(r.kind==='darts'){
    const {x,y}=m;
    if(!timeout&&(!valid(x,1.12)||!valid(y,1.12)))return;
    const bed=timeout?{value:0,double:false}:dartBed(x,y);
    const result=visitResult(a.start,a.left,bed,++a.bed);
    a.left=result.left;a.score=101-a.left;
    Object.assign(event,{x:timeout?1.08:x,y:timeout?0:y,value:bed.value,bust:result.bust,left:a.left,bed:a.bed,visit:a.visit});
    if(result.end){a.bed=0;a.start=a.left;a.visit++;}
    a.done=a.visit>4||a.left===0;
    if(!a.left)r.lastPass=true;
    wait=1230;
  }else if(r.kind==='hoops'){
    const {x,power,flick}=m;
    if(!timeout&&(!valid(x)||!valid(power)||power<0||!valid(flick)))return;
    const elapsed=(now-r.ready)/1000;
    const p={x:x*.65,y:1.36,z:-.91,vx:flick*.39,...hoopPath(power)};
    if(!timeout){
      for(let i=1;i<=202&&!p.made&&p.z>=-1.3;i++)hoopStep(p,1/120,basketAt(a.turn,elapsed+i/120));
      if(p.made)a.score+=2;
      Object.assign(event,{x,power,flick,elapsed,made:!!p.made});
    }
    a.done=a.turn===4;wait=2200;
  }else{
    if(!timeout&&(!valid(m.x,3)||!valid(m.y,3)))return;
    const hit=a.field.land(timeout?2:m.x,timeout?2:m.y);
    a.score=a.field.total;a.done=a.field.complete;
    Object.assign(event,hit);wait=2370;
  }
  event.number=a.turn++;
  r.last=event;r.ready=now+wait;r.turn++;
  const n=r.seats.length;
  for(let i=1;i<=n;i++){
    const j=(r.current+i)%n;
    if(r.lastPass&&j===0)break;
    if(!r.seats[j].done&&!r.seats[j].leftMatch){r.current=j;return true;}
  }
  r.settle=true;return true;
}
function standings(r){
  const rows=r.seats.map((a,i)=>({i,score:a.score,dnf:a.leftMatch||!a.player}));
  if(r.kind==='boat'){
    for(const row of rows){
      const boat=r.boats[row.i];
      row.dnf||=boat.gate!==gates.length;
      row.time=boat.time;row.gates=boat.gate;
    }
    return rows.sort((a,b)=>a.dnf-b.dnf||b.gates-a.gates||a.time-b.time);
  }
  return rows.sort((a,b)=>a.dnf-b.dnf||b.score-a.score||a.i-b.i);
}
import {arenaResult} from '../src/arena-network.js';

export function createArenaMatches({send,verdict,countGame,requestBoard,record,now=Date.now}){
  const emit=(p,data)=>{if(p)send(p.socket,data);};
  const note=(p,message)=>emit(p,{t:'park-arena',error:message});
  function publish(r,time){
    const {id,kind,round,phase,start,ready,current,turn,last,seats,settle}=r;
    const state={t:'park-arena',id,kind,round,phase,start,ready,current,turn,last,time,settle,
      host:seats.findIndex(a=>a.player),names:seats.map(a=>a.name),
      scores:seats.map(a=>a.score),attempt:seats[current]?.turn,offline:seats.map(a=>!a.player),results:r.results};
    if(r.table){
      const s=r.table;
      state.table={ball:s.p,pads:s.pads,rods:kind==='football'?s.rods.map(row=>[row.x,row.angle||0]):undefined,
        hit:r.hit,contact:r.contact,delay:s.delay>0,turn:s.turn,strike:[s.strike,s.guest.strike]};
    }
    if(r.boats)state.boats=r.boats;
    for(const [seat,a] of seats.entries())emit(a.player,{...state,seat,token:a.token,rttMs:a.player?.rttMs});
    for(const p of r.spectators)emit(p,{...state,seat:-1,rttMs:p.rttMs});
    r.sent=time;
  }
  function finish(r,time){
    countGame?.(r.kind,'finished');
    r.phase='finished';r.results=standings(r);r.expiry=time+90000;
    verdict?.(r.kind,r.seats.map(s=>s.player),(_,i)=>arenaResult(r.kind,r.results,i).outcome);
    publish(r,time);
    if(record){
      const complete=r.results.filter(row=>!row.dnf);
      const rows=complete.map(row=>({
        player:r.seats[row.i].player,
        points:r.kind==='boat'?0:tableGames.includes(r.kind)?
          complete[0].score===complete[1]?.score?1:row===complete[0]?3:0:row.score,
        ms:Math.max(0,Math.round(r.kind==='boat'?row.time*1000:time-r.start))
      }));
      record(r.kind,r.seats.map(a=>a.player).filter(Boolean),rows);
    }
  }
  function end(r,message){
    for(const p of [...r.seats.map(a=>a.player),...r.spectators]){
      if(!p)continue;
      p.arena=null;emit(p,{t:'park-arena',error:message,closed:true});
    }
    r.room.arenas.delete(r.kind);
  }
  function leave(p,disconnect=false){
    const r=p.arena;if(!r)return;
    p.arena=null;
    if(r.spectators.delete(p))return;
    const a=r.seats.find(a=>a.player===p);
    if(!a)return;
    const time=now();a.player=null;a.input=blank();
    if(r.phase==='lobby')r.seats.splice(r.seats.indexOf(a),1);
    else if(disconnect&&r.phase==='playing')a.until=time+12000;
    else a.leftMatch=true;
    if(!r.seats.length||!r.seats.some(a=>a.player||a.until>time))return end(r,'The session ended.');
    if(r.phase==='playing'&&!disconnect&&r.seats.filter(a=>!a.leftMatch).length<2)return finish(r,time);
    publish(r,time);
  }
  function start(r,time){
    r.seats=r.seats.filter(a=>a.player).map(a=>entrant(a.player));
    countGame?.(r.kind,'started');
    r.phase='playing';r.round=randomUUID();r.ready=r.start=time+3500;
    r.current=r.turn=r.hit=0;r.last=r.results=null;r.settle=r.lastPass=false;
    r.frames=0;r.expiry=r.start+600000;
    if(tableGames.includes(r.kind))r.table=arcadeMotion(r.kind,kind=>{r.hit++;r.contact=kind;},true);
    if(r.kind==='boat')r.boats=r.seats.map((a,i)=>({...newRun(),z:(i-(r.seats.length-1)/2)*4.4}));
    publish(r,time);
  }
  function receive(p,m){
    const time=now(),room=p.room;
    if(!room||!p.name)return;
    if(m.op==='rank'){
      if(requestBoard&&present(p,m.kind)&&time>=(p.nextArenaRanking??0)){
        p.nextArenaRanking=time+700;requestBoard(p,m.kind,'multiplayer');
      }
      return;
    }
    const map=room.arenas??=new Map();
    let r=p.arena;
    if(m.op==='leave'){if(r&&r.id===m.id)leave(p);return;}
    if(m.op==='join'){
      if(r)return;
      if(p.parkEvent||p.terraceTable||p.mazeRun||p.mazeLobby||typeof m.kind!=='string'||!present(p,m.kind))return note(p,'Move to the game station first.');
      r=map.get(m.kind);
      if(m.invite&&r?.id!==m.invite)return note(p,'This invitation has expired.');
      if(m.watch&&r?.phase!=='playing')return note(p,'No live match yet.');
      if(!r){
        r={id:randomUUID(),phase:'lobby',kind:m.kind,room,seats:[],spectators:new Set(),expiry:time+240000};
        map.set(m.kind,r);
      }
      // Choosing to observe must never turn into claiming a stored playing seat.
      const previous=!m.watch&&r.phase==='playing'&&r.seats.find(a=>!a.player&&!a.leftMatch&&a.until>time&&a.token===m.token);
      if(previous){previous.player=p;previous.until=0;previous.seq=-1;previous.token=randomUUID();}
      else if(r.phase==='playing'||r.seats.length>=maxSeats(r.kind)){
        if(!m.watch)return note(p,'Match in progress. Watch this round or try again later.');
        r.spectators.add(p);
      }else{
        if(r.phase==='finished')return note(p,'Waiting for a rematch.');
        r.seats.push(entrant(p));
      }
      p.arena=r;publish(r,time);return;
    }
    if(!r||m.id!==r.id||r.spectators.has(p))return;
    const seat=r.seats.findIndex(a=>a.player===p),a=r.seats[seat];
    if(!a)return;
    if(m.op==='start'&&r.phase!=='playing'&&r.seats.find(s=>s.player)===a&&m.round===r.round){
      if(r.seats.filter(s=>s.player).length<2)return note(p,'Invite another player first.');
      if(r.seats.some(s=>s.player&&!present(s.player,r.kind)))return note(p,'Everyone needs to be at the station.');
      return start(r,time);
    }
    if(r.phase!=='playing'||r.settle||m.round!==r.round||time<r.start||!Number.isSafeInteger(m.seq)||m.seq<=a.seq)return;
    if(r.table||r.boats){
      if(m.op!=='drive'||!valid(m.x)||!valid(m.y)||time-(a.lastInput??0)<38)return;
      a.seq=m.seq;
      a.input={x:m.x,y:m.y,gas:m.gas===true,brake:m.brake===true};a.lastInput=time;
      if(r.table&&m.hit===true)r.table.fire(.55,0,seat===1);
    }else if(r.kind==='beat'){
      const elapsed=time-r.start-Math.min(110,Math.max(0,(p.rttMs||0)*.5));
      const i=Math.floor(elapsed/pulseInterval);
      if(m.op!=='tap'||m.turn!==i||i>=5||a.turn>i)return;
      const at=elapsed-i*pulseInterval;
      const error=Math.abs(pulsePosition(i,at));
      a.seq=m.seq;
      a.turn=i+1;a.score+=error<.077?10:error<.19?3:0;publish(r,time);
    }else if(m.op==='play'&&r.current===seat&&time>=r.ready&&time<r.ready+30000&&m.turn===r.turn){
      if(scoreAttempt(r,a,m,time,false)){a.seq=m.seq;publish(r,time);}
    }
  }
  function tick(room,time=now()){
    if(!room.arenas?.size)return;
    for(const r of room.arenas.values()){
      if(time>=r.expiry){end(r,'Session timed out.');continue;}
      if(r.phase!=='playing'||time<r.start)continue;
      for(const a of r.seats){
        if(!a.player&&time>=a.until)a.leftMatch=true;
        if(time-a.lastInput>600)a.input=blank();
      }
      if(!r.seats.some(a=>a.player||a.until>time)){end(r,'The session ended.');continue;}
      if(r.seats.filter(a=>!a.leftMatch).length<2){finish(r,time);continue;}
      if(turnGames.includes(r.kind)){
        if(r.settle&&time>=r.ready){finish(r,time);continue;}
        if(!r.settle&&time>=r.ready&&(r.seats[r.current].leftMatch||time>=r.ready+30000)){
          scoreAttempt(r,r.seats[r.current],{},time,true);publish(r,time);
        }else if(time-r.sent>=1000)publish(r,time);
        continue;
      }
      if(r.kind==='beat'){
        if(time>=r.start+5*pulseInterval+Math.min(110,Math.max(0,...r.seats.map(a=>(a.player?.rttMs||0)/2))))finish(r,time);
        else if(time-r.sent>=600)publish(r,time);
        continue;
      }
      const rate=r.table?120:90,steps=Math.min(Math.floor((time-r.start)*rate/1000)-r.frames,rate/2);
      for(let j=0;j<steps;j++){
        if(r.table){
          const [first,second]=r.seats;
          Object.assign(r.table.guest,{side:second.input.x,depth:second.input.y});
          r.table.step(1/rate,first.input.x,first.input.y);
        }else r.boats.forEach((b,i)=>{
          const a=r.seats[i],input=a.input;
          if(!a.leftMatch&&(!b.end||b.coast<4))boatStep(b,1/rate,input.x,input.gas,input.brake);
        });
      }
      r.frames+=steps;
      if(r.table){
        r.seats[0].score=r.table.score;r.seats[1].score=r.table.cpu;
        if(r.table.done||time-r.start>180000){finish(r,time);continue;}
      }else{
        r.boats.forEach((b,i)=>{r.seats[i].score=b.gate;});
        if(time-r.start>=150000||r.boats.every((b,i)=>r.seats[i].leftMatch||b.end&&b.coast>2.5)){finish(r,time);continue;}
      }
      publish(r,time);
    }
  }
  return {receive,tick,leave};
}
