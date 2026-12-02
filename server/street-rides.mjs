import { randomUUID } from 'node:crypto';
import { rideFare, rideRoute, rideStops } from './ride-stops.mjs';

const MAX_RIDES = 3;
const MATCH_MS = 12000;
const PICKUP_MS = 90000;
const INACTIVITY_MS = 45000;

const hasStop = id => typeof id==='string' && Object.hasOwn(rideStops,id);
const near = (player, stop) => player.at && Math.abs(player.at[1])<1 && Math.hypot(player.at[0]-stop.x,player.at[2]-stop.walkZ)<4.3;
const round = value => Math.round(value*100)/100;

export function createStreetRides(send, markActive) {
  const sendTo = (player, message) => { if(player)send(player.socket,message); };
  const cars = room => room.rides??=new Map();
  const current = player => [...cars(player.room).values()].find(ride=>ride.rider===player||ride.driver===player);
  const error = (player,message) => sendTo(player,{t:'ride-note',message});
  function detail(ride,player) {
    return {id:ride.id,phase:ride.phase,role:ride.rider===player?'rider':'driver',
      from:ride.from,to:ride.to,fare:rideFare(ride.from,ride.to),driver:ride.driver?.name??'City taxi',rider:ride.rider.name};
  }
  function offers(player) {
    return player.rideDuty && !current(player) ? [...cars(player.room).values()]
      .filter(ride=>ride.phase==='matching'&&ride.rider!==player).map(ride=>detail(ride,player)) : [];
  }
  function update(room) {
    for(const player of room.players.values()){
      if(!player.rideClient)continue;
      const ride=current(player);
      sendTo(player,{t:'ride-state',duty:Boolean(player.rideDuty),ride:ride?detail(ride,player):null,offers:offers(player)});
    }
  }
  function finish(ride, message, completed=false) {
    const room=ride.rider.room;
    cars(room).delete(ride.id);
    for(const passenger of [ride.rider,ride.driver]){
      if(!passenger)continue;
      passenger.inTaxi=false;
      if(ride.phase==='moving'||ride.phase==='boarded'){
        // End on a walkable pickup pavement. For a cancelled ride, return to its departure stop.
        const stop=rideStops[completed?ride.to:ride.from];
        passenger.at=[stop.x+(passenger===ride.driver?1:0),0,stop.walkZ,Math.PI/2,0,1];
        room.dirty=true;
        sendTo(passenger,{t:'ride-exit',x:passenger.at[0],z:passenger.at[2],completed});
      }
      if(message)error(passenger,message);
    }
    broadcast(room);
    update(room);
  }
  function assign(ride, driver, now) {
    ride.driver=driver;
    ride.phase='pickup';
    ride.until=now+PICKUP_MS;
    const stop=rideStops[ride.from];
    let approach=stop.x-10;
    for(const other of [...cars(ride.rider.room).values()].filter(car=>car!==ride&&car.phase!=='matching').sort((a,b)=>b.x-a.x)){
      if(Math.abs(other.z-stop.z)<2.05&&Math.abs(other.x-approach)<4.8)approach=other.x-4.8;
    }
    ride.x=approach;ride.z=stop.z;
    ride.path=[[ride.x,ride.z],[stop.x,stop.z]];
    ride.segment=1;
    ride.speed=0;
    ride.yaw=Math.PI/2;
    update(ride.rider.room);
  }
  function receive(player,message) {
    player.rideClient=true;
    const room=player.room, ride=current(player), now=Date.now();
    if(message.t==='ride-sync'){update(room);if(room.rides.size)broadcast(room);return;}
    if(message.t==='ride-duty'){
      if(ride)return error(player,'Finish your current ride before changing availability.');
      player.rideDuty=message.enabled===true;
      return update(room);
    }
    if(message.t==='ride-book'){
      if(ride)return error(player,'You already have a ride.');
      if(!hasStop(message.from)||!hasStop(message.to)||message.from===message.to)return error(player,'Choose two different stops.');
      if(cars(room).size>=MAX_RIDES)return error(player,'All taxis are busy. Try again shortly.');
      player.rideDuty=false;
      const next={id:randomUUID(),rider:player,driver:null,from:message.from,to:message.to,phase:'matching',until:now+MATCH_MS};
      cars(room).set(next.id,next);
      if(![...room.players.values()].some(candidate=>candidate.rideDuty&&!candidate.away&&!current(candidate)))assign(next,null,now);
      else update(room);
      return;
    }
    if(message.t==='ride-accept'){
      const next=typeof message.id==='string'&&cars(room).get(message.id);
      if(ride||!player.rideDuty||!next||next.phase!=='matching'||next.rider===player)
        return error(player,'That request is no longer available.');
      assign(next,player,now);
      return;
    }
    if(!ride)return;
    if(message.t==='ride-cancel')return finish(ride,'Ride cancelled.');
    if(message.t==='ride-board' && ride.phase==='waiting' && ride.rider===player){
      if(!near(player,rideStops[ride.from]))return error(player,'Walk to the pickup point to board.');
      ride.phase='boarded';
      ride.until=now+PICKUP_MS;
      player.inTaxi=true;
      markActive(player);
      if(!ride.driver)depart(ride,now);
      else update(room);
    }
    if(message.t==='ride-start'&&ride.driver===player&&ride.phase==='boarded'){
      if(!near(player,rideStops[ride.from]))return error(player,'Walk to the pickup point to take the wheel.');
      depart(ride,now);
    }
    if(message.t==='ride-control'&&ride.driver===player&&ride.phase==='moving'){
      ride.throttle=message.throttle===true;
      ride.inputAt=now;
      if(ride.throttle)ride.until=now+INACTIVITY_MS;
    }
  }
  function depart(ride,now){
    ride.phase='moving';
    ride.path=rideRoute(ride.from,ride.to);
    ride.segment=1;
    ride.until=now+INACTIVITY_MS;
    if(ride.driver){ride.driver.inTaxi=true;markActive(ride.driver);}
    update(ride.rider.room);
  }
  function travel(ride,dt,accelerating,room) {
    const [x,z]=ride.path[ride.segment], dx=x-ride.x,dz=z-ride.z;
    const distance=Math.hypot(dx,dz);
    const onLast=ride.segment===ride.path.length-1;
    const heading=Math.atan2(dx,dz);
    const occupied=[...room.players.values()].some(p=>{
      if(p.inTaxi||!p.at||Math.abs(p.at[1])>1)return false;
      const x=p.at[0]-ride.x,z=p.at[2]-ride.z;
      const ahead=x*Math.sin(heading)+z*Math.cos(heading);
      return ahead>0&&ahead<3.8&&Math.abs(x*Math.cos(heading)-z*Math.sin(heading))<1.1;
    });
    const turning = Math.abs(dz) > .025;
    let limit = occupied ? 0 : Math.min(onLast ? Math.sqrt(4.4 * distance) : 5.5, turning ? 2.1 : 5.5);
    let clear = distance;
    for(const other of cars(room).values()){
      if(other===ride || other.phase==='matching')continue;
      const ahead=(other.x-ride.x)*Math.sin(heading)+(other.z-ride.z)*Math.cos(heading);
      const across=Math.abs((other.x-ride.x)*Math.cos(heading)-(other.z-ride.z)*Math.sin(heading));
      if(ahead<=0 || across>2.05)continue;
      clear=Math.min(clear,Math.max(0,ahead-4.35));
      limit=Math.min(limit,Math.max(0,(ahead-4.55)*1.3));
    }
    const target=accelerating ? limit : 0;
    ride.speed+=Math.max(-4.8*dt,Math.min(2.5*dt,target-ride.speed));
    const step=Math.min(clear,ride.speed*dt);
    if(distance>0){
      ride.x+=step*dx/distance;
      ride.z+=step*dz/distance;
      const turn=Math.atan2(Math.sin(heading-ride.yaw),Math.cos(heading-ride.yaw));
      ride.yaw+=turn*Math.min(1,dt*9);
    }
    if(distance-step>.055)return false;
    ride.x=x;ride.z=z;ride.segment++;
    return onLast;
  }
  function broadcast(room){
    const vehicles=[...cars(room).values()].filter(ride=>ride.phase!=='matching').map(ride=>({id:ride.id,
      x:round(ride.x),z:round(ride.z),yaw:round(ride.yaw),speed:round(ride.speed),door:ride.phase==='waiting'||ride.phase==='boarded',
      remaining:Math.ceil(ride.path.slice(ride.segment).reduce(([distance,x,z],[a,b])=>[distance+Math.hypot(a-x,b-z),a,b],[0,ride.x,ride.z])[0]),
      rider:ride.rider.inTaxi?ride.rider.id:null,driver:ride.driver?.inTaxi?ride.driver.id:null}));
    const message=JSON.stringify({t:'ride-vehicles',vehicles});
    for(const player of room.players.values())send(player.socket,message);
  }
  function tick(room,now,dt){
    if(!room.rides?.size)return;
    for(const ride of room.rides.values()){
      if(ride.phase==='matching'){
        if(ride.until<=now)assign(ride,null,now);
        continue;
      }
      if(ride.until<=now){finish(ride,'The ride timed out.');continue;}
      if(ride.phase==='pickup'&&travel(ride,dt,true,room)){
        ride.phase='waiting';ride.speed=0;ride.until=now+PICKUP_MS;update(room);
      }
      if(ride.phase==='moving'){
        if(travel(ride,dt,!ride.driver||(ride.throttle&&now-ride.inputAt<600),room)){
          finish(ride,'Arrived at '+rideStops[ride.to].name+' · '+(rideFare(ride.from,ride.to)/100).toFixed(2)+' cedis demo fare',true);
          continue;
        }
      }
      for(const passenger of [ride.rider,ride.driver]){
        if(!passenger?.inTaxi)continue;
        passenger.at=[ride.x,0,ride.z,Math.atan2(Math.sin(ride.yaw),Math.cos(ride.yaw)),0,0];
        room.dirty=true;
        if(ride.speed>.1)markActive(passenger);
      }
    }
    broadcast(room);
  }
  function leave(player){
    const ride=current(player);
    if(ride)finish(ride,'Ride ended because someone left the room.');
    player.rideDuty=false;
  }
  return {receive,tick,leave};
}
