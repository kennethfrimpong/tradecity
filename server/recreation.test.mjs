import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTerraceGames } from './terrace-games.mjs';
import { createTrotroDispatch } from './trotro-dispatch.mjs';
import { ludoCell, ludoTrack, newTableGame, npcTableMove, owareMoves, tableMove } from '../src/terrace-rules.js';
import { parkGameTables } from '../src/accra-park-layout.js';
import { dispatchArrival, dispatchStops } from '../src/dispatch-route.js';

test('Oware sows counterclockwise, feeds an empty opponent and skips a grand slam', () => {
  const state=newTableGame('oware',2);
  assert.equal(tableMove(state,0,{kind:'pit',index:0}),true);
  assert.deepEqual(state.pits,[0,5,5,5,5,4,4,4,4,4,4,4]);
  state.turn=0;
  state.pits=[0,0,0,0,1,4,0,0,0,0,0,0];
  assert.deepEqual(owareMoves(state),[5]);
  state.pits=[4,0,0,0,0,1,1,0,0,0,0,0];
  tableMove(state,0,{kind:'pit',index:5});
  assert.equal(state.pits[6],2);
  assert.equal(state.score[0],0);
  for(let i=0;i<8;i++){
    const round=newTableGame('oware',2);
    for(let turns=0;round.winner===null&&turns<3000;turns++)assert.equal(tableMove(round,round.turn,npcTableMove(round)),true);
    assert.notEqual(round.winner,null);
    assert.equal(round.score[0]+round.score[1]+round.pits.reduce((a,b)=>a+b,0),48);
  }
});

test('Ludo has a unique circuit, exact home, safe squares and captures', () => {
  assert.equal(new Set(ludoTrack.map(p=>p.join(','))).size,52);
  for(let seat=0;seat<4;seat++)assert.deepEqual(ludoCell(seat,56,0),[7,7]);
  const state=newTableGame('ludo',4);
  const play=(kind,index,roll=1)=>tableMove(state,state.turn,{kind,index},()=>roll);
  assert.equal(play('roll',null,6),true);
  assert.equal(play('token',0),true);
  assert.equal(state.tokens[0][0],0);
  assert.equal(state.turn,0);
  state.tokens[1][0]=42;
  play('roll',null,3);
  play('token',0);
  assert.equal(state.tokens[1][0],-1);
  state.turn=0;
  state.tokens[0]=[56,56,56,53];
  play('roll',null,3);
  assert.equal(play('token',3),true);
  assert.equal(state.winner,0);
});

function fixture(positions){
  const room={players:new Map()};
  const players=positions.map((at,index)=>({at,name:'Player '+index,id:index+1,room,socket:[]}));
  for(const player of players)room.players.set(player.id,player);
  return {room,players,send:(socket,message)=>socket.push(structuredClone(message))};
}
const last=(p,t)=>p.socket.findLast(m=>m.t===t);

test('shared Ludo fills slots with NPCs and accepts only the current revised move', () => {
  let time=0;
  const {x,z}=parkGameTables.find(table=>table.tableId==='ludo-a');
  const {room,players:[a,b],send}=fixture([[x,0,z],[x+1,0,z]]);
  const games=createTerraceGames(send,{now:()=>time,roll:()=>6});
  for(const p of [a,b])games.receive(p,{t:'table-join',game:'ludo'});
  games.receive(a,{t:'table-start',fill:true});
  const move={t:'table-move',kind:'roll',revision:0};
  games.receive(b,move);
  assert.equal(last(a,'table-state').round.revision,0);
  games.receive(a,move);
  games.receive(a,move);
  assert.equal(last(b,'table-state').round.revision,1);
  assert.equal(last(b,'table-state').players.length,4);
  games.receive(a,{t:'table-move',kind:'token',index:0,revision:1});
  assert.equal(last(b,'table-state').round.tokens[0][0],0);
  time+=700;
  games.tick(room,time);
  games.leave(b);
  assert.equal(last(a,'table-state').phase,'idle');
});

test('two Chess tables in one room start independent clocks and rank a checkmate', () => {
  let time=100;
  const [west,east]=parkGameTables.filter(table=>table.id==='chess');
  const at=table=>[table.x,0,table.z];
  const {room,players:[a,b,c,d],send}=fixture([at(west),at(west),at(east),at(east)]);
  const results=[];
  const games=createTerraceGames(send,{now:()=>time,record:(players,game,winner)=>results.push({players,game,winner})});
  games.receive(a,{t:'table-join',game:'chess',table:east.tableId});
  assert.equal(a.terraceTable,undefined);
  for(const [players,table] of [[[a,b],west],[[c,d],east]]){
    for(const p of players)games.receive(p,{t:'table-join',game:'chess',table:table.tableId});
    games.receive(players[0],{t:'table-start'});
  }
  const move=(p,from,to,revision)=>games.receive(p,{t:'table-move',kind:'chess',from,to,revision});
  move(a,'e2','e5',0);
  assert.equal(last(a,'table-state').round.revision,0);
  time+=1_000;
  move(a,'f2','f3',0);
  assert.equal(last(a,'table-state').round.clock.remaining[0],604_000);
  move(b,'e7','e5',1);
  move(a,'g2','g4',2);
  move(b,'d8','h4',3);
  assert.equal(last(a,'table-state').round.result,'Checkmate');
  assert.equal(last(a,'table-state').round.winner,1);
  assert.deepEqual(results[0],{players:[a,b],game:'chess',winner:1});
  assert.equal(last(c,'table-state').round.revision,0);
  time+=600_000;games.tick(room,time);
  assert.equal(last(c,'table-state').round.result,'Time expired');
  assert.equal(last(d,'table-state').round.winner,1);
});

test('driver and mate complete three stops and collect each fare once', () => {
  let time=1;
  const {x,z}=dispatchArrival;
  const {room,players:[a,b],send}=fixture([[x,0,z],[x,0,z]]);
  const dispatch=createTrotroDispatch(send,()=>{},{now:()=>time});
  const action=(player,action)=>dispatch.receive(player,{t:'dispatch-action',action});
  dispatch.receive(a,{t:'dispatch-claim',role:'driver'});
  dispatch.receive(b,{t:'dispatch-claim',role:'mate'});
  dispatch.receive(a,{t:'dispatch-start'});
  assert.equal(a.dispatchCrew,true);
  action(a,'floor');
  assert.equal(last(b,'dispatch-state').state.open,false);
  const tick=(input=0)=>{
    dispatch.receive(a,{t:'dispatch-control',input});
    time+=100;
    dispatch.tick(room,time,.1);
  };
  for(let stop=0;stop<3;stop++){
    if(stop===2){
      action(b,'floor');
      action(b,'alight');
      action(b,'floor');
      action(b,'ready');
      break;
    }
    if(stop===1){
      action(b,'floor');
      action(b,'alight');
    }
    for(const command of stop===0?['call','floor','board','floor']:['call','board','floor'])action(b,command);
    action(b,'fares');
    action(b,'fares');
    action(b,'ready');
    for(let i=0;i<250;i++){
      tick(1);
      if(i===1){
        tick(-1);
        action(b,'signal');
      }
      if(last(a,'dispatch-bus').bus.phase==='stop')break;
    }
    assert.ok(Math.abs(last(a,'dispatch-bus').bus.x-dispatchStops[stop+1].x)<1);
  }
  assert.equal(a.dispatchCrew,false);
  assert.equal(last(a,'dispatch-exit').summary.boarded,8);
  assert.equal(last(b,'dispatch-exit').summary.fares,2000);
  assert.equal(last(b,'dispatch-exit').summary.count,0);
});

test('choosing to leave a live Chess match resigns it, while a dropped connection records nothing', () => {
  let time=100;
  const [west]=parkGameTables.filter(table=>table.id==='chess');
  const at=[west.x,0,west.z];
  const results=[];
  const open=()=>{
    const {room,players:[a,b],send}=fixture([at,at]);
    const games=createTerraceGames(send,{now:()=>time,record:(players,game,winner)=>results.push({players,game,winner})});
    for(const p of [a,b])games.receive(p,{t:'table-join',game:'chess',table:west.tableId});
    games.receive(a,{t:'table-start'});
    return {games,a,b,room};
  };
  const first=open();
  first.games.receive(first.a,{t:'table-leave',resign:true});
  assert.equal(last(first.b,'table-state').round.winner,1);
  assert.equal(last(first.b,'table-state').round.result,'Player 0 resigned');
  assert.equal(last(first.a,'table-state').phase,'idle');
  assert.deepEqual(results.map(r=>r.winner),[1]);
  const second=open();
  second.games.leave(second.b);
  assert.equal(last(second.a,'table-state').phase,'idle');
  assert.equal(results.length,1);
});

test('a flag only wins when the opponent still has mating material', async () => {
  const { expireChessClock } = await import('../src/terrace-rules.js');
  const flagged=fen=>{
    const round=newTableGame('chess',2,0);
    round.chess.load(fen);
    round.turn=round.chess.turn()==='w'?0:1;
    expireChessClock(round,round.clock.remaining[round.turn]);
    return round.winner;
  };
  assert.equal(flagged('4k3/8/8/8/8/8/8/4K2Q w - - 0 1'),-1);
  assert.equal(flagged('4k3/8/8/8/8/8/8/2n1K3 w - - 0 1'),-1);
  assert.equal(flagged('4k3/8/8/8/8/8/P7/2n1K3 w - - 0 1'),1);
  assert.equal(flagged('4k3/8/8/8/8/8/8/2r1K3 w - - 0 1'),1);
});
