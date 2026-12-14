import {test} from 'node:test';
import assert from 'node:assert/strict';
import {arenaResult,matchClock} from '../src/arena-network.js';

test('clock tolerates missed updates, delayed snapshots and clock correction without rewinding',()=>{
  let t=110;
  const clock=matchClock(()=>t);
  clock.sync(10000,220);
  assert.equal(clock.now(),10110);
  t+=1500;clock.sync(10500,220);
  assert.equal(clock.now(),11610);
  t+=3100;const before=clock.now();
  clock.sync(13000,220);assert.equal(clock.now(),before);
  t+=100;clock.sync(14700,220);assert.equal(clock.now(),14810);
  clock.sync(1000,800,true);assert.equal(clock.now(),1110);
});

test('only tied leaders get a draw and unfinished boats cannot win',()=>{
  const scores=[{i:1,score:5},{i:2,score:5},{i:0,score:2}];
  assert.equal(arenaResult('beat',scores,2).outcome,'draw');
  assert.equal(arenaResult('beat',scores,0).outcome,'loss');
  const racers=[{i:0,time:89},{i:1,time:89,dnf:true}];
  assert.equal(arenaResult('boat',racers,0).outcome,'win');
  assert.equal(arenaResult('boat',racers,1).outcome,'loss');
  racers[0].dnf=true;
  assert.equal(arenaResult('boat',racers,0).outcome,'loss');
});
