import {randomUUID} from 'node:crypto';
import {WebSocketServer} from 'ws';

function limit(value,fallback,min,max) {
  if(value===undefined)return fallback;
  const n=Number(value);
  if(!Number.isSafeInteger(n)||n<min||n>max)throw Error('Invalid room capacity setting');
  return n;
}

// Own the budget in the primary. Worker headcounts arrive too late to gate a
// burst of joins. A waiting socket has no room, roster or game privileges.
export function admission(env=process.env){
  const capacity=limit(env.ROOMS_MAX_PLAYERS,1000,1,100000);
  const queueLimit=limit(env.ROOMS_QUEUE_LIMIT,200,0,2000);
  const lobby=new WebSocketServer({noServer:true,maxPayload:1024,perMessageDeflate:false});
  const leases=new Map(),passes=new Map(),queue=new Map();
  let rejected=0,admitted=0,stopped=false;
  function release(id,worker){
    if(leases.has(id)&&leases.get(id)===worker)leases.delete(id);
  }
  function drain(now=Date.now()){
    if(stopped)return;
    for(const [pass,expires] of passes)if(expires<=now)passes.delete(pass);
    let rank=0;
    for(const [ws,row] of queue){
      if(ws.readyState!==1){queue.delete(ws);continue;}
      if(now-row.since>300000||now-row.pong>35000){
        queue.delete(ws);ws.terminate();continue;
      }
      if(leases.size+passes.size<capacity){
        const pass=randomUUID();
        passes.set(pass,now+12000);
        queue.delete(ws);
        ws.send(JSON.stringify({t:'admit',pass}));
        ws.close(1000);admitted++;continue;
      }
      rank++;
      if(row.rank!==rank){
        row.rank=rank;
        ws.send(JSON.stringify({t:'queue',rank}));
      }
      if(now-row.ping>12000){row.ping=now;ws.ping();}
    }
  }
  const timer=setInterval(drain,500);
  timer.unref();
  return {
    take(request,socket,head,url){
      const pass=url.searchParams.get('admit');
      if((passes.get(pass)??0)>Date.now())passes.delete(pass);
      else if(queue.size||leases.size+passes.size>=capacity){
        if(queue.size>=queueLimit||!url.searchParams.has('wait')){
          rejected++;
          socket.end('HTTP/1.1 503 Service Unavailable\r\nRetry-After: 15\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
          return;
        }
        lobby.handleUpgrade(request,socket,head,ws=>{
          const now=Date.now();
          queue.set(ws,{since:now,pong:now,ping:now});
          ws.on('error',()=>ws.terminate());
          ws.on('close',()=>queue.delete(ws));
          ws.on('pong',()=>{const row=queue.get(ws);if(row)row.pong=Date.now();});
          // Clients normally introduce themselves immediately after open.
          ws.once('message',()=>ws.once('message',()=>ws.terminate()));
          drain();
        });
        return;
      }
      const id=randomUUID();
      leases.set(id,null);
      socket.once('close',()=>release(id,null));
      return id;
    },
    handoff(id,worker,socket,message){
      if(!leases.has(id)||socket.destroyed||!worker.isConnected()){
        release(id,null);socket.destroy();return;
      }
      leases.set(id,worker.id);
      worker.send({...message,lease:id},socket,error=>{
        if(error){release(id,worker.id);socket.destroy();}
      });
    },
    release,
    lost(worker){for(const [id,w] of leases)if(w===worker)leases.delete(id);},
    stats:()=>({limit:capacity,occupied:leases.size,waiting:queue.size,queueLimit,held:passes.size,admitted,rejected}),
    close(){stopped=true;clearInterval(timer);for(const ws of queue.keys())ws.terminate();lobby.close();}
  };
}
