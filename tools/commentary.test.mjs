import test from 'node:test';
import assert from 'node:assert/strict';
import {commentaryLanguage,commentaryOptions,commentaryMode,setCommentaryMode,commentaryKey,localCommentator} from '../src/commentary.js';
import {commentaryVolume,soundSliders} from '../src/sound-levels.js';
import {gameAnnouncer,gameCalls,ludoEvent,ludoCaption,ludoCaptions} from '../src/game-calls.js';
import {newTableGame,tableMove,tableSnapshot} from '../src/terrace-rules.js';
import {languages} from '../src/language-pack.js';
import {LINES} from '../src/voice-lines.js';

test('personal preference starts in Banter, survives reload, and Off preserves the volume',async t=>{
  const values=new Map([['tradecity.commentary','43']]);
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    setItem:(k,v)=>values.set(k,v),getItem:k=>values.get(k)??null}});
  t.after(()=>{if(old)Object.defineProperty(globalThis,'localStorage',old);else delete globalThis.localStorage;});
  assert.equal(commentaryMode(),'banter');
  for(const old of ['ng','gh']){
    values.set(commentaryKey,old);
    assert.equal((await import('../src/commentary.js?reload')).commentaryMode(),'banter');
    assert.equal(values.get(commentaryKey),'banter');
  }
  assert.match(soundSliders(),/value="banter" selected>Kobby/);
  setCommentaryMode('off');
  assert.equal(commentaryVolume(),0);
  setCommentaryMode('normal');
  assert.equal(commentaryVolume(),43);
  values.set(commentaryKey,'unknown');
  assert.equal(commentaryMode(),'banter');
});
test('one cast covers every game and spectator event in every UI language',()=>{
  const events=Object.keys(gameCalls).filter(k=>!(/^(banter|[a-z]{2})-/.test(k)));
  assert.equal(events.length,46);
  assert.ok(events.includes('chess-mate'));
  const cast=new Map();
  for(const lang of Object.keys(languages)){
    for(const [mode,speaker] of [['normal','maya'],['banter','kobby']]){
      for(const event of events){
        const key=gameAnnouncer()(event,()=>true,0,()=>0,true,mode,true,lang);
        assert.equal(LINES[key]?.language,lang,key);
        assert.equal(LINES[key]?.speaker,speaker,key);
        assert.ok(LINES[key].voice);
        if(!cast.has(speaker))cast.set(speaker,LINES[key].voice);
        assert.equal(LINES[key].voice,cast.get(speaker));
        assert.ok(LINES[key.replace(/-1$/,'-2')]?.text,key);
      }
    }
  }
  assert.notEqual(cast.get('maya'),cast.get('kobby'));
  assert.ok(LINES['call-escort-3'].voice);
  assert.deepEqual(Object.keys(ludoCaptions).sort(),events.filter(x=>x.startsWith('ludo-')).sort());
});
test('merged banter rotates both traditions and keeps tone, timing and language separate',()=>{
  const pick=gameAnnouncer(),zero=()=>0,none=()=>false,all=()=>true;
  const first=pick('ludo-capture',none,0,zero,true,'banter');
  assert.equal(LINES[first.slice(6)].text,'Oya, comot from there!');
  assert.equal(pick('ludo-capture',all,530,zero,true,'banter'),undefined);
  const next=pick('ludo-capture',all,11000,zero,true,'banter');
  assert.equal(LINES[next].text,'Chale, go house!');
  assert.equal(pick('ludo-capture',all,23000,zero,true,'normal'),'call-ludo-capture-1');
  assert.equal(pick('ludo-capture',all,35000,zero,true,'off',true),undefined);
  assert.equal(pick('ludo-capture',k=>k==='call-banter-ludo-capture-1',35000,zero,false,'banter',true,'es'),'text-call-es-banter-ludo-capture-1');
  assert.equal(pick('bowling-strike',none,50000,zero,true,'banter',false,'pt'),'local-call-pt-banter-bowling-strike-1');
  assert.equal(pick('ludo-six',key=>key==='call-hi-ludo-six-2',61000,zero,true,'normal',true,'hi'),'call-hi-ludo-six-2');
});
test('localized captions, picker and sound settings use the same selected language',t=>{
  const old=globalThis.document;
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document;});
  globalThis.document={documentElement:{lang:'fr-CA'}};
  assert.equal(commentaryLanguage(),'fr');
  assert.equal(ludoCaption('ludo-win'),'Victoire !');
  assert.match(soundSliders(),/Kobby · Taquin/);
  assert.equal(commentaryOptions()[1][1],'Maya · Calme');
  document.documentElement.lang='zh-Hans';
  assert.equal(ludoCaption('ludo-sidekick'),'侧面吃子！');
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

test('device speech stays local and never substitutes a different language',()=>{
  const voices=['en-US','en_GH','en-NG','pt-BR','zh-HK','zh-CN'].map(lang=>({lang,localService:true}));
  assert.equal(localCommentator(voices,'banter'),voices[1]);
  assert.equal(localCommentator(voices,'normal'),voices[0]);
  assert.equal(localCommentator(voices,'normal','pt'),voices[3]);
  assert.equal(localCommentator(voices,'banter','zh'),voices[5]);
  assert.equal(localCommentator(voices,'banter','fr'),undefined);
  assert.equal(localCommentator(voices,'off'),undefined);
  assert.equal(localCommentator([{lang:'en-NG',localService:false}],'banter'),undefined);
});

test('a full run of Kobby captures uses every line before repeating one',()=>{
  const pick=gameAnnouncer();
  const count=gameCalls['banter-ludo-capture'].length-2;
  const keys=Array.from({length:count+1},(_,i)=>pick('ludo-capture',()=>true,i*11000,()=>0,true,'banter'));
  assert.equal(new Set(keys.slice(0,count)).size,count);
  assert.notEqual(keys[count],keys[count-1]);
});
