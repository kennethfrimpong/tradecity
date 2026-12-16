// Use an isolated install of sculta-3d 0.4.7. Run from the project root.
// node tools/showrooms/fixtures.mjs /path/to/node_modules/.bin/sculta
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const models={
  portal:'box(3.34,0.9,0.74) | bevel(vertical,0.26,6) | cut(cyl(.325,1.2,segs=48), at=[(-1.01,-.035,0),(0,-.035,0),(1.01,-.035,0)])',
  vessel:'revolve([(0,0),(.115,0),(.13,.02),(.15,.04),(.213,.16),(.22,.23),(.193,.295),(.09,.36),(.058,.404),(.06,.51),(.08,.538),(.074,.543),(.05,.53),(.043,.404),(.055,.36),(.18,.29),(.204,.23),(.192,.16),(.12,.055),(0,.031)],segs=32)',
  plinth:'box(1.1,1,1.1) | bevel(vertical,0.24,6) | cut(cyl(.304,1.44,segs=36),at=[(0,0,0)])',
  foot:'revolve([(0,0),(.347,0),(.351,.016),(.344,.036),(.29,.049),(.199,.07),(.09,.132),(.057,.184),(.058,.219),(.074,.256),(.145,.298),(.25,.321),(.279,.34),(0,.34)],segs=36)'
};
const path=mkdtempSync(join(tmpdir(),'tradecity-sculpt-')),out={};
process.once('exit',()=>rmSync(path,{recursive:true,force:true}));
for(const [name,shape] of Object.entries(models)){
  const file=join(path,name+'.obj');
  console.log(execFileSync(process.argv[2],['eval','--strict','--out',file],{input:name+' = '+shape+'\n'}).toString().split('\n')[1]);
  const v=[],f=[];
  for(const line of readFileSync(file,'utf8').split('\n')){
    const [t,...args]=line.trim().split(/\s+/);
    if(t==='v')v.push(...args.map(Number));
    if(t==='f')for(let j=2;j<args.length;j++)f.push(...[args[0],args[j-1],args[j]].map(i=>parseInt(i)-1));
  }
  out[name]={v,f};
}
writeFileSync('src/assets/showrooms/fixtures.json',JSON.stringify(out)+'\n');
