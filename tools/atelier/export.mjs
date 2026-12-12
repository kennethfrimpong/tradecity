// Bundle a self-contained model review with the same rigs as the game.
import {build} from 'vite';
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const dir=fileURLToPath(new URL('.',import.meta.url));
if(!process.argv[2])throw new Error('Pass a destination HTML path');
const result=await build({configFile:false,publicDir:false,base:'./',logLevel:'error',build:{write:false,lib:{entry:dir+'main.js',formats:['es']},rollupOptions:{output:{inlineDynamicImports:true}}}});
const out=(Array.isArray(result)?result[0]:result).output,html=await readFile(dir+'index.html','utf8');
const code=out.find(x=>x.type==='chunk').code.replaceAll('</script','<\\/script');
const css=out.find(x=>x.fileName.endsWith('.css'))?.source??'';
await writeFile(process.argv[2],html.replace('<script type="module" src="./main.js"></script>',()=>'<style>'+css+'</style><script type="module">'+code+'</script>'));
