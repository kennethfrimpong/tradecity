import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { commissionOf, cedis, vendorShare } from '../src/lib/money.ts';
import { decrypt, encrypt, paystackSignatureOk, readableCode } from '../src/lib/secrets.ts';
import { createHmac } from 'node:crypto';
import { testApp } from './helpers.ts';

describe('foundation', () => {
  let t: Awaited<ReturnType<typeof testApp>>;
  before(async () => { t = await testApp(); });
  after(async () => { await t.close(); });

  it('migrates and answers health', async () => {
    const res = await t.person().get('/api/health');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { ok: true });
    const tables = await t.sql<{ n: number }[]>`select count(*)::int as n from information_schema.tables where table_schema = 'public'`;
    assert.ok(tables[0].n >= 20);
  });

  it('refuses writes from another site, or without an Origin', async () => {
    const p = t.person();
    const foreign = await p.post('/api/anything', {}, { origin: 'https://evil.example' });
    assert.equal(foreign.status, 403);
    const res = await t.app.request('/api/anything', { method: 'POST', headers: { host: 'localhost:5173' } });
    assert.equal(res.status, 403);
  });
});

describe('money', () => {
  it('works in pesewas', () => {
    assert.equal(commissionOf(10_000, 500), 500);           // 5% of ₵100
    assert.equal(commissionOf(1_999, 750), 150);            // rounds to the nearest pesewa
    assert.equal(cedis(1250), '₵12.50');
    assert.equal(cedis(120000), '₵1,200');
    // ₵100 order, ₵5 commission, ₵1.95 Paystack fee
    assert.equal(vendorShare({ total: 10_000, commission: 500, fees: 195, feeBearer: 'vendor' }), 9305);
    assert.equal(vendorShare({ total: 10_000, commission: 500, fees: 195, feeBearer: 'tradecity' }), 9500);
  });
});

describe('secrets', () => {
  const key = Buffer.alloc(32, 3);
  it('encrypts vendor keys so they read back only with the right key', () => {
    const stored = encrypt(key, 'sk_test_abc');
    assert.notEqual(stored, 'sk_test_abc');
    assert.equal(decrypt(key, stored), 'sk_test_abc');
    assert.throws(() => decrypt(Buffer.alloc(32, 4), stored));
  });
  it('checks Paystack signatures', () => {
    const body = '{"event":"charge.success"}';
    const good = createHmac('sha512', 'sk_test_x').update(body).digest('hex');
    assert.ok(paystackSignatureOk('sk_test_x', body, good));
    assert.ok(!paystackSignatureOk('sk_test_x', body + ' ', good));
    assert.ok(!paystackSignatureOk('sk_test_y', body, good));
    assert.ok(!paystackSignatureOk('sk_test_x', body, undefined));
  });
  it('makes readable codes', () => {
    assert.match(readableCode(), /^[2-9A-HJ-NP-Z]{6}$/);
  });
});
