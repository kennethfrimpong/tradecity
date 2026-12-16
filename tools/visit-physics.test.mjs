import test from 'node:test';
import assert from 'node:assert/strict';
import { createVisitPhysics } from '../src/visit-physics.js';

const walk=(physics,person,x,z,steps)=>{
  let at;
  for(let step=0;step<steps;step++){
    at=person.move(x,z);
    physics.step();
  }
  return at;
};
const wall={min:{x:2,y:-.1,z:9},max:{x:2.05,y:2,z:14}};

test('sprinting cannot cross a thin wall and diagonal movement slides along it',async()=>{
  const physics=await createVisitPhysics([wall]);
  const person=physics.character(0,10);
  physics.step();
  const at=walk(physics,person,7,2,70);
  assert.ok(at.x>1.68&&at.x<=1.76&&at.z>12,JSON.stringify(at));
  assert.ok(at.grounded);
  assert.ok(walk(physics,person,-4,0,30).x<.1);
});

test('a walker respects remote players on their floor, then passes when they leave',async()=>{
  const physics=await createVisitPhysics([]);
  const person=physics.character(0,10);
  const peer=physics.remoteCharacter(2,0,10);
  physics.step();
  const at=walk(physics,person,4,0,36);
  assert.ok(Math.hypot(at.x-2,at.z)>.50&&at.x<1.51,JSON.stringify(at));
  peer.place(2,4,10,1.68);
  physics.step();
  assert.ok(walk(physics,person,4,0,32).x>3);
  peer.place(4,0,10,1.11);
  physics.step();
  peer.dispose();
  physics.step();
  assert.ok(walk(physics,person,4,0,35).x>5);
});

test('pedestrians have contact, and backing away from contact stays possible',async()=>{
  const physics=await createVisitPhysics([]);
  const person=physics.character(0,10);
  physics.character(1,10,0,.22,true);
  physics.step();
  const at=walk(physics,person,3,0,22);
  assert.ok(at.x<.55 && Math.hypot(at.x-1,at.z)>.46,JSON.stringify(at));
  assert.ok(walk(physics,person,-3,0,20).x<0);
});

test('jump against a solid wall preserves vertical motion and returns to ground',async()=>{
  const physics=await createVisitPhysics([wall]);
  const person=physics.character(1.7,10);
  physics.step();
  const start=walk(physics,person,0,0,30);
  assert.equal(person.jump(),true);
  const peak=walk(physics,person,5,0,18);
  assert.ok(peak.y>start.y+.35&&peak.x<1.76,JSON.stringify(peak));
  assert.ok(walk(physics,person,5,0,60).grounded);
});

test('mall seams have a subfloor and leaving the map restores the last safe ground',async()=>{
  const physics=await createVisitPhysics([]);
  const walker=physics.character(-67,63);
  physics.step();
  const at=walk(physics,walker,4,0,120);
  assert.ok(at.grounded&&at.y>-.2);
  walker.place(-62,0,72);physics.step();
  let caught;
  for(let i=0;i<180&&!caught;i++){
    const step=walker.move(-5,0);
    physics.step();
    if(step.recovered)caught=step;
  }
  assert.ok(caught&&caught.x>-69);
  assert.ok(walk(physics,walker,0,0,25).grounded);
});
