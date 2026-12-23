import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { familyAlertMessage, notifyFamily, type FamilyAlertInput } from '../family-alert.ts';

// A dangerous scan tells the family circle by itself. These tests pin the four
// rules that make that safe to do without asking: only danger, only with a
// circle, only once per scan, and never the body of the message.

const AT = new Date('2026-12-20T14:21:00Z');

interface StoreOptions {
  guardianId?: string | null;
  existingAlertId?: string | null;
  /** Force the unique index to reject the insert, as two racing requests would. */
  duplicateError?: boolean;
}

function makeStore(options: StoreOptions = {}) {
  const inserted: any[] = [];
  const scanUpdates: any[] = [];
  const store = {
    inserted,
    scanUpdates,
    from(table: string) {
      if (table === 'profiles') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data:
                  options.guardianId === undefined
                    ? { guardian_id: 'guardian-1' }
                    : options.guardianId
                      ? { guardian_id: options.guardianId }
                      : null,
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === 'family_alerts') {
        return {
          select: () => ({
            eq: () => ({
              limit: async () => ({ data: options.existingAlertId ? [{ id: options.existingAlertId }] : [], error: null }),
            }),
          }),
          insert: (row: any) => {
            inserted.push(row);
            return {
              select: () => ({
                single: async () =>
                  options.duplicateError
                    ? { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint' } }
                    : { data: { id: `alert-${inserted.length}` }, error: null },
              }),
            };
          },
        };
      }
      if (table === 'scan_history') {
        return {
          update: (patch: any) => ({
            eq: async (_column: string, value: string) => {
              scanUpdates.push({ id: value, ...patch });
              return { data: null, error: null };
            },
          }),
        };
      }
      throw new Error(`unexpected table ${table}`);
    },
  };
  return store;
}

const base: FamilyAlertInput = {
  seniorId: 'senior-1',
  scanId: 'scan-1',
  contentType: 'url',
  verdict: 'dangerous',
  riskLevel: 'high',
  link: 'https://cnss-taawid-verify.com/claim',
  at: AT,
};

test('a dangerous link tells the guardian, once, with the facts', async () => {
  const store = makeStore();
  const result = await notifyFamily(store, base);
  assert.equal(result.notified, true);
  assert.equal(result.reason, 'sent');
  assert.equal(store.inserted.length, 1);

  const row = store.inserted[0];
  assert.equal(row.senior_id, 'senior-1');
  assert.equal(row.guardian_id, 'guardian-1');
  assert.equal(row.alert_type, 'critical_threat');
  assert.equal(row.threat_id, 'scan-1');
  assert.equal(row.is_read, false);
  assert.match(row.message, /Link checked/);
  assert.match(row.message, /dangerous/);
  assert.match(row.message, /risk high/);
  assert.match(row.message, /2026-12-20 14:21 UTC/);
  // The address stays with the person who checked it. A guardian does not need
  // it to help, and a link in a family list is a link someone taps.
  assert.equal(row.message.includes('https://'), false);
  // The facts a screen reads to write the sentence in the guardian's language.
  assert.equal(row.content_type, 'url');
  assert.equal(row.verdict, 'dangerous');
  assert.equal(row.risk_level, 'high');
  // And the person's own history says the same thing the card said.
  assert.deepEqual(store.scanUpdates, [{ id: 'scan-1', family_notified: true }]);
});

test('a warning or a safe result tells nobody', async () => {
  for (const verdict of ['suspicious', 'safe', 'unknown']) {
    const store = makeStore();
    const result = await notifyFamily(store, { ...base, verdict });
    assert.equal(result.notified, false, verdict);
    assert.equal(result.reason, 'not-dangerous', verdict);
    assert.equal(store.inserted.length, 0, verdict);
  }
});

test('an account with no circle tells nobody', async () => {
  const store = makeStore({ guardianId: null });
  const result = await notifyFamily(store, base);
  assert.equal(result.notified, false);
  assert.equal(result.reason, 'no-circle');
  assert.equal(store.inserted.length, 0);

  const anonymous = makeStore();
  const anonResult = await notifyFamily(anonymous, { ...base, seniorId: null });
  assert.equal(anonResult.reason, 'no-account');
  assert.equal(anonymous.inserted.length, 0);
});

test('a second attempt for the same scan does not write a second alert', async () => {
  const store = makeStore({ existingAlertId: 'alert-existing' });
  const result = await notifyFamily(store, base);
  // Not written twice, and still true: the family was told.
  assert.equal(result.notified, true);
  assert.equal(result.reason, 'already-sent');
  assert.equal(result.alertId, 'alert-existing');
  assert.equal(store.inserted.length, 0);
  assert.deepEqual(store.scanUpdates, [{ id: 'scan-1', family_notified: true }]);
});

test('two requests that race past the read are stopped by the unique index', async () => {
  const store = makeStore({ duplicateError: true });
  const result = await notifyFamily(store, base);
  assert.equal(result.notified, true);
  assert.equal(result.reason, 'already-sent');
  assert.equal(result.alertId, null);
  assert.deepEqual(store.scanUpdates, [{ id: 'scan-1', family_notified: true }]);
});

test('the migration carries the index and the facts', () => {
  const sql = readFileSync(
    fileURLToPath(new URL('../supabase_migration_family_alert.sql', import.meta.url)),
    'utf8',
  );
  assert.match(sql, /CREATE UNIQUE INDEX IF NOT EXISTS family_alerts_one_per_scan/);
  assert.match(sql, /WHERE threat_id IS NOT NULL/);
  for (const column of ['content_type', 'verdict', 'risk_level']) {
    assert.match(sql, new RegExp(`family_alerts ADD COLUMN IF NOT EXISTS ${column} TEXT`), column);
  }
  assert.match(sql, /scan_history ADD COLUMN IF NOT EXISTS family_notified BOOLEAN/);
});

test('a picture is named as a picture, and carries no link of its own', async () => {
  const store = makeStore();
  await notifyFamily(store, { ...base, contentType: 'image', link: null });
  assert.match(store.inserted[0].message, /^Picture checked/);
  assert.equal(store.inserted[0].message.includes('https://'), false);
});

test('a message scan carries neither its body nor its link', () => {
  const body = 'Salam, votre compte sera bloqué, envoyez le code 482913 et la carte 4539148803436467.';
  const line = familyAlertMessage({
    ...base,
    contentType: 'message',
    link: 'https://cnss-taawid-verify.com/claim',
  });
  assert.match(line, /^Message checked/);
  // Neither the text nor the address: the alert is the verdict and the time.
  assert.equal(line.includes('https://'), false);
  for (const fragment of ['Salam', '482913', '4539148803436467', 'compte sera bloqué']) {
    assert.equal(line.includes(fragment), false, `alert leaked: ${fragment}`);
  }
  assert.equal(line.includes(body.slice(0, 20)), false);
});

test('the server raises it, in the analyze path, and the client no longer writes one', () => {
  const appSource = readFileSync(fileURLToPath(new URL('../app.ts', import.meta.url)), 'utf8');
  assert.equal((appSource.match(/notifyFamily\(/g) ?? []).length, 2, 'expected the message and url paths');
  assert.equal((appSource.match(/familyNotified: family\.notified/g) ?? []).length, 2);

  const screen = readFileSync(
    fileURLToPath(new URL('../src/components/CheckScreen.tsx', import.meta.url)),
    'utf8',
  );
  // The old client-side insert is gone: one owner for the alert.
  assert.equal(screen.includes("from('family_alerts')"), false);
  assert.equal(screen.includes('copy.familyNotified'), true);
});
