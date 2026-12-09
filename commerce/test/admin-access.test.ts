import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { test } from 'node:test';
import { testApp } from './helpers.ts';

test('Studio requires an Access token for this host, application and administrator', async t => {
  const host = 'admin.tradecity.app';
  const issuer = 'https://tradecity-test.cloudflareaccess.com';
  const audience = 'a'.repeat(64);
  const email = 'owner@example.test';
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const encoded = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  function accessToken(overrides: Record<string, unknown> = {}) {
    const claims = { email, iss: issuer, aud: [audience], exp: Math.floor(Date.now() / 1000) + 60, type: 'app', ...overrides };
    const input = [encoded({ alg: 'RS256', kid: 'test-key' }), encoded(claims)].join('.');
    return `${input}.${sign('RSA-SHA256', Buffer.from(input), privateKey).toString('base64url')}`;
  }
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    assert.equal(url, `${issuer}/cdn-cgi/access/certs`);
    return Response.json({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'test-key' }] });
  });
  const study = await testApp({ ADMIN_ACCESS_HOST: host, ADMIN_ACCESS_ISSUER: issuer, ADMIN_ACCESS_AUDIENCE: audience });
  try {
    const owner = await study.signIn(email, { admin: true });
    const read = (token?: string, hostname = host) => owner.call('GET', '/api/admin/vendors', undefined,
      { host: hostname, ...(token ? { 'cf-access-jwt-assertion': token } : {}) });
    assert.equal((await read()).status, 401);
    assert.equal((await read(accessToken({ aud: ['another-app'] }))).status, 401);
    assert.equal((await read(accessToken({ iss: 'https://somewhere-else.example' }))).status, 401);
    assert.equal((await read(accessToken({ exp: 1 }))).status, 401);
    assert.equal((await read(accessToken({ email: 'other@example.test' }))).status, 403);
    assert.equal((await read(accessToken(), 'tradecity.app')).status, 403);
    assert.equal((await read(accessToken())).status, 200);
  } finally {
    await study.close();
  }
});
