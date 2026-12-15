import assert from 'node:assert/strict';
import { test } from 'node:test';
import { diceFlick, diceToss, warmLudoDice } from '../src/ludo-dice-physics.js';
import { parkGameTables } from '../src/accra-park-layout.js';
import { createTerraceGames } from './terrace-games.mjs';

await warmLudoDice();

test('Ludo generates one authoritative toss for two submissions at the same revision', ()=>{
  const layout=parkGameTables.find(table=>table.tableId==='ludo-c');
  const room={players:new Map()};
  const players=[0,1].map(id=>({id,name:'Player '+id,at:[layout.x,0,layout.z],room,socket:[]}));
  for(const player of players)room.players.set(player.id,player);
  let rolls=0;
  const game=createTerraceGames((socket,packet)=>socket.push(structuredClone(packet)),{
    physicalDice(input){
      rolls++;
      const seed=129377,flick=diceFlick(input);
      return {face:diceToss(seed,flick).face,launch:{seed,flick}};
    },
  });
  for(const player of players)game.receive(player,{t:'table-join',game:'ludo',table:layout.tableId});
  game.receive(players[0],{t:'table-start',fill:true});
  const move={t:'table-move',kind:'roll',revision:0,flick:[432,-70],face:6};
  game.receive(players[1],move);
  game.receive(players[0],move);
  game.receive(players[0],move);
  assert.equal(rolls,1);
  const updates=players.map(player=>player.socket.findLast(packet=>packet.t==='table-state'));
  const {last,revision}=updates[0].round;
  assert.equal(revision,1);
  assert.deepEqual(updates[1].round.last,last);
  assert.deepEqual(last.launch.flick,[100,-70]);
  const replay=diceToss(last.launch.seed,last.launch.flick,true);
  assert.equal(replay.face,last.roll);
  assert.ok(replay.frames.length>20);
});

test('automatic moves preserve a choice of pieces and reverse captures',async()=>{
  const {forcedLudoMove,newTableGame}=await import('../src/terrace-rules.js');
  const s=newTableGame('ludo',4);
  assert.equal(forcedLudoMove(s),null);
  s.die=6;
  assert.equal(forcedLudoMove(s).index,0);
  s.tokens[0]=[10,-1,-1,-1];
  assert.equal(forcedLudoMove(s),null);
  s.die=3;
  assert.equal(forcedLudoMove(s).index,0);
  s.tokens[1][0]=46;
  assert.equal(forcedLudoMove(s),null);
});

test('the room moves a forced piece once, after the die settles',()=>{
  const layout=parkGameTables.find(t=>t.tableId==='ludo-c');
  const room={players:new Map()};
  const p={id:1,name:'Player',at:[layout.x,0,layout.z],room,socket:[],chair:{table:layout.tableId,practice:true}};
  room.players.set(p.id,p);
  const game=createTerraceGames((socket,packet)=>socket.push(structuredClone(packet)),{physicalDice:()=>6});
  game.receive(p,{t:'table-practice',game:'ludo',table:layout.tableId});
  game.receive(p,{t:'table-move',kind:'roll',revision:0});
  const {round,nextMove}=p.terraceTable;
  game.tick(room,nextMove-1);
  assert.equal(round.revision,1);
  game.tick(room,nextMove);
  game.tick(room,nextMove+1);
  assert.equal(round.revision,2);
  assert.deepEqual(round.tokens[0],[0,-1,-1,-1]);
});

test('practice is untimed by default and selected limits produce an explicit score',()=>{
  for(const minutes of [0,15]){
    const layout=parkGameTables.find(t=>t.tableId==='ludo-c');
    const room={players:new Map()},events=[];
    const p={id:1,name:'Player',at:[layout.x,0,layout.z],room,chair:{practice:true,table:layout.tableId}};
    room.players.set(p.id,p);
    const games=createTerraceGames((_,packet)=>events.push(structuredClone(packet)),{now:()=>5});
    games.receive(p,{t:'table-practice',game:'ludo',table:layout.tableId,minutes});
    p.terraceTable.round.tokens[1][0]=56;
    games.tick(room,61*60000);
    const last=events.findLast(m=>m.t==='table-state');
    assert.equal(last.phase,minutes?'finished':'playing');
    if(minutes)assert.equal(last.round.winner,1);
    else assert.ok(p.terraceTable);
  }
});
