import assert from 'node:assert/strict';
import {test} from 'node:test';
import {testApp} from './helpers.ts';

test('Studio visits, regional deduplication, active dates, engagement and detail privacy',async()=>{
  const t=await testApp({EMAIL_DRIVER:'smtp',SMTP_URL:'smtp://example.test'});
  try{
    const guest=t.person(),account=await t.signIn('player@example.test');
    const admin=await t.signIn('ops@example.test',{admin:true});
    const report=async (filter:object={})=>{
      const r=await admin.post('/api/admin/audience',filter);
      assert.equal(r.status,200,JSON.stringify(r.body));
      return r.body;
    };
    assert.notEqual((await guest.post('/api/admin/audience',{})).status,200);
    assert.notEqual((await account.post('/api/admin/audience',{})).status,200);
    const entry={visitor:crypto.randomUUID(),visit:crypto.randomUUID()};
    const gh={'x-tradecity-country':'GH'};
    for(let i=0;i<2;i++){
      assert.equal((await guest.post('/api/player/arrival',entry,gh)).status,204);
      assert.equal((await guest.post('/api/player/visit-progress',{...entry,activities:['ludo','ludo','shopping']})).status,204);
    }
    assert.equal((await account.post('/api/player/visit-progress',{...entry,visitor:crypto.randomUUID(),activities:['golf']})).status,204);
    assert.equal((await guest.post('/api/player/visit-progress',{...entry,activities:['anything']})).status,400);
    await account.post('/api/player/arrival',{...entry,visit:crypto.randomUUID()},gh);
    t.advance(86400000);
    await guest.post('/api/player/arrival',{...entry,visit:crypto.randomUUID()},{'x-tradecity-country':'NG'});
    await guest.post('/api/player/arrival',{visitor:crypto.randomUUID(),ephemeral:true});
    const all=await report({lifetime:true});
    assert.deepEqual(all.summary,{country:null,confirmed:0,activeUsers:0,visits:4,accounts:1,guests:1,unknown:1});
    assert.deepEqual(all.popular,[{activity:'ludo',visits:1},{activity:'shopping',visits:1}]);
    const region=await report({region:'Western Africa'});
    assert.equal(region.summary.guests,1);
    assert.equal(region.daily.length,2);
    assert.equal(region.daily[0].visitors,2);
    assert.equal(region.summary.visits,3);
    assert.equal((await report({country:'GH'})).summary.visits,2);
    assert.equal((await report({from:all.to,to:all.to})).summary.visits,2);
    const distinct=await report({details:true,unique:true});
    assert.equal(distinct.rows.length,2);
    assert.ok(!JSON.stringify(distinct).includes(entry.visitor));
    assert.ok(!JSON.stringify(distinct).includes('@'));
    const a=distinct.rows.find((r:{kind:string})=>r.kind==='guest');
    assert.equal(a.visits,2);
    const log=await report({details:true,visitor:a.visitor});
    assert.deepEqual(log.rows.map((r:{country:string})=>r.country),['NG','GH']);
    assert.equal((await admin.post('/api/admin/audience',{region:'Fake'})).status,400);
  }finally{await t.close();}
});

test('visit log pagination, old daily counts and activity updates stay isolated',async()=>{
  const t=await testApp();
  try{
    const admin=await t.signIn('studio@example.test',{admin:true});
    const player=await t.signIn('player@example.test');
    const data={visitor:crypto.randomUUID(),visit:crypto.randomUUID()};
    await player.post('/api/player/arrival',data);
    await admin.post('/api/player/visit-progress',{...data,activities:['golf']});
    for(let i=0;i<32;i++){
      const r=await t.person().post('/api/player/arrival',{visitor:crypto.randomUUID(),visit:crypto.randomUUID()});
      assert.equal(r.status,204);
    }
    const first=(await admin.post('/api/admin/audience',{details:true,unique:true})).body;
    assert.equal(first.rows.length,30);
    const last=(await admin.post('/api/admin/audience',{details:true,unique:true,before:first.next})).body;
    assert.equal(last.rows.length,3);
    assert.equal(last.next,null);
    assert.equal(new Set([...first.rows,...last.rows].map(r=>r.visitor)).size,33);
    assert.deepEqual(last.rows[2].activities,[]);
    const {tidy}=await import('../src/jobs.ts');
    t.advance(91*86400000);
    await tidy(t.deps);
    const owner=await t.signIn('studio@example.test',{admin:true});
    const all=(await owner.post('/api/admin/audience',{lifetime:true})).body;
    assert.equal(all.summary.visits,33);assert.equal(all.summary.guests,32);
    assert.equal((await owner.post('/api/admin/audience',{lifetime:true,details:true})).body.rows.length,0);
  }finally{await t.close();}
});

test('homepage, loading, direct arrivals, flagged automation and signed room activity stay distinct',async()=>{
  const t=await testApp();
  const previous=process.env.BOUTIQUE_ROOM_KEY;
  const key=crypto.randomUUID();
  process.env.BOUTIQUE_ROOM_KEY=key;
  try{
    const admin=await t.signIn('owner@example.test',{admin:true});
    const visitor=crypto.randomUUID(),guest=t.person(),visit=crypto.randomUUID();
    const path='/api/player/journey';
    const home=crypto.randomUUID();
    for(const id of [home,home,visit])await guest.post(path,{visit:id,step:'home'});
    for(const id of [crypto.randomUUID(),visit])await guest.post(path,{visit:id,step:'loading'});
    await guest.post(path,{step:'entry',visit:crypto.randomUUID()});
    const bot=crypto.randomUUID();
    await guest.post(path,{step:'home',visit:bot},{'user-agent':'ExampleBot/6'});
    await guest.post('/api/player/arrival',{visit:bot,visitor});
    await guest.post('/api/player/arrival',{visitor,visit,confirmed:true});
    const direct=crypto.randomUUID();
    await guest.post('/api/player/arrival',{visitor,visit:direct});
    const {createHmac}=await import('node:crypto');
    const at=t.deps.now().getTime();
    const proof=at+'.'+createHmac('sha256',key).update('activity/v1/'+visit+'/'+at).digest('base64url');
    for(const id of [visit,visit,direct]){
      const r=await guest.post('/api/player/visit-progress',{visitor,visit:id,activities:['shopping'],proof});
      assert.equal(r.status,204);
    }
    const result=(await admin.post('/api/admin/audience',{})).body;
    const insights=(await admin.post('/api/admin/audience',{report:'insights'})).body;
    assert.deepEqual(insights.funnel,{home:2,engaged:1,loads:1,arrived:1,active:1});
    assert.deepEqual(insights.journey,{home:2,homeOnly:1,setupOnly:1,loadingOnly:1,rendered:2,direct:1,suspected:1});
    assert.equal(result.summary.confirmed,1);assert.equal(result.summary.activeUsers,1);
    assert.equal(result.summary.visits,2);assert.equal(result.summary.guests,1);
    assert.equal(result.popular[0].visits,2);
    assert.equal((await admin.post('/api/admin/audience',{lifetime:true})).body.summary.confirmed,1);
  }finally{
    if(previous===undefined)delete process.env.BOUTIQUE_ROOM_KEY;else process.env.BOUTIQUE_ROOM_KEY=previous;
    await t.close();
  }
});

test('returns use first worldwide day and distinct local days, even after visit pruning',async()=>{
  const t=await testApp();
  try{
    const first=crypto.randomUUID(),other=crypto.randomUUID();
    const visit=(visitor:string,country:string,ephemeral=false)=>t.person().post('/api/player/arrival',
      {visitor,visit:crypto.randomUUID(),ephemeral},{'x-tradecity-country':country});
    await visit(first,'GH');
    t.advance(91*86400000);
    await (await import('../src/jobs.ts')).tidy(t.deps);
    await visit(first,'NG');
    await visit(first,'NG');
    await visit(other,'NG');
    await visit(other,'GH');
    await visit(crypto.randomUUID(),'NG',true);
    const from=t.deps.now().toISOString().slice(0,10);
    t.advance(86400000);
    await visit(other,'NG');
    const admin=await t.signIn('owner@example.test',{admin:true});
    const insight=async (filter:object)=>(await admin.post('/api/admin/audience',{report:'insights',...filter})).body;
    assert.deepEqual((await insight({country:'NG'})).retention,{visitors:2,returning:1,multipleDays:1});
    assert.deepEqual((await insight({from,to:from})).retention,{visitors:2,returning:1,multipleDays:0});
    assert.deepEqual((await insight({country:'GH',lifetime:true})).retention,{visitors:1,returning:0,multipleDays:0});
    const unknown=await insight({kind:'unknown'});
    assert.equal(unknown.retention.visitors,0);assert.equal(unknown.funnel,undefined);
    const lean=(await admin.post('/api/admin/audience',{report:'overview'})).body;
    assert.equal(lean.summary.visits,6);assert.equal(lean.journey,undefined);assert.equal(lean.retention,undefined);
  }finally{await t.close();}
});

test('shop actions are bounded, idempotent, scoped to visits and separate from games and payments',async()=>{
  const t=await testApp();
  try{
    const admin=await t.signIn('owner@example.test',{admin:true});
    const guest=t.person(),visitor=crypto.randomUUID();
    const progress=async (visit:string,shops:string[])=>guest.post('/api/player/visit-progress',{visitor,visit,activities:['ludo'],shops});
    const action='nkuto-link';
    for(const [country,automation] of [['GH',false],['NG',false],['GH',true]] as const){
      const visit=crypto.randomUUID();
      await guest.post('/api/player/arrival',{visitor,visit,automation},{'x-tradecity-country':country});
      for(let i=0;i<2;i++)assert.equal((await progress(visit,['nkuto-open',action,action,'wura-demo-checkout'])).status,204);
      assert.equal((await progress(visit,['secret@example.test'])).status,400);
    }
    await guest.post('/api/player/arrival',{visitor,visit:crypto.randomUUID()});
    const overview=(await admin.post('/api/admin/audience',{report:'overview'})).body;
    assert.deepEqual(overview.popular,[{activity:'ludo',visits:2}]);
    assert.deepEqual(overview.shops,[action,'nkuto-open','wura-demo-checkout'].map(activity=>({activity,visits:2})));
    const logs=async (p:object)=>(await admin.post('/api/admin/audience',{details:true,action,...p})).body.rows;
    assert.equal((await logs({})).length,2);
    assert.equal((await logs({country:'GH'})).length,1);
    assert.equal((await logs({unique:true}))[0].visits,2);
    assert.equal((await logs({action:'wura-checkout'})).length,0);
    assert.equal((await logs({activeOnly:true})).length,0);
    assert.equal((await admin.post('/api/admin/audience',{details:true,action:'fake'})).status,400);
  }finally{await t.close();}
});

test('preview commerce always records test checkout even if the browser missed the mode response',async()=>{
  const t=await testApp({TRADECITY_PREVIEW:'on',PAYSTACK_BASE_URL:'http://standin:8788',PAYSTACK_SECRET_KEY:'sk_test_tradecity_preview'});
  try{
    const guest=t.person(),entry={visitor:crypto.randomUUID(),visit:crypto.randomUUID()};
    assert.equal((await guest.post('/api/player/arrival',entry)).status,204);
    const r=await guest.post('/api/player/visit-progress',{...entry,activities:[],shops:['wura-bag','wura-checkout','wura-demo-checkout']});
    assert.equal(r.status,204);
    const rows=await t.sql`select activity,visits::int from city_interest order by activity`;
    assert.deepEqual([...rows],[{activity:'wura-demo-bag',visits:1},{activity:'wura-demo-checkout',visits:1}]);
  }finally{await t.close();}
});
