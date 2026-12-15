import test from 'node:test';
import assert from 'node:assert/strict';
import {nkutoHaven} from '../src/accra-brand-catalog.js';
import {bays,createBag,constrain,waypoint} from '../src/nkuto-floor.js';
import {productDetail} from '../src/nkuto-detail.js';
import {Box3,Vector3} from 'three';

test('every display resolves to the matching merchant item exactly once',()=>{
  assert.equal(bays.length,nkutoHaven.catalog.length);
  assert.equal(new Set(bays.map(b=>b.id)).size,bays.length);
  for(const {id,product} of bays){
    const url=new URL(product.url);
    assert.equal(url.origin,'https://nkutohaven.com');
    assert.equal(url.pathname,'/product/'+id+'/');
    assert.ok(product.images.length);
  }
});

test('the local bag ignores sold-out, invalid and unknown items and counts quantities',()=>{
  const bag=createBag();
  bag.change('unknown',2);bag.change(bays[0].id,NaN);bag.change(bays[1].id,.5);
  assert.equal(bag.count(),0);
  for(const {id} of bays)bag.change(id,1);
  const allowed=nkutoHaven.catalog.filter(p=>!p.unavailable);
  assert.equal(bag.total(),allowed.reduce((a,p)=>a+p.price,0));
  assert.equal(bag.count(),allowed.length);
  assert.equal(bag.lines().some(b=>b.product.unavailable),false);
  const {id}=allowed[0];
  bag.change(id,22);assert.equal(bag.count(id),20);
  bag.change(id,-25);assert.equal(bag.count(id),0);
  assert.equal(createBag().count(),0);
});

test('all shelf routes stay outside the island, including space for a cart',()=>{
  for(const m of [0,.88]){
    const spots=[{x:0,z:7},...bays.map(b=>({x:b.side*3.78,z:b.z}))].map(p=>constrain(p,m));
    for(const start of spots)for(const goal of spots){
      const pos={...start};
      for(let i=0;i<520;i++){
        const target=waypoint(pos,goal,m),dx=target.x-pos.x,dz=target.z-pos.z;
        const d=Math.hypot(dx,dz);
        if(d<.05)break;
        const step=Math.min(.07/d,1);
        pos.x+=dx*step;pos.z+=dz*step;
        constrain(pos,m);
        assert.ok(Math.hypot(pos.x/(1.77+m),pos.z/(2.83+m))>=.99999);
      }
      assert.ok(Math.hypot(pos.x-goal.x,pos.z-goal.z)<.1,JSON.stringify({start,goal,pos,m}));
    }
  }
});

test('all high-detail models have finite geometry centred in the same inspection space',t=>{
  const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(obj,key)=>obj[key]??(()=>{})});
  const previous=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document;});
  for(const bay of bays){
    const model=productDetail(bay);
    const bounds=new Box3().setFromObject(model);
    assert.ok(bounds.getCenter(new Vector3()).length()<.001);
    const size=bounds.getSize(new Vector3());
    assert.ok(Math.abs(Math.max(size.x,size.y,size.z)-1.08)<.001);
    model.traverse(o=>{
      if(o.isMesh){
        for(const v of Object.values(o.geometry.attributes))assert.ok(v.array.every(Number.isFinite));
        o.geometry.dispose();o.material.map?.dispose();o.material.dispose();
      }
    });
  }
});
test('an item removed during a visit stays removable and cannot be increased',()=>{
  const bag=createBag([]);
  const item={id:'wc-74',product:{price:27,unavailable:false}};
  bag.replace([item]);bag.change(item.id,2);
  bag.replace([{id:item.id,product:{price:30}}]);
  assert.equal(bag.total(),60);
  bag.replace([]);
  assert.ok(bag.lines()[0].product.unavailable);
  bag.change(item.id,1);
  assert.equal(bag.count(),2);
  bag.change(item.id,-2);
  assert.equal(bag.count(),0);
});
test('all four standard packaging templates fit the inspection camera',async t=>{
  const {packaging}=await import('../src/woo-packaging.js');
  const ctx=new Proxy({},{get:()=>()=>{}});
  const previous=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document;});
  for(const form of ['jar','bottle','box','pouch']){
    const model=packaging({form,product:{name:'Test item'}},'Test shop');
    const size=new Box3().setFromObject(model).getSize(new Vector3());
    assert.ok(size.x>0&&size.y>0&&size.z>0&&size.length()<2);
  }
});
