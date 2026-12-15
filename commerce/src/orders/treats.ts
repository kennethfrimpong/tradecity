import { z } from 'zod';
import type { Deps, Route } from '../app.ts';
import { clientIp, limit, requireUser } from '../auth.ts';
import { storeViews } from '../catalogue.ts';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors.ts';
import { decrypt, encrypt, readableCode, sha256, token } from '../lib/secrets.ts';

const positive = z.number().int().positive();
const invite = z.object({ token: z.string().regex(/^[\w-]{43}$/) });
const basket = z.object({ vendorId: positive, items: z.array(z.object({productId:positive,qty:positive.max(20)})).min(1).max(50) });
const destination = z.object({ fulfilment:z.enum(['pickup','delivery']), zoneId:positive.optional(),
  address:z.string().trim().max(300).optional(), contactPhone:z.string().trim().max(30) });
export const redeem = z.object({treatId:positive,expectedTotal:positive}).strict();
const gone = () => notFound('This invitation has expired, was cancelled or has already been used.');

async function kitchen(deps:Deps, vendorId:number) {
  const [store] = await storeViews(deps.sql, deps.now(), {vendorId,live:true});
  if (!store || deps.config.openingSoon.has('ama') || store.slot!=='ama' || !/^Waakye Wura\b/i.test(store.name) || !store.open || !store.acceptingOrders)
    throw conflict('closed','The kitchen isn’t taking orders right now.');
  return store;
}

export async function forCheckout(deps:Deps, senderId:number, id:number) {
  const [t] = await deps.sql`select items, vendor_id, private_details, fee from meal_treats
    where id=${id} and sender_id=${senderId} and expires_at>${deps.now()} and order_id is null and recipient_id is not null`;
  if (!t) throw gone();
  const details = destination.parse(JSON.parse(decrypt(deps.config.keyEncryptionKey, t.private_details)));
  return { vendorId:t.vendor_id, items:t.items, fee:t.fee, details };
}

export function treatRoutes(validatePhone:(s:string)=>string):Route {
  return (app,deps) => {
    const {sql,config} = deps;
    const key=config.keyEncryptionKey;
    function senderView(t:Record<string,unknown>) {
      return {id:t.id, items:t.items, expiresAt:t.expires_at, fulfilment:t.fulfilment,
        fee:t.fee, matchCode:t.match_code, token:t.recipient_id?null:decrypt(key,String(t.token_enc))};
    }
    // One outstanding meal per sender. Reopening checkout restores a waiting invitation.
    app.get('/orders/treats/current',async c=>{
      const user=requireUser(c);
      const [t]=await sql`select * from meal_treats where sender_id=${user.id} and expires_at>${deps.now()} and order_id is null order by id desc limit 1`;
      return c.json({treat:t?senderView(t):null});
    });
    app.post('/orders/treats/new',async c=>{
      const user=requireUser(c);
      await limit(sql,deps,'meal:'+user.id,10,3600000);
      await limit(sql,deps,'meal-ip:'+clientIp(c),40,3600000);
      const {vendorId,items}=basket.parse(await c.req.json());
      const store=await kitchen(deps,vendorId);
      const seen=new Set<number>();
      const lines=items.map(({productId,qty})=>{
        const p=store.products.find(p=>p.id===productId);
        if(!p||seen.has(productId)||(p.stock!==null&&p.stock<qty))throw badRequest('item','Please refresh your basket.');
        seen.add(productId);
        return {productId,qty,name:p.name,price:p.price};
      });
      const total=lines.reduce((n,p)=>n+p.qty*p.price,0);
      if(total<store.minOrder||!total)throw badRequest('min_order','Check the minimum order for this kitchen.');
      const raw=token(), expires=new Date(deps.now().getTime()+20*60000);
      const saved=await sql.begin(async tx=>{
        await tx`select id from users where id=${user.id} for update`;
        const [existing]=await tx`select id from meal_treats where sender_id=${user.id} and expires_at>${deps.now()} and order_id is null`;
        if(existing)throw conflict('waiting','Finish or cancel your current treat first.');
        const [t]=await tx`insert into meal_treats (sender_id,vendor_id,items,token_hash,token_enc,expires_at)
          values (${user.id},${vendorId},${tx.json(lines)}::jsonb,${sha256(raw)},${encrypt(key,raw)},${expires}) returning *`;
        return t;
      });
      return c.json({treat:senderView(saved)},201);
    });
    app.post('/orders/treats/cancel',async c=>{
      const user=requireUser(c), {id}=z.object({id:positive}).parse(await c.req.json());
      const rows=await sql`delete from meal_treats where id=${id} and sender_id=${user.id} and order_id is null returning id`;
      if(!rows.length)throw gone();
      return c.json({ok:true});
    });

    // The secret travels in a URL fragment and POST body, never in a path or query.
    app.post('/orders/treats/view',async c=>{
      const {token:raw}=invite.parse(await c.req.json());
      const [t]=await sql`select t.*,o.code,o.status from meal_treats t left join orders o on o.id=t.order_id
        where token_hash=${sha256(raw)} and (t.expires_at>${deps.now()} or t.order_id is not null)`;
      if(!t)throw gone();
      const user=c.get('user');
      if(t.sender_id===user?.id)throw forbidden('Open this link on your friend’s device or in a separate private browser.');
      if(t.recipient_id && t.recipient_id!==user?.id)throw gone();
      const store=t.order_id?null:await kitchen(deps,t.vendor_id);
      const [pickup]=t.order_id&&t.fulfilment==='pickup'
        ? await sql`select pickup_address as address from store_settings where vendor_id=${t.vendor_id}` : [];
      return c.json({items:t.items,preview:config.preview,expiresAt:t.expires_at,
        pickup:pickup??store?.pickup, zones:store?.delivery.enabled?store.delivery.zones:[],
        fulfilment:t.fulfilment,matchCode:t.match_code,code:t.code,status:t.status});
    });
    app.post('/orders/treats/accept',async c=>{
      const user=requireUser(c);
      await limit(sql,deps,'meal-accept:'+user.id,20,3600000);
      const {token:raw,...d}=invite.merge(destination).parse(await c.req.json());
      const hash=sha256(raw);
      const [t]=await sql`select vendor_id,sender_id from meal_treats where token_hash=${hash} and recipient_id is null and expires_at>${deps.now()}`;
      if(!t)throw gone();
      if(t.sender_id===user.id)throw forbidden('Only your friend can accept this meal.');
      const store=await kitchen(deps,t.vendor_id);
      const pickup=d.fulfilment==='pickup';
      const zone=store.delivery.zones.find(z=>z.id===d.zoneId);
      if(pickup?!store.pickup.enabled:!store.delivery.enabled||!zone)
        throw badRequest('fulfilment','Please choose an available collection option.');
      const address=pickup?undefined:config.preview?'12 Sample Street':d.address;
      if(!pickup&&(!address||address.length<5))throw badRequest('no_address','Enter your delivery address.');
      const details={fulfilment:d.fulfilment,zoneId:pickup?undefined:zone!.id,address,
        contactPhone:validatePhone(config.preview?'0200000000':d.contactPhone)};
      const rows=await sql`update meal_treats set recipient_id=${user.id}, private_details=${encrypt(key,JSON.stringify(details))},
        fulfilment=${d.fulfilment},fee=${pickup?0:zone!.fee},match_code=${readableCode(4)}
        where token_hash=${hash} and recipient_id is null and expires_at>${deps.now()} returning id`;
      if(!rows.length)throw gone();
      return c.json({ok:true});
    });
  };
}
