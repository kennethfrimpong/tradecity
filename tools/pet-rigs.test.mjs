import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {animalFeatures} from '../src/pet-sculpt.js';
import {suits,uniform} from '../src/pet-outfit.js';

test('each playable animal fits the player rig and keeps its head, eyes and clothes through motion',async()=>{
  // Use the shipped bind matrices and animation. No image decoder is needed
  // for the human clothes that the playable animal replaces.
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register(()=>({name:'no-materials',loadMaterial:()=>Promise.resolve(new T.MeshBasicMaterial())}));
  const data=await readFile(new URL('../src/assets/people/visitor.glb',import.meta.url));
  const model=await loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
  const cast=['Bella','Max','Milo','Luna','Charlie','Daisy','Coco','Rocky'];
  assert.deepEqual(Object.keys(suits),cast);
  for(const name of cast){
    const body=clone(model.scene);
    body.traverse(o=>{if(o.isMesh)o.visible=false;});
    const outfit=uniform({body},name);
    const {parts:[head,tail],tick}=animalFeatures({body},name);
    assert.equal(head.parent.name,'Head');
    assert.equal(tail.parent.name,'Hips');
    const mixer=new T.AnimationMixer(body);
    mixer.clipAction(T.AnimationClip.findByName(model.animations,'Walk')).play();
    for(let i=0;i<24;i++){
      mixer.update(1/24);tick(1/24,2.5,Math.sin(i*.3),0);body.updateMatrixWorld(true);
      for(const o of [head,tail,outfit])assert.ok(o.matrixWorld.elements.every(Number.isFinite),name);
    }
    let draws=0,triangles=0;
    body.traverseVisible(o=>{
      if(!o.isMesh)return;
      draws++;
      const g=o.geometry;
      for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite),name);
      triangles+=(g.index?.count??g.attributes.position.count)/3;
    });
    assert.equal(draws,7,name);
    assert.ok(triangles<30000,name);
    const bounds=new T.Box3().setFromObject(head,true);
    assert.ok(bounds.max.y>1.55&&bounds.max.y<2.1,name);
    const {skinWeight,skinIndex}=outfit.geometry.attributes;
    for(let i=0;i<skinWeight.count;i++){
      assert.ok(Math.abs(skinWeight.getX(i)+skinWeight.getY(i)-1)<1e-5,name);
      assert.ok(skinIndex.getX(i)<outfit.skeleton.bones.length&&skinIndex.getY(i)<outfit.skeleton.bones.length,name);
    }
    tick(1/60,0,0,1);
    assert.equal(tail.visible,false);
    tick(1/60,0,0,0);
    assert.equal(tail.visible,true);
  }
});
