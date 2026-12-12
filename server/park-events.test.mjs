import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createParkEvents } from './park-events.mjs';
import { createRecreationBoard } from './recreation-board.mjs';
import { eventIds, eventModes, events, piloloCountdown } from '../src/recreation-layout.js';
import { dameLegal, dominoMoves } from '../src/park-table-rules.js';
import { eventSnapshot, npcAction, playEvent, startEvent, takeStick } from '../src/park-event-rules.js';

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
      const move=state.turn===1?npcAction(state,random):
        dominoMoves(state,0)[0]??{kind:state.bag.length?'draw':'pass'};
      assert.ok(playEvent(state,state.turn,move,turn));
    }
    assert.notEqual(state.winner,null);
  }
  const puzzle=startEvent('dominoes','solo',0,random);
  for(let i=0;i<50&&puzzle.winner===null;i++)assert.ok(playEvent(puzzle,0,dominoMoves(puzzle,0)[0]??{kind:'next'},i));
  assert.equal(puzzle.round,5);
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

test('Leaving 8-ball releases the session before joining another park game',()=>{
  const {a,events:activity,records}=roomFixture();
  const [x,z]=events['eight-ball'].point;
  a.at=[x,0,z];
  activity.receive(a,{t:'park-play',game:'eight-ball',mode:'solo'});
  assert.equal(last(a,'park-state').phase,'playing');
  activity.receive(a,{t:'park-leave'});
  assert.equal(a.parkEvent,null);
  assert.equal(last(a,'park-state').phase,'idle');
  assert.equal(records.length,0);
  const [nextX,nextZ]=events.dame.point;
  a.at=[nextX,0,nextZ];
  activity.receive(a,{t:'park-play',game:'dame',mode:'solo'});
  assert.equal(last(a,'park-state').game,'dame');
  assert.equal(last(a,'park-state').phase,'playing');
});

test('Pilolo gives each player the same timed opening before sticks can be collected',()=>{
  const {a,b,events:activity}=roomFixture();
  const [x,z]=events.pilolo.point;
  for(const player of [a,b]){
    player.at=[x,0,z];
    activity.receive(player,{t:'park-play',game:'pilolo',mode:'multiplayer'});
  }
  activity.receive(a,{t:'park-start'});
  const started=epoch+piloloCountdown;
  assert.equal(last(a,'park-state').state.started,started);
  assert.equal(last(b,'park-state').state.started,started);
  assert.equal(takeStick(a.parkEvent.state,0,started-1),false);
  assert.equal(takeStick(a.parkEvent.state,0,started),true);
});

test('Pilolo rejects out-of-range pickup and teleports and shares the round’s sticks with the team',()=>{
  const {a,b,records,events:activity,advance}=roomFixture();
  const eventsPosition=()=>events.pilolo.point;
  const [x,z]=eventsPosition();
  function pose(p,nx,nz){p.at=[nx,0,nz];activity.track(p,p.at);}
  for(const p of [a,b])pose(p,x,z);
  activity.receive(a,{t:'park-play',game:'pilolo',mode:'solo'});
  const state=last(a,'park-state').state;
  assert.equal(state.sticks.length,4);
  assert.equal(new Set(state.sticks.map(stick=>stick.join(','))).size,4);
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
  assert.deepEqual(last(b,'park-state').state.sticks,hunt.sticks);
});

test('The Pilolo host can start an eight-stick city round',()=>{
  const {a,b,events:activity}=roomFixture();
  const [x,z]=events.pilolo.point;
  for(const player of [a,b]){
    player.at=[x,0,z];
    activity.receive(player,{t:'park-play',game:'pilolo',mode:'multiplayer'});
  }
  activity.receive(a,{t:'park-start',searchArea:'city'});
  const state=last(a,'park-state').state;
  assert.equal(state.area,'city');
  assert.equal(state.sticks.length,8);
  assert.deepEqual(last(b,'park-state').state.sticks,state.sticks);
});

test('The retained park activities support the three modes and reject activity requests far from their venues',()=>{
  for(const game of eventIds)for(const mode of eventModes){
    if(mode==='solo'&&events[game].solo===false)continue;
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

test('retired park games cannot start a round or receive new standings',()=>{
  const {a,events:activity}=roomFixture();
  a.at=[57.5,0,127.8];
  const board=createRecreationBoard();
  for(const game of ['ampe','chaskele','penalties']){
    assert.equal(eventIds.includes(game),false);
    activity.receive(a,{t:'park-play',game,mode:'solo'});
    assert.equal(last(a,'park-note').reason,'This park game is unavailable.');
    assert.equal(last(a,'park-state'),undefined);
    assert.equal(board.save(epoch,game,'solo',[{members:['ama'],names:['Ama'],points:10,ms:2000}]),false);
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

test('friends on the same track see the same race and one can keep driving after the other leaves',()=>{
  const {a,b,room,events:activity,advance}=roomFixture();
  const [x,z]=events.kart.point;
  a.at=b.at=[x,0,z];
  for(const p of [a,b])activity.receive(p,{t:'park-play',game:'kart',mode:'multiplayer'});
  activity.receive(a,{t:'park-start'});
  activity.tick(room,advance(7000));
  activity.receive(b,{t:'park-drive',gas:true,brake:false,steer:0,s:1000});
  activity.tick(room,advance(450));
  const view=last(a,'park-state').state;
  assert.deepEqual(view.cars,last(b,'park-state').state.cars);
  assert.equal(view.cars[0].v,0);assert.ok(view.cars[1].v>0);
  assert.ok(view.cars[1].s<0);
  activity.leave(a);
  assert.equal(last(b,'park-state').seat,0);
  assert.equal(last(b,'park-state').state.cars[0].v,view.cars[1].v);
});

test('bowling turns and replay cooldown are enforced by the room',()=>{
  const {a,b,events:activity,advance}=roomFixture();
  const [x,z]=events.bowling.point;
  a.at=b.at=[x,0,z];
  for(const p of [a,b])activity.receive(p,{t:'park-play',game:'bowling',mode:'multiplayer'});
  activity.receive(a,{t:'park-start'});
  const roll={t:'park-move',revision:0,kind:'bowl',aim:70,hook:0,power:75};
  activity.receive(b,roll);
  assert.equal(last(a,'park-state').state.revision,0);
  activity.receive(a,roll);
  activity.receive(a,{...roll,revision:1});
  const s=last(b,'park-state').state;
  assert.equal(s.revision,1);
  advance(s.last.duration);
  activity.receive(a,{...roll,revision:1});
  assert.equal(last(b,'park-state').state.turn,1);
  activity.leave(b);
  assert.equal(last(a,'park-state').state.frame,1);
});

test('independent lane sessions share live states with the aisle, while rejecting duplicate starts',()=>{
  const {room,a,b,events:activity,advance}=roomFixture();
  const observer={...a,id:3,recreationId:'visitor',name:'Visitor',socket:[],at:[81,0,244]};
  room.players.set(3,observer);
  const start={t:'park-play',game:'bowling',mode:'solo'};
  a.at=b.at=[96.4,0,248];
  activity.receive(a,start);activity.receive(b,start);
  assert.match(last(b,'park-note').reason,/occupied/);
  b.at=[65.6,0,248];activity.receive(b,start);
  activity.tick(room,advance(540));
  assert.deepEqual(last(observer,'park-grounds').games.map(v=>v.state.lane),[0,11]);
  assert.deepEqual(last(a,'park-grounds').games.map(v=>v.state.lane),[11]);
  assert.deepEqual(last(b,'park-grounds').games.map(v=>v.state.lane),[0]);
});

test('kart controls apply to their seat, in order and only within their own round',()=>{
  const {a,b,room,events:activity,advance}=roomFixture();
  const [x,z]=events.kart.point;
  a.at=b.at=[x,0,z];
  for(const p of [a,b])activity.receive(p,{t:'park-play',game:'kart',mode:'multiplayer'});
  activity.receive(a,{t:'park-start'});
  activity.tick(room,advance(7000));
  const {started:round,cars}=a.parkEvent.state;
  const cmd={t:'park-drive',gas:true,brake:false,steer:.2,round,seq:1};
  activity.receive(a,cmd);assert.equal(cars[0].steer,.2);
  activity.receive(a,{...cmd,seq:2,steer:.3});assert.equal(cars[0].steer,.2);
  advance(70);
  for(const patch of [{seq:1},{seq:2,round:round-10},{seq:2,brake:true},{seq:undefined}]){
    activity.receive(a,{...cmd,steer:.8,...patch});assert.equal(cars[0].steer,.2);
  }
  activity.receive(a,{...cmd,seq:2,steer:.4});assert.equal(cars[0].steer,.4);
  assert.equal(cars[1].steer,0);
});
