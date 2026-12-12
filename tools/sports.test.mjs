import assert from 'node:assert/strict';
import test from 'node:test';
import { warmLudoDice } from '../src/ludo-dice-physics.js';
import { startEvent,playEvent,npcAction } from '../src/park-event-rules.js';
import { rack,simulateRoll,scoreRoll,totalScore } from '../src/sunset-lanes.js';
import { advanceRace,drive,lapLength,trackAt } from '../src/palm-circuit.js';
await warmLudoDice();

test('ten-pin scoring covers strikes, spares, open frames and the last rack',()=>{
  const perfect=startEvent('bowling','solo',0);
  for(let i=0;i<12;i++){
    assert.equal(perfect.winner,null);
    assert.equal(scoreRoll(perfect,0),'Strike!');
  }
  assert.equal(perfect.winner,0);
  assert.deepEqual(perfect.score,[300]);
  const five=startEvent('bowling','solo',0);
  for(let i=0;i<10;i++){
    scoreRoll(five,31);
    assert.equal(scoreRoll(five,0),'Spare!');
  }
  scoreRoll(five,31);
  assert.deepEqual(five.score,[150]);
  assert.equal(totalScore([[10],[8,2],[6,3]]),45);
  const last=startEvent('bowling','solo',0);
  last.frame=9;
  last.cards[0].fill([0,0],0,9);
  scoreRoll(last,0);
  scoreRoll(last,7);
  assert.equal(last.mask,7);
  assert.equal(scoreRoll(last,0),'Spare!');
  assert.deepEqual(last.score,[20]);
});

test('a rack is shared through the second roll then reset for each of four players',()=>{
  const s=startEvent('bowling','multiplayer',0,undefined,4);
  for(let f=0;f<10;f++)for(let i=0;i<4;i++){
    assert.equal(s.turn,i);assert.equal(s.frame,f);
    assert.equal(s.mask,rack);
    scoreRoll(s,3);assert.equal(s.mask,3);
    scoreRoll(s,1);
  }
  assert.equal(s.winner,-1);
  assert.deepEqual(s.score,[90,90,90,90]);
});
test('ball replay agrees with server, validates shots, and keeps gutter balls off the pins',()=>{
  const s=startEvent('bowling','npc',0);
  const move={kind:'bowl',aim:0,hook:0,power:80,standing:0,score:300};
  assert.equal(playEvent(s,1,move),false);
  for(const invalid of [{aim:'4'},{power:101},{hook:41},{aim:NaN}]){
    assert.equal(playEvent(s,0,{...move,...invalid}),false);
  }
  const replay=simulateRoll({...move,mask:rack},true);
  assert.ok(replay.frames.length>30);
  assert.ok(playEvent(s,0,move));
  assert.equal(s.mask,replay.standing);assert.notEqual(s.mask,rack);
  assert.ok(playEvent(s,0,{...move,aim:70}));
  assert.equal(s.last.label,'Gutter');
  assert.equal(s.turn,1);
  assert.ok(playEvent(s,1,npcAction(s,()=>.5)));
});
test('closed circuit, rolling countdown, stale controls, steering and no automatic driving',()=>{
  assert.deepEqual(trackAt(0),trackAt(lapLength));
  assert.ok(lapLength>600&&lapLength<800);
  const state=startEvent('kart','solo',0);
  const gas={gas:true,steer:0,brake:false,v:300,s:5000};
  const car=state.cars[0];
  drive(state,0,gas,7000);
  advanceRace(state,7000);assert.equal(car.v,0);
  advanceRace(state,8100);assert.equal(car.gas,false);
  assert.ok(car.s<10);
  const yaw=car.yaw;
  drive(state,0,{...gas,steer:1},8100);advanceRace(state,8400);
  assert.ok(car.yaw>yaw);
  for(let t=8500;t<15000;t+=100){
    drive(state,0,gas,t);advanceRace(state,t);
    assert.ok(Math.abs(car.lane)<=7.1);
  }
  assert.ok(car.impact);
  assert.equal(car.finish,null);
});
test('races end after the finish grace period or when all eight drivers time out',()=>{
  for(const laps of [3,5,10]){
    const s=startEvent('kart','npc',0,undefined,2,'medium',undefined,{laps});
    assert.equal(s.laps,laps);
    for(let t=0;t<laps*100000+8000&&s.winner===null;t+=100)advanceRace(s,t);
    assert.equal(s.winner,1);assert.equal(s.cars[0].finish,null);
    assert.equal(s.cars[1].completed,laps);
    assert.ok(Math.abs(s.deadline-s.cars[1].finish-30000)<1);
  }
  const idle=startEvent('kart','multiplayer',0,undefined,8);
  assert.equal(idle.cars.length,8);
  advanceRace(idle,308000);assert.equal(idle.winner,-1);
});

test('analogue steering accepts partial lock and rejects malformed commands',()=>{
  const s=startEvent('kart','solo',0);
  for(const steer of [.33,2,NaN,null,'1',Infinity])drive(s,0,{gas:true,brake:false,steer},7050);
  assert.equal(s.cars[0].steer,.33);
});
test('position and snapshot packets round-trip across the southern extension',async()=>{
  const {encodePosition,decodePosition,encodeSnapshot,decodeSnapshot}=await import('../server/protocol.mjs');
  for(const z of [-65,0,194.99,195,195.01,247.9,327.68,414.99,415]){
    const at=[125.04,5.4,z,1,4,1];
    assert.deepEqual(decodePosition(encodePosition(...at)),at);
    assert.deepEqual(decodeSnapshot(encodeSnapshot([[16,...at]])),[[16,...at]]);
  }
});
