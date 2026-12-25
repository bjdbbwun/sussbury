import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { pushConfigured, pushPayloadFor, publicKey, sendToUser } from '../push.ts';
import { notifyFamily } from '../family-alert.ts';

// The family alert reaches the guardian's phone, and stops reaching a device the
// push service says is gone. What leaves carries no message text.

interface Row {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

function makeStore(rows: Row[]) {
  const deleted: string[] = [];
  return {
    deleted,
    from(table: string) {
      assert.equal(table, 'push_subscriptions');
      return {
        select: () => ({
          eq: async () => ({ data: rows, error: null }),
        }),
        delete: () => ({
          eq: async (_column: string, value: string) => {
            deleted.push(value);
            return { data: null, error: null };
          },
        }),
      };
    },
  };
}

test('the notification exists in all six languages and never carries a message', () => {
  const seen = new Set<string>();
  for (const language of ['ar', 'en', 'fr', 'es', 'de', 'nl']) {
    const payload = pushPayloadFor(language);
    assert.ok(payload.title.length > 0, language);
    assert.ok(payload.body.length > 0, language);
    // A tap lands on the family screen, where the alert is, never on the first
    // screen: making someone find the alert again is the opposite of an alert.
    assert.equal(payload.url, '/family');
    seen.add(payload.body);
  }
  assert.equal(seen.size, 6, 'a language fell back to another');
  // An unknown or missing language falls back to English rather than to nothing.
  assert.equal(pushPayloadFor(null).title, pushPayloadFor('en').title);
  assert.equal(pushPayloadFor('zz').title, pushPayloadFor('en').title);
});

test('every registered device is tried, and only a gone device is forgotten', async () => {
  const store = makeStore([
    { id: 'sub-1', endpoint: 'https://push.example/1', p256dh: 'k1', auth: 'a1' },
    { id: 'sub-2', endpoint: 'https://push.example/2', p256dh: 'k2', auth: 'a2' },
    { id: 'sub-3', endpoint: 'https://push.example/3', p256dh: 'k3', auth: 'a3' },
  ]);
  const sent: string[] = [];
  const result = await sendToUser(store, 'guardian-1', pushPayloadFor('ar'), async (subscription, payload) => {
    sent.push(subscription.endpoint);
    assert.ok(payload.includes('فحص'), 'the payload is the Arabic line');
    if (subscription.endpoint.endsWith('/2')) {
      const gone: any = new Error('gone');
      gone.statusCode = 410;
      throw gone;
    }
    if (subscription.endpoint.endsWith('/3')) {
      const flaky: any = new Error('busy');
      flaky.statusCode = 503;
      throw flaky;
    }
    return { ok: true };
  });

  assert.equal(sent.length, 3, 'every device was tried');
  assert.equal(result.sent, 1);
  assert.equal(result.removed, 1);
  assert.equal(result.failed, 1);
  // Only the 410 device is deleted: a busy push service is not a dead phone.
  assert.deepEqual(store.deleted, ['sub-2']);
});

test('no devices is not an error', async () => {
  const store = makeStore([]);
  const result = await sendToUser(store, 'guardian-1', pushPayloadFor('en'), async () => ({ ok: true }));
  assert.deepEqual(result, { sent: 0, removed: 0, failed: 0 });
});

test('push is off unless both keys are set', () => {
  assert.equal(pushConfigured({}), false);
  assert.equal(pushConfigured({ VAPID_PUBLIC_KEY: 'public' }), false);
  assert.equal(pushConfigured({ VAPID_PUBLIC_KEY: 'public', VAPID_PRIVATE_KEY: 'private' }), true);
  assert.equal(publicKey({}), null);
  assert.equal(publicKey({ VAPID_PUBLIC_KEY: ' public ' }), 'public');
});

test('the alert delivers once the row exists, and a failed push does not fail the alert', async () => {
  const inserted: any[] = [];
  const store: any = {
    from(table: string) {
      if (table === 'profiles') {
        return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { guardian_id: 'guardian-1' }, error: null }) }) }) };
      }
      if (table === 'family_alerts') {
        return {
          select: () => ({ eq: () => ({ limit: async () => ({ data: [], error: null }) }) }),
          insert: (row: any) => {
            inserted.push(row);
            return { select: () => ({ single: async () => ({ data: { id: 'alert-1' }, error: null }) }) };
          },
        };
      }
      return { update: () => ({ eq: async () => ({ data: null, error: null }) }) };
    },
  };

  const delivered: string[] = [];
  const result = await notifyFamily(store, {
    seniorId: 'senior-1',
    scanId: 'scan-1',
    contentType: 'url',
    verdict: 'dangerous',
    riskLevel: 'high',
    link: 'https://example.test/x',
    at: new Date('2026-12-20T14:21:00Z'),
    deliver: async (guardianId) => {
      delivered.push(guardianId);
      throw new Error('push service unavailable');
    },
  });

  assert.equal(result.notified, true);
  assert.equal(inserted.length, 1);
  assert.deepEqual(delivered, ['guardian-1'], 'the guardian was pushed once');
});

test('a warning never pushes', async () => {
  const delivered: string[] = [];
  const store: any = { from: () => ({ select: () => ({ eq: () => ({ limit: async () => ({ data: [], error: null }) }) }) }) };
  const result = await notifyFamily(store, {
    seniorId: 'senior-1',
    scanId: 'scan-1',
    contentType: 'url',
    verdict: 'suspicious',
    riskLevel: 'medium',
    deliver: async (guardianId) => { delivered.push(guardianId); },
  });
  assert.equal(result.notified, false);
  assert.deepEqual(delivered, []);
});

test('the family screen offers the device switch to anyone with a circle, however it was made', () => {
  // A trusted contact is written by the family screen; a linked senior carries
  // the guardian on its own profile. Only the second was counted, so a guardian
  // who added people from the family screen never saw the switch and the alert
  // had no device to reach.
  const source = readFileSync(new URL('../src/components/AlertDevice.tsx', import.meta.url), 'utf8');
  assert.match(source, /from\('trusted_contacts'\)[\s\S]{0,120}eq\('owner_id', user\.id\)/);
  // The linked half is the server's own list now, so this switch and the family
  // screen read one answer instead of two queries that could disagree.
  assert.match(source, /fetch\('\/api\/v1\/family\/alerts'/);
  assert.match(source, /circle > 0 \|\| \(contacts\.count \?\? 0\) > 0/);
});
