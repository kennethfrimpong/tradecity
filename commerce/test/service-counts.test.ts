import {test} from 'node:test';
import assert from 'node:assert/strict';
import {testApp} from './helpers.ts';
import {serviceCounts} from '../src/service-counts.ts';

test('service totals are anonymous, batched and distinct from opt-in visits',async()=>{
  const t=await testApp();
  try{
    const user=t.person();
    const admin=await t.signIn('operator@example.test',{admin:true});
    const gh={'x-tradecity-country':'GH'};
    const home=(headers={})=>user.call('GET','/api/homepage?country=FR',undefined,{...gh,...headers});
    await home();await home();
    await home({'user-agent':'Googlebot'});
    await home({'sec-purpose':'prefetch'});
    await home({'x-tradecity-country':'bad-country'});
    const choose=(choice:string)=>user.post('/api/privacy-count',{choice},gh);
    assert.equal((await choose('yes')).status,204);
    assert.equal((await choose('no')).status,204);
    assert.equal((await choose('no')).status,204);
    assert.equal((await choose('other')).status,400);
    assert.equal((await user.post('/api/privacy-count',{choice:'no',visit:'forbidden'})).status,400);
    const report={report:'traffic'};
    assert.equal((await user.post('/api/admin/audience',report)).status,401);
    const totals=await admin.post('/api/admin/audience',report);
    assert.equal(totals.status,200,JSON.stringify(totals.body));
    const day=t.deps.now().toISOString().slice(0,10);
    assert.deepEqual(totals.body.rows,[
      {day,country:'--',requests:0,allowed:1,essential:2},
      {day,country:'GH',requests:2,allowed:0,essential:0},
      {day,country:'ZZ',requests:1,allowed:0,essential:0}
    ]);
    assert.equal((await t.sql`select * from city_visits`).length,0);
    assert.equal((await t.sql`select * from city_journeys`).length,0);
    t.advance(91000);
    await home();
    await Promise.all([serviceCounts(t.deps).flush(),serviceCounts(t.deps).flush()]);
    const [row]=await t.sql`select sum(requests)::int as n from city_service_counts where country='GH'`;
    assert.equal(row.n,3);
    t.advance(91*86400000);await home();await serviceCounts(t.deps).flush();
    assert.equal((await t.sql`select * from city_service_counts`).length,1);
  }finally{await t.close();}
});
