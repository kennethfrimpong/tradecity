import assert from 'node:assert/strict';
import { it } from 'node:test';
import { testApp, ORIGIN } from './helpers.ts';

it('requires an admin and accepts only one of two edits at the same revision', async ()=>{
  const context=await testApp();
  try {
    const first=await context.signIn('first-placement@example.com',{admin:true});
    const second=await context.signIn('second-placement@example.com',{admin:true});
    const guest=context.person();
    const path='/api/admin/ad-placements/ludo-yard-red';
    const edit={enabled:true,headline:'Court Cafe',byline:'At Games Terrace',palette:'forest',revision:0};
    assert.equal((await guest.put(path,edit)).status,401);
    const events=await Promise.all([first.put(path,edit),second.put(path,{...edit,headline:'Park Pavilion'})]);
    assert.deepEqual(events.map(result=>result.status).sort(),[200,409]);
    const accepted=events.find(event=>event.status===200)!.body.placement;
    const {body}=await guest.get('/api/ad-placements');
    assert.deepEqual(body.placements.find((row:{id:string})=>row.id===accepted.id),accepted);
    assert.equal(accepted.revision,1);
  }finally{await context.close();}
});

it('validates, versions, pauses and removes sponsor artwork without overwriting newer edits',async()=>{
  const context=await testApp();
  try{
    const admin=await context.signIn('art@example.com',{admin:true});
    const guest=context.person();
    const path='/api/admin/ad-placements/east-junction-roof';
    const edit={enabled:true,headline:'Market',byline:'',palette:'forest',revision:0};
    const upload=(bytes:Uint8Array)=>{
      const form=new FormData();
      form.set('creative',JSON.stringify(edit));
      form.set('image',new File([new Uint8Array(bytes)],'art.png',{type:'image/png'}));
      return form;
    };
    const sharp=(await import('sharp')).default;
    const png=await sharp({create:{width:1600,height:800,channels:3,background:'red'}}).png().toBuffer();
    assert.equal((await guest.put(path,upload(png))).status,401);
    assert.equal((await admin.put(path,upload(Buffer.from('<svg/>')))).status,400);
    const created=await admin.put(path,upload(png));
    assert.equal(created.status,200,JSON.stringify(created.body));
    assert.equal(created.body.placement.hasImage,true);
    const url='/api/ad-placements/east-junction-roof/image/';
    const res=await context.app.request(url+'1');
    assert.equal(res.headers.get('content-type'),'image/webp');
    assert.equal((await sharp(Buffer.from(await res.arrayBuffer())).metadata()).width,1280);
    assert.equal((await admin.put(path,upload(png))).status,409);
    assert.equal((await admin.put(path,{...edit,enabled:false,revision:1})).body.placement.hasImage,true);
    assert.equal((await guest.get(url+'1')).status,404);
    assert.equal((await guest.get(url+'2')).status,401);
    assert.equal((await admin.get(url+'2')).status,200);
    assert.equal((await admin.put(path,{...edit,revision:2,removeImage:true})).body.placement.hasImage,false);
    assert.equal((await guest.get(url+'3')).status,404);
  }finally{await context.close();}
});

it('makes new retail signs and existing district boards editable from Studio',async()=>{
  const context=await testApp();
  try{
    const admin=await context.signIn('studio-walk@example.com',{admin:true});
    const path='/api/admin/ad-placements/';
    for(const id of ['city-walk-kasa-mobile','city-walk-skin-gourmet','city-walk-chale-chicken','palm-straight','sunset-cafe']){
      const res=await admin.put(path+id,{enabled:true,headline:'New collection',byline:'Marina',palette:'forest',revision:0});
      assert.equal(res.status,200,id);
    }
  }finally{await context.close();}
});

it('filters by viewer country and counts only eligible revisions once per session',async()=>{
  const context=await testApp();
  try{
    const admin=await context.signIn('regional@example.com',{admin:true});
    const entity='ludo-yard-green',path='/api/admin/ad-placements/'+entity;
    const edit={enabled:true,headline:'In Accra',byline:'',palette:'forest',revision:0,countries:['gh','GH']};
    assert.equal((await admin.put(path,{...edit,countries:['Ghana']})).status,400);
    const created=await admin.put(path,edit);
    assert.deepEqual(created.body.placement.countries,['GH']);
    const session=crypto.randomUUID();
    async function visit(country:string,revision:number){
      const headers={origin:ORIGIN,host:'localhost:5173','x-tradecity-country':country,'content-type':'application/json'};
      const listing=await context.app.request('/api/ad-placements',{headers});
      const result=await context.app.request('/api/engagement',{headers,method:'POST',
        body:JSON.stringify({session,events:[{kind:'ad_impression',entity,revision}]})});
      assert.equal(result.status,204);
      return (await listing.json()).placements.find((p:{id:string})=>p.id===entity);
    }
    assert.equal((await visit('NG',1)).headline,'');
    assert.equal((await visit('',1)).enabled,false);
    assert.equal((await visit('GH',0)).headline,edit.headline);
    const report=async()=>(await admin.get('/api/admin/engagement?days=7')).body.campaigns;
    assert.deepEqual(await report(),[]);
    await visit('GH',1);await visit('GH',1);
    assert.deepEqual(await report(),[{entity,revision:1,country:'GH',views:1}]);
    await admin.put(path,{...edit,countries:[],revision:1});
    assert.equal((await visit('NG',2)).enabled,true);
    assert.equal((await report()).length,2);
  }finally{await context.close();}
});
