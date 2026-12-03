import assert from 'node:assert/strict';
import { it } from 'node:test';
import { testApp } from './helpers.ts';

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
