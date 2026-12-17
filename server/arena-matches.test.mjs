import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createArenaMatches} from './arena-matches.mjs';
import {arcadeGames,outdoorGames} from '../src/game-directory.js';
import {maxSeats,pulseInterval} from '../src/arena-stations.js';

function fixture(kind,hooks={}){
  const station=[...arcadeGames,...outdoorGames].find(g=>g.kind===kind);
  let now=100000;
  const engine=createArenaMatches({...hooks,send:(s,m)=>s.push(structuredClone(m)),now:()=>now});
  const room={};
  const people=Array.from({length:8},(_,id)=>({id,room,name:'Guest '+id,at:[station.x,station.y??5.4,station.z-2.44],socket:[],seq:0}));
  const [a,b,c]=people;
  const last=p=>p.socket.at(-1);
  function send(p,op,fields={}){
    const r=p.arena;
    engine.receive(p,{op,kind,id:r?.id,round:r?.round,seq:++p.seq,...fields});
  }
  const add=(n=2)=>people.slice(0,n).forEach(p=>send(p,'join'));
  const step=ms=>{while(ms>0){const dt=Math.min(100,ms);now+=dt;ms-=dt;engine.tick(room,now);}};
  function start(n=2){add(n);send(a,'start');step(3500);}
  return {engine,room,a,b,c,people,last,send,add,step,start};
}
for(const kind of ['tennis','football','hockey']){
  test(kind+' mirrors both controls and accepts no extra players or duplicate input',()=>{
    const {a,b,c,send,start,step,last}=fixture(kind);
    start();send(c,'join');assert.equal(c.arena,undefined);
    send(c,'join',{watch:true});assert.equal(last(c).seat,-1);
    send(a,'drive',{x:1,y:.5});send(b,'drive',{x:1,y:-.5});
    step(1000);
    send(a,'drive',{x:1,y:.5,hit:true});send(b,'drive',{x:1,y:-.5,hit:true});step(120);
    const view=last(a).table;assert.deepEqual(last(c).table,view);
    const right=kind==='football'?view.rods[7][0]:view.pads[1].x;
    const left=kind==='football'?view.rods[0][0]:view.pads[0].x;
    assert.ok(left>0&&right<0);
    assert.ok(view.strike.every(v=>v>0));
    send(b,'drive',{x:-1,y:0,seq:b.seq});
    assert.equal(b.arena.seats[1].input.x,1);
    send(b,'leave');assert.equal(last(a).results[0].i,0);
    assert.equal(last(c).token,undefined);
  });
}
for(const [kind,attempt,total] of [['darts',{x:0,y:0},12],['archery',{x:.18,y:.16},12],['hoops',{x:0,power:.54,flick:0},5]]){
  test(kind+' runs a shared round with replay, turn ownership and rematch',()=>{
    const {a,b,send,start,step,last}=fixture(kind);start();
    const old=last(a).round;
    send(b,'play',{turn:0,...attempt});send(a,'play',{turn:0,...attempt,x:NaN});
    assert.equal(a.arena.turn,0);
    for(let i=0;i<total*2&&a.arena.phase==='playing';i++){
      const seat=a.arena.current;
      send([a,b][seat],'play',{turn:i,...attempt,score:99999});
      assert.equal(a.arena.turn,i+1);
      assert.deepEqual(last(a).last,last(b).last);
      assert.ok(last(a).scores.every(x=>x<99999));
      step(2450);
    }
    assert.equal(last(b).phase,'finished');assert.deepEqual(last(a).results,last(b).results);
    send(b,'start');assert.equal(last(a).phase,'finished');
    send(a,'start');assert.notEqual(last(a).round,old);
    step(3500);send(a,'play',{turn:0,round:old,...attempt});
    assert.equal(a.arena.turn,0);
  });
}
test('Pulse uses shared timing and never credits repeated taps',()=>{
  const {a,b,send,start,step,last}=fixture('beat');start();
  for(let i=0;i<5;i++){
    step(1300);send(a,'tap',{turn:i});send(a,'tap',{turn:i});step(pulseInterval-1300);
  }
  assert.deepEqual(last(a).scores,[50,0]);assert.deepEqual(last(b).results,last(a).results);
  assert.equal(last(a).phase,'finished');
});
test('six boat starts and server movement, no client race result, disconnected racers cannot win',()=>{
  const {a,b,c,people,start,step,send,last}=fixture('boat');
  start(6);assert.equal(new Set(last(a).boats.map(o=>o.z)).size,6);
  for(let i=0;i<30;i++){send(b,'drive',{x:0,y:0,gas:true,gate:11,end:'win'});step(100);}
  assert.ok(last(a).boats[1].v>last(a).boats[0].v);assert.equal(last(c).boats[1].gate,0);
  send(people[6],'join');assert.equal(people[6].arena,undefined);
  send(b,'leave');for(let j=0;j<150&&a.arena?.phase==='playing';j++)step(1000);
  assert.equal(last(a).phase,'finished');assert.equal(last(a).results.find(q=>q.i===1).dnf,true);
});
test('match invitations, room isolation, saved seat, expiration and host handoff',()=>{
  const {a,b,c,people,add,last,engine,send,step,room}=fixture('hoops');
  add(2);const invite=last(a).id,other=people[6];other.room={};
  send(other,'join',{invite});assert.equal(other.arena,undefined);
  send(c,'join',{invite:'expired'});assert.equal(c.arena,undefined);
  send(c,'join',{invite});assert.equal(c.arena,a.arena);
  send(a,'leave');assert.equal(last(b).host,0);
  send(b,'start');const token=last(b).token;
  engine.leave(b,true);send(a,'join',{token:'invalid'});assert.equal(a.arena,null);
  send(b,'join',{token,invite});assert.equal(last(b).seat,0);assert.notEqual(last(b).token,token);
  step(34000);assert.ok(last(c).last.miss);
  engine.leave(b,true);step(12200);assert.equal(last(c).phase,'finished');
  step(91000);assert.equal(room.arenas.size,0);assert.equal(c.arena,null);
});
test('only players at a station can join, default seat caps are explicit',()=>{
  const {a,send}=fixture('beat');a.at=null;send(a,'join');assert.equal(a.arena,undefined);
  assert.deepEqual(['beat','darts','hoops','archery','tennis','football','hockey','boat'].map(maxSeats),[4,4,4,4,2,2,2,6]);
});

test('finished results keep their original seats after the host leaves',()=>{
  const {a,b,c,send,start,last,step}=fixture('beat');
  start(3);step(1300);send(b,'tap',{turn:0});step(5*pulseInterval-1300);
  send(a,'leave');
  assert.equal(last(c).names[last(c).results[0].i],b.name);
  assert.equal(last(b).host,last(b).seat);
  send(b,'start');assert.equal(last(c).phase,'playing');assert.equal(last(c).seat,1);
  step(604000);assert.equal(last(c).closed,true);
});

test('watching an empty station or a full lobby does not create a match or spectator seat',()=>{
  const {room,send,c,add}=fixture('hockey');
  send(c,'join',{watch:true});
  assert.equal(room.arenas.size,0);
  add(2);
  send(c,'join',{watch:true});
  assert.ok(!c.arena);
  assert.equal(room.arenas.get('hockey').spectators.size,0);
});

test('arena seats exclude other active sessions and reject stale or invalid motion without advancing input',()=>{
  const {a,b,c,send,start}=fixture('hockey');
  for(const key of ['terraceTable','mazeRun','mazeLobby','parkEvent']){
    c[key]={};send(c,'join');assert.equal(c.arena,undefined);delete c[key];
  }
  start();
  const before=b.socket.length;
  send(a,'join');assert.equal(b.socket.length,before);
  send(a,'drive',{x:2,y:0,seq:100});
  send(a,'drive',{x:.5,y:0,seq:8});
  assert.equal(a.arena.seats[0].seq,8);
  assert.equal(a.arena.seats[0].input.x,.5);
});

for(const ms of [60,120,220]){
  test('Pulse credits all five beats once at '+ms+' ms RTT',()=>{
    const {a,b,start,step,send,last}=fixture('beat');
    a.rttMs=ms;start();
    step(ms/2);
    for(let i=0;i<5;i++){
      step(1300);send(a,'tap',{turn:i});send(a,'tap',{turn:i});step(pulseInterval-1300);
    }
    assert.equal(last(b).phase,'finished');
    assert.deepEqual(last(b).scores,[50,0]);
  });
}

test('a spectator cannot accidentally consume a saved playing seat',()=>{
  const {a,b,c,start,last,send,engine}=fixture('beat');
  start();const {token,id}=last(b);
  engine.leave(b,true);
  send(c,'join',{invite:id,token,watch:true});
  assert.equal(last(c).seat,-1);assert.equal(last(c).token,undefined);
  assert.equal(last(a).offline[1],true);
  send(b,'join',{invite:id,token});
  assert.equal(last(b).seat,1);
  assert.notEqual(last(b).token,token);
});

test('arcade standings use completed server totals, omit spectators and throttle requests',()=>{
  const reads=[],writes=[];
  const {a,b,c,send,step,start}=fixture('beat',{
    requestBoard:(...args)=>reads.push(args),record:(...args)=>writes.push(args)
  });
  send(a,'rank');send(a,'rank');
  assert.deepEqual(reads,[[a,'beat','multiplayer']]);
  start();send(c,'join',{watch:true});
  for(let i=0;i<5;i++){
    step(1300);send(a,'tap',{turn:i,score:999});step(pulseInterval-1300);
  }
  assert.equal(writes.length,1);
  assert.deepEqual(writes[0][1],[a,b]);
  assert.deepEqual(writes[0][2].map(r=>r.points),[50,0]);
});
