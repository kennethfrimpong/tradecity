import {fileURLToPath} from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Vector3} from 'three';
import {wingShops} from '../src/mall-wing-layout.js';
import {displayIndex} from '../src/niche-collections.js';
import {pieceModel} from '../src/niche-pieces.js';
import {salon} from '../src/niche-gallery.js';

const stores=wingShops.filter(s=>s.niche);
test('Five Garden Court houses have distinct collections and no demo prices',()=>{
  assert.deepEqual(stores.map(s=>s.niche.id),['fashion','clothing','shoes','jewellery','furniture']);
  assert.equal(new Set(stores.map(s=>s.name)).size,5);
  for(const s of stores){
    assert.equal(s.niche.pieces.length,5);
    assert.ok(s.products.every(p=>p[2]===null));
    for(const p of s.niche.pieces)for(const close of [false,true]){
      const model=pieceModel(p,close);
      const bounds=new Box3().setFromObject(model);
      const size=bounds.getSize(new Vector3()).toArray();
      assert.ok(size.every(n=>Number.isFinite(n)&&n>0&&n<3),p[1]);
    }
  }
});
test('Both sides of the arcade have a reachable inspect prompt for each design',()=>{
  for(const s of stores){
    const blocks=[],noop=()=>{};
    salon({box:noop,cylinder:noop,wall:noop,line:noop,ellipsoid:noop,mesh:noop,
      block:(x,z,w,d)=>blocks.push({x,z,w,d})},s,0,noop,{});
    const visible=new Set();
    for(let u=-7.95;u<8;u+=.14)for(let d=.49;d<7;d+=.14){
      const x=s.x+u,z=s.face+s.side*d;
      if(blocks.some(b=>Math.abs(x-b.x)<b.w/2+.34&&Math.abs(z-b.z)<b.d/2+.34))continue;
      const i=displayIndex(s,x,z);
      if(s.exhibits.some(e=>e.index===i&&Math.hypot(e.x-x,e.z-z)<1.95))visible.add(i);
    }
    assert.deepEqual([...visible].sort(),[0,1,2,3,4],s.name);
  }
});

test('Baked lighting and scanned finishes match the showroom shader layout',async()=>{
  const {atlasSize}=await import('../src/niche-optics.js');
  const {default:sharp}=await import('sharp');
  for(const [file,w,h] of [['diff',2048,1024],['nor_gl',2048,1024],...stores.map(s=>[s.niche.id,atlasSize,atlasSize])]){
    const image=sharp(fileURLToPath(new URL('../src/assets/showrooms/'+file+'.webp',import.meta.url)));
    const {width,height,format}=await image.metadata();
    assert.deepEqual([width,height,format],[w,h,'webp'],file);
  }
});

test('Every showroom fits the light atlas and has finite sample addresses',async()=>{
  const {atlasSize}=await import('../src/niche-optics.js');
  const {MeshStandardMaterial}=await import('three');
  const oak=new MeshStandardMaterial(),mark=new MeshStandardMaterial();
  for(const shop of stores){
    let quads=0,vertices=0;
    const bake={
      solid(){},
      quad(x,y,w,h){
        assert.ok(x>=0&&y>=0&&x+w<=atlasSize&&y+h<=atlasSize,shop.name);
        quads++;
      },
      vertex(i,p,n){
        assert.equal(i,atlasSize*atlasSize-1-vertices++);
        assert.ok(Number.isFinite(p.lengthSq()+n.lengthSq()),shop.name);
      }
    };
    salon({bake,block(){}},shop,0,null,{oak},mark);
    assert.ok(quads>0&&vertices>0,shop.name);
  }
});

test('Study samples keep a common scale and mesh bounds on shelves and in inspection',()=>{
  const samples=stores.flatMap(s=>s.niche.pieces.filter(p=>p[4]!=null));
  assert.equal(new Set(samples.map(p=>p[4])).size,10);
  for(const p of samples){
    const low=new Box3().setFromObject(pieceModel(p,false),true);
    const high=new Box3().setFromObject(pieceModel(p,true),true);
    assert.ok(Math.abs(low.min.y)<.00001,p[1]);
    const size=high.getSize(new Vector3());
    assert.ok(low.getSize(new Vector3()).distanceTo(size)<.01,p[1]);
    if(p[4]===0)assert.ok(size.distanceTo(new Vector3(.28956,.3302,.08001))<.0001);
    if(p[4]===4)assert.ok(size.distanceTo(new Vector3(.32,.585,.32))<.0001);
    if(p[4]===9)assert.ok(size.distanceTo(new Vector3(.55,.45,.55))<.0001);
  }
});
