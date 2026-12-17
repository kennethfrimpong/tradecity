import {serviceCounts} from './service-counts.ts';
import { operationalLog } from './operational-log.ts';
// Starts the commerce API: config, database (migrated), providers, routes, background jobs.
import { serve } from '@hono/node-server';
import { createApp, type Deps } from './app.ts';
import { startJobs } from './jobs.ts';
import { loadConfig } from './config.ts';
import { openDatabase } from './db.ts';
import { migrate } from './migrate.ts';
import { mailDriver, smsDriver } from './notify.ts';
import { paystackClient } from './paystack/client.ts';
import { routes } from './routes.ts';

const config = loadConfig();
const db = await openDatabase(config);
await migrate(db.sql, console.log);
const log = (message: string, detail?: Record<string, unknown>) => console.log(operationalLog(message,detail));
const mutedMail = { async send() {} };
const loginMail = config.preview && !config.previewEmailAccounts ? mutedMail : mailDriver(config.email);
const deps: Deps = {
  sql: db.sql, config, log, now: () => new Date(),
  sms: config.preview ? { async send() {} } : smsDriver(config.sms),
  mail: config.preview ? mutedMail : loginMail,
  loginMail,
  paystack: paystackClient(config.paystackBaseUrl),
  testPayment: config.preview ? async reference => {
    const result = await fetch('http://standin:8788/dev/pay/' + encodeURIComponent(reference), {
      method: 'POST', signal: AbortSignal.timeout(6000),
    });
    return result.ok;
  } : undefined,
};
const app = createApp(deps, routes);
const stopJobs = startJobs(deps);
const host = process.env.HOST || '127.0.0.1';
const server = serve({ fetch: app.fetch, port: config.port, hostname: host }, info => {
  console.log(`tradecity commerce on http://${host}:${info.port}/api (${config.databaseUrl ? 'postgres' : 'embedded database'}, ${config.production ? 'production' : 'development'})`);
});
for (const signal of ['SIGTERM', 'SIGINT'] as const) process.on(signal, () => {
  stopJobs();
  server.close();
  serviceCounts(deps).flush().catch(()=>log('Final count flush failed'))
    .finally(()=>db.close()).finally(() => process.exit(0));
});
