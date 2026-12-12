import assert from 'node:assert/strict';
import test from 'node:test';
import { createTableAudience } from './table-audience.mjs';
import { createParkEvents } from './park-events.mjs';
import { createTerraceGames } from './terrace-games.mjs';
import { parkGameTables } from '../src/accra-park-layout.js';

function fixture(id) {
  const table=parkGameTables.find(entry=>entry.tableId===id);
  const room={players:new Map()};
  const otherRoom={players:new Map()};
  const messages=[];
  const send=(id,message)=>messages.push({id,...message});
  const audience=createTableAudience(send,{isolated:p=>Boolean(p.hiding)});
  const terrace=createTerraceGames(send,{audience});
  const park=createParkEvents({send,audience});
  function guest(id,z=1.1,inOtherRoom=false){
    const current=inOtherRoom?otherRoom:room;
    const p={id,socket:id,name:'Player '+id,room:current,at:[table.x,0,table.z+z]};
    current.players.set(id,p);
    return p;
  }
  function watch(p){audience.receive(p,{t:'chair-watch',table:id});}
  const last=(p,type)=>messages.findLast(msg=>msg.id===p.id&&msg.t===type);
  return {terrace,park,audience,guest,table,room,watch,last};
}

test('a nearby spectator receives live chess moves without gaining a seat',()=>{
  const {terrace,audience,guest,watch,last,room}=fixture('chess-a');
  const host=guest(1),opponent=guest(2),viewer=guest(3),remote=guest(4,15),isolated=guest(5),outside=guest(6,1,true);
  isolated.hiding=true;
  for(const p of [host,opponent])terrace.receive(p,{t:'table-join',game:'chess',table:'chess-a'});
  terrace.receive(host,{t:'table-start'});
  for(const p of [host,remote,isolated,outside]){
    watch(p);
    assert.ok(last(p,'chair-watch-ended'));
    assert.equal(last(p,'chair-watch-state'),undefined);
  }
  watch(viewer);
  const initial=last(viewer,'chair-watch-state');
  assert.equal(initial.state.revision,0);
  assert.deepEqual(initial.state.legal,[]);
  assert.equal(initial.state.board.length,64);
  assert.equal(room.terraceTables.get('chess-a').people.length,2);
  terrace.receive(viewer,{t:'table-move',kind:'chess',from:'e2',to:'e4',revision:0});
  assert.equal(last(viewer,'chair-watch-state').state.revision,0);
  terrace.receive(host,{t:'table-move',kind:'chess',from:'e2',to:'e4',revision:0});
  assert.equal(last(viewer,'chair-watch-state').state.last.san,'e4');
  viewer.at[2]+=14;
  audience.tick(room);
  assert.equal(viewer.watchingTable,null);
  assert.match(last(viewer,'chair-watch-ended').reason,/away/);
});

test('domino spectators see the chain and tile counts, and neither hand',()=>{
  const {park,guest,watch,last}=fixture('dominoes-b');
  const host=guest(1),opponent=guest(2),viewer=guest(3);
  for(const p of [host,opponent])park.receive(p,{t:'park-play',game:'dominoes',table:'dominoes-b',mode:'multiplayer'});
  park.receive(host,{t:'park-start'});
  watch(viewer);
  const views=last(viewer,'chair-watch-state').state;
  const state=last(host,'park-state').state;
  assert.deepEqual(views.counts,state.counts);
  assert.equal(views.hand,undefined);
  assert.deepEqual(views.legal,[]);
  if(state.legal.length){
    park.receive(host,{t:'park-move',revision:state.revision,...state.legal[0]});
    assert.equal(last(viewer,'chair-watch-state').state.chain.length,1);
    assert.equal(last(viewer,'chair-watch-state').state.hand,undefined);
  }
  park.leave(host);
  assert.equal(viewer.watchingTable,null);
  assert.ok(last(viewer,'chair-watch-ended'));
});

test('online practice is watchable, sends the final board, and releases viewers',()=>{
  const {terrace,guest,watch,last,room}=fixture('chess-a');
  const host=guest(1),viewer=guest(2);
  host.chair={table:'chess-a',index:0,practice:true};
  terrace.receive(host,{t:'table-practice',game:'chess',table:'chess-a'});
  assert.equal(host.chair,null);
  assert.deepEqual(last(host,'table-state').players,[host.name,'Nana Kofi']);
  assert.equal(last(host,'table-state').round.clock,null);
  watch(viewer);
  assert.equal(last(viewer,'chair-watch-state').phase,'playing');
  const match=room.terraceTables.get('chess-a');
  match.round.chess.load('7k/5Q2/6K1/8/8/8/8/8 w - - 0 1');
  terrace.receive(host,{t:'table-move',kind:'chess',from:'f7',to:'g7',revision:0});
  assert.equal(last(viewer,'chair-watch-state').phase,'finished');
  assert.equal(last(viewer,'chair-watch-state').state.winner,0);
  assert.equal(viewer.watchingTable,null);
  assert.equal(host.terraceTable,null);
});

test('walk-by pieces are scoped by room and distance, conceal hands and only update on change',()=>{
  const {park,guest,last,room,audience}=fixture('kite-calabash-a');
  const host=guest(1),viewer=guest(2,7),far=guest(3,14),other=guest(4,1,true),hidden=guest(5);
  hidden.hiding=true;
  park.receive(host,{t:'park-play',game:'kite-calabash',table:'kite-calabash-a',mode:'npc'});
  audience.tick(room);
  const first=last(viewer,'chair-pieces');
  assert.equal(first.state.revision,0);
  assert.equal(first.state.market.length,3);
  for(const key of ['bag','deck','legal','hands','hand','discard'])assert.equal(first.state[key],undefined);
  for(const p of [far,other,hidden])assert.equal(last(p,'chair-pieces'),undefined);
  audience.tick(room);
  assert.equal(last(viewer,'chair-pieces'),first);
  park.receive(host,{t:'park-move',kind:'market-draw',slot:-1,revision:0});
  assert.equal(last(viewer,'chair-pieces').state.revision,1);
  assert.equal(last(viewer,'chair-pieces').state.last.card,undefined);
  far.at[2]-=8;viewer.at[2]+=10;
  audience.tick(room);
  assert.equal(last(far,'chair-pieces').state.revision,1);
  assert.equal(last(viewer,'chair-pieces').state,null);
  assert.equal(far.watchingTable,undefined);
});
