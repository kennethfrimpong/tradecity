import assert from 'node:assert/strict';
import test from 'node:test';
import {commerceRoads,southRoads,driveways,extensions,parkingBays,carParks,roadsideBoards} from '../src/city-roads.js';
import {eastBuildings} from '../src/east-junction-layout.js';
import {adBoards,measuredBoards} from '../src/ad-board-layout.js';
import {districtTrees} from '../src/sports-layout.js';
import {cityLanes} from '../src/traffic-paths.js';

const asphalt=[...commerceRoads,...southRoads,...driveways];
const paved=(x,z)=>asphalt.some(([l,t,r,b])=>x>=l&&x<=r&&z>=t&&z<=b);
test('marked car parks have open connections and do not intersect shops',()=>{
  for(const {name,left,top,spaces,depth=16} of carParks){
    const right=left+spaces*2.66,end=top+depth;
    assert.ok(asphalt.some(([l,t,r,b])=>l<=right&&r>=left&&b>=top&&t<=end),name);
    for(const [id,x,z,w,d] of eastBuildings)
      assert.ok(x+w/2<=left||x-w/2>=right||z+d/2<=top||z-d/2>=end,name+' / '+id);
  }
  for(const {x,z} of parkingBays)assert.ok(!paved(x,z),'parking bay in a through lane');
});
test('arterial traffic stays on asphalt through bends and clears tree trunks',()=>{
  for(const route of cityLanes()){
    for(let s=0;s<route.length;s+=.5){
      const {x,z}=route.at(s);
      assert.ok(paved(x,z),'off the road at '+[x,z]);
      for(const [tx,tz] of districtTrees)
        assert.ok((tx-x)**2+(tz-z)**2>1.65**2,'tree at '+[tx,tz]);
    }
  }
});
test('reserve roads start at existing road ends and advert slots retain unique IDs',()=>{
  for(const [x,z] of extensions)assert.ok(paved(x,z),'missing road at '+[x,z]);
  const ids=measuredBoards.map(b=>b.id);
  for(const b of roadsideBoards)assert.equal(ids.filter(id=>id===b.id).length,1);
});
test('opposing traffic on the retail loop keeps separate lanes around corners',()=>{
  const [outbound,inbound]=cityLanes();
  const points=Array.from({length:Math.ceil(outbound.length*2)},(_,i)=>outbound.at(i*.5));
  for(let s=0;s<inbound.length;s+=.5){
    const position=inbound.at(s);
    assert.ok(!points.some(p=>p.distanceToSquared(position)<3.7**2),'lane conflict at '+s);
  }
});

test('Street screens have exactly one managed face and four named wide campaigns',()=>{
  assert.deepEqual([...new Set(adBoards.map(b=>b.house))].sort(),['drive','haven','pets','wura']);
  for(const b of adBoards){
    assert.equal(measuredBoards.filter(m=>m.id===b.id).length,1);
    assert.ok(b.creative&&!['Copper Pot','Weft & Palm'].includes(b.creative));
    assert.equal(b.width/(b.height??b.width/2),2);
  }
  assert.ok(adBoards.find(b=>b.id==='mall-garden-gallery').z<58);
});
