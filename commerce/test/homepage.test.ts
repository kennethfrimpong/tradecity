import assert from 'node:assert/strict';
import {it} from 'node:test';
import {testApp} from './helpers.ts';
import library from '../src/homepage-library.json' with {type:'json'};

it('only admins can publish, drafts stay private and a country can fall back to the worldwide edition',async()=>{
  const ctx=await testApp();
  try{
    const a=await ctx.signIn('admin-home@example.com',{admin:true}),g=ctx.person();
    const get=(code='')=>g.call('GET','/api/homepage?country=GH',undefined,{'x-tradecity-country':code});
    const path='/api/admin/homepage/GH';
    const world={...library.defaultLayout,background:'ink'};
    const gh={...world,lead:['wura','haven'],tiles:['host','hunt','next','games'],seconds:15};
    assert.equal((await g.get('/api/admin/homepage')).status,401);
    assert.equal((await g.put(path,{})).status,401);
    assert.deepEqual((await get()).body.layout,library.defaultLayout);
    assert.equal((await a.put('/api/admin/homepage/world',{revision:0,layout:world,action:'publish'})).status,200);
    assert.equal((await a.put(path,{revision:0,layout:gh,action:'draft'})).status,200);
    assert.deepEqual((await get('GH')).body.layout,world);
    assert.equal((await a.put(path,{revision:0,layout:gh,action:'publish'})).status,409);
    assert.equal((await a.put(path,{revision:1,layout:gh,action:'publish'})).status,200);
    assert.deepEqual((await get('GH')).body,{layout:gh});
    for(const code of ['','US','T1','XX','ZZ'])assert.deepEqual((await get(code)).body.layout,world);
    assert.match((await get('GH')).headers.get('cache-control')!,/no-store/);
    for(const lead of [['javascript:bad'],['games','games'],['wura'],['host','market'],['__proto__','palm']]){
      assert.equal((await a.put(path,{revision:2,action:'publish',layout:{...gh,lead}})).status,400);
    }
    assert.equal((await a.put(path,{revision:2,action:'withdraw'})).status,200);
    assert.deepEqual((await get('GH')).body.layout,world);
    assert.deepEqual((await a.get('/api/admin/homepage')).body.editions.find((e:any)=>e.audience==='GH').draft,gh);
  }finally{await ctx.close();}
});
