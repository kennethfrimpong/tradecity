import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import sharp from 'sharp';
import { testApp } from './helpers.ts';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1]);
const photo = (bytes: Buffer, name = 'p.jpg', type = 'image/jpeg') => { const f = new FormData(); f.append('file', new File([new Uint8Array(bytes)], name, { type })); return f; };

describe('onboarding and stores', () => {
  let t: Awaited<ReturnType<typeof testApp>>;
  let admin: Awaited<ReturnType<typeof t.signIn>>, afia: Awaited<ReturnType<typeof t.signIn>>, efe: Awaited<ReturnType<typeof t.signIn>>;
  let afiaId: number, efeId: number;
  before(async () => {
    t = await testApp();
    admin = await t.signIn('0200000001', { admin: true });
  });
  after(async () => { await t.close(); });

  it('only admins onboard vendors', async () => {
    const someone = await t.signIn('0200000099');
    const res = await someone.post('/api/admin/vendors', { businessName: 'X', displayName: 'X', commissionBps: 500, feeBearer: 'vendor', owner: '0200000099' });
    assert.equal(res.status, 403);
    assert.equal((await t.person().get('/api/admin/vendors')).status, 401);
  });

  it('onboards a vendor into a shop slot and tells the owner', async () => {
    const res = await admin.post('/api/admin/vendors', {
      businessName: 'Afia Mensah Produce Ent.', displayName: 'Afia’s Fresh Produce', tagline: 'From the farm this morning',
      category: 'Produce', slot: 'produce-mat', commissionBps: 500, feeBearer: 'vendor', owner: '024 555 0001',
    });
    assert.equal(res.status, 201);
    afiaId = res.body.id;
    assert.equal(res.body.slug, 'afias-fresh-produce');
    const invite = t.sent.sms.find(m => m.to === '+233245550001')!;
    assert.match(invite.text, /owner of Afia’s Fresh Produce/);
    assert.match(invite.text, /vendor\.html/);
    afia = await t.signIn('0245550001');
    const me = await afia.get('/api/auth/me');
    assert.deepEqual(me.body.vendors.map((v: any) => [v.id, v.role]), [[afiaId, 'owner']]);
  });

  it('gives each shop slot to one vendor only', async () => {
    const res = await admin.post('/api/admin/vendors', { businessName: 'B', displayName: 'B', slot: 'produce-mat', commissionBps: 0, feeBearer: 'vendor', owner: 'b@example.com' });
    assert.equal(res.status, 409);
    const efeRes = await admin.post('/api/admin/vendors', { businessName: 'Efe Prints', displayName: 'Efe’s Prints', slot: 'cotton-mat', commissionBps: 700, feeBearer: 'tradecity', owner: 'efe@example.com' });
    efeId = efeRes.body.id;
    efe = await t.signIn('efe@example.com');
    const move = await admin.patch(`/api/admin/vendors/${efeId}`, { slot: 'produce-mat' });
    assert.equal(move.status, 409);
  });

  it('lets vendors manage products, and only their own', async () => {
    const created = await afia.post(`/api/vendor/${afiaId}/products`, { name: 'Garden eggs', unit: 'Small bowl', price: 800, stock: 20 });
    assert.equal(created.status, 201);
    const tomatoes = await afia.post(`/api/vendor/${afiaId}/products`, { name: 'Tomatoes', unit: 'One heap', price: 1200 });
    const patched = await afia.patch(`/api/vendor/${afiaId}/products/${tomatoes.body.id}`, { price: 1250, stock: null });
    assert.equal(patched.status, 200);
    const list = await afia.get(`/api/vendor/${afiaId}/products`);
    assert.deepEqual(list.body.products.map((p: any) => [p.name, p.price, p.stock]), [['Garden eggs', 800, 20], ['Tomatoes', 1250, null]]);
    // Efe can't see or touch Afia's store.
    assert.equal((await efe.get(`/api/vendor/${afiaId}/products`)).status, 403);
    assert.equal((await efe.patch(`/api/vendor/${afiaId}/products/${tomatoes.body.id}`, { price: 1 })).status, 403);
    assert.equal((await efe.patch(`/api/vendor/${efeId}/products/${tomatoes.body.id}`, { price: 1 })).status, 404);
    assert.equal((await efe.patch(`/api/vendor/${afiaId}/settings`, { pickupEnabled: false })).status, 403);
    // Bad input is refused with a reason.
    const bad = await afia.post(`/api/vendor/${afiaId}/products`, { name: 'Free', price: 0 });
    assert.equal(bad.status, 400);
    assert.equal(bad.body.field, 'price');
  });

  it('accepts real photos only, and only the store’s own on its products', async () => {
    const fake = await afia.post(`/api/vendor/${afiaId}/media`, photo(Buffer.from('<svg onload=alert(1)>'), 'x.jpg'));
    assert.equal(fake.status, 400);
    assert.equal(fake.body.error, 'not_image');
    const up = await afia.post(`/api/vendor/${afiaId}/media`, photo(JPEG));
    assert.equal(up.status, 201);
    const served = await t.person().get(up.body.url);
    assert.equal(served.status, 200);
    assert.equal(served.headers.get('content-type'), 'image/jpeg');
    assert.equal(served.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(served.headers.get('cache-control'), 'public, max-age=31536000, immutable');
    const efesPhoto = await efe.post(`/api/vendor/${efeId}/media`, photo(JPEG));
    const products = (await afia.get(`/api/vendor/${afiaId}/products`)).body.products;
    assert.equal((await afia.patch(`/api/vendor/${afiaId}/products/${products[0].id}`, { photo: efesPhoto.body.id })).status, 400);
    assert.equal((await afia.patch(`/api/vendor/${afiaId}/products/${products[0].id}`, { photo: up.body.id })).status, 200);
  });

  it('serves reusable WebP thumbnails for uploads and keeps account responses private', async () => {
    const original = await sharp({ create: { width: 960, height: 720, channels: 3, background: '#443755' } }).png().toBuffer();
    const up = await afia.post(`/api/vendor/${afiaId}/media`, photo(original, 'store.png', 'image/png'));
    assert.equal(up.status, 201);
    const first = await t.app.request(up.body.url + '?size=480');
    assert.equal(first.status, 200);
    assert.equal(first.headers.get('content-type'), 'image/webp');
    assert.equal(first.headers.get('cache-control'), 'public, max-age=31536000, immutable');
    const bytes = Buffer.from(await first.arrayBuffer());
    const { width, height } = await sharp(bytes).metadata();
    assert.deepEqual([width, height], [480, 360]);
    const again = await t.app.request(up.body.url + '?size=480');
    assert.deepEqual(Buffer.from(await again.arrayBuffer()), bytes);
    assert.equal((await t.app.request(up.body.url)).headers.get('content-type'), 'image/png');
    assert.equal((await afia.get('/api/auth/me')).headers.get('cache-control'), 'no-store');
  });

  it('sets store hours, pickup and delivery zones', async () => {
    assert.equal((await afia.patch(`/api/vendor/${afiaId}/settings`, {
      pickupAddress: 'Market Lane, stall 4', hours: { mon: [['07:00', '18:00']] }, notifyPhone: '0245550001', deliveryEnabled: true,
    })).status, 200);
    const zone = await afia.post(`/api/vendor/${afiaId}/zones`, { name: 'Osu', fee: 1500, eta: 'Within 2 hours' });
    assert.equal(zone.status, 201);
    const view = await afia.get(`/api/vendor/${afiaId}`);
    assert.equal(view.body.store.pickup.address, 'Market Lane, stall 4');
    assert.equal(view.body.notifyPhone, '+233245550001');
    assert.deepEqual(view.body.store.delivery.zones.map((z: any) => [z.name, z.fee]), [['Osu', 1500]]);
    const badHours = await afia.patch(`/api/vendor/${afiaId}/settings`, { hours: { mon: [['7am', '6pm']] } });
    assert.equal(badHours.status, 400);
  });

  it('won’t go live until the store is ready, then shows it to the game', async () => {
    const early = await admin.patch(`/api/admin/vendors/${afiaId}`, { status: 'live' });
    assert.equal(early.status, 409);
    assert.match(early.body.message, /payout details/);
    assert.equal((await t.person().get('/api/stores')).body.stores.length, 0);
    const payout = await admin.put(`/api/admin/vendors/${afiaId}/payout`, { mode: 'managed', method: 'momo', accountName: 'Afia Mensah', accountNumber: '0245550001', provider: 'MTN' });
    assert.equal(payout.status, 200);
    assert.equal((await admin.patch(`/api/admin/vendors/${afiaId}`, { status: 'live' })).status, 200);
    const stores = (await t.person().get('/api/stores')).body.stores;
    assert.equal(stores.length, 1);
    assert.equal(stores[0].slot, 'produce-mat');
    assert.equal(stores[0].name, 'Afia’s Fresh Produce');
    assert.equal(stores[0].products.length, 2);
    assert.match(stores[0].products[0].photo, /^\/api\/media\//);
    assert.equal(stores[0].payoutMode, undefined);
  });

  it('publishes only a store’s explicitly declared service area', async () => {
    const path = `/api/vendor/${afiaId}/settings`;
    const publicStore = async () => (await t.person().get('/api/stores')).body.stores[0];
    assert.equal((await publicStore()).serviceArea, null);
    assert.equal((await efe.patch(path, { serviceArea: { scope: 'global' } })).status, 403);
    assert.equal((await afia.patch(path, { serviceArea: { scope: 'city', name: ' ' } })).status, 400);
    for (const serviceArea of [{ scope: 'global' }, { scope: 'country', name: 'Ghana' }, { scope: 'city', name: 'Accra' }, null]) {
      assert.equal((await afia.patch(path, { serviceArea })).status, 200);
      assert.deepEqual((await publicStore()).serviceArea, serviceArea);
    }
    assert.deepEqual((await publicStore()).delivery.zones.map((zone: { name: string }) => zone.name), ['Osu']);
  });

  it('sets up split payouts through a Paystack subaccount', async () => {
    const banks = await admin.get('/api/admin/paystack/banks?type=mobile_money');
    assert.ok(banks.body.banks.some((b: any) => b.code === 'MTN'));
    const res = await admin.put(`/api/admin/vendors/${efeId}/payout`, { mode: 'split', bankCode: 'MTN', accountNumber: '0551234567' });
    assert.equal(res.status, 200);
    assert.equal(res.body.subaccount, 'ACCT_1');
    assert.equal(res.body.accountName, 'TEST ACCOUNT 4567');
    assert.equal(t.paystack.subaccounts[0].key, 'sk_test_tradecity');
  });

  it('stores an own-Paystack vendor’s secret key encrypted, and checks it first', async () => {
    const wrongMode = await admin.put(`/api/admin/vendors/${efeId}/payout`, { mode: 'own', publicKey: 'pk_live_abcdefghijkl', secretKey: 'sk_live_abcdefghijkl' });
    assert.equal(wrongMode.status, 400);
    assert.equal(wrongMode.body.error, 'key_mode');
    const res = await admin.put(`/api/admin/vendors/${efeId}/payout`, { mode: 'own', publicKey: 'pk_test_abcdefghijkl', secretKey: 'sk_test_efesownsecret1' });
    assert.equal(res.status, 200);
    assert.match(res.body.webhookUrl, /^http:\/\/localhost:5173\/api\/webhooks\/paystack\/[\w-]{20,}$/);
    const [row] = await t.sql`select own_secret_enc from vendors where id = ${efeId}`;
    assert.ok(!row.own_secret_enc.includes('efesownsecret'));
    const list = await admin.get('/api/admin/vendors');
    assert.ok(!JSON.stringify(list.body).includes('efesownsecret'));
    assert.ok(!JSON.stringify(t.logs).includes('efesownsecret'));
  });

  it('keeps vendor applications closed', async () => {
    const res = await afia.post('/api/applications', { businessName: 'New shop' });
    assert.equal(res.status, 404);
    assert.equal(res.body.error, 'closed');
  });
});

describe('applications when open', () => {
  it('accepts an application from a signed-in person', async () => {
    const t = await testApp({ VENDOR_APPLICATIONS: 'on' });
    const p = await t.signIn('0249998888');
    assert.equal((await p.post('/api/applications', { businessName: 'Kwame Kicks', location: 'Osu' })).status, 201);
    const admin = await t.signIn('0200000001', { admin: true });
    assert.equal((await admin.get('/api/admin/applications')).body.applications.length, 1);
    await t.close();
  });
});
