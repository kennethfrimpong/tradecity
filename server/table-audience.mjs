import { parkGameTables } from '../src/accra-park-layout.js';
import { eventSnapshot } from '../src/park-event-rules.js';
import { tableSnapshot } from '../src/terrace-rules.js';

const layouts=new Map(parkGameTables.map(table=>[table.tableId,table]));
const gameState=match=>match?.round??match?.state;
const matchId=match=>match.id??match.table;
const labels=match=>match.names??[...match.people.map(p=>p.name),
  ...(match.mode==='npc'?[match.game==='dame'?'Nana Kofi':'Auntie Esi']:[])];
const near=(p,table,radius)=>p.at&&Math.abs(p.at[1])<.65&&Math.hypot(p.at[0]-table.x,p.at[2]-table.z)<=radius;
const busy=p=>p.terraceTable||p.parkEvent||p.dispatchCrew||p.inTaxi||p.mazeRun||p.mazeLobby||p.chair;

export function createTableAudience(send, {isolated=()=>false, now=Date.now}={}) {
  const push=(player,message)=>send(player.socket,message);
  const eligible=(player,table,range)=>!busy(player)&&!isolated(player)&&near(player,table,range);
  const matchAt=(room,id)=>room.terraceTables?.get(id)??[...(room.parkEvents??[])].find(game=>game.table===id);

  function stop(player,reason) {
    const match=player.watchingTable;
    if(!match)return;
    match.watchers.delete(player);
    player.watchingTable=null;
    if(reason)push(player,{t:'chair-watch-ended',table:matchId(match),reason});
  }

  function view(match) {
    const state=gameState(match);
    const snapshot=match.round?tableSnapshot(state):eventSnapshot(state,null,now());
    return {t:'chair-watch-state',table:matchId(match),game:match.game,names:labels(match),
      time:now(),phase:state.winner===null?'playing':'finished',state:{...snapshot,legal:[]}};
  }

  function receive(player,message) {
    if(message.t==='chair-unwatch'){stop(player);return;}
    const table=layouts.get(message.table);
    const match=table&&matchAt(player.room,table.tableId);
    if(!match||gameState(match)?.winner!==null||!eligible(player,table,3.3)){
      push(player,{t:'chair-watch-ended',table:message.table,reason:'Move beside a live table to watch.'});
      return;
    }
    stop(player);
    (match.watchers??=new Set()).add(player);
    player.watchingTable=match;
    push(player,view(match));
  }

  function changed(match) {
    if(!match.watchers?.size)return;
    const update=view(match);
    const table=layouts.get(update.table);
    for(const watcher of match.watchers){
      if(!eligible(watcher,table,5))stop(watcher,'You moved away from the table.');
      else {
        push(watcher,update);
        if(update.phase==='finished')stop(watcher);
      }
    }
  }
  function end(match,reason) {
    for(const watcher of match.watchers??[])stop(watcher,reason??'The match ended.');
  }

  function tick(room) {
    for(const p of room.players.values()){
      if(p.watchingTable&&!eligible(p,layouts.get(matchId(p.watchingTable)),5))stop(p,'You moved away from the table.');
    }
  }

  function describe(room,match) {
    if(gameState(match)?.winner!==null)return {};
    const table=layouts.get(matchId(match));
    const people=new Set(match.people);
    const nearby=[...room.players.values()].filter(p=>p.name&&!people.has(p)&&eligible(p,table,4.8)).length;
    return {live:true, viewers:match.watchers?.size??0, nearby};
  }

  return {receive,stop,changed,end,tick,describe};
}
