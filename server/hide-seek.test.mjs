import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHideSeek,huntCanSend,huntVoicePair,canSeeHuntPlayer} from './hide-seek.mjs';
import {createRecreationBoard} from './recreation-board.mjs';
import {crouchPose,hideGate,hideTime,seekTime,seekerStart,huntCover,segmentBlocked} from '../src/hide-seek-layout.js';
import {decodePosition,decodeSnapshot,encodePosition,encodeSnapshot} from './protocol.mjs';

const iso=Date.UTC(2026,11,3);
function fixture(){
  let time=iso;
  const room={players:new Map()},saved=[];
  const players=['Ama','Kojo','Efua','Visitor'].map((name,i)=>{
    const p={name,id:i+1,room,socket:[],recreationId:name,at:[hideGate.x,0,hideGate.z,0,0,0]};
    room.players.set(p.id,p);return p;
  });
  const game=createHideSeek({now:()=>time,send:(socket,message)=>socket.push(structuredClone(message)),
    record:(people,game,role,rows,keys)=>saved.push({people,game,role,rows,keys}),requestBoard(){}});
  const step=ms=>{time+=ms;game.tick(room,time);};
  const join=(...group)=>group.forEach(p=>game.receive(p,{t:'seek-join'}));
  const start=(p=players[0])=>game.receive(p,{t:'seek-start'});
  return {room,saved,players,step,join,start,game,now:()=>time};
}
const last=(p,t)=>p.socket.findLast(message=>message.t===t);
const pose=(x,z,pose=0)=>[x,0,z,0,0,pose<<1];

test('only the host starts a round of at least two and the seeker gets no live position during hiding',()=>{
  const {room,players:[a,b,,stranger],join,start,step,game}=fixture();
  join(a);start();assert.equal(room.hunt.phase,'lobby');
  join(b);start(b);assert.equal(room.hunt.phase,'lobby');
  start();
  assert.equal(room.hunt.phase,'hiding');
  assert.equal(last(a,'seek-state').names,undefined);
  assert.equal(huntCanSend(a,b),false);
  assert.equal(huntCanSend(b,a),false);
  assert.equal(huntCanSend(stranger,b),false);
  assert.equal(huntVoicePair(a,b),false);
  assert.equal(huntVoicePair(b,stranger),false);
  assert.equal(game.position(a,pose(seekerStart[0]+1,seekerStart[1]),iso+150),null);
  step(hideTime);
  assert.equal(room.hunt.phase,'seeking');
  assert.equal(huntCanSend(a,b),true);
});

test('tags respect solid cover and crouch height and never work by sending a target id',()=>{
  const {room,players:[a,b,c],join,start,step,game}=fixture();
  join(a,b,c);start();step(hideTime);
  const screenA=pose(29.5,31.35,crouchPose),screenB=pose(29.5,32.64,crouchPose);
  assert.equal(canSeeHuntPlayer(screenA,screenB,1.72),false);
  a.at=screenA;b.at=screenB;c.at=pose(24,38);
  game.receive(a,{t:'seek-tag',target:b.id});
  assert.equal(room.hunt.players.get(b).tagged,false);
  a.at=pose(23.65,31);b.at=pose(24.65,31);
  step(230);game.receive(a,{t:'seek-tag',target:c.id});
  assert.equal(room.hunt.players.get(b).tagged,true);
  assert.equal(huntVoicePair(a,b),false);
  assert.equal(huntVoicePair(b,c),false);
  assert.equal(huntCanSend(a,b),false);
  assert.equal(huntCanSend(b,a),true);
});
test('a low stall admits a crouch while its shelf blocks standing and movement outside is rejected',()=>{
  const {players:[a,b],join,start,step,game,now}=fixture();
  join(a,b);start();step(hideTime);
  const enter=pose(27.7,27.7,crouchPose);
  assert.equal(segmentBlocked([27.7,1.44,27.7],[27.7,1.44,28.6],huntCover()),false);
  assert.equal(segmentBlocked([27.7,1.22,27.7],[27.7,1.22,28.6],huntCover()),true);
  a.at=enter;
  assert.ok(game.position(a,[27.7,0,27.7,0,0,crouchPose],now()));
  const low=game.position(a,[27.7,0,28.34,0,1.4,crouchPose],now()+370);
  assert.equal(low[5],crouchPose<<1);
  a.at=low;
  assert.equal(game.position(a,[40,0,29,0,5.1],now()+470),null);
});

test('both weekly role boards update, rotate the seeker, and skip abandoned rounds',()=>{
  const {room,saved,players:[a,b],join,start,step,game}=fixture();
  join(a,b);start();step(hideTime);
  a.at=pose(24,31);b.at=pose(24.95,31);
  step(500);game.receive(a,{t:'seek-tag'});
  assert.equal(room.hunt.phase,'finished');
  assert.equal(saved.length,2);
  const board=createRecreationBoard();
  for(const row of saved)assert.ok(board.save(iso,row.game,row.role,row.rows));
  assert.equal(board.board(iso,'hide-seek','seeker',['Ama']).city[0].points,100);
  assert.equal(board.board(iso,'hide-seek','hider',['Kojo']).city[0].names[0],'Kojo');
  start();assert.equal(room.hunt.seeker,b);
  game.leave(a);assert.equal(room.hunt.phase,'finished');
  assert.equal(saved.length,2);
});
test('three-minute timeout awards surviving hiders and restores normal room visibility',()=>{
  const {room,saved,players:[a,b,,spectator],join,start,step}=fixture();
  join(a,b);start();step(hideTime);step(seekTime);
  assert.equal(room.hunt.result.winner,'hiders');
  assert.equal(saved.find(item=>item.role==='hider').rows[0].points,100);
  assert.equal(huntCanSend(spectator,b),true);
  assert.equal(huntVoicePair(spectator,b),true);
});
test('crouch uses a new protocol flag while standing and seated clients retain their existing encodings',()=>{
  const p=decodePosition(encodePosition(24,0,32,0,1.4,4));
  assert.equal(p[5],4);
  const snapshot=decodeSnapshot(encodeSnapshot([[1,24,0,32,0,1.4,8],[2,24,0,31,0,0,4]]));
  assert.deepEqual(snapshot.map(row=>row[6]),[8,4]);
});
