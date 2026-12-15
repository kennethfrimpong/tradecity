import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate as settle} from 'node:timers/promises';
import {cityVisit,shopAction} from '../src/city-visit.js';

test('shop activity respects privacy, deduplicates and flushes before the next tick on tab hide',async t=>{
  const page=new EventTarget();
  const sent=[];
  let tick;
  for(const [key,value] of Object.entries({
    document:page,window:page,localStorage:{getItem:key=>key==='tradecity.preferences.v1'?'yes':null,setItem(){}},
    navigator:{globalPrivacyControl:true},
    setInterval:fn=>{tick=fn;return 0;},
    fetch:async(path,{body})=>{sent.push([path,JSON.parse(body)]);return {ok:true};}
  })){
    const previous=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{value,configurable:true});
    t.after(()=>{if(previous)Object.defineProperty(globalThis,key,previous);else delete globalThis[key];});
  }
  cityVisit(()=>[]);
  shopAction('wura-bag');
  assert.equal(sent.length,0);
  navigator.globalPrivacyControl=false;
  cityVisit(()=>['shopping']);
  shopAction('nkuto-open');
  shopAction('nkuto-open');
  await settle();
  tick();
  await settle();
  assert.deepEqual(sent[1][1].shops,['nkuto-open']);
  shopAction('nkuto-link');
  page.hidden=true;
  page.dispatchEvent(new Event('visibilitychange'));
  await settle();
  assert.equal(sent[2][0],'/api/player/visit-progress');
  assert.deepEqual(sent[2][1].shops,['nkuto-open','nkuto-link']);
  assert.deepEqual(sent[2][1].activities,['shopping']);
  assert.equal(sent[2][1].visit,sent[0][1].visit);
  page.dispatchEvent(new Event('pagehide'));
});
