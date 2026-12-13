// Local-only API. The demo has no SMTP, payment credentials or persistent DB.
import { serve } from '@hono/node-server';
import { randomBytes } from 'node:crypto';
import { createApp } from '../src/app.ts';
import { userFor, PREVIEW_VENDOR_EMAIL } from '../src/auth.ts';
import { loadConfig } from '../src/config.ts';
import { openDatabase } from '../src/db.ts';
import { migrate } from '../src/migrate.ts';
import { routes } from '../src/routes.ts';
import { fakePaystack } from '../test/fake-paystack.ts';
import { diningFixture } from './dining-fixture.ts';

export async function previewKitchen(origin: string) {
  const config = loadConfig({
    TRADECITY_PREVIEW: 'on', PAYSTACK_BASE_URL: 'http://standin:8788',
    PAYSTACK_SECRET_KEY: 'sk_test_tradecity_preview', PUBLIC_ORIGIN: origin,
    KEY_ENCRYPTION_KEY: randomBytes(32).toString('base64'),
  });
  const db = await openDatabase({ databaseUrl:null, memory:true });
  await migrate(db.sql);
  await db.sql.begin(async tx => {
    const owner = await userFor(tx, {channel:'email',email:PREVIEW_VENDOR_EMAIL});
    await diningFixture(tx,owner.id);
  });
  const pay = fakePaystack(), muted = {async send(){}};
  const app = createApp({
    sql:db.sql, config, now:()=>new Date(), log:console.log,
    sms:muted,mail:muted,loginMail:muted,paystack:pay.factory,
    async testPayment(reference){
      if(!pay.transactions.has(reference))return false;
      pay.pay(reference);return true;
    },
  }, routes);
  const server = serve({fetch:app.fetch,hostname:'127.0.0.1',port:0});
  await new Promise<void>((resolve,reject)=>{server.once('listening',resolve);server.once('error',reject);});
  const address=server.address();
  if(!address||typeof address==='string')throw new Error('Missing local address');
  return {origin:'http://127.0.0.1:'+address.port,async close(){server.close();await db.close();}};
}
