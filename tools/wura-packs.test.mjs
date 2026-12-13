import {test} from 'node:test';
import assert from 'node:assert/strict';
import {waakyeWura} from '../src/accra-brand-catalog.js';
import {matchingDishes} from '../src/wura-packs.js';
import {compactHunter} from '../src/hide-seek-layout.js';
import {haven} from '../src/mall-layout.js';

test('each merchant listing appears once and keeps its pricing and ordering qualifiers',()=>{
  const items=waakyeWura.catalog;
  const shown=['Waakye','Rice','Drinks'].flatMap(tab=>matchingDishes(items,tab));
  assert.deepEqual(shown,items);
  assert.equal(shown.filter(p=>p.sourceOnly).length,2);
  assert.equal(waakyeWura.serviceArea.name,'Accra');
});
test('pack selection respects every requested side and can be cleared',()=>{
  const sides=new Set(['vegetables','sausage']);
  const packs=()=>matchingDishes(waakyeWura.catalog,'Waakye',sides);
  assert.deepEqual(packs().map(p=>p.name),['Waakye Diamond Pack','Waakye Platinum Pack']);
  sides.add('plantain');
  assert.deepEqual(packs(),[waakyeWura.catalog.find(p=>p.name==='Waakye Platinum Pack')]);
  sides.clear();assert.equal(packs().length,5);
});
test('the extended store shrinks hunters indoors but leaves the lane outside full-size',()=>{
  assert.equal(compactHunter(haven.right-.5,haven.z),true);
  assert.equal(compactHunter(haven.right+.5,haven.z),false);
});
