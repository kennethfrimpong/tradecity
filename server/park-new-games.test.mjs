import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createParkEvents } from './park-events.mjs';
import { createRecreationBoard } from './recreation-board.mjs';
import { eventSnapshot, playEvent, startEvent } from '../src/park-event-rules.js';
import { marketBot,marketCard } from '../src/kite-calabash-rules.js';
import { dotsBot } from '../src/dots-rules.js';
import { golfBot,golfHoles,maxPutts } from '../src/park-golf-rules.js';
import { poolBot,poolSpeed,poolSurface,poolTable } from '../src/park-pool-rules.js';
import { simulatePool } from '../src/park-ball-physics.js';
import { events,shotPace } from '../src/recreation-layout.js';

const randomSource=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);

function fixture(game,total=2){
  let now=30000;
  const room={players:new Map()};
  const [x,z]=events[game].point;
  const players=Array.from({length:total},(_,id)=>({id,name:'Guest '+id,recreationId:'game-'+id,room,at:[x,0,z],socket:[]}));
  for(const p of players)room.players.set(p.id,p);
  const packet=(player,type='park-state')=>player.socket.findLast(msg=>msg.t===type);
  const results=[];
  const api=createParkEvents({send:(socket,item)=>socket.push(structuredClone(item)), record:(...entry)=>results.push(entry),
    requestBoard(){},now:()=>now,random:randomSource(33)});
  return {players,packet,results,tick(ms){now+=ms;api.tick(room,now);},
    send(player,t,fields){api.receive(player,{t:'park-'+t,...fields});},
    start(mode='multiplayer'){
      for(const p of mode==='multiplayer'?players:[players[0]])api.receive(p,{t:'park-play',game,mode});
      if(mode==='multiplayer')api.receive(players[0],{t:'park-start'});
      return players[0].parkEvent.state;
    }};
}
test('four people can play Kite & Calabash while every private card stays with its owner',()=>{
  const {players,packet,start,send,results}=fixture('kite-calabash',5);
  const state=start();
  assert.equal(state.hands.length,4);
  assert.match(packet(players[4],'park-note').reason,/in use/);
  for(const [seat,p] of players.slice(0,4).entries()){
    const update=packet(p).state;
    assert.equal(update.bag,undefined);
    assert.equal(update.hands,undefined);
    assert.equal(update.discard,undefined);
    assert.deepEqual(update.hand,state.hands[seat]);
  }
  const spectator=eventSnapshot(state,null,30000);
  assert.equal(spectator.hand,undefined);
  send(players[1],'move',{kind:'card',card:state.hands[0][0],revision:0});
  assert.equal(state.revision,0);
  const rng=randomSource(23);
  for(let i=0;i<150&&state.winner===null;i++){
    const turn=state.turn,revision=state.revision,command=marketBot(state,turn);
    send(players[turn],'move',{...command,revision});
    send(players[turn],'move',{...command,revision});
    assert.equal(state.revision,revision+1);
  }
  assert.notEqual(state.winner,null);
  assert.equal(results.length,1);
  assert.equal(new Set([...state.hands.flat(),...state.bag,...state.discard,...state.market.filter(id=>id!==null)]).size,36);
  assert.ok(marketCard(state.discard.at(-1)));
});

test('a closed box awards a point and an extra turn, then all boxes decide the winner',()=>{
  const rng=randomSource(17);
  const state=startEvent('dots','npc',0,rng);
  Object.assign(state,{turn:0});
  for(const [edge,owner] of [[0,1],[4,1],[16,1]])state.edges[edge]=owner;
  assert.ok(playEvent(state,0,{kind:'edge',edge:17},rng));
  assert.equal(state.score[0],1);
  assert.equal(state.turn,0);
  assert.ok(!playEvent(state,0,{kind:'edge',edge:17}));
  for(let i=0;i<32&&state.winner===null;i++)assert.ok(playEvent(state,state.turn,dotsBot(state,rng),rng));
  assert.equal(state.score[0]+state.score[1],12);
  assert.notEqual(state.winner,null);
});

test('8-ball enforces turn, settle interval, and the called pocket',()=>{
  const {players,packet,start,send,tick}=fixture('eight-ball');
  const state=start();
  send(players[0],'move',{kind:'shot',angle:'0',power:90,revision:0});
  send(players[1],'move',{kind:'shot',angle:0,power:90,revision:0});
  assert.equal(state.revision,0);
  send(players[0],'move',{...poolBot(state,0,randomSource(89)),revision:0});
  assert.equal(state.revision,1);
  send(players[state.turn],'move',{kind:'shot',angle:0,power:80,revision:1});
  assert.equal(packet(players[0]).state.revision,1);
  tick(shotPace('eight-ball')+1);
  const linedUp=pocket=>{
    const s=startEvent('eight-ball','multiplayer',0,randomSource(44));
    s.breaking=false;s.groups=[1,2];s.balls=Array(16).fill(null);
    const {width,height}=poolSurface;
    s.balls[0]=[width*.50,height*.53];s.balls[8]=[width*.50,height*.24];
    assert.ok(playEvent(s,0,{kind:'shot',angle:-90,power:37,pocket}));
    assert.equal(s.last.potted.some(([id])=>id===8),true);
    return s.winner;
  };
  assert.equal(linedUp(1),0);
  assert.equal(linedUp(0),1);
});

test('mini golf has distinct playable holes, a cap, and lower scores outrank higher scores',()=>{
  const rng=randomSource(18);
  const state=startEvent('mini-golf','npc',0,rng);
  for(let i=0;i<45&&state.winner===null;i++){
    const seat=state.turn;
    assert.ok(playEvent(state,seat,golfBot(state,seat,rng)));
  }
  for(const card of state.cards){
    assert.equal(card.length,golfHoles.length);
    assert.ok(card.every(putts=>putts>0&&putts<=maxPutts));
  }
  assert.notEqual(state.winner,null);
  const stamp=Date.UTC(2026,11,3);
  const board=createRecreationBoard();
  const row=(name,strokes)=>({members:[name],names:[name],points:100-strokes,ms:45000});
  assert.ok(board.save(stamp,'mini-golf','multiplayer',[row('Ama',9),row('Kojo',8)]));
  assert.ok(board.save(stamp,'mini-golf','multiplayer',[row('Kojo',10)]));
  assert.deepEqual(board.board(stamp,'mini-golf','multiplayer',[]).city.map(r=>[r.names[0],r.points]),[['Kojo',92],['Ama',91]]);
});

test('choosing to leave a live head-to-head park game resigns it to the other player',()=>{
  const {players,packet,results,start,send}=fixture('dots');
  start();
  send(players[1],'leave',{resign:true});
  assert.equal(packet(players[0]).state.winner,0);
  assert.equal(packet(players[0]).state.result,'Guest 1 resigned');
  assert.equal(packet(players[1]).phase,'idle');
  assert.equal(results.length,1);
});

test('8-ball physics: the break spreads the rack, spin changes the cue ball path and replays match the server',()=>{
  const state=startEvent('eight-ball','npc',0,randomSource(5));
  const rack=state.balls.slice();
  assert.ok(playEvent(state,0,{kind:'shot',angle:0,power:96,spin:[0,0],cue:[.6,poolSurface.height/2]}));
  const moved=state.balls.filter((ball,id)=>id&&ball&&Math.hypot(ball[0]-rack[id][0],ball[1]-rack[id][1])>.25).length+
    state.last.potted.filter(([id])=>id).length;
  assert.ok(moved>=10,`only ${moved} balls left the rack area`);
  // A second client replays the stroke from state.last and lands on exactly the server's table.
  const {start,angle,speed,spin}=state.last;
  assert.equal(speed,poolSpeed(96));
  const replay=simulatePool({table:poolTable,balls:start,angle,speed,spin,record:true});
  assert.deepEqual(replay.balls.map((ball,id)=>state.last.potted.some(([p])=>p===id&&id===8)?null:ball).filter((b,id)=>id!==8),
    state.balls.filter((b,id)=>id!==8));
  assert.ok(replay.frames.length>60&&replay.events.some(event=>event.kind==='rail'));
  const line=spin=>simulatePool({table:poolTable,balls:[[.6,.635],null,[1,.635]],angle:0,speed:2.5,spin}).balls[0][0];
  assert.ok(line([0,-1])<.6,'draw brings the cue ball back');
  assert.ok(line([0,1])>line([0,0])+.2,'follow carries it through');
  const english=side=>simulatePool({table:poolTable,balls:[[1,.4]],angle:-90,speed:2,spin:[side,0],maxTime:.5}).balls[0][0];
  assert.ok(english(1)>1.05&&english(-1)<.95,'side spin changes the cushion rebound');
});

test('8-ball validates strokes, keeps the break cue ball behind the head string and the NPC finishes racks',()=>{
  const s=startEvent('eight-ball','npc',0,randomSource(8));
  assert.ok(!playEvent(s,0,{kind:'shot',angle:0,power:90,spin:[1,1]}));
  assert.ok(!playEvent(s,0,{kind:'shot',angle:0,power:90,cue:[1.2,.6]}));
  assert.ok(!playEvent(s,0,{kind:'shot',angle:0,power:0}));
  for(const level of ['easy','medium','advanced']){
    const rng=randomSource(level.length*31);
    const game=startEvent('eight-ball','npc',0,rng,2,level);
    while(game.winner===null)assert.ok(playEvent(game,game.turn,poolBot(game,game.turn,rng,level),rng));
    assert.ok(game.used<100,level+' NPC should finish a rack');
  }
});
