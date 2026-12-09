import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { mazeWaymarks, mazeFinish, mazeStart, mazeWalls } from '../src/accra-park-layout.js';
import { createParkMaze } from './park-maze.mjs';
import { createMazeBoard } from './park-maze-board.mjs';

const monday=Date.parse('2026-11-30T12:00:00Z');
const mazeCheckpoints=mazeWaymarks(monday);
const between=point=>mazeWalls.some(w=>Math.abs(point[0]-w.x)<w.w/2 && Math.abs(point[1]-w.z)<w.d/2);
function route(start,end){
  const key=point=>point.join(',');
  const queue=[start], previous=new Map([[key(start),null]]);
  for(const point of queue){
    if(key(point)===key(end)){
      const path=[];
      for(let next=point;next;next=previous.get(key(next)))path.unshift(next);
      return path;
    }
    for(const [dx,dz] of [[0,-4],[4,0],[0,4],[-4,0]]){
      const next=[point[0]+dx,point[1]+dz];
      if(next[0]<10||next[0]>42||next[1]<118||next[1]>154||previous.has(key(next)))continue;
      if(between([point[0]+dx/2,point[1]+dz/2]))continue;
      previous.set(key(next),point);queue.push(next);
    }
  }
  throw Error('No path');
}
function fixture(){
  let now=monday;
  const scores=[];
  const room={};
  const points=p=>[p.at[0],p.at[2]];
  const player=name=>({room,name,at:[mazeStart[0],0,mazeStart[1]],socket:[]});
  const engine=createParkMaze({now:()=>now,send:(socket,packet)=>socket.push(packet),requestBoard(){},record:score=>scores.push(score)});
  const move=(p,x,z,delay=250)=>{
    now+=delay;p.at=[x,0,z];engine.track(p,p.at);
  };
  function walk(p, target){
    const [x,z]=points(p), dx=target[0]-x,dz=target[1]-z,length=Math.hypot(dx,dz),steps=Math.ceil(length/.86);
    for(let n=1;n<=steps;n++)move(p,x+dx*n/steps,z+dz*n/steps);
  }
  function through(p, start, targets){
    let from=start;
    for(const to of targets){
      for(const step of route(from,to).slice(1))walk(p,step);
      from=to;
    }
  }
  const send=(p,t)=>engine.receive(p,{t:'maze-'+t});
  return {scores,player,move,walk,through,send,engine};
}

test('a solo runner records one score only after visiting all three waymarks and exiting',()=>{
  const f=fixture(), a=f.player('Ama'), entrance=[26,118], exit=[38,154];
  f.send(a,'solo');f.walk(a,entrance);
  f.through(a,entrance,[exit]);f.walk(a,mazeFinish);
  assert.equal(f.scores.length,0);
  f.walk(a,exit);
  f.through(a,exit,[...mazeCheckpoints,exit]);f.walk(a,mazeFinish);
  assert.equal(f.scores.length,1);
  assert.equal(a.socket.at(-1).phase,'finished');
  assert.deepEqual(f.scores[0].names,['Ama']);
});

test('teammates share waymarks and must both reach the finish gate',()=>{
  const f=fixture(), a=f.player('Ama'), b=f.player('Kojo'), entrance=[26,118], exit=[38,154];
  f.send(a,'team');f.send(a,'go');assert.equal(a.socket.at(-1).t,'maze-note');
  f.send(b,'team');f.send(a,'go');
  f.walk(a,entrance);f.walk(b,entrance);
  f.through(a,entrance,[mazeCheckpoints[0],mazeCheckpoints[1],exit]);
  f.through(b,entrance,[mazeCheckpoints[2],exit]);
  assert.equal(a.socket.at(-1).collected,3);
  f.walk(a,mazeFinish);assert.equal(f.scores.length,0);
  f.walk(b,mazeFinish);
  assert.equal(a.socket.at(-1).phase,'finished');
  assert.equal(b.socket.at(-1).phase,'finished');
  assert.deepEqual(f.scores[0].names,['Ama','Kojo']);
});

test('a jump across the course or a teammate leaving ends the run',()=>{
  const f=fixture(), a=f.player('Ama'), b=f.player('Kojo');
  f.send(a,'solo');f.move(a,...mazeFinish);
  assert.equal(a.socket.at(-1).phase,'stopped');
  f.walk(a,mazeStart);
  f.send(a,'team');f.send(b,'team');f.send(a,'go');
  f.engine.leave(b);assert.match(a.socket.at(-1).reason,/teammate disconnected/);
  assert.equal(f.scores.length,0);
});

test('leaderboard persists fast times and rotates by Accra week',()=>{
  const dir=mkdtempSync(join(tmpdir(),'park-board-'));
  try{
    const path=join(dir,'board.json'), store=createMazeBoard(path);
    const score={course:'accra-hedge-1',mode:'solo',ms:59321,names:['Ama']};
    assert.equal(store.save(monday,score),true);
    store.save(monday,{...score,ms:61232});
    store.save(monday,{...score,mode:'team',names:['Ama','Kojo'],ms:48482});
    const reload=createMazeBoard(path);
    assert.deepEqual(reload.board(monday).solo,[{names:['Ama'],ms:59321}]);
    assert.equal(reload.board(monday).team[0].ms,48482);
    assert.deepEqual(reload.board(monday+604800000).solo,[]);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
