import test from 'node:test';
import assert from 'node:assert/strict';
import {paymentCheck} from '../src/payment-check.js';
import {audioJobs} from '../src/audio-jobs.js';

test('verification uses one bounded series, stops on close and never overlaps manual retries',()=>{
  let checks=0,active=true;
  const jobs=new Map();
  const run=()=>{const [key,fn]=[...jobs][0];jobs.delete(key);fn();};
  const checker=paymentCheck(()=>active,()=>{checks++;checker.next();},{
    schedule:(fn,ms)=>{jobs.set(ms,fn);return ms;},cancel:id=>jobs.delete(id)
  });
  checker.next();checker.next();
  assert.equal(jobs.size,1);
  run();run();run();run();
  assert.equal(checks,4);
  assert.equal(jobs.size,0);
  const manual=paymentCheck(()=>active,()=>checks++,{
    schedule:fn=>{jobs.set(1,fn);return 1;},cancel:id=>jobs.delete(id)
  });
  manual.next();manual.stop();assert.equal(jobs.size,0);
  manual.next();active=false;run();
  assert.equal(checks,4);
});
test('sound decoding is bounded per file and failed downloads release their slots',async()=>{
  let peak=0,n=0;
  const enqueue=audioJobs();
  const result=await Promise.allSettled(Array.from({length:35},(_,i)=>enqueue(async()=>{
    peak=Math.max(peak,++n);await new Promise(resolve=>setImmediate(resolve));n--;
    if(i%10===0)throw new Error('offline');
  })));
  assert.equal(peak,4);
  assert.equal(result.filter(r=>r.status==='fulfilled').length,31);
});

import {dailyGames,finishGame,gameId} from '../src/daily-games.js';
import {gameGroups} from '../src/game-directory.js';
test('daily challenge counts different games once, handles local rollover and records all 21 venues',()=>{
  const at=d=>new Date(2026,11,d,22);
  const games=gameGroups.flatMap(g=>g.games.map(row=>gameId(row.arrival)));
  assert.equal(new Set(games).size,21);
  assert.equal(finishGame('watch',at(12)),undefined);
  assert.equal(finishGame('ludo',at(12)).today.length,1);
  assert.equal(finishGame('ludo',at(12)),undefined);
  assert.equal(finishGame('hide_and_seek',at(12)).today.length,2);
  assert.equal(finishGame('hedge_maze',at(12)).streak,1);
  for(const game of games)finishGame(game,at(12));
  assert.equal(dailyGames(at(12)).seen.length,21);
  assert.equal(dailyGames(at(13)).today.length,0);
  for(const game of ['ludo','dame','chess'])finishGame(game,at(13));
  assert.equal(dailyGames(at(13)).streak,2);
  assert.equal(dailyGames(at(15)).streak,0);
  assert.equal(dailyGames(at(15)).seen.length,21);
});
