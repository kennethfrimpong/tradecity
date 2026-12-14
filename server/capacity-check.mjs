// Repeatable movement benchmark. Only targets a freshly spawned local cluster.
import {localRooms} from './local-fixture.mjs';
import WebSocket from 'ws';
import {setTimeout as wait} from 'node:timers/promises';
import {encodePosition,SNAPSHOT} from './protocol.mjs';

async function check(count,seats){
  const server=await localRooms({workers:3,capacity:count,seats});
  const clients=[],rooms=new Set(),gaps=[],stats=[];
  let measuring=false,bytes=0,welcomed=0,errors=0,closed=0,tick=0;
  const timer=setInterval(()=>{
    tick++;
    for(const [i,c] of clients.entries())if(c.ready&&c.ws.readyState===1){
      const a=i+tick*.04;
      c.ws.send(encodePosition(23+Math.cos(a)*5,0,50+Math.sin(a)*5,a,2));
    }
  },100);
  try{
    for(let i=0;i<count;i++){
      const ws=new WebSocket(server.url),c={ws,received:0};
      clients.push(c);
      ws.on('open',()=>ws.send(JSON.stringify({t:'hi',name:'Guest '+(2000+i),look:1,recreationId:crypto.randomUUID()})));
      ws.on('error',()=>errors++);
      ws.on('close',()=>closed++);
      ws.on('message',(data,binary)=>{
        if(!binary){
          const m=JSON.parse(data);
          if(m.t==='welcome'){c.ready=true;welcomed++;rooms.add(m.room);}
        }else if(measuring&&data[0]===SNAPSHOT){
          const now=performance.now();
          if(c.last)gaps.push(now-c.last);
          c.last=now;c.received++;bytes+=data.length;
        }
      });
      if(i%20===19)await wait(120);
    }
    await wait(2500);
    const start=performance.now();
    measuring=true;
    for(let i=0;i<12;i++){await wait(1000);stats.push(await server.health());}
    measuring=false;
    const seconds=(performance.now()-start)/1000;
    gaps.sort((a,b)=>a-b);
    const minFrames=Math.min(...clients.map(c=>c.received));
    console.log(JSON.stringify({count,seats,welcomed,rooms:rooms.size,errors,closed,minFrames,
      seconds:+seconds.toFixed(2),gapMs:[.5,.95,.99].map(p=>Math.round(gaps[Math.floor(gaps.length*p)])),
      bytesPerPlayerSec:Math.round(bytes/count/seconds),maxSampleTickMs:Math.max(...stats.map(s=>s.tickMs)),
      maxSampleLagMs:Math.max(...stats.map(s=>s.lagMs)),maxWorkerSumMB:Math.max(...stats.map(s=>s.each.reduce((a,w)=>a+w.rssMb,0)))}));
    if(errors||closed||welcomed!==count||!minFrames||stats.some(s=>!s.ok))process.exitCode=1;
  }finally{
    clearInterval(timer);for(const {ws} of clients)ws.terminate();await server.close();
  }
}
await check(1000,24);
await check(96,100);
