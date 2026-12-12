// Keep the original tree's vertices, UVs and material slots. Only its
// distant triangle indices need shipping, once for the entire forest.
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {MeshoptDecoder,MeshoptSimplifier} from 'meshoptimizer';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
await Promise.all([MeshoptDecoder.ready,MeshoptSimplifier.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const root=(await io.read('src/assets/market/shade-tree.glb')).getRoot();
const data=[];
for(const part of root.listMeshes()[0].listPrimitives()){
  const position=part.getAttribute('POSITION');
  const xyz=new Float32Array(position.getCount()*3);
  for(let i=0;i<position.getCount();i++)xyz.set(position.getElement(i,[]),i*3);
  const triangles=Uint32Array.from(part.getIndices().getArray());
  const target=Math.round(triangles.length*.10/3)*3;
  const [indices]=MeshoptSimplifier.simplify(triangles,xyz,3,target,.06,['Permissive','Prune']);
  assert.ok(position.getCount()<65536&&indices.length>0&&indices.length<65536);
  data.push(position.getCount(),indices.length,...indices);
  console.log(part.getMaterial().getName(),triangles.length/3,indices.length/3);
}
await writeFile('src/assets/market/shade-tree-lod.bin',Buffer.from(new Uint16Array(data).buffer));
