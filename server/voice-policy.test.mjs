import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createHmac,randomUUID} from 'node:crypto';
import {once} from 'node:events';
import WebSocket from 'ws';
import {localRooms} from './local-fixture.mjs';
import {encodePosition} from './protocol.mjs';

const roomKey='k'.repeat(32);
function identity(account){
  const body=Buffer.from(JSON.stringify({kind:'voice-account',account,id:randomUUID(),
    expires:Date.now()+60000})).toString('base64url');
  return body+'.'+createHmac('sha256',roomKey).update(body).digest('base64url');
}

function nextMessage(ws,type){
  return new Promise((resolve,reject)=>{
    function receive(data,binary){
      if(binary)return;
      const message=JSON.parse(data);
      if(message.t!==type&&message.t!=='voice-error')return;
      ws.off('message',receive);
      if(message.t==='voice-error')reject(new Error(message.error));
      else resolve(message);
    }
    ws.on('message',receive);
  });
}

test('a fresh worker receives friends-only voice, applies changes and pairs two friends', {timeout:26000},async t=>{
  let enabled=true;
  const api=createServer((req,res)=>{
    req.resume();
    res.setHeader('Content-Type','application/json');
    if(req.url==='/api/internal/voice/friends'){
      res.end(JSON.stringify({friends:[[1,2]],blocks:[]}));
      return;
    }
    res.end(JSON.stringify(req.url==='/api/features'?{features:{
      multiplayer:{enabled:true},nearbyVoice:{enabled,audience:'friends'},
    }}:{restrictions:[]}));
  });
  api.listen(0,'127.0.0.1');
  await once(api,'listening');
  t.after(()=>api.close());
  const rooms=await localRooms({workers:1,roomKey,
    featuresUrl:'http://127.0.0.1:'+api.address().port+'/api/features'});
  const clients=[];
  t.after(async()=>{for(const ws of clients)ws.terminate();await rooms.close();});

  async function join(){
    const ws=new WebSocket(rooms.url);
    clients.push(ws);
    const welcome=await nextMessage(ws,'welcome');
    assert.equal(welcome.voiceAccount,true);
    assert.equal(welcome.voiceAudience,'friends');
    assert.equal(welcome.voice,true);
    return {ws,id:welcome.id};
  }
  const first=await join();
  for(const value of [false,true]){
    const changed=nextMessage(first.ws,'voice-policy');
    enabled=value;
    const policy=await changed;
    assert.equal(policy.enabled,value);
    assert.equal(policy.voiceAudience,'friends');
    assert.equal(policy.roomVoiceOff,false);
  }
  const second=await join();
  await Promise.all([first,second].map(async({ws},i)=>{
    const paired=nextMessage(ws,'voice-near');
    ws.send(JSON.stringify({t:'hi',name:'Guest '+(1001+i),look:2}));
    ws.send(encodePosition(64.6,0,122+i,0,0));
    ws.send(JSON.stringify({t:'voice-join',audience:'friends',identity:identity(i+1)}));
    assert.deepEqual((await paired).peers.map(([id])=>id),[i===0?second.id:first.id]);
  }));
});
