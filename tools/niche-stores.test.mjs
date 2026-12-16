import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Vector3} from 'three';
import {wingShops} from '../src/mall-wing-layout.js';
import {displayIndex} from '../src/niche-collections.js';
import {pieceModel} from '../src/niche-pieces.js';
import {salon} from '../src/niche-gallery.js';

const stores=wingShops.filter(s=>s.niche);
test('Five Garden Court houses have distinct collections and no demo prices',()=>{
  assert.deepEqual(stores.map(s=>s.niche.id),['fashion','clothing','shoes','jewellery','furniture']);
  assert.equal(new Set(stores.map(s=>s.name)).size,5);
  for(const s of stores){
    assert.equal(s.niche.pieces.length,3);
    assert.ok(s.products.every(p=>p[2]===null));
    for(const p of s.niche.pieces)for(const close of [false,true]){
      const model=pieceModel(p,close);
      const bounds=new Box3().setFromObject(model);
      const size=bounds.getSize(new Vector3()).toArray();
      assert.ok(size.every(n=>Number.isFinite(n)&&n>0&&n<3),p[1]);
    }
  }
});
test('Both sides of the arcade have a reachable inspect prompt for each design',()=>{
  for(const s of stores){
    const blocks=[],noop=()=>{};
    salon({box:noop,cylinder:noop,wall:noop,line:noop,ellipsoid:noop,mesh:noop,
      block:(x,z,w,d)=>blocks.push({x,z,w,d})},s,0,noop,{});
    const visible=new Set();
    for(let u=-7.95;u<8;u+=.14)for(let d=.49;d<7;d+=.14){
      const x=s.x+u,z=s.face+s.side*d;
      if(blocks.some(b=>Math.abs(x-b.x)<b.w/2+.34&&Math.abs(z-b.z)<b.d/2+.34))continue;
      const i=displayIndex(s,x,z);
      if(s.exhibits.some(e=>e.index===i&&Math.hypot(e.x-x,e.z-z)<1.95))visible.add(i);
    }
    assert.deepEqual([...visible].sort(),[0,1,2],s.name);
  }
});
