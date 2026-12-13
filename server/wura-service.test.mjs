import test from 'node:test';
import assert from 'node:assert/strict';
import {createDining} from './wura-service.mjs';
import {places,water,mealStage,tableEntry,checkFor,biteDuration} from '../src/wura-tables.js';

function restaurant(){
  let now=1_800_000_000_000;
  const room={players:new Map()};
  const service=createDining((log,msg)=>log.push(structuredClone(msg)),()=>now,p=>p.busy);
  const player=(id,place=0)=>{
    const point=places[place];
    const guest={room,id,name:'guest',socket:[],at:[point.x,0,point.z,0,0,2]};
    room.players.set(id,guest);
    return guest;
  };
  const act=(p,t,fields={})=>{
    const start=p.socket.length;
    service.receive(p,{...fields,t:'dine-'+t});service.tick(room);
    return p.socket.slice(start).find(m=>m.t==='dine-error')??p.socket.at(-1);
  };
  return {player,act,room,service,advance(n){now+=n;service.tick(room);}};
}
test('restaurant keeps the occupied window chair, rejects remote claims and resolves races',()=>{
  const {player,act,advance,service}=restaurant();
  const a=player(1),b=player(2),other=player(3);
  other.at[0]=500;
  assert.equal(act(a,'sit',{place:5}).t,'dine-error');
  assert.equal(act(a,'sit',{place:'0'}).t,'dine-error');
  assert.equal(act(other,'sit',{place:0}).t,'dine-error');
  assert.equal(act(a,'sit',{place:0}).seats.length,1);
  assert.equal(act(b,'sit',{place:0}).t,'dine-error');
  assert.ok(!other.socket.some(m=>m.t==='dine-world'));
  a.at[5]=0;advance(1100);
  assert.equal(act(b,'sit',{place:0}).seats[0].id,b.id);
  service.leave(b);advance(10);
  assert.equal(a.socket.at(-1).seats.length,0);
  assert.equal(tableEntry(5),undefined);
});
test('independent orders have private checks, one trip per server, and cannot be overwritten',()=>{
  const {player,act,advance}=restaurant();
  const a=player(1),b=player(2,1),c=player(3,4);
  for(const [p,place] of [[a,0],[b,1],[c,4]])act(p,'sit',{place});
  for(const item of [-1,0,null,'2',9999])assert.equal(act(a,'order',{item,drink:false,previous:0}).t,'dine-error');
  const first=act(a,'order',{item:2,drink:true,previous:0,total:1,id:2,phone:'private'}).seats[0].order;
  assert.equal(a.socket.find(m=>m.t==='dine-ticket').total,78);
  assert.equal(b.socket.some(m=>m.t==='dine-ticket'),false);
  const second=act(b,'order',{item:1,drink:false,previous:0}).seats[1].order;
  assert.equal(second.pick,first.end);
  assert.equal(act(c,'order',{item:water,drink:false,previous:0}).seats[2].order.pick,first.pick);
  assert.equal(act(a,'order',{item:1,drink:false,previous:0}).t,'dine-error');
  assert.equal(a.socket.filter(m=>m.t==='dine-ticket').length,1);
  assert.equal(JSON.stringify(b.socket).includes('private'),false);
  assert.equal(mealStage(first,first.pick-1),'kitchen');
  assert.equal(mealStage(first,first.served-1),'service');
  advance(12000);
  const bite={action:'bite',number:first.number};
  assert.equal(act(a,'taste',bite).seats[0].order.bites,1);
  assert.equal(act(a,'taste',bite).seats[0].order.bites,1);
  for(const action of ['sip','sip','bite','bite','bite']){
    advance(biteDuration+50);
    act(a,'taste',{...bite,action});
  }
  advance(biteDuration+50);
  assert.equal(act(a,'order',{item:1,drink:false,previous:0}).t,'dine-error');
  assert.equal(act(a,'order',{item:1,drink:false,previous:first.number}).seats[0].order.item,1);
  assert.equal(checkFor(water,true),null);
});
test('a diner cannot order for another seat and leaving does not clear a friend’s meal',()=>{
  const {player,act,advance}=restaurant(),a=player(1),b=player(2,1);
  act(a,'sit',{place:0});act(b,'sit',{place:1});
  act(a,'order',{item:1,drink:false,previous:0});
  b.busy=true;advance(100);
  assert.equal(a.socket.at(-1).seats.length,1);
  assert.equal(a.socket.at(-1).seats[0].order.item,1);
  assert.equal(act(b,'order',{item:1,id:1,previous:0,drink:false}).t,'dine-error');
});
