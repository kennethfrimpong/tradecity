import test from 'node:test';
import assert from 'node:assert/strict';
import { rangeDay,rangeResult } from '../src/range-challenge.js';
import { golfRange,simulateGolfShot } from '../src/lakeside-golf-rules.js';

test('all 61 daily targets can be reached using whole power steps',()=>{
  const distances=[];
  for(const club of ['iron','wood','wedge']){
    for(let power=10;power<=100;power++){
      const shot=simulateGolfShot(golfRange,golfRange.tee,{club,power,angle:0},true);
      if(!shot.penalty)distances.push(shot.frames.at(-1)[0]-golfRange.tee[0]);
    }
  }
  const goals=new Set();
  for(let i=0;i<61;i++){
    const target=rangeDay(i*86400000);
    goals.add(target.distance);
    assert.ok(distances.some(d=>rangeResult(target,d,0).hit));
  }
  assert.equal(goals.size,61);
});

test('best includes lateral error and resets at UTC midnight',()=>{
  const today=rangeDay(Date.UTC(2026,11,11,23,59,59));
  const tomorrow=rangeDay(Date.UTC(2026,11,12));
  const first=rangeResult(today,today.distance,1.5);
  assert.equal(first.hit,true);
  const second=rangeResult(today,today.distance-3,4,first.best);
  assert.equal(second.hit,false);assert.equal(second.error,5);
  assert.deepEqual(second.best,first.best);
  assert.equal(rangeResult(tomorrow,tomorrow.distance+6,0,second.best).best.error,6);
});
