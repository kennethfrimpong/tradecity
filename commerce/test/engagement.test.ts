import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { testApp } from './helpers.ts';

test('guest events deduplicate by session and appear only in the admin report', async () => {
  const app = await testApp();
  try {
    const guest = app.person();
    const admin = await app.signIn('analytics@example.test', { admin: true });
    const batch = {
      session: randomUUID(),
      events: [
        { kind: 'store_visit', entity: 'galleria-palm-pantry' },
        { kind: 'counter_open', entity: 'galleria-palm-pantry' },
        { kind: 'ad_impression', entity: 'mall-garden-gallery' },
      ],
    };
    assert.equal((await guest.get('/api/admin/engagement')).status, 401);
    assert.equal((await guest.post('/api/engagement', { session: 'invalid', events: batch.events })).status, 400);
    assert.equal((await guest.post('/api/engagement', batch)).status, 204);
    assert.equal((await guest.post('/api/engagement', batch)).status, 204);
    assert.equal((await guest.post('/api/engagement', { session: randomUUID(), events: [batch.events[2]] })).status, 204);
    const report = await admin.get('/api/admin/engagement?days=7');
    assert.equal(report.status, 200);
    assert.equal(report.body.series.length, 7);
    assert.deepEqual(report.body.entities.map(({ kind, count }: {kind: string; count: number}) => [kind, count]), [
      ['ad_impression', 2], ['counter_open', 1], ['store_visit', 1],
    ]);
    assert.equal(report.body.series.at(-1).ad_impression, 2);
    app.advance(8 * 86_400_000);
    assert.deepEqual((await admin.get('/api/admin/engagement?days=7')).body.entities, []);
    assert.equal((await admin.get('/api/admin/engagement?days=30')).body.entities.length, 3);
  } finally { await app.close(); }
});
