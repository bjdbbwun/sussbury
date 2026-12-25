// A submission leaves its shape behind and nothing else.

import test from 'node:test';
import assert from 'node:assert/strict';

import { submissionRow, mergeSighting } from '../src/lib/template/submission.ts';

const message =
  'CIH BANK: votre compte sera bloqué. Confirmez le code reçu par SMS sur https://cih-securite.xyz/verif avant 24h. Service client.';

test('the row carries the shape, the source and the date, and nothing else', () => {
  const row = submissionRow({ text: message, source: 'submitted', category: 'bank', at: '2026-12-25T00:00:00Z' });
  assert.ok(row);
  assert.deepEqual(Object.keys(row).sort(), ['category', 'fingerprint', 'first_seen', 'slots', 'source']);
});

test('no word of the message survives into the row', () => {
  const row = submissionRow({ text: message, source: 'submitted', category: 'bank', at: '2026-12-25T00:00:00Z' });
  assert.ok(row);
  const serialized = JSON.stringify(row).toLowerCase();
  // Every distinctive word of the message, its domain, its digits, and the
  // address: none of them may appear anywhere in what is stored.
  for (const secret of ['cih', 'bloqué', 'confirmez', 'securite.xyz', 'service', '24h', 'salam', 'code reçu']) {
    assert.equal(serialized.includes(secret), false, `the row leaked "${secret}"`);
  }
  // The slots are canonical tokens, not prose.
  assert.equal(Object.values(row.slots).every((value) => value.length <= 12), true);
});

test('a message with too little shape is not a campaign', () => {
  assert.equal(submissionRow({ text: 'salam, kif dayer?', source: 'submitted', at: '2026-12-25T00:00:00Z' }), null);
});

test('a second sighting strengthens the campaign instead of adding a row', () => {
  const row = submissionRow({ text: message, source: 'submitted', category: 'bank', at: '2026-12-25T00:00:00Z' });
  assert.ok(row);
  const merged = mergeSighting(row, '2026-12-26T00:00:00Z');
  assert.equal(merged.seen, 2);
  assert.equal(merged.first_seen, row.first_seen, 'the first sighting is the campaign date');
  assert.equal(merged.fingerprint, row.fingerprint);
});
