import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {monsterRig,skinHunter} from '../src/night-cast.js';
import {monsters} from '../src/hide-seek-layout.js';

test('giant animal rigs retain finite joints, human-relative scale, and bounded draw counts',()=>{
  for(const kind of Object.keys(monsters)){
    const rig=monsterRig(kind),group=rig.group;
    for(let i=0;i<20;i++){
      group.position.z=-i*.128;group.rotation.y=i*.11;
      rig.animate(i/30,6,i>10);
    }
    group.position.set(0,0,0);group.rotation.y=0;rig.animate(2,0,false);
    let draws=0;
    group.traverse(o=>{
      if(!o.isMesh)return;
      draws++;
      assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
      if(o.isInstancedMesh){
        assert.ok(o.instanceMatrix.array.every(Number.isFinite));
        o.computeBoundingBox();
      }
    });
    const bounds=new T.Box3().setFromObject(group);
    const size=bounds.getSize(new T.Vector3());
    assert.ok(size.y>2.35&&size.x>4.6,kind+' '+size.toArray());
    assert.ok(draws<=28);
    rig.dispose();
  }
});
test('the street body returns after changing species and leaving a round',()=>{
  const avatar={group:new T.Group(),body:new T.Group()};
  avatar.group.add(avatar.body);
  for(const creature of Object.keys(monsters)){
    skinHunter(avatar,{creature,powered:true},7);
    assert.equal(avatar.body.visible,false);assert.equal(avatar.group.children.length,2);
  }
  skinHunter(avatar,null,0);
  assert.equal(avatar.body.visible,true);assert.equal(avatar.group.children.length,1);
});
