import test from 'node:test';
import assert from 'node:assert/strict';
import { ludoDestinations } from '../src/ludo-destinations.js';
import { newTableGame, ludoMoves, tableMove, forcedLudoMove } from '../src/terrace-rules.js';

function position(red,die=6){
  const s=newTableGame('ludo',4);
  s.tokens[0]=red;
  s.die=die;
  return s;
}

test('pieces 2 and 3 can both land on the same square without swapping their routes',()=>{
  for(const index of [1,2]){
    const s=position([1,30,34,-1]);
    s.tokens[1]=[46,6,25,-1];
    s.tokens[2]=[10,13,-1,-1];
    s.tokens[3]=[10,1,-1,-1];
    const choices=ludoDestinations(0,ludoMoves(s)).get('6-12');
    assert.deepEqual([...choices.keys()],[1,2]);
    const m=choices.get(index);
    assert.equal(m.side,index===1?34:undefined);
    assert.ok(tableMove(s,0,{kind:'token',index:m.index,side:m.side,reverse:!!m.reverse}));
    assert.equal(s.tokens[0][index],40);
    assert.equal(s.tokens[0][index===1?2:1],index===1?34:30);
  }
});

test('one counter with a shortcut to its forward square is displayed once',()=>{
  const s=position([7,4,56,56]);
  s.tokens[1][0]=0;
  const routes=ludoMoves(s).filter(m=>m.index===0&&m.destination===13);
  assert.equal(routes.length,2);
  const [group]=ludoDestinations(0,routes).values();
  assert.deepEqual([...group.values()],[{index:0,destination:13}]);
});

test('yard and stacked counters keep their identities and the forced move rule',()=>{
  for(const at of [-1,5,50]){
    const s=position(Array(4).fill(at));
    const [group]=ludoDestinations(0,ludoMoves(s)).values();
    assert.deepEqual([...group.keys()],[0,1,2,3]);
    assert.equal(forcedLudoMove(s).index,0);
  }
});
