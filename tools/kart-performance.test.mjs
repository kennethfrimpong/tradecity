import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { raceResolution } from '../src/quality.js';
import { raceMotion,advanceRace,drive,trackAt,lapLength } from '../src/palm-circuit.js';
import { trackEdge } from '../src/venue-surfaces.js';
import { trackY } from '../src/sports-layout.js';
import { startEvent } from '../src/park-event-rules.js';

test('racing reduces resolution only after sustained slow frames, with a floor',()=>{
  const quality=raceResolution(),settings={ratio:1.25};
  const scale=()=>quality.ratio(390,844,settings);
  assert.equal(scale(),1.25);
  assert.ok(quality.ratio(1920,1080,settings)<1);
  quality.sample(.12);
  for(let i=0;i<125;i++)quality.sample(1/60);
  assert.equal(scale(),1.25);
  for(let i=0;i<80;i++)quality.sample(1/30);
  assert.ok(scale()<1.25);
  for(let i=0;i<400;i++)quality.sample(.06);
  assert.equal(scale(),1.25*.7);
  assert.equal(raceResolution().ratio(390,844,settings),1.25);
});

test('short steering prediction tracks physics, stops at 140ms and leaves official snapshots alone',()=>{
  const s=startEvent('kart','multiplayer',0,undefined,2);
  const straight={steer:0,gas:true,brake:false};
  drive(s,0,straight,7000);
  advanceRace(s,7700);
  const command={...straight,steer:.85},before=structuredClone(s);
  const predicted=raceMotion(s,0,command,.1);
  assert.ok(predicted[0].yaw!==s.cars[0].yaw);
  assert.deepEqual(raceMotion(s,0,command,10),raceMotion(s,0,command,.14));
  assert.deepEqual(s,before);
  drive(s,0,command,s.green+s.elapsed);
  advanceRace(s,s.green+s.elapsed+100);
  assert.deepEqual(predicted,s.cars);
});

test('trackside instances are culled from racer view and restored for aerial cameras',()=>{
  const group=new T.Group(),pack=trackEdge(group,trackAt,lapLength,trackY);
  const [tyres,grass]=group.children;
  const totals=group.children.map(o=>o.count);
  const original=tyres.instanceColor.array.slice();
  const camera=new T.PerspectiveCamera(70,.55,.05,150);
  camera.position.set(-61,2,248);
  camera.lookAt(-20,1,248);camera.updateMatrixWorld();
  pack(camera,true);
  assert.ok(tyres.count<totals[0]/3&&grass.count<totals[1]/3);
  const aerial=new T.OrthographicCamera(-220,220,220,-220,1,600);
  aerial.position.set(-60,250,310);
  aerial.lookAt(-60,0,310);aerial.updateMatrixWorld();
  pack(aerial,false);
  assert.deepEqual(group.children.map(o=>o.count),totals);
  assert.deepEqual(tyres.instanceColor.array,original);
});
