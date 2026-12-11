import test from 'node:test';
import assert from 'node:assert/strict';
import { golfStrokeLimit, golfWorldPoint, lakesideHoles, simulateGolfShot } from '../src/lakeside-golf-rules.js';
import { events, shotPace } from '../src/recreation-layout.js';
import { startEvent, playEvent } from '../src/park-event-rules.js';
import { createParkEvents } from './park-events.mjs';

test('a Lakeside swing reconstructs the same flight and result for every viewer',()=>{
  const hole=lakesideHoles[0];
  const shot={club:'driver',angle:5,power:68};
  const visual=simulateGolfShot(hole,hole.tee,shot,true);
  const score=simulateGolfShot(hole,hole.tee,shot);
  assert.deepEqual(visual.position,score.position);
  assert.equal(visual.duration,score.duration);
  assert.ok(visual.frames.some(([,height])=>height>10));
  assert.ok(visual.position[0]>50);
});

test('golf validates inputs, counts penalties, and holes a short putt',()=>{
  const round=startEvent('golf','solo',0);
  assert.equal(playEvent(round,0,{kind:'swing',club:'driver',power:999,angle:0}),false);
  assert.equal(playEvent(round,0,{kind:'swing',club:'wedge',power:60,angle:181}),false);
  assert.ok(playEvent(round,0,{kind:'swing',club:'driver',power:100,angle:180}));
  assert.ok(round.last.penalty);
  assert.equal(round.strokes[0],2);
  assert.deepEqual(round.positions[0],lakesideHoles[0].tee);
  const [x,z]=lakesideHoles[0].cup;
  round.positions[0]=[x-.44,z];
  assert.ok(playEvent(round,0,{kind:'swing',club:'putter',power:4,angle:0}));
  assert.ok(round.last.holed);
  assert.equal(round.cards[0][0],3);
  assert.equal(round.hole,1);
});

test('four golfers can rotate turns and finish a full scorecard',()=>{
  const match=startEvent('golf','multiplayer',0,Math.random,4);
  for(let count=0;match.winner===null&&count<lakesideHoles.length*4*golfStrokeLimit;count++){
    const seat=match.turn;
    assert.equal(playEvent(match,(seat+1)%4,{kind:'swing',club:'driver',power:80,angle:0}),false);
    const [x,z]=lakesideHoles[match.hole].cup;
    match.positions[seat]=[x-.45,z];
    assert.ok(playEvent(match,seat,{kind:'swing',club:'putter',power:3,angle:0}));
  }
  assert.equal(match.winner,-1);
  assert.deepEqual(match.score,Array(4).fill(lakesideHoles.length));
  assert.ok(match.cards.every(card=>card.length===lakesideHoles.length));
});

test('the room server synchronizes a four-person golf group and rejects a stale or early shot',()=>{
  const room={players:new Map()};
  const packets=[];
  let clock=10_000;
  const event=createParkEvents({send:(_socket,packet)=>packets.push(packet),record(){},requestBoard(){},now:()=>clock});
  const [x,z]=events.golf.point;
  const players=Array.from({length:5},(_,i)=>({
    name:'Player '+i, socket:{}, room, at:[x,0,z], recreationId:'test-'+i,
  }));
  players.forEach((p,i)=>room.players.set(i,p));
  players.forEach(p=>event.receive(p,{t:'park-play',game:'golf',mode:'multiplayer'}));
  assert.equal(players[4].parkEvent,undefined);
  event.receive(players[0],{t:'park-start'});
  const state=players[0].parkEvent.state;
  assert.equal(state.positions.length,4);
  const swing={t:'park-move',kind:'swing',club:'driver',power:54,angle:0};
  const [teeX,teeZ]=golfWorldPoint(lakesideHoles[0],...lakesideHoles[0].tee);
  players[0].at=[teeX+24,0,teeZ];
  event.receive(players[0],{...swing,revision:0});
  assert.equal(state.revision,0);
  for(const player of players)player.at=[teeX,0,teeZ];
  event.receive(players[0],{...swing,revision:0});
  assert.equal(state.revision,1);
  event.receive(players[1],{...swing,revision:1});
  assert.equal(state.revision,1);
  clock+=shotPace('golf',state);
  event.receive(players[1],{...swing,revision:0});
  assert.equal(state.revision,1);
  event.receive(players[1],{...swing,revision:1});
  assert.equal(state.revision,2);
  const latest=packets.filter(packet=>packet.t==='park-state').slice(-4);
  assert.equal(latest.length,4);
  assert.ok(latest.every(packet=>packet.state.revision===2&&packet.state.last.seat===1));
});

test('a fast ball hits the cart body, clears its roof and passes through the course gates',async()=>{
  const {golfContact,groundAt,parkedCarts}=await import('../src/lakeside-golf-rules.js');
  const [x,z]=parkedCarts[0],y=groundAt(x,z);
  assert.equal(golfContact([x,y+.52,z-3],[x,y+.52,z+3],[{x,z,dx:0,dz:1}])?.kind,'cart');
  assert.equal(golfContact([x,y+2.3,z-3],[x,y+2.3,z+3],[{x,z,dx:0,dz:1}]),null);
  assert.equal(golfContact([-26,.73,90],[-26,.73,92]),null);
  assert.equal(golfContact([-33,.73,90],[-33,.73,92])?.kind,'rail');
  assert.equal(golfContact([-116,.73,176],[-116,.73,178]),null);
});

test('sand checks a landing ball and the practice targets are reachable',async()=>{
  const {golfRange}=await import('../src/lakeside-golf-rules.js');
  const trials=[35,65,95].map(target=>{
    let closest=Infinity;
    for(const club of ['iron','wedge','driver'])for(let power=10;power<=100;power+=2){
      const shot=simulateGolfShot(golfRange,golfRange.tee,{club,power,angle:0});
      if(!shot.penalty)closest=Math.min(closest,Math.abs(shot.position[0]-7-target));
    }
    return closest;
  });
  assert.ok(trials.every(n=>n<3));
  const h=lakesideHoles[0],putt={club:'putter',power:24,angle:0};
  const fromSand=simulateGolfShot(h,[91,8],putt),fromGreen=simulateGolfShot(h,[110,3],putt);
  assert.ok(fromGreen.position[0]-110>fromSand.position[0]-91);
});

test('the bag carries its listed distances in still air and playback uses simulation time',async()=>{
  const {golfClubs,golfRange}=await import('../src/lakeside-golf-rules.js');
  const flat={...golfRange,length:400,cup:[390,0],origin:[1000,1000]};
  for(const [club,spec] of Object.entries(golfClubs)){
    const shot={club,power:100,angle:0},sim=simulateGolfShot(flat,flat.tee,shot,true);
    assert.ok(Math.abs(sim.duration-sim.frames.at(-1)[3]*1000)<1);
    if(!spec.carry)continue;
    const landing=sim.events.find(e=>e.kind==='bounce');
    assert.ok(Math.abs(1000-landing.x-7-spec.carry)<1,club);
    const crosswind=simulateGolfShot(flat,flat.tee,{...shot,wind:{angle:90,speed:4}});
    assert.ok(crosswind.position[1]>0);
  }
});

test('water relief stays on the near bank and fast putts can lip out',async()=>{
  const {golfSurface,golfRange}=await import('../src/lakeside-golf-rules.js');
  const pond=lakesideHoles[1],wet=simulateGolfShot(pond,pond.tee,{club:'iron',angle:4,power:67},true);
  assert.equal(wet.surface,'water');assert.ok(wet.position[0]>pond.tee[0]+20);
  assert.ok(!['out','water'].includes(golfSurface(pond,...wet.position)));
  assert.ok(wet.events.some(e=>e.kind==='water'));
  const flat={...golfRange,origin:[1000,1000],cup:[30,0]};
  const lip=simulateGolfShot(flat,[29,.061],{club:'putter',angle:0,power:55},true);
  assert.ok(lip.events.some(e=>e.kind==='lip'));assert.equal(lip.holed,false);
  const drop=simulateGolfShot(flat,[29.58,0],{club:'putter',angle:0,power:3},true);
  assert.ok(drop.holed);assert.ok(drop.frames.at(-1)[1]<-.1);
});

test('each player has a separate tee position and the room supplies cart collisions for replay',async()=>{
  const {initialGolfCarts,cartFromSeat}=await import('../src/lakeside-golf-rules.js');
  const match=startEvent('golf','multiplayer',0,()=>.5,4);
  assert.equal(new Set(match.positions.map(p=>p.join(','))).size,4);
  const carts=initialGolfCarts();
  carts[0]=cartFromSeat(-62.28,103.66,-Math.PI);
  const fake=[{x:0,z:0,dx:0,dz:1}];
  assert.ok(playEvent(match,0,{kind:'swing',club:'iron',power:62,angle:1,carts:fake},Math.random,carts));
  assert.deepEqual(match.last.carts,carts);
  carts[0].x+=7;
  assert.notDeepEqual(match.last.carts,carts);
  const replay=simulateGolfShot(lakesideHoles[0],match.last.start,match.last,true);
  assert.deepEqual(replay.position,match.positions[0]);
  assert.equal(replay.duration,match.last.duration);
});
