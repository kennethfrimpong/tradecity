import assert from 'node:assert/strict';
import test from 'node:test';
import { createTableChairs } from './table-chairs.mjs';
import { createTerraceGames } from './terrace-games.mjs';
import { createParkEvents } from './park-events.mjs';
import { parkGamePlace } from '../src/accra-park-layout.js';

function fixture(table) {
  let time=10_000;
  const room={players:new Map()};
  const messages=[];
  const send=(socket,message)=>messages.push({socket,...(typeof message==='string'?JSON.parse(message):message)});
  const clock=()=>time;
  const terrace=createTerraceGames(send,{now:clock});
  const recreation=createParkEvents({send,now:clock,record:()=>{}});
  const chairs=createTableChairs(send,terrace,recreation,clock);
  function player(id,index,seat=true){
    const point=parkGamePlace(table,index);
    const p={id,socket:id,name:'Player '+id,room,at:[point.x,point.y,point.z,-point.facing,0,seat?2:0]};
    room.players.set(id,p);
    return p;
  }
  function act(p,type,extra={}){
    chairs.receive(p,{t:'chair-'+type,table,index:p.chair?.index??0,...extra});
    chairs.tick(room);
  }
  return {chairs,messages,player,act,room,advance(ms){time+=ms;chairs.tick(room);}};
}

for(const table of ['chess-a','dame-b']){
  test(`${table}: a stranger must sit opposite the host and accept before play starts`,()=>{
    const {messages,player,act}=fixture(table);
    const host=player(1,1);
    const guest=player(2,0,false);
    player(3,1);
    act(host,'sit',{index:1});
    act(host,'offer');
    act(guest,'sit');
    assert.ok(messages.some(m=>m.socket===3&&m.t==='chair-world'&&m.challenges.some(offer=>offer.by===1)));
    act(guest,'accept',{from:host.id});
    assert.equal(messages.some(m=>m.phase==='playing'),false);
    guest.at[5]=2;
    act(guest,'accept',{from:host.id});
    assert.ok([1,2].every(id=>messages.some(m=>m.socket===id&&m.phase==='playing'&&m.challenge)));
    const world=messages.filter(m=>m.socket===3&&m.t==='chair-world').at(-1);
    assert.deepEqual(world.games[0].positions,[[1,1],[2,0]]);
    assert.equal(world.challenges.length,0);
  });
}

test('NPC practice reserves the whole table and publishes the occupied opponent seat',()=>{
  const {player,act,messages,advance}=fixture('oware-a');
  const host=player(1,0);
  const guest=player(2,1);
  act(host,'practice');
  act(guest,'sit',{index:1});
  assert.ok(messages.some(m=>m.socket===2&&m.t==='chair-note'));
  const seen=messages.find(m=>m.socket===2&&m.t==='chair-world'&&m.games.length);
  assert.deepEqual(seen.games[0].bots,[1]);
  host.at[5]=0;
  host.at[2]-=1;
  advance(6000);
  assert.deepEqual(messages.filter(m=>m.socket===2&&m.t==='chair-world').at(-1).games,[]);
  act(guest,'sit',{index:1});
  assert.equal(guest.chair?.index,1);
});

test('an expired challenge cannot start a match',()=>{
  const {player,act,messages,advance}=fixture('ludo-b');
  const host=player(1,0);
  const guest=player(2,1);
  act(host,'sit');
  act(guest,'sit',{index:1});
  act(host,'offer');
  advance(120001);
  act(guest,'accept',{from:1});
  assert.ok(messages.some(m=>m.t==='chair-note'&&m.reason.includes('expired')));
  assert.equal(messages.some(m=>m.phase==='playing'),false);
});

test('a direct invite stays addressed to the opposite seated player',()=>{
  const {player,act,messages}=fixture('ludo-a');
  const host=player(1,0);
  const guest=player(2,1);
  act(host,'sit');
  act(guest,'sit',{index:1});
  act(host,'offer',{to:guest.id});
  const challenge=messages.filter(m=>m.socket===guest.id&&m.t==='chair-world').at(-1).challenges[0];
  assert.deepEqual(challenge,{by:host.id,name:host.name,table:'ludo-a',to:guest.id});
  act(guest,'accept',{from:host.id});
  const match=messages.filter(m=>m.socket===guest.id&&m.t==='chair-world').at(-1).games[0];
  assert.deepEqual(match.bots,[2,3]);
});

test('the chair reconstructed after a server acknowledgement retains its seat index',()=>{
  const position=parkGamePlace('chess-a',1);
  assert.equal(position.tableId,'chess-a');
  assert.equal(position.index,1);
});
