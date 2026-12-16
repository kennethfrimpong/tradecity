import {salon} from '../../src/niche-gallery.js';
import {wingShops} from '../../src/mall-wing-layout.js';
import {atlasSize} from '../../src/niche-optics.js';
import {MeshStandardMaterial} from 'three';
import {spawnSync} from 'node:child_process';
import sharp from 'sharp';
import {fileURLToPath} from 'node:url';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';

const work=mkdtempSync(tmpdir()+'/shop-light-');
process.once('exit',()=>rmSync(work,{recursive:true,force:true}));
const exe=work+'/trace';
const compile=spawnSync('c++',['-std=c++17','-O3',fileURLToPath(new URL('trace.cpp',import.meta.url)),'-o',exe],{stdio:'inherit'});
if(compile.error)throw compile.error;
if(compile.status!==0)process.exit(1);
for(const s of wingShops.filter(s=>s.niche&&(!process.argv[2]||s.niche.id===process.argv[2]))){
  const triangles=[],charts=[],samples=[];
  const local=(x,y,z)=>[(x-s.x)*-s.side,y,(z-s.face)*s.side];
  const dir=a=>[a.x*-s.side,a.y,a.z*s.side];
  const bake={
    solid(g){
      const a=g.attributes.position;
      for(let i=0;i<(g.index?.count??a.count);i++){
        const j=g.index?g.index.getX(i):i;
        triangles.push(...local(a.getX(j),a.getY(j),a.getZ(j)));
      }
    },
    quad(x,y,w,h,p,u,v,n){charts.push(x,y,w,h,...local(...p.toArray()),...dir(u),...dir(v),...dir(n));},
    vertex(i,p,n){samples.push(i,...local(...p.toArray()),...dir(n));}
  };
  salon({bake,block(){}},s,0,null,{oak:new MeshStandardMaterial()},new MeshStandardMaterial());
  const counts=[atlasSize,triangles.length/9,charts.length/16,samples.length/7];
  console.log(s.niche.id,counts);
  if(process.env.CHECK)continue;
  const input=Buffer.concat([counts,triangles,charts,samples].map(a=>Buffer.from(Float32Array.from(a).buffer)));
  const result=spawnSync(exe,[s.niche.id],{input,maxBuffer:8<<20});
  if(result.error)throw result.error;
  if(result.status!==0)throw new Error(result.stderr.toString());
  await sharp(result.stdout,{raw:{width:atlasSize,height:atlasSize,channels:1}}).webp({quality:93,effort:5}).toFile('src/assets/showrooms/'+s.niche.id+'.webp');
}
