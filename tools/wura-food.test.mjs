import {test} from 'node:test';
import {Box3,Vector3} from 'three';
import assert from 'node:assert/strict';
import {menu,water} from '../src/wura-tables.js';
import {meal,plateRecipe,discardMeal,portion} from '../src/wura-food.js';
import {diningRoom} from '../src/wura-interiors.js';


const recipe=name=>plateRecipe(menu.find(p=>p.name.includes(name)));

test('Waakye sides follow the pack list even when two items share a photo',()=>{
  assert.deepEqual(recipe('Silver').extras,['egg','wele','gari','spaghetti']);
  assert.ok(recipe('Diamond').extras.includes('sausage'));
  assert.ok(!recipe('Diamond').extras.includes('plantain'));
  assert.ok(recipe('Platinum').extras.includes('plantain'));
  assert.deepEqual(recipe('Waakye Custom').extras,[]);
  assert.equal(recipe('Bossu').rice,'white');
  assert.ok(recipe('Bossu').extras.includes('turkey'));
  assert.ok(!recipe('Bossu').extras.includes('chicken'));
  assert.equal(recipe('Jollof').rice,'jollof');
  assert.equal(recipe('Fried').rice,'fried');
});

test('short thin sausage is the same size in the menu and at table distance',()=>{
  const withSausage=menu.filter(p=>plateRecipe(p).extras.includes('sausage'));
  assert.deepEqual(withSausage.map(p=>p.name),[
    'Waakye Diamond Pack','Waakye Platinum Pack','Plain Rice Premium Pack'
  ]);
  for(const detail of [true,false]){
    const link=portion('sausage',detail);
    link.rotation.y=-.29; // undo its plating angle to measure length and diameter
    const {x,y,z}=new Box3().setFromObject(link,true).getSize(new Vector3());
    assert.ok(x>.33&&x<.37&&Math.max(y,z)<.10);
    discardMeal(link);
  }
});

function triangles(group){
  let count=0;
  for(const {geometry:g} of group.children){
    const {position,normal,color,uv}=g.attributes;
    for(const a of [position,normal,color,uv]){
      assert.equal(a.count,position.count);
      assert.ok(a.array.every(Number.isFinite));
    }
    assert.ok(g.index.array.every(i=>i<position.count));
    assert.ok(uv.array.every(v=>v>=0&&v<=1));
    count+=g.index.count/3;
  }
  discardMeal(group);
  return count;
}

test('each published meal has indexed geometry at table and inspection scales',()=>{
  for(const [i,item] of menu.entries()){
    if(i===water)continue;
    const table=triangles(meal(item,false)),large=triangles(meal(item,true));
    assert.ok(table>0&&table<8000,item.name);
    assert.ok(large>table&&large<120000,item.name);
  }
});

test('the practice counter supports every pan',()=>{
  for(const id of ['rice-1','rice-2','egg','spaghetti','gari','wele','plantain','shito-hot']){
    assert.ok(triangles(portion(id))>0,id);
  }
});

test('Palm Court is the default at the door and on a table invitation',()=>{
  for(const key of ['gallery','palm','ember','classic'])assert.equal(diningRoom('?dine=0&diningRoom='+key),key);
  for(const search of ['','?diningRoom=other','?dine=1'])assert.equal(diningRoom(search),'palm');
});
