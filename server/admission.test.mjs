import {test} from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import {once} from 'node:events';
import {setTimeout as wait} from 'node:timers/promises';
import {localRooms} from './local-fixture.mjs';
import {encodePosition,decodeSnapshot} from './protocol.mjs';

test('two workers, bounded queue, FIFO rejoin, code join and a live Ludo turn', {timeout:26000},async t=>{
  const server=await localRooms({capacity:2,queue:2});
  const clients=[];
  t.after(async()=>{for(const c of clients)c.ws.terminate();await server.close();});
  function join(suffix=''){
    const ws=new WebSocket(server.url+'?wait=1'+suffix),messages=[],index=clients.length;
    const c={ws,messages,seen:new Set(),send:m=>ws.send(JSON.stringify(m))};
    clients.push(c);
    ws.on('error',()=>{});
    ws.on('open',()=>c.send({t:'hi',name:'Guest '+(1500+index),look:2,recreationId:crypto.randomUUID()}));
    ws.on('message',(data,binary)=>{
      if(binary){for(const [id] of decodeSnapshot(data)??[])c.seen.add(id);return;}
      const m=JSON.parse(data);
      messages.push(m);
      if(m.t==='welcome')ws.send(encodePosition(64.6,0,124.5+(index%2?1:-1),0,0));
    });
    c.get=async(type,check=()=>true)=>{
      for(let n=0;n<100;n++){
        const message=messages.find(m=>m.t===type&&check(m));
        if(message)return message;
        await wait(40);
      }
      throw Error('No '+type+' for '+index+' after '+messages.map(m=>m.t));
    };
    return c;
  }
  const a=join(),info=await a.get('welcome'),b=join('&code='+info.code);
  const partner=await b.get('welcome');
  assert.equal(partner.room,info.room);
  const c=join();await c.get('queue',m=>m.rank===1);
  const d=join();await d.get('queue',m=>m.rank===2);
  const full=join();await once(full.ws,'unexpected-response').then(([req,res])=>{assert.equal(res.statusCode,503);res.resume();req.destroy();});
  for(const [i,peer] of [a,b].entries()){
    peer.send({t:'table-join',game:'ludo',table:'ludo-a'});
    await peer.get('table-state',m=>m.players?.length===i+1);
  }
  a.send({t:'table-start'});
  const start=await a.get('table-state',m=>m.phase==='playing');
  a.send({t:'table-move',kind:'roll',revision:start.round.revision});
  const turns=await Promise.all([a,b].map(p=>p.get('table-state',m=>m.round?.revision>start.round.revision)));
  assert.deepEqual(turns[0].round,turns[1].round);
  await wait(200);
  assert.ok(a.seen.has(partner.id)&&b.seen.has(info.id));
  b.ws.close();
  const {pass}=await c.get('admit');
  await d.get('queue',m=>m.rank===1);
  const next=join('&admit='+pass);await next.get('welcome');
  assert.equal(d.messages.some(m=>m.t==='admit'),false);
  const reuse=join('&admit='+pass);
  await reuse.get('queue',m=>m.rank===2);
  assert.equal(reuse.messages.some(m=>m.t==='welcome'),false);
  next.ws.close();
  await d.get('admit');
  assert.equal(c.messages.some(m=>m.t==='welcome'),false);
});
