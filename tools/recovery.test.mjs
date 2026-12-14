import test from 'node:test';
import assert from 'node:assert/strict';
import {reconnectDelay} from '../src/reconnect-delay.js';
import {raceResolution,createQuality} from '../src/quality.js';
import {axis,family,identity,save,swap,mappedPad} from '../src/controller-bindings.js';

test('failed welcomes back off, cap and reset on success',()=>{
  const retry=reconnectDelay(()=>0);
  assert.deepEqual(Array.from({length:6},()=>retry.next()),[1000,2000,4000,8000,15000,15000]);
  retry.reset();assert.equal(retry.next(),1000);
});
test('race and city resolution recover gradually after sustained pressure',()=>{
  const race=raceResolution(),city=createQuality({phone:()=>true,apply:()=>{}});
  let time=0;
  function play(n,dt){for(let i=0;i<n;i++){city.sample(time+=dt*1000,dt);race.sample(dt);}}
  const ratio=()=>race.ratio(360,790,{ratio:1});
  play(400,.05);assert.equal(city.level,'light');assert.equal(ratio(),.7);
  play(1,5);play(300,1/60);assert.equal(ratio(),.7);
  play(300,1/60);assert.equal(city.level,'balanced');assert.ok(ratio()<1&&ratio()>.7);
  play(1100,1/60);assert.equal(city.level,'phone');assert.equal(ratio(),1);
});
test('controller aliases, absent controls and drifting sticks',()=>{
  for(const id of ['DualSense Edge','054c:0ce6','PLAYSTATION(R)5','DualShock 4'])assert.equal(family({id}),'dualsense');
  const raw={id:'Xbox Wireless Controller',buttons:[{pressed:true}]};
  assert.equal(family(raw),'standard');
  save('standard',swap(identity(),0,3));
  const pad=mappedPad(raw);
  assert.equal(pad.buttons[0].pressed,false);assert.equal(pad.buttons[3].pressed,true);
  assert.deepEqual([.15,-.11,NaN,undefined,1.1,-1.1].map(axis),[0,0,0,0,1,-1]);
});

import {shopEntry} from '../src/visit-arrival.js';
test('six flagship arrival slots separate visitors with clearance and reject blocked destinations',()=>{
  const physics={followerSpawn:p=>p,clearFollowerPath:()=>true};
  const spot={shop:{flagship:true},x:7.04,z:28.83};
  const points=Array.from({length:6},(_,i)=>shopEntry(spot,i,physics,()=>.5));
  for(const a of points)for(const b of points)if(a!==b)assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>=1);
  assert.equal(shopEntry(spot,6,physics),null);
  physics.clearFollowerPath=()=>false;
  assert.equal(shopEntry(spot,0,physics),null);
});
