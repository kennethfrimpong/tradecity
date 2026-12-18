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

import {mkdtemp,readdir,readFile,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('a restarted primary replays only the scored accounts with the original result identity',async t=>{
  const directory=await mkdtemp(join(tmpdir(),'tc-score-'));
  t.after(()=>rm(directory,{recursive:true,force:true}));
  const options={directory,auto:false},calls=[];
  const api=rankingsClient('https://local.test','k'.repeat(32),async(_,req)=>{
    calls.push(JSON.parse(req.body));
    return new Response('',{status:503});
  },options);
  const response=await api.board({...sample,roomAccounts:[123,456,789],recipients:[...sample.recipients,['R',3,'watch',789]]});
  assert.equal(response.queued,true);
  assert.equal(response.saved,false);
  assert.equal(calls.length,2);
  const [name]=await readdir(directory);
  const file=join(directory,name);
  const stored=JSON.parse(await readFile(file,'utf8'));
  assert.equal((await stat(file)).mode&0o077,0);
  assert.deepEqual(stored.room,[]);
  assert.deepEqual(stored.viewers,[123,456]);
  assert.deepEqual(stored.match,calls[0].match);
  const sent=[];
  const restarted=rankingsClient('https://local.test','k'.repeat(32),async(_,req)=>{
    sent.push(JSON.parse(req.body));return Response.json({saved:true});
  },options);
  await Promise.all([restarted.flush(),restarted.flush()]);
  assert.deepEqual(sent,[stored]);
  assert.deepEqual(await readdir(directory),[]);
  assert.equal(restarted.stats().pending,0);
});

test('rank retries back off, never queue lookups or permanent refusals, and expire after a day',async()=>{
  let time=Date.now(),calls=0,status=503;
  const api=rankingsClient('https://local.test','k'.repeat(32),async()=>{
    calls++;return new Response('',{status});
  },{auto:false,now:()=>time});
  await api.board({...sample,entries:null});
  assert.equal(api.stats().pending,0);
  assert.equal((await api.board(sample)).queued,true);
  assert.equal(calls,3);
  await api.flush();
  assert.equal(calls,3);
  time+=5000;await api.flush();
  assert.equal(calls,5);
  status=400;
  assert.equal((await api.board(sample)).queued,undefined);
  assert.equal(calls,6);
  assert.equal(api.stats().pending,1);
  time+=86400000;await api.flush();
  assert.equal(calls,6);
  assert.equal(api.stats().pending,0);
});
