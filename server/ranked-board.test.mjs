import test from 'node:test';
import assert from 'node:assert/strict';
import {rankedRequest,personalBoard,rankingsClient} from './ranked-board.mjs';

const sample={game:'chess',mode:'multiplayer',recipients:[['R',1,'a',123],['R',2,'b',456]],
  entries:[{members:['a'],points:3,ms:3600000,looks:[7]},{members:['b'],points:0,ms:3600000,looks:[8]}]};
test('unauthenticated and duplicate participants cannot award ranked multiplayer wins',()=>{
  assert.equal(rankedRequest({...sample,recipients:[['R',1,'a',123],['R',2,'b',null]]}).match,undefined);
  assert.equal(rankedRequest({...sample,recipients:[['R',1,'a',123],['R',2,'b',123]]}).match,undefined);
  assert.equal(rankedRequest(sample).match.scores[0].account,123);
});
test('retries reuse one result ID and each socket gets only its own standings',async()=>{
  const requests=[];
  const api=rankingsClient('https://local.test/flags','k'.repeat(32),async(url,options)=>{
    requests.push(JSON.parse(options.body));
    if(requests.length===1)throw Error('temporary');
    return Response.json({placements:[{rank:1,country:'GH'},{rank:99,country:'US'}],
      national:{GH:['Ghana'],US:['Other']},city:[],room:[],saved:true});
  });
  const board=await api.board(sample);
  assert.equal(requests[0].match.id,requests[1].match.id);
  const mine=personalBoard(board,0);
  assert.equal(mine.placements,undefined);
  assert.equal(mine.national,undefined);
  assert.deepEqual(mine.local,['Ghana']);
  assert.equal(mine.placement.rank,1);
});
