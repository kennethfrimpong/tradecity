import {places,checkFor,water,bites,biteDuration,canClear,serviceTimes} from '../src/wura-tables.js';

// The room owns chair occupancy and the service clock. Only fictional plates
// cross this connection. No wallet, real order, URL or delivery data is relayed.
export function createDining(send,clock=Date.now,unavailable=()=>false){
  const rooms=new WeakMap();
  const byRoom=room=>{
    if(!rooms.has(room))rooms.set(room,{seats:new Map(),revision:1});
    return rooms.get(room);
  };
  const nearby=p=>p.at&&Math.abs(p.at[0])<10&&Math.abs(p.at[2]+2)<11&&Math.abs(p.at[1])<2;
  const atSeat=(p,place)=>p.at&&(p.at[5]>>1)===1&&Math.abs(p.at[1])<.22&&Math.hypot(p.at[0]-place.x,p.at[2]-place.z)<.26;
  function leave(p){
    const state=rooms.get(p.room);
    if(state?.seats.delete(p.id))state.revision++;
    p.diningRevision=0;
  }
  function receive(p,msg){
    const now=clock();
    if(msg.t==='dine-leave'){leave(p);return;}
    const reject=error=>send(p.socket,{t:'dine-error',error});
    if(!nearby(p)||unavailable(p))return reject('Walk into Waakye Wura to dine.');
    const state=byRoom(p.room),guest=state.seats.get(p.id);
    if(msg.t==='dine-sit'){
      if(guest)return reject('You already have a chair.');
      const place=Number.isInteger(msg.place)&&places[msg.place];
      const [x,y,z]=p.at;
      if(!place||place.resident||x<=-5||x>=5.5||z>2.63||z< -4.65||Math.abs(y)>.24||Math.hypot(x-place.x,z-place.z)>4.55)
        return reject('Move a little closer to the table.');
      if([...state.seats.values()].some(g=>g.place===msg.place))return reject('That seat was just taken.');
      state.seats.set(p.id,{place:place.place,id:p.id,until:now+10500});
      state.revision++;
      send(p.socket,{t:'dine-seat',place:place.place});
      return;
    }
    if(!guest||!atSeat(p,places[guest.place]))return reject('Sit down before ordering.');
    const seat=places[guest.place],order=guest.order;
    if(msg.t==='dine-order'){
      if(order&&!canClear(order,now))return reject('Your current course is still being served.');
      const check=checkFor(msg.item,msg.drink);
      if(!check||msg.previous!==(order?.number??0))return reject('Please reopen your menu.');
      // One attendant per aisle. Even simultaneous orders have distinct trips.
      let available=0;
      for(const other of state.seats.values())if(places[other.place].table.side===seat.table.side)
        available=Math.max(available,other.order?.end??0);
      guest.order={number:++state.revision,item:check.item,drink:check.drink,bites:0,sips:0,actionAt:0,
        ...serviceTimes(seat,now,available)};
      send(p.socket,{t:'dine-ticket',number:guest.order.number,item:check.item,drink:check.drink,total:check.total});
    }else if(msg.t==='dine-taste'){
      if(!order||msg.number!==order.number||order.served>now||now-order.actionAt<biteDuration||now-(guest.toast??-Infinity)<2300)return;
      if(msg.action==='bite'&&order.item!==water&&order.bites<bites)order.bites++;
      else if(msg.action==='sip'&&(order.drink||order.item===water)&&order.sips<2)order.sips++;
      else return;
      order.action=msg.action;order.actionAt=now;state.revision++;
    }else if(msg.t==='dine-toast'&&(!guest.toast||now-guest.toast>3400)){
      if(guest.order?.actionAt&&guest.order.actionAt>now-biteDuration)return;
      guest.toast=now;state.revision++;
    }
  }
  function tick(room,now=clock()){
    const state=rooms.get(room);
    if(!state)return;
    for(const g of state.seats.values()){
      const p=room.players.get(g.id);
      if(!p||!nearby(p)||unavailable(p)){
        state.seats.delete(g.id);state.revision++;continue;
      }
      if(atSeat(p,places[g.place]))g.until=now+950;
      else if(now>g.until)leave(p);
    }
    let snapshot;
    for(const p of room.players.values()){
      if(!nearby(p)){
        if(p.diningRevision)send(p.socket,{t:'dine-world',now,seats:[]});
        p.diningRevision=0;continue;
      }
      if(!p.name||p.diningRevision===state.revision)continue;
      snapshot??={t:'dine-world',now,seats:[...state.seats.values()].map(({id,place,order,toast})=>({id,place,order,toast}))};
      send(p.socket,snapshot);
      // The next party starts its revision counter from scratch.
      p.diningRevision=state.seats.size?state.revision:0;
    }
    if(!state.seats.size)rooms.delete(room);
  }
  return {leave,receive,tick};
}
