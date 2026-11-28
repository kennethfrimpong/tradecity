import {createServer} from 'node:http';
import {networkInterfaces,tmpdir} from 'node:os';
import {readdir,readFile,mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {build} from 'vite';
import qr from 'qrcode-generator';

function networkAddress(){
  const addresses=Object.entries(networkInterfaces()).flatMap(([name,items])=>items
    .filter(a=>a.family==='IPv4'&&!a.internal&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address))
    .map(a=>({name,address:a.address})));
  addresses.sort((a,b)=>Number(/wifi|wi-fi|^en[01]$|^wl/i.test(b.name))-Number(/wifi|wi-fi|^en[01]$|^wl/i.test(a.name)));
  if(!addresses.length)throw new Error('Connect this computer to the same local network as your phone.');
  return addresses[0].address;
}

export function phonePreview(){
  let listener,opening,share,directory;
  let closed=false;
  function stop(){
    const active=listener;listener=undefined;share=undefined;
    if(active){active.close();active.closeAllConnections();}
    if(directory){const path=directory;directory=undefined;void rm(path,{recursive:true,force:true}).catch(()=>{});}
  }
  return {name:'phone-preview',apply:'serve',configureServer(editor){
    editor.httpServer?.once('close',()=>{closed=true;stop();});
    async function open(){
      const host=networkAddress(),root=editor.config.root;
      const dist=await mkdtemp(join(tmpdir(),'chop-street-phone-'));
      directory=dist;
      try{
        await build({root,configFile:false,base:'./',logLevel:'warn',build:{outDir:dist,emptyOutDir:false}});
        if(closed)throw new Error('The editor preview closed.');
      }catch(error){await rm(dist,{recursive:true,force:true});throw error;}
      const types={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',jpg:'image/jpeg',png:'image/png',glb:'model/gltf-binary',woff2:'font/woff2',txt:'text/plain',svg:'image/svg+xml',wasm:'application/wasm'};
      const files=new Map();
      for(const file of await readdir(join(dist,'assets')))files.set('/assets/'+file,join(dist,'assets',file));
      for(const file of ['index.html','credits.txt','manifest.json'])files.set('/'+file,join(dist,file));
      files.set('/',join(dist,'index.html'));
      const http=createServer(async(req,res)=>{
        const path=req.url.split('?')[0],file=files.get(path);
        if(!file||!['HEAD','GET'].includes(req.method)){res.writeHead(404).end();return;}
        try{
          const data=await readFile(file);
          res.writeHead(200,{'Content-Type':types[file.split('.').pop()]||'application/octet-stream','Cache-Control':'no-cache','Content-Length':data.length});
          res.end(req.method==='HEAD'?undefined:data);
        }catch{res.writeHead(404).end();}
      });
      await new Promise((resolve,reject)=>{http.once('error',reject);http.listen(0,host,resolve);});
      if(closed){http.close();await rm(dist,{recursive:true,force:true});throw new Error('The editor preview closed.');}
      listener=http;
      const url='http://'+host+':'+http.address().port+'/?phonePreview=1';
      const code=qr(0,'M');code.addData(url);code.make();
      share={url,qr:code.createDataURL(5,16)};
      return share;
    }
    editor.middlewares.use('/__street-phone',async(req,res)=>{
      res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');
      if(req.method!=='POST'||req.headers['x-street-preview']!=='1'){res.writeHead(405).end('{}');return;}
      try{
        if(req.url==='/stop'){if(opening)await opening;stop();}
        else if(req.url==='/start'&&!share){opening??=open().finally(()=>{opening=undefined;});await opening;}
        res.end(JSON.stringify(share??{}));
      }catch(e){stop();res.writeHead(503).end(JSON.stringify({error:e.message}));}
    });
  }};
}
