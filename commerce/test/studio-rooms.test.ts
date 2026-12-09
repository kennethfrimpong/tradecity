import assert from 'node:assert/strict';
import {test} from 'node:test';
import {testApp} from './helpers.ts';

test('Studio owns room creation and each directory credential is bound to its region',async ()=>{
  const local='local-directory-test-credential-000000';
  const east='east-directory-test-credential-0000000';
  const keys=['ROOMS_REGION_KEY','ROOMS_REGIONS','ROOMS_MAX_CUSTOM_CAPACITY'];
  const previous=Object.fromEntries(keys.map(key=>[key,process.env[key]]));
  process.env.ROOMS_REGION_KEY=local;
  process.env.ROOMS_MAX_CUSTOM_CAPACITY='96';
  process.env.ROOMS_REGIONS=JSON.stringify([{id:'east',label:'East',socket:'wss://rooms-east.tradecity.app/rooms',capacity:80,key:east}]);
  const app=await testApp();
  try{
    const admin=await app.signIn('operator@example.com',{admin:true});
    const player=await app.signIn('player@example.com');
    const path='/api/admin/studio-rooms';
    const input={name:'Market night',region:'east',capacity:67,voice:false};
    assert.equal((await player.post(path,input)).status,403);
    assert.equal((await admin.post(path,{...input,capacity:81})).status,400);
    const result=await admin.post(path,input);
    assert.equal(result.status,201);
    const room=result.body;
    const preview=await app.person().get('/api/room-directory/'+room.code);
    assert.deepEqual(preview.body,{socket:'wss://rooms-east.tradecity.app/rooms'});
    const target='/api/internal/studio-rooms/east/'+room.code;
    assert.equal((await app.person().call('GET',target,undefined,{authorization:'Bearer '+local})).status,403);
    assert.equal((await app.person().call('GET',target.replace('/east/','/global/'),undefined,{authorization:'Bearer '+local})).status,404);
    const internal=await app.person().call('GET',target,undefined,{authorization:'Bearer '+east});
    assert.equal(internal.body.capacity,67);
    assert.equal(internal.body.voice,false);
    assert.equal((await admin.patch(path+'/'+room.id,{name:'Night market',capacity:31,voice:true})).status,200);
    assert.equal((await admin.post(path+'/'+room.id+'/end')).status,200);
    assert.equal((await app.person().get('/api/room-directory/'+room.code)).status,404);
  } finally {
    await app.close();
    for(const key of keys){
      if(previous[key]===undefined)delete process.env[key];
      else process.env[key]=previous[key];
    }
  }
});
