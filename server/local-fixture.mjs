// Always allocate a new loopback-only server. Never reuse a running service.
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {once} from 'node:events';
import {setTimeout as wait} from 'node:timers/promises';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
export async function localRooms({capacity=12,workers=2,seats=24,queue=20,roomKey,featuresUrl}={}){
  const listener=createServer();
  listener.listen(0,'127.0.0.1');
  await once(listener,'listening');
  const port=listener.address().port;
  await new Promise(done=>listener.close(done));
  const cwd=await mkdtemp(join(tmpdir(),'tradecity-test-'));
  const http='http://127.0.0.1:'+port;
  const child=spawn(process.execPath,[fileURLToPath(new URL('./rooms.mjs',import.meta.url))],{cwd,
    env:{HOME:cwd,TMPDIR:cwd,BOUTIQUE_ROOM_KEY:roomKey,PORT:String(port),WORKERS:String(workers),ROOMS_BIND_HOST:'127.0.0.1',
      ...(featuresUrl?{ROOMS_FEATURES_URL:featuresUrl,ROOMS_VOICE_SECRET:'v'.repeat(32),
        ROOMS_VOICE_TURN_SECRET:'t'.repeat(32),ROOMS_VOICE_TURN_URL:'turn:relay.example.test:3478'}:{}),
      CAPACITY:String(seats),ROOMS_MAX_PLAYERS:String(capacity),ROOMS_QUEUE_LIMIT:String(queue)},
    stdio:['ignore','pipe','pipe']});
  let errors='';
  child.stderr.on('data',data=>errors=(errors+data).slice(-1200));
  child.stdout.resume();
  async function close(){
    if(child.exitCode===null&&!child.signalCode){
      const done=once(child,'exit');child.kill('SIGTERM');await done;
    }
    await rm(cwd,{recursive:true,force:true});
  }
  const health=async()=> (await fetch(http+'/health',{signal:AbortSignal.timeout(1400)})).json();
  for(let i=0;i<100;i++){
    if(child.exitCode!==null)break;
    await wait(100);
    try{const state=await health();if(state.ok&&state.workers===workers&&state.admission?.limit===capacity)
      return {url:'ws://127.0.0.1:'+port+'/rooms',health,close};}catch{}
  }
  await close();throw Error('Local room fixture did not start. '+errors);
}
