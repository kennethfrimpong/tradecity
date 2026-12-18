import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {testApp} from './helpers.ts';

test('rankings keep long matches, dedupe retries, split countries, and protect private selections',async t=>{
  const db=await testApp();
  t.after(()=>db.close());
  const secret='rankings-test-'.repeat(4);
  const old=process.env.BOUTIQUE_ROOM_KEY;
  process.env.BOUTIQUE_ROOM_KEY=secret;
  t.after(()=>{if(old===undefined)delete process.env.BOUTIQUE_ROOM_KEY;else process.env.BOUTIQUE_ROOM_KEY=old;});
  const a=await db.signIn('red@example.test'),b=await db.signIn('gold@example.test');
  const ids=[a.user.id,b.user.id],headers={'x-tradecity-room-key':secret};
  for(const [i,p] of [a,b].entries()){
    const r=await p.put('/api/player/claim',{look:i,handle:i?'goldperson':'redperson',flag:{code:i?'NG':'GH',visible:true}});
    assert.equal(r.status,200,JSON.stringify(r.body));
  }
  const post=(body:unknown)=>db.person().post('/api/internal/rankings',body,headers);
  const body={game:'ludo',mode:'multiplayer',room:ids,viewers:[...ids,null],match:{id:randomUUID(),
    scores:ids.map((account,i)=>({account,look:1,ms:5400000,points:i?3:0}))}};
  assert.equal((await a.post('/api/internal/rankings',body)).status,403);
  const r=await post(body);
  assert.equal(r.status,200,JSON.stringify(db.logs));
  assert.equal(r.body.placements[0].rank,2);
  assert.equal(r.body.placements[0].countryRank,1);
  assert.equal(r.body.placements[2],null);
  assert.equal(r.body.city[0].country,'NG');
  assert.equal(r.body.city[0].account,undefined);
  assert.equal((await post(body)).body.city[0].points,3);
  const path='/api/rankings?game=ludo&mode=multiplayer';
  assert.equal((await a.get(path+'&scope=friends')).body.rows.length,1);
  await db.sql`insert into friendships(first_id,second_id,requested_by,created_at,accepted_at) values(${ids[0]},${ids[1]},${ids[0]},now(),now())`;
  assert.equal((await a.get(path+'&scope=friends')).body.rows.length,2);
  const edit=(code:string,visible=true)=>a.put('/api/player/profile',{name:'redperson',plate:'regular',flag:{code,visible}});
  assert.equal((await edit('NG')).status,409);
  assert.equal((await edit('GH',false)).status,200);
  assert.equal((await a.get(path+'&scope=country&country=GH')).body.rows.length,0);
  assert.equal((await a.get(path)).body.me.country,null);
  db.advance(92*86400000);
  assert.equal((await a.get(path)).body.rows.length,0);
  assert.equal((await a.get(path+'&period=all')).body.rows.length,2);
  const again=await db.signIn("red@example.test");assert.equal((await again.put("/api/player/profile",{name:"redperson",plate:"regular",flag:{code:"NG",visible:true}})).status,200);
});

test('positions persist beyond 80 and individual country and wall queries are bounded',async t=>{
  const db=await testApp();t.after(()=>db.close());
  const before=process.env.BOUTIQUE_ROOM_KEY;
  const secret='b'.repeat(32);
  process.env.BOUTIQUE_ROOM_KEY=secret;
  t.after(()=>{if(before===undefined)delete process.env.BOUTIQUE_ROOM_KEY;else process.env.BOUTIQUE_ROOM_KEY=before;});
  await db.sql`insert into users(email) select 'player'||n||'@example.test' from generate_series(1,110) as n`;
  await db.sql`insert into player_profiles(user_id,display_name,team_country,flag_public)
    select id,'Player '||id,case when id<=100 then 'GH' else 'KE' end,true from users`;
  const post=(body:unknown)=>db.person().post('/api/internal/rankings',body,{'x-tradecity-room-key':secret});
  const viewers=Array.from({length:110},(_,i)=>i+1);
  const scores=viewers.map(account=>({account,ms:4000000+account,points:3,look:1}));
  const body={game:'ludo',mode:'multiplayer',viewers,room:[],match:{id:randomUUID(),scores}};
  const first=await post(body);
  assert.equal(first.status,200,JSON.stringify(db.logs));
  assert.equal(first.body.placements[109].rank,110);
  assert.equal(first.body.placements[109].countryRank,10);
  assert.equal(first.body.city.length,10);
  assert.equal(first.body.national.GH.length,10);
  assert.equal(first.body.national.KE[0].names[0],'Player 101');
  const third=await post({...body,game:'boat',viewers:[1,2],room:[1,2],match:{id:randomUUID(),scores:scores.slice(0,2)}});
  assert.equal(third.body.placements[1].roomRank,2);
  const shorter=await post({...body,game:'boat',viewers:[1,2],match:{id:randomUUID(),scores:[scores[0],{...scores[1],ms:62000}]}});
  assert.equal(shorter.body.placements[1].rank,1);
  assert.equal(shorter.body.city[0].points,3);
  const second=await post({...body,match:{id:randomUUID(),scores:[scores[109],{...scores[0],points:0}]}});
  assert.equal(second.body.placements[109].before,110);
  assert.equal(second.body.placements[109].rank,1);
  assert.equal(second.body.placements[109].priorCountryRank,10);
  const wall=await post({wall:true});
  assert.equal(wall.status,200,JSON.stringify(db.logs));
  assert.equal(wall.body['ludo/multiplayer'][0].country,'KE');
  assert.equal(wall.body['ludo/multiplayer'][0].points,6);
  assert.equal(wall.body['ludo/multiplayer'][0].account,undefined);
});

test('a delayed result belongs to the original UTC week and month, exactly once',async t=>{
  const db=await testApp();t.after(()=>db.close());
  const before=process.env.BOUTIQUE_ROOM_KEY,secret='test'.repeat(10);
  process.env.BOUTIQUE_ROOM_KEY=secret;
  t.after(()=>{if(before===undefined)delete process.env.BOUTIQUE_ROOM_KEY;else process.env.BOUTIQUE_ROOM_KEY=before;});
  const user=await db.signIn('score@example.test');
  await user.put('/api/player/claim',{look:1,handle:'midnightplayer'});
  const account=user.user.id;
  const finishedAt=Date.parse('2026-05-31T23:59:30Z');
  db.advance(finishedAt+120000-Date.now());
  const match={id:randomUUID(),finishedAt,scores:[{account,points:3,ms:9800,look:1}]};
  const post=()=>db.person().post('/api/internal/rankings',{game:'chess',mode:'npc',viewers:[account],room:[],match},{'x-tradecity-room-key':secret});
  assert.equal((await post()).status,200);
  assert.equal((await post()).status,200);
  const rows=await db.sql`select division,points,attempts from game_standings order by division`;
  assert.deepEqual(rows.map(r=>r.division),['chess/npc/standard/2026-05','chess/npc/standard/2026-05-25','chess/npc/standard/all']);
  assert.ok(rows.every(r=>Number(r.points)===3&&r.attempts===1));
  match.finishedAt-=86400000;
  assert.equal((await post()).status,409);
  match.finishedAt=finishedAt+3600000;
  assert.equal((await post()).status,409);
});
