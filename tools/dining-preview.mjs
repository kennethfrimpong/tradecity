// npm run preview:dining · local multiplayer and disposable test payments.
import {spawn} from 'node:child_process';
import {createServer} from 'vite';
import {previewKitchen} from '../commerce/scripts/dining-preview.ts';
import {once} from 'node:events';

const host='127.0.0.1',port=5293,origin='http://'+host+':'+port;
const rooms=spawn(process.execPath,['server/rooms.mjs'],{
  env:{PORT:'2593',ROOMS_BIND_HOST:host,PATH:process.env.PATH},stdio:['ignore','pipe','inherit']
});
let web,kitchen,stopping=false;
async function stop(code){
  if(stopping)return;
  stopping=true;
  rooms.kill();
  await Promise.allSettled([web?.close(),kitchen?.close()]);
  process.exit(code);
}
rooms.once('exit',code=>stop(code??1));
for(const name of ['SIGINT','SIGTERM'])process.on(name,()=>stop(0));
try{
  const [message]=await once(rooms.stdout,'data');
  if(!message.toString().includes('rooms on :2593'))throw Error(message.toString());
  kitchen=await previewKitchen(origin);
  web=await createServer({
    define:{'import.meta.env.VITE_ROOMS_URL':JSON.stringify('ws://'+host+':'+port+'/rooms')},
    server:{host,port,strictPort:true,proxy:{
      '/api':{target:kitchen.origin},'/rooms':{target:'ws://127.0.0.1:2593',ws:true}
    }}
  });
  await web.listen();
  console.log('Waakye Wura · test payments only\n'+origin+'/?city=tradecity&arrival=shop-ama&enter=1&online=1&hour=19&dine=0');
  console.log('Open a table invite in a private window for a separate diner. Ctrl+C closes the demo.');
}catch(error){console.error(error);await stop(1);}
