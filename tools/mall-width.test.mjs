import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMallWing } from '../src/mall-wing.js';
import { mallLevels, mallStoreAt } from '../src/mall-layout.js';
import { wingShops, mallWing, galleryFit } from '../src/mall-wing-layout.js';
import { createRoutes } from '../src/walk-routes.js';

test('Garden Court has walkable entrances and unobstructed tills on all three floors', () => {
  const obstacles = [];
  function block(x,z,width,depth,low,high) {
    obstacles.push({min:{x:x-width/2,y:low,z:z-depth/2},max:{x:x+width/2,y:high,z:z+depth/2}});
  }
  const noop=()=>{};
  buildMallWing({
    block,wall(x,y,z,width,height,depth){block(x,z,width,depth,y-height/2,y+height/2);},
    box:noop,ellipsoid:noop,cylinder:noop,line:noop,floor:noop,seat:noop,mesh:noop,
  },{leaf:[null]},noop);
  assert.equal(wingShops.length,18);
  assert.ok(galleryFit.door>=4);
  for(const {number,y} of mallLevels){
    const route=createRoutes(obstacles,number);
    if(!number)assert.ok(route([-62,32.5],{point:[-59,48]}).length,'west street entrance');
    for(const shop of wingShops.filter(store=>store.level===number)){
      const {bounds,x,face,side,point,look,id}=shop;
      assert.ok(bounds.left>mallWing.left && bounds.right<mallWing.right,id);
      assert.ok((bounds.right-bounds.left)*(bounds.back-bounds.front)>129,id);
      assert.equal(mallStoreAt(...point,number)?.id,id);
      assert.ok(route([-13,46],shop,true).length,id);
      const checkClear=([px,pz])=>assert.ok(!obstacles.some(({min,max})=>
        min.y<y+1.65&&max.y>y+.1&&px>min.x-.34&&px<max.x+.34&&pz>min.z-.34&&pz<max.z+.34
      ),id+' blocked at '+[px,pz]);
      checkClear(look);
      checkClear(point);
      checkClear([x+4.25,face+side*2.98]);
      for(let step=-1.35;step<=4.27;step+=.15)checkClear([x,face+side*step]);
    }
  }
});
