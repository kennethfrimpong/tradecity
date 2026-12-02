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
  const {x,z}=parkGameTables[1];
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
