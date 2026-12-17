import test from 'node:test';
import assert from 'node:assert/strict';
import {newTableGame,tableMove,ludoMoves,tableSnapshot,ludoDuration} from '../src/terrace-rules.js';

const move={kind:'token',index:0,reverse:true};
function position(from,opponent){
  const s=newTableGame('ludo',4);
  s.die=3;
  s.tokens[0][0]=from;
  s.tokens[1][0]=opponent;
  return s;
}
test('a backward capture is a separate choice on the same Ludo piece',()=>{
  const s=position(6,42);
  assert.deepEqual(tableSnapshot(s).legal,[0]);
  assert.deepEqual(ludoMoves(s),[{index:0,destination:9},{index:0,destination:3,reverse:true}]);
  assert.equal(tableMove(s,0,move),true);
  assert.equal(s.tokens[0][0],3);
  assert.equal(s.tokens[1][0],-1);
  assert.equal(s.last.captured,1);
  assert.equal(ludoDuration(s.last),1450);
  const forward=position(6,42);
  assert.equal(tableMove(forward,0,{...move,reverse:false}),true);
  assert.equal(forward.tokens[0][0],9);
  assert.equal(forward.tokens[1][0],42);
});
test('reject empty, safe, pre-start and private-lane reverse destinations',()=>{
  for(const [from,opponent] of [[6,41],[11,47],[2,38],[51,35],[53,37]]){
    const s=position(from,opponent);
    assert.equal(tableMove(s,0,move),false);
    assert.equal(s.revision,0);
  }
});

test('the top and bottom racks leave all four sponsor squares clear',async()=>{
  const {ludoCell}=await import('../src/terrace-rules.js');
  const points=new Set();
  for(let seat=0;seat<4;seat++)for(let i=0;i<4;i++){
    const [x,y]=ludoCell(seat,-1,i);
    assert.ok(x>=0&&x<=14&&(seat<2?y<-1:y>15));
    points.add([x,y].join());
  }
  assert.equal(points.size,16);
});
test('friendly stacks form, stop enemy travel in either direction and cannot be taken',()=>{
  const own=position(2,40);own.tokens[0][1]=5;
  assert.ok(tableMove(own,0,{kind:'token',index:0}));
  assert.deepEqual(own.tokens[0].slice(0,2),[5,5]);
  for(const p of [43,45]){
    const s=position(3,p);s.tokens[1][1]=p;
    assert.equal(tableMove(s,0,{kind:'token',index:0}),false);
  }
  const back=position(6,42);back.tokens[1][1]=42;
  assert.equal(tableMove(back,0,move),false);
  const crossing=position(6,42);crossing.tokens[2]=[30,30,-1,-1];
  assert.equal(tableMove(crossing,0,move),false);
});
test('a lateral capture stops on the other lane, cannot target a stack or fake the step',async()=>{
  const {ludoTrack,ludoRoute}=await import('../src/terrace-rules.js');
  const target=ludoTrack.findIndex(([x,y])=>x===3&&y===8);
  const p=(target-13+52)%52;
  const s=position(0,p);
  assert.equal(tableMove(s,0,{kind:'token',index:0,side:1}),false);
  assert.ok(tableMove(s,0,{kind:'token',index:0,side:2}));
  assert.deepEqual(ludoRoute(s.last),[0,1,2,target]);
  assert.equal(s.tokens[1][0],-1);
  const wall=position(0,p);wall.tokens[1][1]=p;
  assert.equal(tableMove(wall,0,{kind:'token',index:0,side:2}),false);
  assert.ok(tableMove(wall,0,{kind:'token',index:0}));
});
test('landing on a lone enemy at their own entry sends them home',()=>{
 const s=position(10,0);
 assert.ok(tableMove(s,0,{kind:'token',index:0}));
 assert.equal(s.tokens[1][0],-1);
});

test('the lower left star protects green 3 from a sidekick, a neighbouring square does not',async()=>{
  const {ludoCell,ludoCaptures}=await import('../src/terrace-rules.js');
  const s=newTableGame('ludo',4);
  s.tokens[0][1]=0;
  s.tokens[2]=[-1,27,21,-1];
  assert.deepEqual(ludoCell(2,21,2),[2,8]);
  for(let d=1;d<=6;d++){
    s.die=d;
    assert.ok(!ludoMoves(s).some(m=>m.destination===47));
    assert.deepEqual(ludoCaptures(s,47),[]);
  }
  s.tokens[2][2]=20;
  assert.ok(ludoMoves(s).some(m=>m.index===1&&m.side===2&&m.destination===46));
  assert.deepEqual(ludoCaptures(s,46),[{seat:2,index:2,from:20}]);
});

test('preview matches actual captures including forward, yard entry, safe and home cells for each colour',async()=>{
  const {ludoCaptures}=await import('../src/terrace-rules.js');
  for(const owner of [0,1,2,3])for(const [from,die,opponent,n] of [[10,3,0,1],[-1,6,39,1],[5,3,47,0],[49,3,39,0],[0,3,41,0]]){
    const s=newTableGame('ludo',4);
    s.turn=owner;s.die=die;s.tokens[owner][0]=from;s.tokens[(owner+1)%4][0]=opponent;
    const preview=ludoCaptures(s,from===-1?0:from+die);
    assert.equal(preview.length,n);
    assert.ok(tableMove(s,owner,{kind:'token',index:0}));
    assert.deepEqual(s.last.returns,preview);
  }
});
