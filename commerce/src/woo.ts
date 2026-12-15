import {createHmac} from 'node:crypto';
import {resolve4} from 'node:dns/promises';
import {BlockList,isIPv4} from 'node:net';
import {request} from 'node:https';
import {bodyLimit} from 'hono/body-limit';
import {z} from 'zod';
import type {Deps,Route} from './app.ts';
import {clientIp,limit,requireAdmin,requireMember} from './auth.ts';
import {conflict,forbidden,notFound} from './lib/errors.ts';
import {decrypt,encrypt,sameText,sha256,token} from './lib/secrets.ts';

const slotId=z.string().regex(/^[a-z][a-z0-9-]{1,63}$/);
const domain=z.string().toLowerCase().max(253).regex(/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/);
const blocked=new BlockList();
for(const cidr of ['0.0.0.0/8','10.0.0.0/8','100.64.0.0/10','127.0.0.0/8','169.254.0.0/16','172.16.0.0/12',
  '192.0.0.0/24','192.0.2.0/24','192.88.99.0/24','192.168.0.0/16','198.18.0.0/15','198.51.100.0/24','203.0.113.0/24','224.0.0.0/3']){
  const [ip,bits]=cidr.split('/');blocked.addSubnet(ip,Number(bits));
}
export const publicAddress=(ip:string)=>isIPv4(ip)&&!blocked.check(ip);
type Connection={slot:string;host:string;bridge:boolean;encrypted_key:string|null;revision:number;published:boolean};
function key(deps:Deps,row:Connection){
  if(row.bridge)return deps.config.nkuto?.secret;
  if(row.encrypted_key){
    const secret=decrypt(deps.config.keyEncryptionKey,row.encrypted_key);
    const prefix=row.slot+'@'+row.host+'/';
    if(secret.startsWith(prefix))return secret.slice(prefix.length);
  }
}
export async function wooRequest(deps:Deps,row:Connection,body:string,headers:Record<string,string>){
  const host=domain.parse(row.host),path='/wp-json/tradecity/v2/checkout';
  if(deps.wooFetch)return deps.wooFetch('https://'+host+path,{method:'POST',headers,body,redirect:'error'});
  if(!deps.config.production&&!(deps.config.previewEmailAccounts&&deps.config.publicOrigin==='https://tradecity.app'))
    throw new Error('Live merchant calls are disabled in this environment');
  const ip=row.bridge&&host==='nkutohaven.com'&&deps.config.nkuto?.privateOrigin?'10.0.16.1':
    (await resolve4(host)).find(publicAddress);
  if(!ip)throw new Error('No eligible address');
  return new Promise<Response>((resolve,reject)=>{
    const req=request({hostname:ip,servername:host,path,method:'POST',agent:false,rejectUnauthorized:true,
      headers:{...headers,host},signal:AbortSignal.timeout(35000)},res=>{
        let data='';
        res.setEncoding('utf8');
        res.on('data',chunk=>{data+=chunk;if(data.length>800000)res.destroy(new Error('Oversized merchant response'));});
        res.on('error',reject);
        res.on('end',()=>{
          if(![200,409].includes(res.statusCode||0))return reject(new Error('Merchant unavailable'));
          resolve(new Response(data,{status:res.statusCode}));
        });
      });
    req.on('error',reject);
    req.end(body);
  });
}
export async function connectedShop(deps:Deps,slot:string){
  const [row]=await deps.sql<Connection[]>`select slot,host,bridge,encrypted_key,revision,published from woo_connections
    where slot=${slot} and published`;
  if(!row)return null;
  const secret=key(deps,row);
  if(!secret)throw notFound();
  return {row,secret,sandbox:false};
}
const product=z.object({
  sku:z.string().regex(/^[a-z0-9-]{1,100}$/),name:z.string().min(1).max(300),price:z.number().int().min(0).max(100000000),
  state:z.enum(['in','out','low','backorder']),eta:z.string().max(200),description:z.string().max(1000),specs:z.string().max(360),
  form:z.enum(['photo','jar','bottle','box','pouch']),shelf:z.number().int().min(0).max(10),images:z.array(z.string().max(1024)).max(4)
}).refine(p=>(p.state==='backorder')===!!p.eta.trim());
const catalog=z.object({currency:z.literal('GHS'),sandbox:z.literal(false),products:z.array(product).max(200)})
  .refine(c=>new Set(c.products.map(p=>p.sku)).size===c.products.length);

export async function refreshShop(deps:Deps,slot:string){
  const {sql,now}=deps,lease=token();
  const [row]=await sql<Connection[]>`update woo_connections set lease=${lease}, lease_until=${new Date(now().getTime()+60000)},
    due=${new Date(now().getTime()+300000)} where slot=${slot} and (lease_until is null or lease_until<${now()})
    and (bridge or encrypted_key is not null) returning slot,host,bridge,encrypted_key,revision,published`;
  if(!row)return false;
  let problem='Store unreachable or signature rejected';
  try{
    const secret=key(deps,row);
    if(!secret)throw new Error();
    const when=String(Math.floor(now().getTime()/1000)),challenge=token(24),body=JSON.stringify({action:'catalog',challenge});
    const response=await wooRequest(deps,row,body,{'content-type':'application/json','x-tc-time':when,
      'x-tc-signature':createHmac('sha256',secret).update(when+'.'+body).digest('hex')});
    if(!response.ok)throw new Error();
    problem='Unsupported catalog, currency or test store';
    const raw=await response.json() as {proof?:string};
    if(!sameText(createHmac('sha256',secret).update('catalog.'+challenge).digest('hex'),raw?.proof??''))throw new Error();
    const data=catalog.parse(raw);
    for(const p of data.products){
      if(!row.bridge&&!/^wc-[1-9]\d{0,9}$/.test(p.sku))throw new Error();
      p.images=p.images.filter(image=>{
        try{const u=new URL(image);return u.origin==='https://'+row.host&&!u.username&&!u.password&&!u.search&&
          /^\/wp-content\/uploads\/.+\.(?:png|jpe?g|webp|avif)$/i.test(u.pathname);}catch{return false;}
      });
    }
    const result=await sql`update woo_connections set catalog=${sql.json(data)}, synced=${now()},lease=null,lease_until=null,problem=null
      where slot=${slot} and lease=${lease} and revision=${row.revision}`;
    return !!result.count;
  }catch{
    await sql`update woo_connections set lease=null,lease_until=null,problem=${problem},due=${new Date(now().getTime()+60000)}
      where slot=${slot} and lease=${lease}`;
    return false;
  }
}
export async function refreshDue(deps:Deps){
  await deps.sql`delete from woo_events where received<${new Date(deps.now().getTime()-3600000)}`;
  const rows=await deps.sql`select slot from woo_connections where due<=${deps.now()} and (bridge or encrypted_key is not null)
    order by due limit 12`;
  for(let i=0;i<rows.length;i+=3)await Promise.all(rows.slice(i,i+3).map(r=>refreshShop(deps,r.slot)));
}

const setup=z.object({host:domain,slot:slotId,name:z.string().trim().min(1).max(80),
  vendor:z.number().int().positive().nullable().default(null),pickup:z.string().trim().max(180).default('')}).strict();
export const wooRoutes:Route=(app,deps)=>{
  const {sql,now}=deps;
  app.use('/shops/woo/*',bodyLimit({maxSize:6000}));
  app.get('/shops/woo',async c=>{
    const shops=await sql`select slot,name,pickup,vendor_id as vendor from woo_connections where published`;
    return c.json({shops});
  });
  app.get('/shops/woo/:slot/catalog',async c=>{
    const [row]=await sql`select catalog,synced,name,pickup from woo_connections where published and slot=${slotId.parse(c.req.param('slot'))}`;
    if(!row)throw notFound();
    const stale=now().getTime()-row.synced.getTime()>900000;
    c.header('Cache-Control','private, max-age=10');
    return c.json({...row.catalog,synced:row.synced,name:row.name,pickup:row.pickup,stale});
  });
  app.get('/admin/woo',async c=>{
    requireAdmin(c);
    const shops=await sql`select slot,host,name,pickup,vendor_id,bridge,published,synced,problem,
      (bridge or encrypted_key is not null) as paired,jsonb_array_length(catalog->'products') as items
      from woo_connections order by slot`;
    return c.json({shops});
  });
  app.post('/admin/woo',bodyLimit({maxSize:1024}),async c=>{
    requireAdmin(c);
    const v=setup.parse(await c.req.json());
    if(v.slot==='skin-gourmet'||v.host==='nkutohaven.com')throw forbidden();
    if(v.vendor){
      const [vendor]=await sql`select 1 from vendors where id=${v.vendor} and coalesce(market_slot,slot_id)=${v.slot}`;
      if(!vendor)throw forbidden();
    }
    const issued=await sql`insert into woo_connections(slot,host,name,pickup,vendor_id)
      values(${v.slot},${v.host},${v.name},${v.pickup},${v.vendor}) on conflict do nothing`;
    if(!issued.count)throw conflict('registered','That address or shop is already registered.');
    return c.json({ok:true});
  });
  app.get('/shops/woo/vendor/:vendor',async c=>{
    const id=z.coerce.number().int().positive().parse(c.req.param('vendor'));
    await requireMember(c,id,true);
    const [shop]=await sql`select slot,host,published,synced,problem,(encrypted_key is not null) as paired
      from woo_connections where vendor_id=${id} and not bridge`;
    return c.json({shop:shop??null});
  });
  for(const path of ['/shops/woo/:slot/code','/admin/woo/:slot/code'])app.post(path,async c=>{
    const slot=slotId.parse(c.req.param('slot'));
    const [row]=await sql`select vendor_id from woo_connections where slot=${slot} and not bridge`;
    if(row?.vendor_id)await requireMember(c,row.vendor_id,true);else requireAdmin(c);
    const code=token();
    const set=await sql`update woo_connections set code_hash=${sha256(code)},expires=${new Date(now().getTime()+600000)}
      where slot=${slot} and not bridge and encrypted_key is null`;
    if(!set.count)throw conflict('connected','Revoke the current connection before pairing again.');
    return c.json({code});
  });
  app.post('/shops/woo/pair',async c=>{
    await limit(sql,deps,'woo-pair:'+clientIp(c),30,600000);
    const {host,code,secret}=z.object({host:domain,code:z.string().regex(/^[\w-]{43}$/),secret:z.string().regex(/^[a-f0-9]{64}$/)}).strict().parse(await c.req.json());
    const hash=sha256(code);
    const [row]=await sql`select slot from woo_connections where host=${host} and code_hash=${hash}`;
    if(!row)throw forbidden();
    const cipher=encrypt(deps.config.keyEncryptionKey,row.slot+'@'+host+'/'+secret);
    const result=await sql`update woo_connections set encrypted_key=${cipher},code_hash=null,expires=null,revision=revision+1,
      due=${new Date(now().getTime()+10000)} where host=${host} and code_hash=${hash} and expires>${now()} and not bridge and encrypted_key is null`;
    if(!result.count)throw forbidden();
    return c.json({slot:row.slot});
  });
  app.post('/shops/woo/event',async c=>{
    const body=await c.req.text(),when=c.req.header('x-tc-time')??'';
    if(!/^\d{10}$/.test(when)||Math.abs(now().getTime()-Number(when)*1000)>90000)throw forbidden();
    let eventData:unknown;
    try{eventData=JSON.parse(body);}catch{throw forbidden();}
    const {slot,event,disconnect}=z.object({slot:slotId,event:z.string().regex(/^[a-f0-9]{32}$/),disconnect:z.literal(true).optional()}).strict().parse(eventData);
    const [row]=await sql<Connection[]>`select slot,host,revision,bridge,encrypted_key,published from woo_connections where slot=${slot}`;
    const secret=row&&key(deps,row);
    if(!secret||!sameText(createHmac('sha256',secret).update('event.'+when+'.'+body).digest('hex'),c.req.header('x-tc-signature')??''))throw forbidden();
    const result=await sql`insert into woo_events values(${slot},${event},${now()}) on conflict do nothing`;
    if(result.count){
      if(disconnect&&!row.bridge)await revoke(slot,row.revision);
      else {
        await sql`update woo_connections set due=${now()} where slot=${slot}`;
        void refreshShop(deps,slot).catch(()=>deps.log('Woo refresh deferred'));
      }
    }
    return c.json({ok:true});
  });
  async function revoke(slot:string,revision:number){
    await sql`update woo_connections set encrypted_key=null,code_hash=null,expires=null,published=false,
      catalog=null,synced=null,problem=null,revision=revision+1,lease=null,lease_until=null
      where slot=${slot} and not bridge and revision=${revision}`;
  }
  app.post('/admin/woo/:slot/:action',async c=>{
    requireAdmin(c);
    const slot=slotId.parse(c.req.param('slot')),action=z.enum(['refresh','publish','pause','revoke']).parse(c.req.param('action'));
    const [row]=await sql`select bridge,revision from woo_connections where slot=${slot}`;
    if(!row)throw notFound();
    if(action==='revoke'){
      if(row.bridge)throw forbidden();
      await revoke(slot,row.revision);
    }else if(action==='pause')await sql`update woo_connections set published=false where slot=${slot}`;
    else{
      if(!(await refreshShop(deps,slot)))throw conflict('refresh','Check the plugin, HTTPS connection and collection settings. Retry after any current refresh.');
      if(action==='publish')await sql`update woo_connections set published=true where slot=${slot} and revision=${row.revision} and catalog is not null`;
    }
    return c.json({ok:true});
  });
};
