import test from 'node:test';
import assert from 'node:assert/strict';
import {arcadeMotion,dartBed,visitResult,hoopStep} from '../src/arcade-motion.js';
import {boatStep,newRun,gates} from '../src/regatta-motion.js';
import {marketWalk} from '../src/market-walk.js';
import {measuredBoards} from '../src/ad-board-layout.js';
import {gameGroups} from '../src/game-directory.js';
import {readFileSync} from 'node:fs';

test('rebound requires contact and a downward crossing is the only way to score',()=>{
  for(const [speed,made] of [[-2,true],[2,false]]){
    const ball={x:0,y:1.991,z:.98,vx:0,vy:speed,vz:0};
    hoopStep(ball,1/120);assert.equal(!!ball.made,made);
  }
  for(const [x,power,points] of [[0,.57,2],[0,.1,0],[1,.57,0]]){
    const s=arcadeMotion('hoops');s.step(1/120,x);s.fire(power);assert.equal(s.score,0);
    for(let i=0;i<220;i++)s.step(1/120);
    assert.equal(s.score,points);
  }
});
test('101 respects double finish, bull, misses and restoring the start of a busted visit',()=>{
  assert.equal(dartBed(0,.395).value,60);
  assert.equal(dartBed(0,0).value,50);
  assert.equal(dartBed(0,.8).value,0);
  assert.equal(visitResult(101,40,dartBed(0,.635),3).left,0);
  assert.equal(visitResult(101,20,dartBed(0,.52),2).left,101);
  assert.equal(visitResult(101,51,dartBed(0,0),2).bust,true);
});
test('table sports finish rallies without tunnelling or runaway velocities',()=>{
  for(const kind of ['football','hockey','tennis']){
    const s=arcadeMotion(kind);
    for(let n=0;n<120*120&&!s.done;n++){
      s.step(1/120,Math.sin(n/104));if(n%53===2)s.fire();
      assert.ok(Math.abs(s.p.x)<3&&Math.abs(s.p.z)<2);
    }
    assert.equal(Math.max(s.score,s.cpu),5,kind);
  }
});
import {fieldRound,distances} from '../src/east-field.js';
import {playInput} from '../src/play-input.js';
import {race,kartPresenter} from '../src/palm-circuit.js';
import {atEvent} from '../src/recreation-layout.js';
import {golfHeight,golfLocalPoint,golfClubFor,golfSurface,lakesideHoles,simulateGolfShot} from '../src/lakeside-golf-rules.js';
test('East Field advances every three hits and closes after twelve',()=>{
  const round=fieldRound();
  for(const d of [18,32,50,70])for(let n=0;n<3;n++){
    assert.equal(distances[round.level],d);round.land(0,0);
  }
  round.land(0,0);assert.equal(round.total,120);assert.ok(round.complete);
});
test('controller edge survives two held inputs, dead zone and long frames',()=>{
  const pad={axes:[.04,-1,0,.22]};
  const read=(b,old)=>playInput(pad,b,old,.8);
  const both={0:true,7:true},r={7:true};
  assert.ok(read(both,{}).press);assert.equal(read(r,both).release,false);
  const up=read({},r);assert.ok(up.release);assert.equal(up.dt,.05);
  assert.equal(up.x,0);assert.equal(up.y,-1);
});
test('kart presenter predicts missing frames without changing server state',()=>{
  const s={...race(1,50),winner:null,score:[0],elapsed:100,started:50,mode:'solo'};
  s.cars[0].v=9;
  const before=structuredClone(s),present=kartPresenter();
  const draw=t=>present(s,0,{steer:0,gas:true,brake:false},t,.016)[0].s;
  const a=draw(1000);assert.ok(draw(1016)>a);
  assert.deepEqual(s,before);
});
test('sand uses a lofted default even a few metres from the pin',()=>{
  const h=lakesideHoles[2],at=[117,9],club=golfClubFor(14,golfSurface(h,...at));
  assert.equal(club,'wedge');
  const sim=simulateGolfShot(h,at,{club,angle:-21,power:40},true);
  assert.ok(sim.frames.at(-1)[0]>124);
});
test('both hockey corners clear and the third basket moves with its scoring plane',()=>{
  for(const sign of [-1,1]){
    const s=arcadeMotion('hockey');s.delay=0;
    Object.assign(s.p,{x:.69*sign,z:1.22,vx:0,vz:0});
    for(let n=0;n<148;n++)s.step(1/120);
    assert.ok(s.p.z<.97);
  }
  const s=arcadeMotion('hoops');s.turn=2;s.step(.5);
  assert.ok(s.rim.x>.06);
  const p={x:.36,y:1.991,z:.98,vx:0,vy:-2,vz:0};
  hoopStep(p,1/120,{x:.36,vx:.1});assert.ok(p.made);
});
test('wildlife stalks both casual and racing boats, gives warning and can be evaded',()=>{
  for(const free of [true,false]){
    const s=newRun(free);let charge=false;
    for(let i=0;i<1200;i++){
      charge ||= s.hunter.phase==='charge';
      boatStep(s,1/90,charge?1:0,charge,false);
    }
    assert.ok(charge);assert.ok(!s.hunter.hit);assert.ok(!s.end);
  }
  const idle=newRun(true);
  for(let i=0;i<5000&&!idle.end;i++)boatStep(idle,1/90,0,false,false);
  assert.equal(idle.end,'fall');
});
test('marina requires ordered gates, has a recoverable turn and a terminal fall',()=>{
  const s=newRun();Object.assign(s,gates[1]);boatStep(s,.01,0,false,false);assert.equal(s.gate,0);
  s.grip=.3;boatStep(s,.05,0,false,true);assert.ok(s.grip>.3);
  for(let i=0;i<gates.length;i++){Object.assign(s,gates[i]);boatStep(s,.01,0,false,false);}
  assert.equal(s.end,'win');
  const f=newRun();f.v=26;
  for(let i=0;i<405;i++)boatStep(f,1/90,1,true,false);
  assert.equal(f.end,'fall');
});
test('unique measured signs and every directory entry has a first-play tour',()=>{
  assert.equal(marketWalk.length,12);
  assert.equal(new Set(measuredBoards.map(b=>b.id)).size,measuredBoards.length);
  const lessons=readFileSync(new URL('../src/first-play.js',import.meta.url),'utf8');
  for(const {arrival} of gameGroups.flatMap(g=>g.games)){
    const id=arrival.replace(/^(terrace-|arena-|park-)/,'').replace(/-a$/,'').replace('market-hide-seek','seek').replace('hedge-maze','maze');
    assert.ok(lessons.includes(id+':[')||lessons.includes("'"+id+"':["),id);
  }
});

test('golf admission follows the raised tee but rejects a different floor',()=>{
  const tee=lakesideHoles[0],x=-6.58,z=104.8;
  const y=golfHeight(tee,...golfLocalPoint(tee,x,z))+.05;
  assert.ok(y>.65);
  assert.ok(atEvent('golf',x,z,y));
  assert.ok(!atEvent('golf',x,z,y+2));
});

test('tennis is playable with coarse left, neutral and right controls',()=>{
  let hits=0;
  const game=arcadeMotion('tennis',cue=>{if(cue==='hit')hits++;});
  for(let i=0;i<10800&&!game.done;i++)game.step(1/120,Math.round(game.p.x*2)*.55);
  assert.ok(hits>=10);
  assert.ok(game.score>0);
});
