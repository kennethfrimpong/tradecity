import assert from 'node:assert/strict';
import { test } from 'node:test';
import { testApp } from './helpers.ts';
import { tidy } from '../src/jobs.ts';

test('client metrics aggregate without identifiers, reject unknown fields, expire and require admin access',async()=>{
  const app=await testApp();
  try{
    const guest=app.person();
    const post=(body:object)=>guest.post('/api/player/client-health',body);
    const data={scene:'mall',device:'mobile',kind:'frames',ms:30000,frames:980,slow:75};
    for(const bad of [{note:'text'},{slow:981},{scene:'foo'},{frames:-1}]){
      assert.equal((await post({...data,...bad})).status,400);
    }
    for(let i=0;i<2;i++)assert.equal((await post(data)).status,204);
    const path='/api/admin/client-health';
    assert.ok([401,403].includes((await guest.get(path)).status));
    const admin=await app.signIn('health@example.test',{admin:true});
    assert.deepEqual((await admin.get(path)).body.rows,[{...data,ms:60000,frames:1960,slow:150,samples:2}]);
    app.advance(8*86400000);
    assert.deepEqual((await admin.get(path)).body.rows,[]);
    app.advance(83*86400000);
    await tidy(app.deps);
    assert.equal((await app.deps.sql`select * from client_health`).length,0);
  }finally{await app.close();}
});

import { operationalLog } from '../src/operational-log.ts';

test('production event format keeps counts and suppresses provider messages and private request data',()=>{
  const data=JSON.parse(operationalLog('notification failed',{
    order:'TC-PRIVATE',path:'/order/private',reference:'secret',error:'example@test.invalid',vendor:12,channel:'email',
    status:'private data',identity:123,sandbox:false,
  }));
  assert.deepEqual(Object.keys(data).sort(),['at','channel','message','sandbox','vendor']);
  assert.equal(JSON.parse(operationalLog('Xsolla checkout failed',{error:'Xsolla checkout returned HTTP 503'})).providerStatus,503);
});
