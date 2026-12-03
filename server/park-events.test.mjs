import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createParkEvents } from './park-events.mjs';
import { createRecreationBoard } from './recreation-board.mjs';
import { dailyHides, eventIds, eventModes, events } from '../src/recreation-layout.js';
import { dameLegal, dominoMoves } from '../src/park-table-rules.js';
import { beatOffsets, eventSnapshot, npcAction, playEvent, startEvent, targetZone } from '../src/park-event-rules.js';

const epoch=Date.UTC(2026,11,2,12);
const random=()=>.2;

test('Dame enforces the longest capture, keeps the turn through its chain, and crowns the landing piece',()=>{
  const state=startEvent('dame','multiplayer',0);
  state.board.fill(0);
  for(const [at,piece] of [[54,1],[63,1],[45,-1],[27,-1],[72,-1],[96,-1]])state.board[at]=piece;
  const [long]=dameLegal(state.board,0);
  assert.deepEqual(long.path,[36,18]);
  assert.equal(playEvent(state,0,{kind:'dame',from:63,path:[81]},100),false);
  assert.equal(playEvent(state,0,{kind:'dame',from:54,path:[36]},100),false);
  assert.equal(playEvent(state,0,{kind:'dame',...long},101),true);
  assert.equal(state.board[45]+state.board[27],0);
  assert.equal(state.turn,1);
  state.turn=0;state.board.fill(0);state.board[12]=1;state.board[97]=-1;
  const king=dameLegal(state.board,0)[0];
  assert.equal(playEvent(state,0,{kind:'dame',...king},102),true);
  assert.equal(state.board[king.path.at(-1)],2);
  const puzzle=startEvent('dame','solo',0);
  for(let i=0;i<5;i++){
    const move=dameLegal(puzzle.board,0)[0];
    assert.ok(move.taken.length>=2);
    assert.ok(playEvent(puzzle,0,{kind:'dame',...move},i));
  }
  assert.equal(puzzle.winner,0);
  assert.ok(puzzle.score[0]>=10);
});

test('Dominoes keeps opponents’ tiles and the draw pile private and plays complete rounds',()=>{
  for(let round=0;round<12;round++){
    const state=startEvent('dominoes','npc',0,Math.random);
    const before=eventSnapshot(state,0,100);
    assert.equal(before.hand.length,7);
    assert.equal(before.hands,undefined);
    assert.equal(before.bag,14);
    for(let turn=0;turn<95&&state.winner===null;turn++){
      const move=state.turn===1?npcAction(state,turn,random):
        dominoMoves(state,0)[0]??{kind:state.bag.length?'draw':'pass'};
      assert.ok(playEvent(state,state.turn,move,turn));
    }
    assert.notEqual(state.winner,null);
  }
  const puzzle=startEvent('dominoes','solo',0,random);
  for(let i=0;i<50&&puzzle.winner===null;i++)assert.ok(playEvent(puzzle,0,dominoMoves(puzzle,0)[0]??{kind:'next'},i));
  assert.equal(puzzle.round,5);
});

test('Ampe keeps both choices hidden, alternates matching, and scores a solo beat only once',()=>{
  const state=startEvent('ampe','multiplayer',0);
  for(let round=0;round<8;round++){
    assert.ok(playEvent(state,0,{kind:'foot',index:0},round));
    assert.equal(eventSnapshot(state,1,round).choices,undefined);
    assert.equal(playEvent(state,0,{kind:'foot',index:1},round),false);
    assert.ok(playEvent(state,1,{kind:'foot',index:0},round));
  }
  assert.equal(state.winner,-1);
  assert.deepEqual(state.score,[4,4]);
  const solo=startEvent('ampe','solo',100);
  assert.equal(playEvent(solo,0,{kind:'beat'},100),false);
  for(const offset of beatOffsets){
    assert.ok(playEvent(solo,0,{kind:'beat'},solo.downbeat+offset));
    assert.equal(playEvent(solo,0,{kind:'beat'},solo.downbeat+offset),false);
  }
  assert.equal(solo.score[0],1200);
});

test('Chaskele scores timed swings, and a shootout switches shooter and keeper every kick',()=>{
  const swing=startEvent('chaskele','npc',0);
  assert.equal(playEvent(swing,1,{kind:'swing',index:1},2000),false);
  for(let i=0;i<10;i++){
    const seat=swing.turn,time=swing.window+875;
    assert.ok(playEvent(swing,seat,{kind:'swing',index:swing.targets[0]},time,random));
  }
  assert.deepEqual(swing.throws,[5,5]);
  assert.deepEqual(swing.score,[500,500]);
  const shots=startEvent('penalties','multiplayer',0);
  for(let kick=0;kick<10;kick++){
    const shooter=shots.turn;
    assert.ok(playEvent(shots,1-shooter,{kind:'goal-zone',index:0},kick));
    assert.equal(eventSnapshot(shots,shooter,kick).choices,undefined);
    assert.ok(playEvent(shots,shooter,{kind:'goal-zone',index:shooter===0?1:0},kick));
  }
  assert.deepEqual(shots.score,[5,0]);
  assert.equal(shots.winner,0);
  const solo=startEvent('penalties','solo',0);
  for(let i=0;i<5;i++){
    const time=solo.window+800;
    assert.ok(playEvent(solo,0,{kind:'goal-zone',index:targetZone(time,solo.window)},time));
  }
  assert.equal(solo.score[0],5);
});

function roomFixture(){
  let time=epoch;
  const room={players:new Map()}, records=[];
  const a={id:1,name:'Ama',recreationId:'ama',socket:[],room},b={id:2,name:'Kojo',recreationId:'kojo',socket:[],room};
  room.players.set(1,a);room.players.set(2,b);
  const events=createParkEvents({send:(socket,message)=>socket.push(structuredClone(message)),
    record:(...args)=>records.push(args),requestBoard(){},now:()=>time,random});
  return {a,b,room,records,events,advance:ms=>time+=ms};
}

test('the two Dame tables in one room have independent lobbies',()=>{
  const {room,a,b,events:activity}=roomFixture();
  const west=[64.6,0,128.7],east=[60.65,0,128.7];
  const c={...a,name:'Kofi',recreationId:'kofi',id:3,socket:[],at:west};
  const d={...b,name:'Akua',recreationId:'akua',id:4,socket:[],at:east};
  room.players.set(c.id,c);room.players.set(d.id,d);
  a.at=west;b.at=east;
  for(const player of [a,b,c,d])activity.receive(player,{t:'park-play',game:'dame',mode:'multiplayer'});
  activity.receive(a,{t:'park-start'});
  activity.receive(b,{t:'park-start'});
  assert.equal(last(a,'park-state').phase,'playing');
  assert.equal(last(d,'park-state').phase,'playing');
  assert.notEqual(a.parkEvent,b.parkEvent);
  assert.deepEqual(last(a,'park-state').names,[a.name,c.name]);
  assert.deepEqual(last(d,'park-state').names,[b.name,d.name]);
});
const last=(p,t)=>p.socket.findLast(message=>message.t===t);

test('Pilolo rejects out-of-range pickup and teleports and shares the daily course with the team',()=>{
  const {a,b,records,events:activity,advance}=roomFixture();
  const eventsPosition=()=>events.pilolo.point;
  // Use a date with the same deterministic four spots for both clients.
  const [x,z]=eventsPosition();
  function pose(p,nx,nz){p.at=[nx,0,nz];activity.track(p,p.at);}
  for(const p of [a,b])pose(p,x,z);
  activity.receive(a,{t:'park-play',game:'pilolo',mode:'solo'});
  const state=last(a,'park-state').state;
  assert.deepEqual(state.sticks,dailyHides(state.day));
  activity.receive(a,{t:'park-stick',index:0});
  assert.equal(last(a,'park-state').state.found,0);
  pose(a,x+2.5,z);
  assert.equal(last(a,'park-state').phase,'idle');
  assert.equal(records.length,0);

  for(const p of [a,b]){
    pose(p,x,z);activity.receive(p,{t:'park-play',game:'pilolo',mode:'multiplayer'});
  }
  activity.receive(a,{t:'park-start'});
  const hunt=last(a,'park-state').state;
  // Follow the broad central promenade before approaching each stick in the fixture.
  function leg(p,tx,tz){
    const [ox,,oz]=p.at;
    const n=Math.ceil(Math.hypot(tx-ox,tz-oz)/.5);
    for(let i=1;i<=n;i++){advance(110);pose(p,ox+(tx-ox)*i/n,oz+(tz-oz)*i/n);}
  }
  // Verify collection authorization independently of terrain here. The world route is tested in browser.
  for(const [index,[px,pz]] of hunt.sticks.entries()){
    if(!a.parkEvent)break;
    if(Math.hypot(px-x,pz-z)<12){
      leg(a,px,pz);
      activity.receive(a,{t:'park-stick',index});
    }
  }
  assert.ok(records.length===0);
  assert.equal(last(b,'park-state').state.day,hunt.day);
});

test('All six activities support the three modes and reject activity requests far from their venues',()=>{
  for(const game of eventIds)for(const mode of eventModes){
    const {a,b,events:activity}=roomFixture();
    a.at=[0,0,0];activity.receive(a,{t:'park-play',game,mode});
    assert.equal(last(a,'park-note').reason,'Walk up to the activity marker first.');
    const [x,z]=events[game].point;
    a.at=b.at=[x,0,z];
    activity.receive(a,{t:'park-play',game,mode});
    if(mode==='multiplayer'){
      activity.receive(b,{t:'park-play',game,mode});activity.receive(a,{t:'park-start'});
      assert.equal(last(b,'park-state').phase,'playing');
    }
    assert.equal(last(a,'park-state').state.game,game);
  }
});

test('Weekly standings survive worker restarts and keep modes and room standings separate',()=>{
  const directory=mkdtempSync(join(tmpdir(),'park-events-'));
  try{
    const path=join(directory,'board.json');
    const entry=(name,points,ms)=>({members:[name],names:[name],points,ms});
    const first=createRecreationBoard(path);
    assert.ok(first.save(epoch,'dame','solo',[entry('Ama',9,10000),entry('Kojo',11,11000)]));
    assert.ok(first.save(epoch+5,'dame','solo',[entry('Ama',11,9000)]));
    assert.ok(first.save(epoch+10,'dame','npc',[entry('Ama',3,10000)]));
    const reopened=createRecreationBoard(path);
    assert.equal(reopened.board(epoch,'dame','solo',['Kojo']).city[0].names[0],'Ama');
    assert.equal(reopened.board(epoch,'dame','solo',['Kojo']).room[0].rank,2);
    assert.equal(reopened.board(epoch,'dame','npc',[]).city.length,1);
    assert.equal(reopened.board(epoch+7*86400000,'dame','solo',[]).city.length,0);
  }finally{rmSync(directory,{recursive:true,force:true});}
});
