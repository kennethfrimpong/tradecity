import {test} from 'node:test';
import assert from 'node:assert/strict';
import {venueVerdicts} from './venue-verdict.mjs';
import {createTerraceGames} from './terrace-games.mjs';
import {parkGameTables} from '../src/accra-park-layout.js';
import {escortPath,exitPose,venueRoute} from '../src/escort-path.js';
import {casting,guards,venues} from '../src/venue-cast.js';
import {LINES} from '../src/voice-lines.js';
import {storyPlan,ludoFinish,ludoStandings} from '../src/ludo-story.js';

const send=(s,data)=>s.push(structuredClone(data));
function setup(){
  const room={players:new Map()};
  const {x,z}=parkGameTables.find(s=>s.tableId==='chess-a');
  return [1,2,3,4].map(id=>{
    const p={id,name:'Guest '+id,room,at:[x,0,z,0],socket:[],look:id,account:'private-'+id};
    room.players.set(id,p);return p;
  });
}
test('chess result reaches a room spectator before table teardown. Only the losing player can initiate a single escort',()=>{
  const [a,b,viewer,isolated]=setup();
  const verdict=venueVerdicts(send,v=>v!==isolated,()=>0);
  const table=createTerraceGames(send,{verdict});
  for(const p of [a,b])table.receive(p,{t:'table-join',game:'chess'});
  table.receive(a,{t:'table-start'});
  table.leave(a,true);
  const result=viewer.socket.find(m=>m.t==='chair-verdict');
  assert.deepEqual(result.rows,[{id:a.id,name:a.name,look:1,guard:0,level:1,slot:0,multiple:false}]);
  assert.equal(isolated.socket.some(m=>m.t==='chair-verdict'),false);
  const begin={game:'chess',id:b.id,level:5,walk:1.4,yaw:0};
  verdict.begin(viewer,begin);verdict.begin(b,begin);verdict.begin(a,{...begin,game:'dame'});
  assert.ok(!viewer.socket.some(m=>m.t==='chair-escort'));
  verdict.begin(a,begin);verdict.begin(a,begin);
  const replays=viewer.socket.filter(m=>m.t==='chair-escort');
  assert.equal(replays.length,1);assert.equal(replays[0].id,a.id);
  assert.equal(replays[0].level,1);
  assert.ok(!isolated.socket.some(m=>m.t==='chair-escort'));
});
test('cross-game exits are bounded, expire, ignore bots, and never trigger on draws or a win',()=>{
  const [a,b,viewer]=setup();let now=0;
  const verdict=venueVerdicts(send,()=>true,()=>.5,()=>now);
  for(const [i,game] of ['ludo','boat','darts','kart','hide_and_seek','bowling'].entries()){
    verdict(game,[a,b,null,{bot:true,room:a.room}],()=> 'loss');
    assert.deepEqual(viewer.socket.at(-1).rows.map(r=>r.level),Array(2).fill(Math.min(i+1,5)));
  }
  now+=91000;verdict.begin(a,{game:'bowling',yaw:1,walk:1});
  assert.equal(viewer.socket.length,6);
  verdict('chess',[a,b],(_,i)=>i?'win':'draw');
  assert.equal(viewer.socket.length,6);assert.equal(a.exitPass,null);
  verdict('ludo',[b],()=> 'loss');assert.equal(b.exitLevel,1);
});
test('guards, localized quips and crowd slots resolve for each venue',()=>{
  for(const game in venues)for(let g=0;g<guards.length;g++)for(const language of ['en','fr','es','de','pt','hi','zh']){
    const plan=casting(game,g,1,language);
    assert.notEqual(plan.lead,plan.partner);
    assert.ok(LINES[plan.line]?.voice,plan.line);
    assert.equal(LINES[plan.line].language??'en',language);
  }
  assert.equal(storyPlan('loss',1,3).guard,3);
  assert.equal(storyPlan('draw',0),null);
});
test('each tier travels farther, finishes grounded, and avoids gaps and obstacles',()=>{
  const player={x:0,y:0,z:0,facing:0};
  const physics={followerSpawn:p=>p,clearFollowerPath:()=>true};
  let previous=0;
  for(let i=1;i<=5;i++){
    const path=escortPath(physics,player,i);
    const end=exitPose(path,6);
    assert.ok(end.grounded&&end.done&&end.z>previous);previous=end.z;
    assert.ok(exitPose(path,2.8).y>.42);
  }
  assert.ok(escortPath({...physics,followerSpawn:p=>p.z>1?null:p},player,3).end.z<=1);
  assert.equal(escortPath({...physics,clearFollowerPath:()=>false},player,5),undefined);
});

test('a blocked rear aisle sends the player around the chair before a throw beyond the terrace',()=>{
  const player={x:4.5,y:0,z:4,facing:0};
  const physics={followerSpawn:p=>p.z<3.8?null:p,clearFollowerPath:()=>true};
  const bounds={left:0,right:8,front:0,back:10};
  const table={id:'chess',x:5,z:5};
  const path=venueRoute(physics,player,1,table,bounds);
  assert.ok(path.via.x<table.x&&path.start.z>table.z);
  assert.ok(path.end.x>bounds.right);
  assert.equal(venueRoute({...physics,followerSpawn:()=>null},player,1,table,bounds),undefined);
});

import {beats,pickupRoute,pickupPose,pullAt} from '../src/escort-motion.js';
import {gameEffects} from '../src/recreation-sound.js';

test('one Ludo result assigns three different pairs and publishes one seated pickup per loser',()=>{
  const [winner,...others]=setup();
  const verdict=venueVerdicts(send,()=>true,()=>.875);
  verdict('ludo',[winner,...others],(_,index)=>index?'loss':'win');
  const cast=new Set();
  for(const [slot,p] of others.entries()){
    p.at[5]=2;
    const request={game:'ludo',walk:1.6,yaw:Math.PI/2,arrival:3.5,length:4.2};
    verdict.begin(p,{...request,start:[p.at[0]+12,0,p.at[2]]});
    assert.ok(p.exitPass);
    verdict.begin(p,request);
    assert.equal(p.exitPass,null);
    verdict.begin(p,request);
    const msg=winner.socket.at(-1);
    assert.equal(msg.slot,slot);
    assert.ok(msg.multiple&&msg.seated);
    assert.equal(msg.id,p.id);
    assert.equal(msg.arrival,3.5);
    const pair=casting(msg.game,msg.guard,msg.level,'en',msg.multiple);
    cast.add(pair.lead);cast.add(pair.partner);
  }
  assert.equal(cast.size,6);
  for(const p of [winner,...others])
    assert.equal(p.socket.filter(m=>m.t==='chair-escort').length,p===winner?3:2);
});

test('guards take hold before unseating, release at launch and let the player slide to rest',()=>{
  const origin={x:0,y:.04,z:0,facing:0,seated:true};
  const path={start:{x:2,y:0,z:1},end:{x:8,y:0,z:1},yaw:Math.PI/2,dx:1,dz:0,walk:2,length:6,level:1};
  const route=pickupRoute(origin,{x:0,y:0,z:1},path);
  const at=t=>beats(t,route.arrival,1,0);
  assert.equal(at(.3).grip,0);
  assert.equal(at(1.3).grip,1);
  assert.equal(pickupPose(route,path,pullAt-.01).pose,1);
  assert.equal(pickupPose(route,path,pullAt).pose,0);
  assert.equal(pickupPose(route,path,route.arrival).x,path.start.x);
  assert.ok(at(route.arrival+2.13).brace>.99);
  assert.equal(at(route.arrival+2.63).grip,0);
  assert.ok(at(route.arrival+3.31).hit>.99);
  const landing=exitPose(path,3.236),rest=exitPose(path,5);
  assert.ok(landing.grounded&&landing.x<rest.x);
  assert.equal(rest.x,path.end.x);
  assert.ok(rest.done);
});

test('each stage of a live escort has at least three sound takes in the recording queue',()=>{
  for(const stage of ['boots','grip','tug','chair','scuff','heave','throw','land','crowd']){
    const [prompt,duration,options]=gameEffects['escort-'+stage];
    assert.ok(prompt&&duration>0&&options.variants>=3);
  }
});

test('the heave builds speed before release and the guards finish their reach before recovery',()=>{
  const floor={followerSpawn:p=>p,clearFollowerPath:()=>true};
  for(let level=1;level<=5;level++){
    const path=escortPath(floor,{x:0,y:0,z:0,facing:0},level);
    const stamp=t=>beats(t+3,3,level,3);
    const release=2.4,impact=release+.72+.115*level;
    const a=exitPose(path,release-.01),b=exitPose(path,release);
    assert.ok(a.jumpVelocity>0&&a.z<b.z&&a.y<b.y);
    assert.equal(stamp(release+.2).grip,0);
    assert.ok(stamp(release+.2).follow>.98);
    assert.equal(stamp(impact).follow,0);
    assert.ok(stamp(impact-.06).drop>.6);
    assert.ok(stamp(impact+.7).fold>.95);
    assert.equal(stamp(impact+1.5).drop,0);
    assert.equal(stamp(impact+1.5).fold,0);
  }
});

test('celebration uses the winner’s actual last counter and never invents a finish on time',()=>{
  const round={region:'NG',tokens:[[-1,0,23,8],[56,56,56,56]],last:{seat:1,index:1}};
  assert.deepEqual(ludoFinish(round,1),{seat:1,pair:true,home:[1,3,4,2]});
  round.region='GH';round.last=null;round.tokens[1]=[56,1,56,30];
  assert.deepEqual(ludoFinish(round,1),{seat:1,pair:false,home:[1,3]});
  assert.deepEqual(ludoFinish(round,0).home,[]);
});

test('final board ranks home counts before spaces, keeping tied games level',()=>{
  const round={tokens:[[12,24,-1,-1],[14,25,-1,-1],[24,-1,-1,-1],[42,33,4,-1]],winner:3,timedOut:true};
  const report=ludoStandings(round);
  assert.deepEqual(report.rows.map(row=>row.seat),[3,1,0,2]);
  assert.equal(report.margin,'41 spaces');
  round.tokens[0]=[56,-1,-1,-1];round.winner=0;
  assert.equal(ludoStandings(round).margin,'1 piece');
  round.tokens[2]=[56,-1,-1,-1];round.winner=-1;
  assert.equal(ludoStandings(round).margin,undefined);
});
