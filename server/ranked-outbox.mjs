import {mkdir,readFile,readdir,rename,unlink,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const day=86400000,limit=2048;
const filename=/^[a-f0-9-]{36}\.json$/;

// Only the cluster primary writes this directory. Persist before sending so a lost
// response or restart replays the same match ID. Never store spectators or tokens.
export function rankedOutbox(directory,send,{now=Date.now,auto=true}={}){
  const pending=new Map();
  let dropped=0,ioErrors=0,running=false;
  function ioError(){
    if(++ioErrors===1)console.warn('Ranking storage unavailable. Check room volume permissions and free space.');
  }
  function drop(){
    if(++dropped===1)console.warn('Ranked result expired, rejected or over capacity.');
  }
  const remove=path=>unlink(path).catch(e=>{if(e.code!=='ENOENT')ioError();});
  const ready=(async()=>{
    if(!directory)return;
    await mkdir(directory,{recursive:true,mode:0o700});
    for(const file of await readdir(directory)){
      const path=join(directory,file);
      if(file.endsWith('.json.tmp')){await remove(path);continue;}
      if(!filename.test(file))continue;
      try{
        const data=JSON.parse(await readFile(path,'utf8'));
        if(data?.match?.id+'.json'!==file||!Number.isSafeInteger(data.match.finishedAt)||
            !Array.isArray(data.match.scores))throw new SyntaxError();
        pending.set(data.match.id,{data,path,due:0,tries:0});
      }catch(error){
        if(error instanceof SyntaxError){drop();await remove(path);}else ioError();
      }
    }
  })().catch(ioError);
  async function deliver(entry,body=entry.data){
    entry.due=Infinity;
    const expired=now()-entry.data.match.finishedAt>=day;
    const {result,retry}=expired?{}:await send(body);
    if(retry){
      entry.due=now()+Math.min(300000,5000*2**Math.min(6,entry.tries++));
      return {queued:true};
    }
    if(!result?.saved)drop();
    if(entry.path)await remove(entry.path);
    pending.delete(body.match.id);
    return {result};
  }
  async function submit(body){
    await ready;
    if(pending.size>=limit){
      const response=await send(body);
      if(!response.result?.saved)drop();
      return response;
    }
    const {game,mode,match}=body;
    const data={game,mode,match,viewers:match.scores.map(s=>s.account),room:[]};
    const entry={data,due:Infinity,tries:0};
    pending.set(match.id,entry);
    if(directory){
      const path=join(directory,match.id+'.json');
      try{
        await writeFile(path+'.tmp',JSON.stringify(data),{mode:0o600});
        await rename(path+'.tmp',path);
        entry.path=path;
      }catch{ioError();}
    }
    return deliver(entry,body);
  }
  async function flush(){
    if(running)return;
    running=true;
    try{
      await ready;
      const batch=[];
      for(const entry of pending.values()){
        if(entry.due<=now())batch.push(deliver(entry));
        if(batch.length===4)break;
      }
      await Promise.all(batch);
    }finally{running=false;}
  }
  const timer=auto?setInterval(flush,1500).unref():null;
  return {submit,flush,close:()=>clearInterval(timer),stats:()=>({pending:pending.size,dropped,ioErrors})};
}
