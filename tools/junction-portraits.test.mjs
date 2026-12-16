import { citizens, arrivals, builds } from '../src/resident-styles.js';
import { playerLooks, playerCharacters } from '../src/player-look-catalog.js';
import { existsSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { streetShoppers, galleryShoppers } from '../src/shopper-cast.js';
import { portraitGeometry } from '../src/junction-portraits.js';

test('gallery floors and street shoppers have distinct identities and physical starting points',()=>{
  const names=[...streetShoppers.map(n=>n.name),...galleryShoppers.map(n=>n[0])];
  assert.equal(new Set(names).size,names.length);
  assert.equal(galleryShoppers.length,12);
  assert.ok(streetShoppers.length>=51);
  for(const [i,person] of streetShoppers.entries()){
    assert.ok(person.name && ['m','f'].includes(person.voice));
    for(const other of streetShoppers.slice(i+1)){
      assert.ok(Math.hypot(person.start[0]-other.start[0],person.start[1]-other.start[1])>.5);
    }
  }
});

test('each resident has separate close and distance models sampling only their own face',()=>{
  const ids=[...streetShoppers.map(n=>n.portrait),...galleryShoppers.map(n=>n[7])].filter(Boolean);
  assert.deepEqual(ids.sort(),['dev','iris','kobby','mei',...arrivals.map(a=>a.portrait)].sort());
  ids.push(...citizens.map(a=>a.portrait));
  assert.equal(new Set(ids).size,22);
  for(const id of ids){
    const cell=[...citizens,...arrivals].findIndex(a=>a.portrait===id)%9;
    const span=cell<0?.5:1/3;
    const [left,bottom]=cell>=0?[(cell%3)*span,(2-Math.floor(cell/3))*span]:{kobby:[0,.5],mei:[.5,.5],dev:[0,0],iris:[.5,0]}[id];
    for(const far of [true,false]){
      const [head,hair]=portraitGeometry(id,far);
      for(const geo of [head,hair]){
        for(const a of Object.values(geo.attributes))assert.ok(a.array.every(Number.isFinite));
        assert.ok(geo.index.array.every(i=>i<geo.attributes.position.count));
      }
      const uv=head.attributes.uv;
      for(let i=0;i<uv.count;i++){
        assert.ok(uv.getX(i)>left && uv.getX(i)<left+span && uv.getY(i)>bottom && uv.getY(i)<bottom+span);
      }
      assert.ok((head.index.count+hair.index.count)/3 < (far?3000:30000));
    }
  }
});

test('residents append to existing outfit IDs with portraits and matching body fits',()=>{
  assert.equal(playerLooks.length,34);
  assert.equal(playerCharacters.length,27);
  for(const [i,person] of citizens.entries()){
    const id=25+i;
    assert.equal(playerLooks[id][2],person);
    assert.ok(existsSync(new URL('../src/assets/cities/home/portraits/'+id+'.webp',import.meta.url)));
  }
  for(const set of [citizens,arrivals]){
    assert.deepEqual(new Set(set.map(p=>p.build)),new Set(Object.keys(builds)));
  }
});
