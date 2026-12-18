import {cityPaystack,cityPaystackRoutes,verifyCityPayment} from './city-paystack.ts';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Route } from './app.ts';
import type { Sql, Tx } from './db.ts';
import { limit, requireUser } from './auth.ts';
import { conflict, forbidden, HttpError, notFound } from './lib/errors.ts';
import { readableCode, sameText } from './lib/secrets.ts';
import { xsollaSettings } from './xsolla.ts';

const code = z.string().regex(/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{10}$/);
const settings = z.object({
  hour: z.union([z.literal(8),z.literal(14),z.literal(18),z.literal(21.5)]),
  meetingSpot: z.enum(['mall-crossing','games-terrace','maze-gate','garden-pavilion','palm-court']),
});
const reservation = z.discriminatedUnion('kind',[
  z.object({kind:z.literal('private-city'),pass:z.string().regex(/^(?:\d{1,20}|ps-[0-9a-f-]{36})$/),settings}),
  z.object({kind:z.literal('clubhouse'),settings}),
]);

export async function clubhouseThrough(sql:Sql|Tx, userId:number, mode:boolean|null) {
  const [row]=await sql<{paid_through:Date|null}[]>`select max(paid_through) as paid_through from xsolla_payments
    where paystack_test is not distinct from ${mode} and user_id=${userId} and product='clubhouse' and paid_at is not null and refunded_at is null`;
  return row?.paid_through ?? null;
}

export const paidCityRoutes:Route=(app,deps)=>{
  const {sql,config,now}=deps;
  cityPaystackRoutes(app,deps);
  const paystack=cityPaystack(config);
  const mode=paystack?.sandbox??null;
  const provider=paystack??xsollaSettings(config);
  const requireHosting=()=>{if (!provider) throw new HttpError(503,'hosting_unavailable','Hosting is unavailable.');};
  app.get('/cities/status',c=>c.json({enabled:Boolean(provider),...(paystack?{provider:'paystack'}:{}),sandbox:provider?.sandbox ?? false}));
  app.get('/cities/me',async c=>{
    requireHosting();
    const user=requireUser(c), checkout=z.uuid().optional().parse(c.req.query('checkout'));
    c.header('Cache-Control','private, no-store');
    let verification;
    if(checkout&&paystack){
      await limit(sql,deps,'city-verify:'+user.id,45,60000);
      verification=await verifyCityPayment(deps,'ps-'+checkout,user.id);
    }
    const at=now();
    const [passes,cities,through,cancellations,payments]=await Promise.all([
      sql`select p.transaction_id as id from xsolla_payments p left join paid_cities c on p.transaction_id=c.pass_id
        where p.paystack_test is not distinct from ${mode} and p.user_id=${user.id} and p.product='private-city' and p.paid_at is not null and p.refunded_at is null and c.id is null order by p.paid_at`,
      sql`select c.id,c.code,c.kind,c.settings,c.expires_at as "expiresAt",c.ended_at as "endedAt"
        from paid_cities c left join xsolla_payments p on c.pass_id=p.transaction_id
        where c.owner_id=${user.id} and (c.kind='clubhouse' or (p.paystack_test is not distinct from ${mode} and p.refunded_at is null and c.ended_at is null and c.expires_at>${at}))
        order by c.opens_at desc`,
      clubhouseThrough(sql,user.id,mode),
      sql`select 1 from xsolla_payments p join xsolla_subscription_cancellations x on x.subscription_id=p.subscription_id
        where p.paystack_test is not distinct from ${mode} and p.user_id=${user.id} and p.paid_through>${at} and p.refunded_at is null`,
      checkout&&paystack?sql<{refunded_at:Date|null;paid_at:Date|null}[]>`select refunded_at,paid_at from xsolla_payments where paystack_test is not distinct from ${mode} and transaction_id=${'ps-'+checkout} and user_id=${user.id}`:
      checkout ? sql<{refunded_at:Date|null;paid_at:Date|null}[]>`select p.refunded_at,p.paid_at
        from xsolla_checkouts c join xsolla_payments p on p.checkout_id=c.id where c.id=${checkout} and c.user_id=${user.id}` : [],
    ]);
    const paid=payments[0];
    return c.json({passes,cities,sandbox:provider?.sandbox ?? false,clubhouse:{through,active:Boolean(through && through>at),canceled:cancellations.length>0},
      checkout:checkout ? paid?.refunded_at ? 'refunded' : paid?.paid_at ? 'paid' : verification??'pending' : null});
  });

  app.post('/cities',async c=>{
    requireHosting();
    const user=requireUser(c), input=reservation.parse(await c.req.json());
    if ((process.env.BOUTIQUE_ROOM_KEY?.length ?? 0)<32) throw new HttpError(503,'hosting_unavailable','The room service is unavailable.');
    await limit(sql,deps,`paid-city:${user.id}`,20,60*60_000);
    const at=now(), id=randomUUID(), roomCode=readableCode(10);
    const city=await sql.begin(async tx=>{
      await tx`select id from users where id=${user.id} for update`;
      const data=tx.json(input.settings);
      if (input.kind==='private-city') {
        const [pass]=await tx`select transaction_id from xsolla_payments where paystack_test is not distinct from ${mode} and transaction_id=${input.pass}
          and user_id=${user.id} and product='private-city' and paid_at is not null and refunded_at is null`;
        if (!pass) throw forbidden('This pass is unavailable.');
        const expires=new Date(at.getTime()+86_400_000);
        const [created]=await tx`insert into paid_cities(id,code,owner_id,kind,pass_id,opens_at,expires_at,settings)
          values(${id},${roomCode},${user.id},'private-city',${input.pass},${at},${expires},${data})
          on conflict(pass_id) do nothing returning id,code,kind,settings,expires_at as "expiresAt"`;
        if (!created) throw conflict('pass_used','This pass has already been used.');
        return created;
      }
      const through=await clubhouseThrough(tx,user.id,mode);
      if (!through || through<=at) throw forbidden('An active Clubhouse subscription is required.');
      const [existing]=await tx`update paid_cities set settings=${data},ended_at=null
        where owner_id=${user.id} and kind='clubhouse' returning id,code,kind,settings`;
      if (existing) return existing;
      const [created]=await tx`insert into paid_cities(id,code,owner_id,kind,opens_at,settings)
        values(${id},${roomCode},${user.id},'clubhouse',${at},${data}) returning id,code,kind,settings`;
      return created;
    });
    return c.json(city,201);
  });

  app.post('/cities/:id/end',async c=>{
    requireHosting();
    const user=requireUser(c), id=z.uuid().parse(c.req.param('id'));
    const [record]=await sql`update paid_cities set ended_at=coalesce(ended_at,${now()}) where id=${id} and owner_id=${user.id} returning id`;
    if (!record) throw notFound('City not found.');
    return c.json({ok:true});
  });

  app.get('/internal/cities/:code',async c=>{
    requireHosting();
    const secret=process.env.BOUTIQUE_ROOM_KEY ?? '';
    if (secret.length<32 || !sameText(secret,c.req.header('x-tradecity-room-key') ?? '')) throw forbidden();
    const roomCode=code.parse(c.req.param('code'));
    const [record]=await sql<{owner_id:number;kind:string;settings:z.infer<typeof settings>;expires_at:Date|null;ended_at:Date|null;refunded_at:Date|null}[]>`
      select c.owner_id,c.kind,c.settings,c.expires_at,c.ended_at,p.refunded_at from paid_cities c
        left join xsolla_payments p on p.transaction_id=c.pass_id where c.code=${roomCode} and (c.kind='clubhouse' or p.paystack_test is not distinct from ${mode})`;
    if (!record || record.ended_at || record.refunded_at) throw notFound('This city is closed.');
    const expiresAt=record.kind==='clubhouse' ? await clubhouseThrough(sql,record.owner_id,mode) : record.expires_at;
    if (!expiresAt || expiresAt<=now()) throw notFound('This city has expired.');
    return c.json({code:roomCode,kind:record.kind,settings:record.settings,expiresAt});
  });
};
