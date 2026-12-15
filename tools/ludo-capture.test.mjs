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
