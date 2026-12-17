import {randomUUID} from 'node:crypto';
import {weekStart} from './recreation-board.mjs';
import {fameGames} from '../src/wall-of-fame-data.js';

// Never derive an account ID from a display name, a device ID or an action payload.
// Teams credit each participating account in their own mode.
export function rankedRequest({game,mode,entries,recipients,roomAccounts}){
  const viewers=recipients.map(r=>r[3]??null);
  const body={game,mode,viewers,room:roomAccounts??[]};
  if(!entries)return body;
  const identities=new Map(recipients.map(r=>[r[2],r[3]]));
  if(new Set(viewers.filter(Boolean)).size!==viewers.filter(Boolean).length)return body;
  if(mode==='multiplayer'&&viewers.filter(Boolean).length<2)return body;
  const scores=entries.flatMap(({members,looks,points,ms})=>members.flatMap((key,i)=>{
    const account=identities.get(key);
    return account?[{account,points,ms,look:looks?.[i]??null}]:[];
  }));
  if(scores.length)body.match={id:randomUUID(),scores};
  return body;
}

export function rankingsClient(base,key,request=fetch){
  if(!base||!key||key.length<32)return null;
  const url=new URL('/api/internal/rankings',base);
  let fame;
  async function query(body){
    const json=JSON.stringify(body);
    for(let i=0;i<2;i++){
      try{
        const response=await request(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(3500),
          headers:{origin:url.origin,'content-type':'application/json','x-tradecity-room-key':key},body:json});
        if(!response.ok)throw Error('Rankings unavailable');
        return await response.json();
      }catch{if(!body.match||i)break;}
    }
    return null;
  }
  async function board(data){
    const body=rankedRequest(data);
    const result=await query(body);
    const {city=[],placements=[],room=[],national={},saved}=result??{};
    const unavailable=!result;
    const unranked=!!data.entries&&!body.match;
    return {game:body.game,mode:body.mode,week:weekStart(Date.now()),city,placements,room,national,
      rankedBoard:true,unavailable,unranked,saved:unavailable||unranked?false:saved};
  }
  async function wall(){
    const now=Date.now(),week=weekStart(now);
    if(!fame||fame.week!==week||now-fame.updated>10000){
      const load=query({wall:true}).then(res=>{
        const games=fameGames.map(({id,modes})=>({id,groups:Object.fromEntries(modes.map(mode=>[mode,res?.[id+'/'+mode]??[]]))}));
        return {week,updated:now,games};
      });
      fame={week,updated:now,load};
    }
    return fame.load;
  }
  return {board,wall};
}

// Only send the recipient's positions and their own public national board.
export function personalBoard(board,index){
  const {placements,national,...common}=board;
  const placement=placements?.[index]??null;
  return {...common,placement,local:national?.[placement?.country]??[]};
}
