import {cityPaystack} from './city-paystack.ts';
import {clubhouseThrough} from './paid-cities.ts';
import {xsollaSettings} from './xsolla.ts';
import {randomBytes} from 'node:crypto';
import {z} from 'zod';
import type {Route} from './app.ts';
import {limit,requireUser} from './auth.ts';
import {conflict,notFound,HttpError} from './lib/errors.ts';
import {grant} from './boutique.ts';

const code=z.string().trim().toUpperCase().regex(/^[A-F0-9]{12}$/);
const settings=z.strictObject({region:z.enum(['GH','NG']),stars:z.boolean(),bank:z.boolean(),side:z.boolean(),back:z.boolean()});
const save=z.union([
  z.strictObject({name:z.string().trim().min(2).max(24).regex(/^[\p{L}\p{M}\p{N} .'-]+$/u),settings}),
  z.strictObject({code})
]);
const missing=()=>notFound('No setup found. Check the code with its owner.');
export const houseRulesRoutes:Route=(app,deps)=>{
  const {sql,now,config}=deps;
  const path='/house-rules';
  const paystack=cityPaystack(config);
  const provider=paystack??xsollaSettings(config);
  const through=(user:number)=>clubhouseThrough(sql,user,paystack?.sandbox??null);
  app.use(path+'/*',async(c,next)=>{
    c.header('Cache-Control','private, no-store');
    const user=requireUser(c);
    const access=provider&&await through(user.id);
    if(!access||access<=now()||(process.env.BOUTIQUE_ROOM_KEY?.length??0)<32)
      throw new HttpError(403,'membership','An active Clubhouse membership is required.');
    await limit(sql,deps,'rules:'+user.id,45,60000);
    await next();
  });
  app.get(path+'/mine',async c=>{
    const owner=requireUser(c).id;
    return c.json({presets:await sql`select code,name,settings from house_rules where owner=${owner} order by created_at desc`});
  });
  app.post(path+'/save',async c=>{
    const owner=requireUser(c).id,data=save.parse(await c.req.json());
    await limit(sql,deps,'rules-save:'+owner,30,3600000);
    const entry=await sql.begin(async tx=>{
      await tx`select id from users where id=${owner} for update`;
      const [size]=await tx`select count(*)::int as n from house_rules where owner=${owner}`;
      if(size.n>=24)throw conflict('full','Remove a setup before adding more.');
      const source='code' in data?(await tx`select name,settings from house_rules where code=${data.code}`)[0]:data;
      if(!source)throw missing();
      const [row]=await tx`insert into house_rules(code,owner,name,settings)
        values(${randomBytes(6).toString('hex').toUpperCase()},${owner},${source.name},${tx.json(settings.parse(source.settings))})
        on conflict do nothing returning code,name,settings`;
      if(!row)throw conflict('duplicate','You already have a setup with that name.');
      return row;
    });
    return c.json(entry,201);
  });
  app.post(path+'/select',async c=>{
    const owner=requireUser(c).id,key=code.parse((await c.req.json()).code);
    const [row]=await sql`select name,settings from house_rules where owner=${owner} and code=${key}`;
    const until=await through(owner);
    if(!row||!until||until<=now())throw missing();
    const preset={name:row.name,...settings.parse(row.settings)};
    const expires=Math.min(until.getTime(),now().getTime()+10*60000);
    return c.json({preset,token:grant({kind:'house',account:owner,preset},expires),expires});
  });
  app.post(path+'/remove',async c=>{
    const owner=requireUser(c).id,key=code.parse((await c.req.json()).code);
    await sql`delete from house_rules where owner=${owner} and code=${key}`;
    return c.json({ok:true});
  });
};
