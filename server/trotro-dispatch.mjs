import { atDispatch, dispatchLane, dispatchPavement, dispatchStops } from '../src/dispatch-route.js';

const roles = ['driver', 'mate'];
const maximumSpeed = 6.6;
const fare = 250;
const waitingFor = 5 * 60_000;
const shiftLimit = 8 * 60_000;
const round = value => Math.round(value * 100) / 100;

export function createTrotroDispatch(send, markActive, { now = Date.now, record, requestBoard } = {}) {
  const push = (player, message) => send(player.socket,message);
  const note = (player, reason) => push(player,{t:'dispatch-note',reason});
  const atStation = p => p?.at && !p.inTaxi && !p.terraceTable && !p.mazeRun && atDispatch(p.at[0],p.at[2],p.at[1]);
  const crew = shift => roles.map(role => shift.crew[role]).filter(Boolean);
  function snapshot(shift) {
    return { phase:shift.phase, names:roles.map(role => shift.crew[role]?.name ?? null), stop:shift.stop, count:shift.passengers.length,
      riders:shift.passengers.map(p=>p.destination), waiting:shift.waiting.length, off:shift.passengers.filter(p=>p.destination===shift.stop).length,
      unpaid:shift.passengers.filter(p=>!p.paid).length, served:shift.served, calls:shift.calls, fares:shift.fares, open:shift.open,
      x:round(shift.x), speed:round(shift.speed), ready:shift.ready, braking:shift.braking, signalled:shift.signalled,
      hardBrakes:shift.hardBrakes, boarded:shift.boarded, signal:shift.signal, elapsed:Math.floor((now()-shift.start)/1000) };
  }
  function announce(room, direct) {
    const shift = room.dispatch;
    const state = shift && snapshot(shift);
    for (const player of direct ? [direct] : room.players.values()) {
      const role = shift && roles.find(role=>shift.crew[role]===player);
      push(player,{t:'dispatch-state',role:role??null,state});
    }
  }
  function vehicle(room) {
    const shift = room.dispatch;
    const bus = !shift || shift.phase==='lobby' ? null : {
      x:round(shift.x), speed:round(shift.speed), open:shift.open, braking:shift.braking, riders:shift.passengers.length,
      driver:shift.crew.driver.id, mate:shift.crew.mate.id, stop:shift.stop, waiting:shift.waiting.length, phase:shift.phase,
    };
    for (const player of room.players.values()) push(player,{t:'dispatch-bus', bus});
  }
  function end(room, reason, complete=false) {
    const shift=room.dispatch;
    if (!shift) return;
    const active=shift.phase!=='lobby';
    if(complete)record?.(crew(shift),snapshot(shift));
    room.dispatch=null;
    for (const [index,player] of crew(shift).entries()) {
      player.dispatchCrew=false;
      if (active) {
        // Both doors open on the pavement side. Separate the two alighting players.
        const x=shift.x + (index===0?1:-1);
        player.at=[x,0,dispatchPavement,Math.PI/2,0,1];
        room.dirty=true;
        push(player,{t:'dispatch-exit',x,z:dispatchPavement,summary:complete?snapshot(shift):null,reason});
      } else if(reason) note(player,reason);
    }
    announce(room);
    if(active) vehicle(room);
  }
  function leave(player) {
    const shift=player.room.dispatch;
    if (!shift || !crew(shift).includes(player)) return;
    if (shift.phase!=='lobby') end(player.room,'The crew ended the shift.');
    else {
      delete shift.crew[roles.find(role=>shift.crew[role]===player)];
      if(!crew(shift).length)player.room.dispatch=null;
      announce(player.room);
    }
  }
  function start(shift) {
    shift.phase='stop';
    shift.start=now();
    shift.expires=shift.start+shiftLimit;
    shift.waiting=[...dispatchStops[0].boards];
    shift.ready=true;
    for(const player of crew(shift))player.dispatchCrew=true;
  }
  function commandAtStop(player,shift,type) {
    if (type==='floor') {
      shift.open=!shift.open;
      if(shift.open)shift.ready=false;
      else shift.ready=shift.served;
    } else if(type==='call') {
      if(!shift.waiting.length || shift.calls) return false;
      shift.calls=1;
      shift.signal='East Junction! Market Lane, East Junction!';
    } else if(type==='alight') {
      if(!shift.open || !shift.passengers.some(p=>p.destination===shift.stop)) return false;
      shift.passengers=shift.passengers.filter(p=>p.destination!==shift.stop);
    } else if(type==='board') {
      if(!shift.open || !shift.calls || !shift.waiting.length || shift.passengers.some(p=>p.destination===shift.stop)) return false;
      shift.boarded+=shift.waiting.length;
      shift.passengers.push(...shift.waiting.map(destination=>({destination,paid:false})));
      shift.waiting=[];
    } else if(type==='ready') {
      if(shift.open || shift.passengers.some(p=>!p.paid) || shift.waiting.length || shift.passengers.some(p=>p.destination===shift.stop)) return false;
      shift.served=true;
      shift.ready=true;
      shift.signal='All clear!';
      if(shift.stop===dispatchStops.length-1) {
        end(player.room,null,true);
        return false;
      }
    } else return false;
    return true;
  }
  function receive(player,message) {
    const room=player.room, shift=room.dispatch, role=message.role;
    if(message.t==='dispatch-board')return requestBoard?.(player);
    if(message.t==='dispatch-sync') {announce(room,player);return;}
    if(message.t==='dispatch-leave') {leave(player);return;}
    if(message.t==='dispatch-claim' && roles.includes(role)){
      if(!atStation(player)) return note(player,'Meet by the dispatch sign at Mall crossing.');
      if(shift?.phase && shift.phase!=='lobby') return note(player,'A crew is already running this route.');
      const next=shift??{phase:'lobby',crew:{},stop:0,x:dispatchStops[0].x,speed:0,start:now(),expires:now()+waitingFor,
        open:false,ready:false,served:false,calls:0,fares:0,boarded:0,hardBrakes:0,waiting:[],passengers:[],signal:'',braking:false,signalled:false};
      if(next.crew[role] && next.crew[role]!==player) return note(player,'Your friend has that role.');
      for (const current of roles) if(next.crew[current]===player)delete next.crew[current];
      next.crew[role]=player;
      room.dispatch=next;
      markActive(player);
      announce(room);
      return;
    }
    if(!shift || !crew(shift).includes(player)) return;
    const driver=shift.crew.driver===player;
    if(message.t==='dispatch-start' && driver && shift.phase==='lobby'){
      if(!roles.every(role=>atStation(shift.crew[role])))return note(player,'Both crew members need to be at the stop.');
      start(shift);
    } else if(message.t==='dispatch-control' && driver && shift.phase!=='lobby') {
      const input=message.input;
      if(input!==-1 && input!==0 && input!==1)return;
      shift.input=input;
      shift.controlAt=now();
      if(input)markActive(player);
      return;
    } else if(message.t==='dispatch-action' && !driver && shift.phase!=='lobby'){
      if(message.action==='fares') {
        const passengers=shift.passengers.filter(p=>!p.paid);
        if (!passengers.length || shift.open) return;
        passengers.forEach(p=>{p.paid=true;});
        shift.fares+=passengers.length*fare;
      } else if(message.action==='signal' && shift.phase==='driving'){
        if(shift.signalled)return;
        shift.signalled=true;
        shift.signal=dispatchStops[shift.stop].name+' stopping!';
      } else if(shift.phase==='stop') {
        if(!commandAtStop(player,shift,message.action))return;
      } else return;
    } else return;
    markActive(player);
    announce(room);
  }
  function trackCrew(shift) {
    for (const [index,p] of crew(shift).entries()) {
      p.at=[shift.x+(index===0?1.15:.16),.57,dispatchLane+(index===0?-.39:.47),Math.PI/2,0,0];
      p.room.dirty=true;
    }
  }
  function tick(room,time,dt) {
    const shift=room.dispatch;
    if(!shift)return;
    if(time>=shift.expires){end(room,'This dispatch shift has expired.');return;}
    if(shift.phase==='lobby')return;
    const input=time-(shift.controlAt??0)<320?shift.input:0;
    if(shift.phase==='stop' && shift.served && shift.ready && !shift.open && input===1) {
      shift.phase='driving';
      shift.stop++;
      shift.ready=false;
      shift.served=false;
      shift.signalled=false;
      shift.signal='';
      announce(room);
    }
    if(shift.phase==='driving') {
      const stop=dispatchStops[shift.stop], distance=stop.x-shift.x;
      let clear=Math.max(0,distance+.85);
      for(const p of room.players.values()) {
        if(p.dispatchCrew||p.inTaxi||!p.at||Math.abs(p.at[1])>.8||Math.abs(p.at[2]-dispatchLane)>1.34)continue;
        const ahead=p.at[0]-shift.x;
        if(ahead>0)clear=Math.min(clear,Math.max(0,ahead-3.3));
      }
      for(const car of room.rides?.values()??[]){
        const ahead=car.x-shift.x;
        if(car.phase!=='matching'&&ahead>0&&Math.abs(car.z-dispatchLane)<2.07)clear=Math.min(clear,Math.max(0,ahead-4.7));
      }
      const target=input===1?Math.min(maximumSpeed,Math.sqrt(5.6*clear)):0;
      const braking=input===-1;
      if(braking && !shift.braking && shift.speed>5 && distance>5)shift.hardBrakes++;
      shift.braking=braking||shift.speed>target+.2;
      shift.speed+=Math.max(-(braking?5.3:2.8)*dt,Math.min(1.65*dt,target-shift.speed));
      const step=Math.min(clear,shift.speed*dt);
      shift.x+=step;
      if(step===clear)shift.speed=0;
      if(Math.abs(stop.x-shift.x)<=1 && shift.speed<.24){
        shift.phase='stop';
        shift.waiting=[...stop.boards];
        shift.calls=0;
        shift.signal='';
        shift.braking=false;
        announce(room);
      }
    }
    trackCrew(shift);
    vehicle(room);
  }
  return { receive, tick, leave };
}
