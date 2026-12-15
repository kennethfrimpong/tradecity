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

test('waiting tokens share only the outside corner, including after a capture', async()=>{
  const {ludoCell}=await import('../src/terrace-rules.js');
  const points=new Set();
  for(const [seat,[x,y]] of [[0,0],[14,0],[14,14],[0,14]].entries()){
    for(let i=0;i<4;i++){
      const [a,b]=ludoCell(seat,-1,i);
      assert.ok(Math.abs(x-a)<1.4&&Math.abs(y-b)<1.4);
      assert.ok(Math.min(a,b,14-a,14-b)>0);
      points.add(a+','+b);
    }
  }
  assert.equal(points.size,16);
});
