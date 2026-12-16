// Settings for the commerce service, read from the environment once at start-up.
// Secrets live only in the environment (.env locally, /opt/tradecity/.env on onerun).
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export interface Config {
  nkuto?:{url:string;secret:string;sandbox:boolean;privateOrigin?:boolean};
  shopify?:{domain:string;vendor:number;token:string;collection:string;checkoutHost:string};
  port: number;
  production: boolean;
  openingSoon: Set<string>;
  preview: boolean;
  legacyPreview?:boolean;
  previewEmailAccounts: boolean;
  publicOrigin: string;          // where the game and the dashboards are served from
  adminAccess?: { host: string; issuer: string; audience: string };
  databaseUrl: string | null;    // null → embedded PGlite in dataDir
  dataDir: string;
  keyEncryptionKey: Buffer;      // 32 bytes, for vendors' own Paystack keys
  paystackSecretKey: string | null;
  paystackBaseUrl: string;
  sms: { driver: 'console' | 'arkesel'; apiKey: string | null; sender: string };
  email: { driver: 'console' | 'smtp'; smtpUrl: string | null; from: string };
  uploadsDir: string;
  vendorApplications: boolean;
  orderExpiryMinutes: number;
  h5AdsPublisher: string | null;
}

function devSecret(dataDir: string): Buffer {
  const file = `${dataDir}/dev-secret`;
  if (!existsSync(file)) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, randomBytes(32).toString('base64'), { mode: 0o600 });
  }
  return Buffer.from(readFileSync(file, 'utf8').trim(), 'base64');
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const production = env.NODE_ENV === 'production';
  const preview = env.TRADECITY_PREVIEW === 'on';
  const dataDir = env.DATA_DIR || './data';
  const key = env.KEY_ENCRYPTION_KEY ? Buffer.from(env.KEY_ENCRYPTION_KEY, 'base64') : production ? null : devSecret(dataDir);
  if (!key || key.length !== 32) throw new Error('KEY_ENCRYPTION_KEY must be 32 bytes, base64 (openssl rand -base64 32)');
  const sms = (env.SMS_DRIVER || 'console') as Config['sms']['driver'];
  const email = (env.EMAIL_DRIVER || 'console') as Config['email']['driver'];
  const previewEmailAccounts = preview && env.TRADECITY_PREVIEW_EMAIL_ACCOUNTS === 'on';
  if (!['console', 'arkesel'].includes(sms)) throw new Error(`Unknown SMS_DRIVER ${sms}`);
  if (!['console', 'smtp'].includes(email)) throw new Error(`Unknown EMAIL_DRIVER ${email}`);
  if (previewEmailAccounts && (email !== 'smtp' || !env.SMTP_URL || !env.PUBLIC_ORIGIN?.startsWith('https://'))) {
    throw new Error('Preview email accounts require SMTP and an HTTPS public origin');
  }
  if (production && (sms === 'console' || email === 'console')) throw new Error('Production needs real SMS and email drivers');
  if (production && env.PAYSTACK_BASE_URL && env.PAYSTACK_BASE_URL !== 'https://api.paystack.co') throw new Error('Production talks to the real Paystack only');
  if (preview && (production || env.PAYSTACK_BASE_URL !== 'http://standin:8788' || env.PAYSTACK_SECRET_KEY !== 'sk_test_tradecity_preview')) {
    throw new Error('The friends preview requires the isolated payment stand-in');
  }
  const { ADMIN_ACCESS_HOST: host, ADMIN_ACCESS_ISSUER: issuer, ADMIN_ACCESS_AUDIENCE: audience } = env;
  let adminAccess: Config['adminAccess'];
  if (host || issuer || audience) {
    if (!host || !/^[a-z0-9.-]+$/.test(host) || !issuer || !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer) || !audience || !/^[a-f0-9]{64}$/.test(audience)) {
      throw new Error('Configure all Cloudflare Access settings together');
    }
    adminAccess = { host, issuer, audience };
  }
  let shopify:Config['shopify'];
  if(env.SHOPIFY_PREVIEW_DOMAIN){
    const domain=env.SHOPIFY_PREVIEW_DOMAIN;
    const checkoutHost=env.SHOPIFY_PREVIEW_CHECKOUT_HOST||domain;
    const vendor=Number(env.SHOPIFY_PREVIEW_VENDOR);
    const token=env.SHOPIFY_PREVIEW_STOREFRONT_TOKEN;
    const collection=env.SHOPIFY_PREVIEW_COLLECTION;
    if(!preview||!Number.isSafeInteger(vendor)||vendor<=0||!token||!collection||
      !/^[a-z0-9-]+$/.test(collection)||!/^[a-z0-9-]+\.myshopify\.com$/.test(domain)||
      !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(checkoutHost))throw Error('Check Shopify preview configuration');
    shopify={domain,checkoutHost,vendor,collection,token};
  }
  let nkuto:Config['nkuto'];
  if(env.NKUTO_CHECKOUT_URL||env.NKUTO_CHECKOUT_SECRET){
    const url=env.NKUTO_CHECKOUT_URL??'',secret=env.NKUTO_CHECKOUT_SECRET??'';
    const sandbox=env.NKUTO_CHECKOUT_SANDBOX==='on';
    // Only the signed merchant route may use live fulfilment on the email-verified public host.
    const live=env.NKUTO_CHECKOUT_LIVE==='on' && env.PUBLIC_ORIGIN==='https://tradecity.app' &&
      (production || previewEmailAccounts);
    const valid=sandbox&&!live?!production&&/^http:\/\/127\.0\.0\.1:\d+\/wp-json\/tc-haven\/v1\/checkout$/.test(url)
      :!sandbox&&live&&url==='https://nkutohaven.com/wp-json/tc-haven/v1/checkout';
    if(!valid||secret.trim().length<40||secret!==secret.trim())throw new Error('Check the Nkuto Haven connector configuration.');
    nkuto={url,secret,sandbox,privateOrigin:live&&env.NKUTO_CHECKOUT_PRIVATE==='on'};
  }
  const publisher = env.GOOGLE_H5_PUBLISHER_ID?.trim();
  return {
    nkuto,
    shopify,
    h5AdsPublisher: env.GOOGLE_H5_ADS === 'on' && publisher && /^ca-pub-\d{16}$/.test(publisher) ? publisher : null,
    port: Number(env.PORT) || 8787,
    production,
    openingSoon: new Set(['ama','sips-munchies']),
    preview,
    legacyPreview:preview&&!production&&env.LEGACY_STUDIO_DEMO==='on',
    previewEmailAccounts,
    adminAccess,
    publicOrigin: (env.PUBLIC_ORIGIN || 'http://localhost:5173').replace(/\/$/, ''),
    databaseUrl: env.DATABASE_URL || null,
    dataDir,
    keyEncryptionKey: key,
    paystackSecretKey: env.PAYSTACK_SECRET_KEY || null,
    paystackBaseUrl: env.PAYSTACK_BASE_URL || 'https://api.paystack.co',
    sms: { driver: sms, apiKey: env.ARKESEL_API_KEY || null, sender: env.SMS_SENDER || 'TradeCity' },
    email: { driver: email, smtpUrl: env.SMTP_URL || null, from: env.EMAIL_FROM || 'TradeCity <no-reply@example.com>' },
    uploadsDir: env.UPLOADS_DIR || './uploads',
    vendorApplications: env.VENDOR_APPLICATIONS === 'on',
    orderExpiryMinutes: Number(env.ORDER_EXPIRY_MINUTES) || 30,
  };
}

// The public city uses the shared preview stack for accounts. Its payment
// stand-in must remain confined to isolated test sites.
export function publicCity(config: Pick<Config,'publicOrigin'>) {
  return ['tradecity.app','www.tradecity.app'].includes(new URL(config.publicOrigin).hostname);
}
