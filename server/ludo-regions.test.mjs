import {test} from 'node:test';
import assert from 'node:assert/strict';
import {endTimedLudo,ludoScore,newTableGame,playableDice,npcTableMove,tableMove,ludoMoves,forcedLudoMove,ludoSafeCells,ludoTrack} from '../src/terrace-rules.js';
import {createTerraceGames} from './terrace-games.mjs';
import {parkGameTables} from '../src/accra-park-layout.js';

const start=()=>newTableGame('ludo',4,undefined,'medium','NG');
const roll=(s,...dice)=>tableMove(s,s.turn,{kind:'roll'},()=>dice.shift());
const play=(s,index,die)=>tableMove(s,s.turn,{kind:'token',index,die});
test('Nigerian opening pairs use the six first, double six rewards only after both moves',()=>{
  const s=start();
  roll(s,2,6);
  assert.deepEqual(playableDice(s),[6]);
  assert.ok(forcedLudoMove(s));
  assert.equal(play(s,0,2),false);
  assert.ok(play(s,0,6));assert.ok(play(s,0,2));
  assert.equal(s.turn,1);assert.equal(s.tokens[0][0],2);
  roll(s,6,6);play(s,0,6);
  assert.equal(forcedLudoMove(s),null);
  assert.ok(play(s,1,6));assert.equal(s.turn,1);assert.equal(s.die,null);
  roll(s,3,4);assert.equal(forcedLudoMove(s),null);
  assert.ok(play(s,0,4));assert.ok(!play(s,1,4));assert.ok(play(s,1,3));
  assert.deepEqual(s.tokens[1],[4,3,-1,-1]);assert.equal(s.turn,2);
});
test('Nigeria captures on former stars, banks the attacker and blocks stacks',()=>{
  const s=start(),cell=ludoTrack.indexOf(ludoSafeCells[1]);
  s.tokens[0]=[cell-1,56,56,56];s.tokens[1][2]=(cell+39)%52;
  roll(s,1,2);assert.ok(play(s,0,1));assert.equal(s.winner,0);
  assert.equal(s.tokens[1][2],-1);assert.equal(s.last.banked,true);
  const b=start();b.tokens[0][0]=14;b.tokens[1]=[2,2,-1,-1];
  roll(b,1,4);assert.equal(b.turn,1);assert.equal(b.die,null);
});
test('Nigeria allows either order only when the other die can still play',()=>{
  const s=start();s.tokens[0]=[51,54,56,56];roll(s,2,4);
  assert.deepEqual(ludoMoves(s).map(m=>m.index),[1]);
  assert.ok(!play(s,0,2));assert.ok(play(s,0,4));assert.ok(play(s,1,2));
});
test('Bot rounds end with valid legal turns in both presets',()=>{
  let seed=717;
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(const region of ['GH','NG'])for(let i=0;i<20;i++){
    const s=newTableGame('ludo',4,undefined,'advanced',region);
    for(let n=0;n<4000&&s.winner===null;n++)assert.ok(tableMove(s,s.turn,npcTableMove(s,rng),()=>1+Math.floor(6*rng())));
    assert.ok(s.winner!==null);assert.deepEqual(s.tokens[s.winner],[56,56,56,56]);
  }
});
test('Host locks shared rules before turn one and a reconnect preserves unused die',()=>{
  const {x,z}=parkGameTables.find(t=>t.tableId==='ludo-a'),room={players:new Map(),held:new Map()};
  const player=id=>({at:[x,0,z],id,room,name:'P'+id,socket:[],resume:'ticket'+id});
  const a=player(1),b=player(2);
  let now=1;
  const games=createTerraceGames((sock,m)=>sock.push(structuredClone(m)),{now:()=>now,roll:()=>6});
  for(const p of [a,b]){room.players.set(p.id,p);games.receive(p,{t:'table-join',game:'ludo'});}
  games.receive(a,{t:'table-region',region:'NG'});games.receive(b,{t:'table-region',region:'GH'});
  assert.equal(b.socket.findLast(m=>m.t==='table-state').region,'NG');
  games.receive(a,{t:'table-start',fill:true});games.receive(a,{t:'table-region',region:'GH'});
  games.receive(a,{t:'table-move',kind:'roll',revision:0});
  now=2200;games.tick(room,now);
  room.held.set(a.resume,{});games.leave(a);const next=player(3);games.reconnect(next,a.resume);
  const {round}=next.socket.at(-1);
  assert.equal(round.region,'NG');assert.deepEqual(round.dice,[6]);assert.equal(round.revision,2);
});
test('Only the verified account can set a custom table. Guests see the rules and can join for free.',()=>{
  const {x,z}=parkGameTables.find(t=>t.tableId==='ludo-a'),room={players:new Map(),held:new Map()};
  const player=id=>({at:[x,0,z],id,room,name:'P'+id,socket:[],resume:'ticket'+id});
  const a=player(1),b=player(2);
  for(const p of [a,b])room.players.set(p.id,p);
  const preset={region:'NG',name:'Side street',side:true,stars:false,back:true,bank:false};
  let time=1;
  const games=createTerraceGames((socket,m)=>socket.push(structuredClone(m)),{now:()=>time,
    verifyPreset:value=>value==='private-ticket'?{preset,account:7,expires:time+5}:null});
  const request={t:'table-join',game:'ludo',region:'private-ticket'};
  for(const account of [null,5]){
    a.account=account;games.receive(a,request);
    assert.equal(a.socket.at(-1).t,'table-note');
  }
  a.account=7;
  games.receive(a,request);
  games.receive(b,{t:'table-join',game:'ludo'});
  assert.deepEqual(b.socket.findLast(m=>m.t==='table-state').preset,preset);
  time=10;
  games.receive(a,{t:'table-start'});
  assert.equal(a.socket.at(-1).t,'table-note');
  games.receive(a,{t:'table-region',region:request.region});
  games.receive(a,{t:'table-start'});
  const state=b.socket.findLast(m=>m.t==='table-state');
  assert.equal(state.unranked,true);
  assert.deepEqual(state.round.preset,preset);
  assert.equal(JSON.stringify(b.socket).includes(request.region),false);
});
test('Every combination of custom toggles supports legal moves to completion',()=>{
  let seed=312;
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(const region of ['GH','NG'])for(let mask=0;mask<16;mask++){
    const s=newTableGame('ludo',4,undefined,'advanced',region);
    s.preset={region,stars:!!(mask&1),bank:!!(mask&2),side:!!(mask&4),back:!!(mask&8)};
    for(let n=0;n<4000&&s.winner===null;n++)assert.ok(tableMove(s,s.turn,npcTableMove(s,rng),()=>1+Math.floor(6*rng())),region+mask);
    assert.notEqual(s.winner,null);
  }
});

test('a timed result explains the winner using the same progress as the tiebreaker',()=>{
  const s=start();
  s.tokens=[[12,24,-1,-1],[14,25,-1,-1],[0,-1,-1,-1],[42,33,4,-1]];
  assert.equal(ludoScore(s,3),'0/4');
  endTimedLudo(s);
  assert.equal(s.winner,3);
  assert.equal(ludoScore(s,3),'0/4 · 82 spaces');
  assert.equal(ludoScore(s,2),'0/4 · 1 space');
  const second=start();
  second.tokens=[[56,-1,-1,-1],[55,54,53,52]];
  endTimedLudo(second);
  assert.equal(second.winner,0);
  assert.equal(ludoScore(second,0),'1/4 · 0 spaces');
  const draw=start();
  endTimedLudo(draw);
  assert.equal(draw.winner,-1);
});
