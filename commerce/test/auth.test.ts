import assert from 'node:assert/strict';
import { after, beforeEach, describe, it } from 'node:test';
import { parseAddress } from '../src/auth.ts';
import { testApp } from './helpers.ts';

describe('addresses', () => {
  it('reads Ghana numbers however they are typed', () => {
    for (const typed of ['024 123 4567', '0241234567', '241234567', '233241234567', '+233 24 123 4567', '(024) 123-4567'])
      assert.deepEqual(parseAddress(typed), { channel: 'sms', phone: '+233241234567' }, typed);
    assert.deepEqual(parseAddress(' Ama@Example.COM '), { channel: 'email', email: 'ama@example.com' });
  });
  it('sends non-Ghana numbers to email', () => {
    assert.throws(() => parseAddress('+44 7700 900123'), /Ghana numbers/);
    assert.throws(() => parseAddress('12345'), /Ghana numbers/);
    assert.throws(() => parseAddress('not@an'), /doesn’t look right/);
  });
});

describe('sign-in', () => {
  let t: Awaited<ReturnType<typeof testApp>>;
  beforeEach(async () => { await t?.close(); t = await testApp(); });
  after(async () => { await t.close(); });

  it('signs in by SMS code, and the session cookie works', async () => {
    const p = t.person();
    const start = await p.post('/api/auth/code', { address: '024 123 4567' });
    assert.equal(start.status, 200);
    assert.equal(start.body.channel, 'sms');
    assert.equal(start.body.sentTo, '+233 ••• ••567');
    assert.equal(t.sent.sms.length, 1);
    assert.equal(t.sent.sms[0].to, '+233241234567');
    const code = t.sent.sms[0].text.match(/\d{6}/)![0];
    const done = await p.post('/api/auth/verify', { address: '0241234567', code });
    assert.equal(done.status, 200);
    assert.equal(done.body.user.phone, '+233241234567');
    const cookie = done.headers.get('set-cookie')!;
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Lax/);
    const me = await p.get('/api/auth/me');
    assert.equal(me.body.user.id, done.body.user.id);
    // The code doesn't work twice.
    const again = await t.person().post('/api/auth/verify', { address: '0241234567', code });
    assert.equal(again.status, 400);
    assert.equal(again.body.error, 'code_expired');
  });

  it('signs in by email for people without a Ghana number', async () => {
    const p = await t.signIn('visitor@example.com');
    assert.equal(t.sent.mail.length, 1);
    const message = t.sent.mail[0];
    assert.match(message.subject, /^\d{6} is your TradeCity code$/);
    const code = message.text.match(/\d{6}/)![0];
    assert.ok(message.html);
    assert.ok(message.html.includes(`>${code}</p>`));
    assert.match(message.html, /prefers-color-scheme: dark/);
    assert.ok(message.html.includes('src="http://localhost:5173/assets/market-square.png"'));
    const imagePath = new URL(message.html.match(/<img src="([^"]+)"/)![1]);
    const image = await t.app.request(imagePath.href);
    assert.equal(image.status, 200);
    assert.equal(image.headers.get('content-type'), 'image/jpeg');
    assert.equal(image.headers.get('cache-control'), 'public, max-age=86400');
    assert.equal((await p.get('/api/auth/me')).body.user.email, 'visitor@example.com');
  });

  it('expires codes after 10 minutes', async () => {
    const p = t.person();
    await p.post('/api/auth/code', { address: '0201112222' });
    const code = t.sent.sms[0].text.match(/\d{6}/)![0];
    t.advance(10 * 60_000 + 1);
    const res = await p.post('/api/auth/verify', { address: '0201112222', code });
    assert.equal(res.body.error, 'code_expired');
  });

  it('allows five wrong tries, then stops', async () => {
    const p = t.person();
    await p.post('/api/auth/code', { address: '0201112222' });
    const real = t.sent.sms[0].text.match(/\d{6}/)![0];
    const wrong = real === '000000' ? '111111' : '000000';
    for (let i = 4; i >= 0; i--) {
      const res = await p.post('/api/auth/verify', { address: '0201112222', code: wrong });
      assert.equal(res.body.error, 'wrong_code');
      if (i) assert.match(res.body.message, new RegExp(`${i} tr`));
    }
    const locked = await p.post('/api/auth/verify', { address: '0201112222', code: real });
    assert.equal(locked.status, 429);
  });

  it('limits how often codes can be sent', async () => {
    const p = t.person();
    for (let i = 0; i < 3; i++) assert.equal((await p.post('/api/auth/code', { address: '0501234567' })).status, 200);
    assert.equal((await p.post('/api/auth/code', { address: '0501234567' })).status, 429);
    t.advance(10 * 60_000 + 1);
    assert.equal((await p.post('/api/auth/code', { address: '0501234567' })).status, 200);
  });

  it('signs out', async () => {
    const p = await t.signIn('0241234567');
    await p.post('/api/auth/signout');
    assert.equal((await p.get('/api/auth/me')).body.user, null);
  });

  it('expires sessions after 30 days', async () => {
    const p = await t.signIn('0241234567');
    t.advance(30 * 86_400_000 + 1);
    assert.equal((await p.get('/api/auth/me')).body.user, null);
  });

  it('keeps the code out of the logs', async () => {
    await t.signIn('0241234567');
    const code = t.sent.sms[0].text.match(/\d{6}/)![0];
    assert.ok(!JSON.stringify(t.logs).includes(code));
  });

  it('does not issue preview guest sessions in the regular app', async () => {
    assert.equal((await t.person().post('/api/auth/guest')).status, 404);
  });
});

it('issues a preview shopper session without accepting a requested vendor role or sending a code', async () => {
  const app = await testApp({ TRADECITY_PREVIEW: 'on', PAYSTACK_BASE_URL: 'http://standin:8788', PAYSTACK_SECRET_KEY: 'sk_test_tradecity_preview' });
  try {
    const person = app.person();
    const guest = await person.post('/api/auth/guest', { role: 'vendor' });
    assert.equal(guest.status, 200);
    assert.match(guest.body.user.email, /^shopper-.*@example\.test$/);
    assert.equal(guest.body.user.isAdmin, false);
    assert.deepEqual((await person.get('/api/auth/me')).body.vendors, []);
    assert.equal(app.sent.sms.length + app.sent.mail.length, 0);
  } finally {
    await app.close();
  }
});

it('enables verified email accounts without enabling live payments or turning demo shoppers into accounts', async () => {
  const app = await testApp({
    TRADECITY_PREVIEW: 'on',
    TRADECITY_PREVIEW_EMAIL_ACCOUNTS: 'on',
    PUBLIC_ORIGIN: 'https://tradecity.app',
    PAYSTACK_BASE_URL: 'http://standin:8788',
    PAYSTACK_SECRET_KEY: 'sk_test_tradecity_preview',
    EMAIL_DRIVER: 'smtp',
    SMTP_URL: 'smtp://example.test',
  });
  try {
    const guest = app.person();
    await guest.post('/api/auth/guest');
    assert.deepEqual((await guest.get('/api/player/profile')).body, { available: true, profile: null });
    assert.equal((await guest.put('/api/player/profile', { name: 'Ama', plate: 'regular' })).status, 403);
    assert.equal((await guest.put('/api/world-votes', { country: 'GH' })).status, 403);
    for (const address of ['0241234567', 'preview-vendor@example.test']) {
      assert.equal((await guest.post('/api/auth/code', { address })).status, 403);
      assert.equal((await guest.post('/api/auth/verify', { address, code: '123456' })).status, 403);
    }
    assert.equal(app.sent.sms.length + app.sent.mail.length, 0);

    const player = await app.signIn('player@example.com');
    const { body } = await player.get('/api/auth/me');
    assert.equal(body.preview, true);
    assert.equal(body.emailSignIn, true);
    assert.equal(body.user.email, 'player@example.com');
    assert.equal((await player.put('/api/player/profile', { name: 'Ama', plate: 'regular' })).status, 200);
    assert.equal((await player.put('/api/world-votes', { country: 'GH' })).status, 200);
    assert.deepEqual((await player.get('/api/cities/status')).body, { enabled: false, sandbox: false });
    assert.equal(app.sent.mail.length, 1);
  } finally {
    await app.close();
  }
});
