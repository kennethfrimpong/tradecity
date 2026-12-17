import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {parkGameTables,parkGamePlace,parkBenchSeat,parkBenches} from '../src/accra-park-layout.js';
import {seatFacing,chairHipShift} from '../src/seat-fit.js';
import {gameCalls,callKey,gameAnnouncer} from '../src/game-calls.js';
import {boardLines,boardCast} from '../src/board-game-cast.js';
import {boardReaction} from '../src/recreation-sound.js';
import {audioRotation} from '../src/audio-rotation.js';
import {talkHash} from '../src/talk-id.js';

test('table seats point to the centre, benches away from their backs',()=>{
  for(const t of parkGameTables)for(let i=0;i<t.seats;i++){
    const s=parkGamePlace(t.tableId,i);
    const x=t.x-s.x,z=t.z-s.z;
    assert.ok(Math.abs(x*Math.sin(s.facing)-z*Math.cos(s.facing)-Math.hypot(x,z))<1e-6);
  }
  for(const bench of parkBenches){
    const {facing}=parkBenchSeat(bench,-1);
    assert.ok(Math.cos(facing+bench[2])<-.999);
  }
  for(let j=0;j<4;j++){
    const a=j*Math.PI/2;
    const heading=seatFacing(Math.sin(a),Math.cos(a),0,0);
    assert.ok(Math.cos(heading+a)>.999);
  }
  for(const [model,y] of Object.entries({browser:.661,visitor:.661,neighbor:.663,reader:.567,customer:.597,ama:.557})){
    for(const h of [.91,1,1.1]){
      const pelvis=y+chairHipShift(model,h);
      assert.ok(pelvis>=.56&&pelvis<=.626,model);
    }
  }
});

test('all localized events rotate distinct reads including across the cycle boundary',()=>{
  for(const [name,[speaker,,...lines]] of Object.entries(gameCalls)){
    const [,language,mode,event]=name.match(/^(?:([a-z]{2})-)?(banter-)?(.+)$/);
    assert.equal(mode?'kobby':'maya',speaker);
    assert.ok(lines.length>=(event.startsWith('ludo-')?4:3),name);
    assert.equal(new Set(lines.map(t=>t.toLowerCase().replace(/[^\p{L}\p{M}]/gu,''))).size,lines.length,name);
    const pick=gameAnnouncer();
    const keys=Array.from({length:lines.length+1},(_,i)=>pick(event,()=>true,i*11000,()=>.47,true,mode?'banter':'normal',true,language??'en'));
    assert.deepEqual(new Set(keys.slice(0,-1)),new Set(lines.map((_,i)=>callKey(name,i))),name);
    assert.notEqual(keys.at(-2),keys.at(-1));
  }
});

test('audio queue includes every host and table line, crowd takes and local ambience',()=>{
  const raw=execFileSync(process.execPath,[fileURLToPath(new URL('make-sounds.mjs',import.meta.url)),'--inventory'],{encoding:'utf8',maxBuffer:16*1024*1024});
  const rows=JSON.parse(raw);
  const inventory=new Map(rows.map(r=>[r.clip,r]));
  for(const [name,[speaker,,...lines]] of Object.entries(gameCalls)){
    lines.forEach((text,i)=>{
      const row=inventory.get(callKey(name,i));
      assert.equal(row.speaker,speaker);
      assert.equal(row.subtitle,text);
    });
  }
  for(const [game,groups] of Object.entries(boardLines))for(const lines of Object.values(groups)){
    assert.ok(new Set(lines).size>=3);
    for(const [,,speaker] of boardCast[game])for(const line of lines){
      assert.equal(inventory.get('talk-'+speaker+'-'+talkHash(line))?.subtitle,line);
    }
  }
  const manifest=JSON.parse(readFileSync(new URL('../src/sound-manifest.json',import.meta.url)));
  for(const [name,entry] of Object.entries(manifest.clips)){
    if(/^(call-|game-crowd-|scene-)/.test(name))assert.ok(inventory.has(name),name);
    for(const file of entry.files)assert.doesNotMatch(file,/^(9e1bb804edb3|0690b772a394|141e156faf11|bdd61b971203|48a31df0947d|42841ee1d342|0e199da57e18|5324def326e7|7c575d86d67a|561dca9f33e2|f9ed4da09439)\./);
  }
  for(const row of rows)assert.doesNotMatch(row.script,/\b(unluck\w*|luck\w*|spirit\w*|witchcraft|magic|ghost|god|church|bless\w*|pray\w*|faith|religion|holidays?|christmas|halloween|easter|ramadan|suerte|sorte|glück)\b|किस्मत|भाग्य|运气|幸运/iu);
  for(const name of ['watch','cheer','laugh','boo','gasp','clap']){
    const takes=rows.filter(r=>r.clip==='game-crowd-'+name);
    assert.ok(new Set(takes.map(r=>r.script)).size>=4);
  }
  assert.equal(rows.filter(r=>r.clip.startsWith('scene-')).length,18);
});

test('crowd effects rotate independently and react to the actual play',()=>{
  const pick=audioRotation(()=>.51);
  for(const count of [2,3,4,6]){
    const takes=Array.from({length:count*3},()=>pick('cheer',count));
    for(let i=0;i<takes.length;i+=count)assert.equal(new Set(takes.slice(i,i+count)).size,count);
    assert.ok(takes.every((value,i)=>!i||takes[i-1]!==value));
  }
  for(const [last,kind] of [[{home:true},'clap'],[{captured:true,side:0},'gasp'],[{thirdSix:true},'laugh'],[{captured:true},'boo']]){
    assert.deepEqual(boardReaction('ludo',{last}),[kind]);
  }
  assert.deepEqual(boardReaction('ludo',{winner:0,last:{home:true}}),['cheer','finish']);
});
