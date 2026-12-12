import test from 'node:test';
import assert from 'node:assert/strict';
import { createRoutes } from '../src/walk-routes.js';
import { createQuality } from '../src/quality.js';

test('walking directions reuse a path without crossing walls, changing floors or retaining an old target',()=>{
  const barrier={min:{x:55,y:0,z:225},max:{x:56,y:2,z:235}};
  const ground=createRoutes([barrier]), upstairs=createRoutes([],1);
  const start=[50,230],goal={id:'venue',point:[60,230]};
  const waypoints=ground(start,goal);
  assert.ok(waypoints.some(([,z])=>z<225||z>235));
  assert.deepEqual(waypoints.at(-1),goal.point);
  assert.deepEqual(upstairs(start,goal),[]);
  const crossing=upstairs([-6,35],{point:[6,35]});
  assert.deepEqual(crossing,[[-6,35],[6,35]]);
  assert.deepEqual(ground(start,goal),waypoints);
  assert.deepEqual(ground(start,{id:'venue',point:[52,230]}),[start,[52,230]]);
  assert.deepEqual(ground(start,{point:[-80,310]}),[]);
});

test('auto quality adapts to busy scenes after startup and respects pinned modes',()=>{
  const q=createQuality({phone:()=>true,apply:()=>{}});
  let time=0;
  function play(n,dt){for(let i=0;i<n;i++)q.sample(time+=dt*1000,dt);}
  play(750,1/60);
  assert.equal(q.level,'phone');
  play(160,.035);
  assert.equal(q.level,'balanced');
  assert.equal(q.settings.fps,0);
  play(1250,1/60);
  assert.equal(q.level,'phone');
  q.set('high');play(200,.05);assert.equal(q.level,'high');
  q.set('saver');play(1250,1/60);assert.equal(q.settings.fps,30);
});

test('venue walkers and the shop assistant use rigs with the required clips',async()=>{
  const {readFile}=await import('node:fs/promises');
  const sport=await readFile(new URL('../src/sports-world.js',import.meta.url),'utf8');
  const assistant=await readFile(new URL('../src/shop-assistant.js',import.meta.url),'utf8');
  const roles=sport.match(/const roles=\[([^\]]+)\]/)[1].split(',').map(s=>s.trim().slice(1,-1));
  roles.push(assistant.match(/actor\(scene,'([^']+)'/)[1]);
  for(const model of new Set(roles)){
    const data=await readFile(new URL('../src/assets/people/'+model+'.glb',import.meta.url));
    const gltf=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)));
    const clips=gltf.animations.map(a=>a.name);
    for(const clip of ['Walk','Idle'])assert.ok(clips.includes(clip),model+' needs '+clip);
  }
});
