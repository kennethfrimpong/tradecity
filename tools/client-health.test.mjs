import assert from 'node:assert/strict';
import test from 'node:test';
import {clientHealth} from '../src/client-health.js';

test('diagnostics sample visible play only and never transmit exception text, paths or credentials',t=>{
  const sent=[];
  const fixture={localStorage:{getItem:()=>'yes'},window:new EventTarget(),document:new EventTarget(),navigator:{},
    fetch:async(path,options)=>{sent.push({path,...options,body:JSON.parse(options.body)});}};
  for(const [key,value] of Object.entries(fixture)){
    const previous=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{configurable:true,value});
    t.after(()=>{if(previous)Object.defineProperty(globalThis,key,previous);else delete globalThis[key];});
  }
  const canvas=new EventTarget(),health=clientHealth(canvas,()=>true,()=> 'mall');
  for(let i=0;i<150;i++)health.frame(1+i*100);
  document.dispatchEvent(new Event('visibilitychange'));
  for(let i=0;i<301;i++)health.frame(100000+i*100);
  for(const name of ['error','error','unhandledrejection']){
    window.dispatchEvent(Object.assign(new Event(name),{message:'secret code',filename:'/private'}));
  }
  canvas.dispatchEvent(new Event('webglcontextlost'));
  navigator.globalPrivacyControl=true;
  health.error('load-failed');
  assert.deepEqual(sent.map(r=>r.body.kind),['load','frames','js-error','rejection','context-lost']);
  assert.deepEqual(sent[1].body,{scene:'mall',device:'mobile',kind:'frames',frames:300,ms:30000,slow:300});
  for(const r of sent){
    assert.equal(r.path,'/api/player/client-health');assert.equal(r.credentials,'omit');
    assert.equal(r.referrerPolicy,'no-referrer');
    assert.doesNotMatch(JSON.stringify(r.body),/secret|private/);
  }
});
