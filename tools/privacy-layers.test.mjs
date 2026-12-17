import test from 'node:test';
import assert from 'node:assert/strict';

test('ignoring, saving, changing and withdrawing across tabs keep optional IDs isolated',async t=>{
  const local=new Map(),session=new Map(),requests=[],buttons=[{},{}],events=new EventTarget();
  const storage=map=>({setItem:(key,value)=>map.set(key,value),removeItem:key=>map.delete(key),getItem:key=>map.get(key)??null});
  const panel={setAttribute(){},querySelector:selector=>buttons[Number(selector.includes('+'))]};
  for(const [key,value] of Object.entries({
    document:{getElementById:()=>null,body:{append(){}},createElement:()=>panel},
    window:events,localStorage:storage(local),sessionStorage:storage(session),navigator:{},
    fetch:async(path,options)=>{requests.push({path,...options});return {ok:true};}
  })){
    const before=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{value,configurable:true});
    t.after(()=>{if(before)Object.defineProperty(globalThis,key,before);else delete globalThis[key];});
  }
  const {preferences,optionalMetrics}=await import('../src/privacy-choice.js');
  const {trackStep,visitId}=await import('../src/visit-path.js');
  preferences();trackStep('home');
  assert.equal(requests.length,0);
  buttons[0].onclick();trackStep('home');
  assert.equal(requests.length,1);
  assert.equal(requests[0].path,'/api/privacy-count');
  assert.equal(requests[0].credentials,'omit');
  assert.equal(requests[0].referrerPolicy,'no-referrer');
  assert.deepEqual(JSON.parse(requests[0].body),{choice:'no'});
  buttons[0].onclick();
  assert.equal(requests.length,1);
  buttons[1].onclick();trackStep('home');
  assert.equal(requests[2].path,'/api/player/journey');
  assert.ok(visitId());
  local.set('tradecity.visitor','test');
  session.set('tradecity.engagement.session','test');
  local.set('tradecity.preferences.v1','no');
  events.dispatchEvent(Object.assign(new Event('storage'),{key:'tradecity.preferences.v1'}));
  assert.equal(optionalMetrics(),false);
  assert.equal(visitId(),undefined);
  assert.equal(local.has('tradecity.visitor'),false);
  assert.equal(session.size,0);
  trackStep('entry');
  assert.equal(requests.length,3);
  navigator.globalPrivacyControl=true;
  buttons[1].onclick();
  assert.equal(optionalMetrics(),false);
});
