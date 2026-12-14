import {createHmac} from 'node:crypto';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer,connect} from 'node:net';
import {once} from 'node:events';
import {setTimeout as wait} from 'node:timers/promises';
import WebSocket from 'ws';
import {localRooms} from './local-fixture.mjs';
import {encodePosition} from './protocol.mjs';
import {matchClock} from '../src/arena-network.js';
import {stations,deck} from '../src/arena-stations.js';

// Delay the whole WebSocket stream including control frames, in both directions.
async function delayedRoute(t,port,rtt){
  const sockets=new Set();
  const relay=createServer(client=>{
    const upstream=connect(port,'127.0.0.1');
    for(const [from,to] of [[client,upstream],[upstream,client]]){
      sockets.add(from);from.setNoDelay();
      from.on('data',chunk=>setTimeout(()=>{if(!to.destroyed)to.write(chunk);},rtt/2));
      from.on('error',()=>from.destroy());
      from.on('close',()=>{sockets.delete(from);to.destroy();});
    }
  });
  relay.listen(0,'127.0.0.1');await once(relay,'listening');
  t.after(()=>{relay.close();for(const socket of sockets)socket.destroy();});
  return 'ws://127.0.0.1:'+relay.address().port+'/rooms';
}

test('Pulse stays shared over three delayed routes through spectator and player recovery',{timeout:26000},async t=>{
  const roomKey=crypto.randomUUID();
  const server=await localRooms({roomKey});
  const clients=[];
  t.after(async()=>{for(const client of clients)client.terminate();await server.close();});
  const delays=[60,120,220];
  const routes=await Promise.all(delays.map(ms=>delayedRoute(t,Number(new URL(server.url).port),ms)));
  const station=stations.find(g=>g.kind==='beat');
  async function enter(i,query=''){
    const visit=crypto.randomUUID();
    const ws=new WebSocket(routes[i]+query),events=[],clock=matchClock();
    clients.push(ws);
    const send=data=>ws.send(JSON.stringify(data));
    ws.on('error',()=>{});
    ws.on('open',()=>send({t:'hi',visit,name:'Guest '+(4000+i),look:1,recreationId:crypto.randomUUID()}));
    ws.on('message',(data,binary)=>{
      if(binary)return;
      const event=JSON.parse(data);
      if(event.t==='welcome')ws.send(encodePosition(station.x,deck,station.z-2.44,0,0));
      if(event.t==='park-arena'&&event.phase==='playing')clock.sync(event.time,event.rttMs);
      events.push(event);
    });
    async function get(type,check=()=>true){
      for(let n=0;n<200;n++){
        const event=events.find(m=>m.t===type&&check(m));
        if(event)return event;
        const error=events.find(m=>m.error);
        if(error)throw Error(error.error);
        await wait(20);
      }
      throw Error('Missing '+type+' on '+delays[i]+' ms route. Received '+[...new Set(events.map(e=>e.t))]);
    }
    const welcome=await get('welcome'),{ms}=await get('room-latency');
    t.diagnostic('Simulated '+delays[i]+' ms, measured '+ms+' ms');
    assert.ok(ms>=delays[i]-5);
    return {ws,welcome,clock,visit,get,state:check=>get('park-arena',check),
      act:(op,fields={})=>send({t:'park-arena',kind:'beat',op,...fields})};
  }
  const a=await enter(0),query='?code='+a.welcome.code;
  const [b,c]=await Promise.all([enter(1,query),enter(2,query)]);
  a.act('join');const {id}=await a.state();
  b.act('join',{invite:id});await a.state(m=>m.names.length===2);
  a.act('start',{id});
  const playing=m=>m.phase==='playing';
  const {round,start}=await a.state(playing),{token}=await b.state(playing);
  c.act('join',{watch:true,invite:id});
  assert.equal((await c.state(playing)).seat,-1);
  await Promise.all([a,b].map(async client=>{
    await wait(Math.max(0,start+1300-client.clock.now()));
    client.act('tap',{id,round,turn:0,seq:1});
  }));
  const scored=await c.state(m=>m.scores?.every(x=>x>0));
  assert.deepEqual((await a.state(m=>m.scores?.every(x=>x>0))).scores,scored.scores);
  const {proof}=await a.get('room-activity-proof');
  const [issued,signature]=proof.split('.');
  assert.equal(createHmac('sha256',roomKey).update('activity/v1/'+a.visit+'/'+issued).digest('base64url'),signature);
  c.ws.terminate();b.ws.terminate();
  await a.state(m=>m.offline?.[1]);
  const [returned,observer]=await Promise.all([enter(1,'?invite='+b.welcome.resume),enter(2,query)]);
  returned.act('join',{token,invite:id});observer.act('join',{watch:true,invite:id});
  const restored=await returned.state(playing),watched=await observer.state(m=>playing(m)&&!m.offline[1]);
  assert.equal(restored.seat,1);assert.notEqual(restored.token,token);
  assert.equal(watched.seat,-1);assert.equal(watched.token,undefined);
  assert.equal(restored.round,round);assert.deepEqual(restored.scores,scored.scores);
  returned.act('leave',{id});
  assert.deepEqual((await observer.state(m=>m.results)).results,(await a.state(m=>m.results)).results);
});
