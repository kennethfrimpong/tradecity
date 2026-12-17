import test from 'node:test';
import assert from 'node:assert/strict';
import {commentaryMode,setCommentaryMode,commentaryKey,localCommentator} from '../src/commentary.js';
import {commentaryVolume,soundSliders} from '../src/sound-levels.js';
import {gameAnnouncer,gameCalls,ludoEvent,ludoCaptions} from '../src/game-calls.js';
import {newTableGame,tableMove,tableSnapshot} from '../src/terrace-rules.js';
import {LINES} from '../src/voice-lines.js';

test('personal preference starts in Banter, survives reload, and Off preserves the volume',async t=>{
  const values=new Map([['tradecity.commentary','43']]);
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    setItem:(k,v)=>values.set(k,v),getItem:k=>values.get(k)??null}});
  t.after(()=>{if(old)Object.defineProperty(globalThis,'localStorage',old);else delete globalThis.localStorage;});
  assert.equal(commentaryMode(),'banter');
  setCommentaryMode('ng');
  assert.equal((await import('../src/commentary.js?reload')).commentaryMode(),'ng');
  assert.match(soundSliders(),/value="ng" selected/);
  setCommentaryMode('off');
  assert.equal(commentaryVolume(),0);
  setCommentaryMode('normal');
  assert.equal(commentaryVolume(),43);
  values.set(commentaryKey,'unknown');
  assert.equal(commentaryMode(),'banter');
});
test('all events have banter, all Ludo events have both regional voices, and the queue has escorts',()=>{
  for(const key of Object.keys(gameCalls).filter(k=>!(/^(banter|ng|gh)-/.test(k)))){
    assert.ok(gameCalls['banter-'+key],key);
  }
  for(const id of Object.keys(ludoCaptions)){
    for(const mode of ['banter','gh','ng']){
      const key=gameAnnouncer()(id,()=>true,0,()=>0,true,mode);
      assert.equal(key,'call-'+mode+'-'+id+'-1');
      assert.ok(LINES[key]?.voice);
    }
  }
  assert.ok(LINES['call-escort-3'].voice);
});
test('regional calls rotate, respect busy periods and never leak into Normal or Off',()=>{
  const pick=gameAnnouncer(),zero=()=>0,none=()=>false,all=()=>true;
  const first=pick('ludo-capture',none,0,zero,true,'ng');
  assert.equal(LINES[first.slice(6)].text,'Oya, comot from there!');
  assert.equal(pick('ludo-capture',all,530,zero,true,'gh'),undefined);
  assert.notEqual(pick('ludo-capture',none,11000,zero,true,'ng'),first);
  assert.equal(pick('ludo-capture',all,23000,zero,true,'normal'),'call-ludo-capture-1');
  assert.equal(pick('ludo-capture',all,35000,zero,true,'off',true),undefined);
  assert.equal(pick('ludo-capture',none,35000,zero,false,'gh',true),'text-call-gh-ludo-capture-1');
  assert.equal(pick('bowling-strike',all,50000,zero,true,'ng'),'call-banter-bowling-strike-1');
  assert.equal(pick('ludo-six',key=>key==='call-ng-ludo-six-2',61000,zero,true,'ng'),'call-ng-ludo-six-2');
});
test('only a real third six triggers the lost turn call and the fourth home triggers victory',()=>{
  const state=newTableGame('ludo',4);
  state.sixes=2;
  assert.ok(tableMove(state,0,{kind:'roll'},()=>6));
  assert.equal(state.turn,1);
  assert.equal(ludoEvent(tableSnapshot(state)),'ludo-bust');
  state.tokens[1]=[55,56,56,56];
  assert.ok(tableMove(state,1,{kind:'roll'},()=>6));
  assert.equal(ludoEvent(tableSnapshot(state)),undefined);
  assert.ok(tableMove(state,1,{kind:'roll'},()=>1));
  assert.ok(tableMove(state,1,{kind:'token',index:0}));
  assert.equal(ludoEvent(tableSnapshot(state)),'ludo-win');
});

test('an installed regional English voice wins, network voices are excluded',()=>{
  const voices=['en-US','en_GH','en-NG'].map(lang=>({lang,localService:true}));
  assert.equal(localCommentator(voices,'gh'),voices[1]);
  assert.equal(localCommentator(voices,'ng'),voices[2]);
  assert.equal(localCommentator(voices,'normal'),voices[0]);
  assert.equal(localCommentator([{lang:'en-NG',localService:false}],'ng'),undefined);
});
