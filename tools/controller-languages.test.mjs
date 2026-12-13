import {test} from 'node:test';
import assert from 'node:assert/strict';
import {family,identity,validMap,swap,save,mappedPad} from '../src/controller-bindings.js';
import {languages,phrases,detectLanguage,translator} from '../src/language-pack.js';

test('button swaps are reversible and preserve triggers, axes and extra buttons',()=>{
  const original=identity(),map=swap(original,0,7);
  assert.deepEqual(swap(map,0,0),original);
  assert.equal(validMap([0,0,...original.slice(2)]),false);
  const device={id:'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)',buttons:Array.from({length:18},(_,i)=>({value:i/20})),axes:[.6,.5,0,0]};
  assert.equal(family(device),'dualsense');
  save('dualsense',map);
  const result=mappedPad(device);
  assert.equal(result.buttons[0],device.buttons[7]);
  assert.equal(result.buttons[7],device.buttons[0]);
  assert.equal(result.buttons[17],device.buttons[17]);
  assert.equal(result.axes,device.axes);
  assert.equal(mappedPad({...device,id:'Xbox'}).buttons[0],device.buttons[0]);
  save('dualsense',original);
});
test('language choice respects browser order, region and a saved manual override',()=>{
  assert.equal(detectLanguage(['id-ID','pt-BR','en-US']),'pt');
  assert.equal(detectLanguage(['en-GB','zh-CN']),'en');
  assert.equal(detectLanguage(['es-MX'],'hi'),'hi');
  assert.equal(detectLanguage(['zz'],'not-a-locale'),'en');
  assert.equal(detectLanguage(['zh-Hans']),'zh');
  assert.equal(translator('es')(' From $3.99'.trim()),'Desde $3.99');
  assert.equal(translator('de')('Nkuto Haven'),'Nkuto Haven');
});
test('each source phrase has one translation per language',()=>{
  assert.equal(new Set(phrases.map(row=>row[0])).size,phrases.length);
  for(const row of phrases){
    assert.equal(row.length,Object.keys(languages).length,row[0]);
    assert.ok(row.every(word=>word.trim().length));
  }
});
