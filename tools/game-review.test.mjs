import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera,Vector3,Scene } from 'three';
import { scoutFrame,golfDrag } from '../src/golf-scout.js';
import { startEvent,playEvent,takeStick,eventSnapshot } from '../src/park-event-rules.js';
import { marketBot } from '../src/kite-calabash-rules.js';
import { newTableGame,tableMove,ludoDuration,tableSnapshot } from '../src/terrace-rules.js';
import { createTabletops } from '../src/live-tabletops.js';

test('golf scout keeps both endpoints clear in portrait and reverses with direction',()=>{
  for(const [w,h] of [[390,844],[1366,768],[844,390]])for(const d of [1.5,7,112,-131]){
    const ball=new Vector3(),pin=new Vector3(d,.04,d/7);
    const frame=scoutFrame(ball,pin,w,h);
    const camera=new PerspectiveCamera(55,w/h,.1,520);
    camera.position.set(...frame.eye);camera.lookAt(...frame.look);camera.updateMatrixWorld();
    if(Math.abs(d)<10)assert.ok(camera.position.y<25);
    const a=ball.project(camera),b=pin.project(camera);
    assert.ok(b.y>a.y);
    for(const v of [a,b]){
      assert.ok(Math.abs(v.x)<.75&&Math.abs(v.y)<.8&&v.z<1);
      if(w===390)assert.ok(v.y>-.4&&v.y<.62);
    }
  }
  assert.equal(golfDrag(25,2,true).power,0);
  assert.equal(golfDrag(2,25,false).angle,0);
  assert.ok(golfDrag(25,0,true).angle<golfDrag(25,0,false).angle);
});

test('double sale validates both cards before removal and applies the effect only once',()=>{
  const s=startEvent('kite-calabash','npc',0);
  Object.assign(s,{hands:[[7,15,2],[12]],suit:0,discard:[3],bag:[4,5]});
  const before=structuredClone(s);
  for(const pair of [7,2,23,1.2]){
    assert.equal(playEvent(s,0,{kind:'card',card:7,pair}),false);
    assert.deepEqual(s,before);
  }
  assert.ok(playEvent(s,0,{kind:'card',card:7,pair:15}));
  assert.deepEqual(s.hands,[[2],[12,5]]);
  assert.equal(s.suit,1);
  assert.equal(eventSnapshot(s,null,0).hand,undefined);
  assert.equal(eventSnapshot(s,0,0).top,15);
});

test('heads-up reverse grants another play and an empty deck cannot force an illegal pass',()=>{
  const s=startEvent('kite-calabash','npc',0);
  Object.assign(s,{hands:[[5,2],[12]],suit:0,discard:[3],bag:[],market:[null,null,null]});
  assert.equal(playEvent(s,0,{kind:'market-draw',slot:-1}),false);
  assert.ok(playEvent(s,0,{kind:'card',card:5}));
  assert.equal(s.turn,0);
  assert.ok(playEvent(s,0,{kind:'card',card:2}));
  assert.equal(s.winner,0);
});

test('card bots finish seeded 2–4 seat rounds and conserve every card',()=>{
  let seed=313;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(const seats of [2,3,4])for(let i=0;i<25;i++){
    const s=startEvent('kite-calabash','multiplayer',0,random,seats);
    while(s.winner===null&&s.revision<500){
      assert.ok(playEvent(s,s.turn,marketBot(s,s.turn,'advanced'),random));
      const all=[...s.bag,...s.hands.flat(),...s.discard,...s.market.filter(n=>n!=null)];
      assert.equal(all.length,36);assert.equal(new Set(all).size,36);
    }
    assert.notEqual(s.winner,null);
  }
});

test('Ludo allows time for each hop and capture, and three sixes end the turn',()=>{
  const s=newTableGame('ludo',4);
  for(let i=0;i<3;i++){
    assert.ok(tableMove(s,0,{kind:'roll'},()=>({face:6,launch:{duration:1440}})));
    assert.equal(ludoDuration(s.last),1670);
    if(i<2)assert.ok(tableMove(s,0,{kind:'token',index:0}));
  }
  assert.equal(s.turn,1);assert.equal(s.die,null);
  assert.equal(s.tokens[0][0],6);
  assert.equal(ludoDuration({from:0,to:6,index:1,captured:1}),245*6+560+155);
});

test('invalid puzzle paths and fractional stick indices leave the game unchanged',()=>{
  const s=startEvent('dame','solo',0);
  assert.equal(playEvent(s,0,{kind:'dame',from:0,path:[99]}),false);
  assert.equal(s.revision,0);assert.equal(s.round,0);
  const hunt=startEvent('pilolo','solo',0);
  assert.equal(takeStick(hunt,.5,hunt.started+1000),false);
  assert.equal(hunt.found,0);
});

test('3D table follows the public chess position, skips old moves and clears on exit',t=>{
  globalThis.matchMedia=()=>({matches:false});t.after(()=>{delete globalThis.matchMedia;});
  const scene=new Scene(),player={x:64.6,z:115.4};
  const world=createTabletops(scene,player),s=newTableGame('chess',2);
  const update=()=>{world.receive({table:'chess-a',state:tableSnapshot(s)});world.tick();};
  assert.ok(tableMove(s,0,{kind:'chess',from:'e2',to:'e4'}));update();
  assert.equal(world.info()[0].moving,false);
  const batch=scene.getObjectByName('Tabletop p');
  assert.ok(batch.count>=16);
  assert.ok(tableMove(s,1,{kind:'chess',from:'e7',to:'e5'}));update();
  assert.equal(world.info()[0].moving,true);
  assert.ok(batch.instanceMatrix.array.every(Number.isFinite));
  world.receive({table:'chess-a',state:null});world.tick();
  assert.deepEqual(world.info(),[]);
});

test('all other tabletop animations produce finite transforms and never need hidden hands',async t=>{
  const { parkGameTables }=await import('../src/accra-park-layout.js');
  const { warmLudoDice,diceToss }=await import('../src/ludo-dice-physics.js');
  await warmLudoDice();
  globalThis.matchMedia=()=>({matches:false});t.after(()=>{delete globalThis.matchMedia;});
  const scene=new Scene(),player={x:0,z:0},world=createTabletops(scene,player);
  for(const game of ['oware','ludo','dots','dame','dominoes','kite-calabash']){
    const {tableId:table,x,z}=parkGameTables.find(t=>t.id===game);
    Object.assign(player,{x,z});
    const terrace=game==='oware'||game==='ludo';
    const s=terrace?newTableGame(game,4):startEvent(game,'npc',0);
    const update=()=>{
      const state=terrace?tableSnapshot(s):eventSnapshot(s,null,0);
      world.receive({table,state:structuredClone(state)});world.tick();
      for(const mesh of scene.children)assert.ok(mesh.instanceMatrix.array.every(Number.isFinite),game);
    };
    update();
    if(game==='oware')assert.ok(tableMove(s,0,{kind:'pit',index:2}));
    else if(game==='ludo'){
      const launch={seed:321,flick:[70,10]},toss=diceToss(launch.seed,launch.flick);
      launch.duration=toss.duration;
      assert.ok(tableMove(s,0,{kind:'roll'},()=>({face:toss.face,launch})));
    }else{
      const move=game==='dots'?{kind:'edge',edge:3}:game==='kite-calabash'?{kind:'market-draw',slot:0}:
        {kind:game,...eventSnapshot(s,0,0).legal[0]};
      assert.ok(playEvent(s,0,move),game);
    }
    update();
    assert.ok(world.info().find(i=>i.table===table)?.moving,game);
  }
});
