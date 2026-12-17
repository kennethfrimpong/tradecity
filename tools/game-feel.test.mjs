import {test} from 'node:test';
import assert from 'node:assert/strict';
import {contactDelay} from '../src/recreation-sound.js';
import {gameCalls,callKey,ludoEvent,gameAnnouncer} from '../src/game-calls.js';
import {gameImpacts} from './game-impacts.mjs';
import {LINES} from '../src/voice-lines.js';
import {ludoTravel,ludoDuration,owareMoveDuration} from '../src/terrace-rules.js';
import {impactNotes} from '../src/impact-score.js';
import {matchFeedback} from '../src/game-sound-cues.js';
import {pulse,registerPad} from '../src/game-touch.js';

test('Ludo reactions land on contact for a move, roll, lane capture, yard exit and home',()=>{
  const hits=[
    [{roll:6},0],
    [{index:0,from:-1,to:0},530],
    [{index:0,from:4,to:1,captured:1},735],
    [{index:2,from:1,side:3,to:42,captured:1},735],
    [{index:2,from:50,to:56,home:true},1470]
  ];
  for(const [last,travel] of hits){
    assert.equal(ludoTravel(last),travel);
    assert.equal(contactDelay('ludo',{last}),travel);
    if(last.home||last.captured)assert.ok(ludoDuration(last)-travel>=660);
  }
  const last={trail:[4,5],taken:[5,4]};
  assert.equal(contactDelay('oware',{last}),owareMoveDuration(last)-55);
  assert.equal(contactDelay('oware',null),0);
});
test('Ludo announces the actual choice, including the detour, and stays quiet on a forfeited six',()=>{
  const move=(last,positions=[-1,4,5,6])=>ludoEvent({sixes:2,tokens:[positions],last:{seat:0,...last}});
  assert.equal(move({roll:6,skipped:true}),undefined);
  assert.equal(move({roll:6}),'ludo-double');
  assert.equal(move({index:0,to:4},[4,4,5,6]),'ludo-block');
  assert.equal(move({index:0,home:true},[56,56,56,11]),'ludo-last');
  assert.equal(move({index:0,captured:1,from:11,to:6}),'ludo-reverse');
  assert.equal(move({index:0,captured:1,from:11,side:12,to:6}),'ludo-sidekick');
  assert.equal(move({index:1,captured:1,returns:[{from:46}]}),'ludo-close');
});
test('each call has a cast member, subtitle and alternate take in the production inventory',()=>{
  for(const [name,[speaker,,...lines]] of Object.entries(gameCalls)){
    assert.ok(new Set(lines).size>=2);
    lines.forEach((text,i)=>{
      const line=LINES[callKey(name,i)];
      assert.equal(line.speaker,speaker);
      assert.ok(line.voice);
      assert.equal(line.text,text);
    });
  }
  assert.ok(Object.values(gameImpacts).every(([prompt,len])=>prompt.length>20&&len>=.5));
});
test('commentary respects global spacing, anti-repeat, recorded availability and ignores a different speaker’s old take',()=>{
  const choose=gameAnnouncer(),yes=()=>true,r=()=>0;
  assert.equal(choose('ludo-six',()=>false,100),undefined);
  assert.equal(choose('ludo-six',yes,100,r),'call-ludo-six-1');
  assert.equal(choose('golf-close',yes,3800),undefined);
  assert.equal(choose('ludo-six',yes,5700),undefined);
  assert.equal(choose('ludo-six',yes,12100,r),'call-ludo-six-2');
  const old=id=>id==='game-commentator-setback';
  assert.equal(choose('ludo-capture',old,25100),undefined);
  assert.equal(choose('ludo-capture',old,45100),undefined);
  assert.equal(choose('ludo-capture',old,56100,()=>0,true),'local-call-ludo-capture-1');
});
test('pitch rises for all six steps, a run resolves once, and a redraw cannot double-play a chain',()=>{
  for(const cue of ['counter','seeds','streak']){
    const pitch=Array.from({length:6},(_,n)=>impactNotes(cue,n+1)[0][1]);
    assert.ok(pitch.every((value,i)=>!i||value>pitch[i-1]));
    assert.deepEqual(impactNotes(cue,6),impactNotes(cue,80));
  }
  assert.ok(impactNotes('seeds',4,true).length>impactNotes('seeds',4).length);
  const events=[],f=matchFeedback((...args)=>events.push(args));
  const state={game:'dame',revision:1,turn:1,winner:null};
  f.update(1,state,0);
  state.last={captures:3,seat:0};state.revision++;
  f.update(1,state,0);f.update(1,state,0);
  assert.deepEqual(events.map(([,o])=>o.finish),[false,false,true]);
});
test('vibration honours mute, page visibility, selected gamepad and silent unsupported fallback',t=>{
  const calls=[];
  const fake=(name,value)=>{
    const prior=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{configurable:true,value});
    t.after(()=>{if(prior)Object.defineProperty(globalThis,name,prior);else delete globalThis[name];});
  };
  const motor={effects:['dual-rumble'],playEffect:(...params)=>calls.push(params)};
  let strength='0';
  fake('document',{hidden:false});
  fake('localStorage',{getItem:()=>strength});
  fake('navigator',{getGamepads:()=>[null,{vibrationActuator:motor}],maxTouchPoints:0});
  assert.equal(pulse('home'),false);
  registerPad({index:1});
  assert.equal(pulse('capture'),false);
  strength='100';document.hidden=true;
  assert.equal(pulse('capture'),false);
  document.hidden=false;
  assert.equal(pulse('capture'),true);
  assert.equal(calls[0][0],'dual-rumble');
  assert.equal(pulse('capture'),false);
  registerPad(null);
});

test('a touch device gets a short pulse after activation and never receives controller rumble',async t=>{
  const {pulse}=await import('../src/game-touch.js?touch');
  const prior=Object.getOwnPropertyDescriptor(globalThis,'navigator');
  const calls=[];
  const mobile={maxTouchPoints:5,userActivation:{hasBeenActive:false},vibrate:ms=>{calls.push(ms);return true;}};
  Object.defineProperty(globalThis,'navigator',{value:mobile,configurable:true});
  t.after(()=>{if(prior)Object.defineProperty(globalThis,'navigator',prior);else delete globalThis.navigator;});
  assert.equal(pulse('home'),false);
  mobile.userActivation.hasBeenActive=true;
  assert.equal(pulse('step'),true);
  assert.equal(calls.length,1);
  assert.ok(calls[0]>0&&calls[0]<20);
});
test('two types of kick use distinct calls even without recordings, and never interrupt another voice',()=>{
  const choose=gameAnnouncer(),none=()=>false;
  assert.equal(choose('ludo-sidekick',none,0,()=>0,true),'local-call-ludo-sidekick-1');
  assert.equal(choose('ludo-reverse',none,300,Math.random,true),undefined);
  assert.equal(choose('ludo-reverse',none,2300,()=>0,true),'local-call-ludo-reverse-1');
  assert.equal(choose('ludo-sidekick',none,6000),undefined);
  assert.equal(choose('ludo-sidekick',id=>id==='call-ludo-sidekick-2',6200,Math.random,true),'call-ludo-sidekick-2');
});
