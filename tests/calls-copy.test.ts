// The caller card's words, in the six languages the app speaks.
//
// The web does not draw a caller card, so nothing on a web screen would catch a
// missing language here: the table is shared with the Android client, which
// reads the same nine keys. A key left in Arabic, or a language missing, would
// only show up on a phone. So the shape is held here.

import test from 'node:test';
import assert from 'node:assert/strict';

import { calls, type CallsCopy } from '../src/i18n/calls.ts';
import { LANGUAGES } from '../src/i18n/index.ts';

const KEYS: Array<keyof CallsCopy> = [
  'spamTitle',
  'spamReports',
  'spamSpoof',
  'spamMultiple',
  'reasonAskedMoney',
  'reasonFakeSeller',
  'reasonFakeBuyer',
  'reasonFakeJob',
  'reasonFamilyEmergency',
  'reasonOther',
];

test('every language the app offers has the ten caller-card keys', () => {
  for (const { id } of LANGUAGES) {
    const table = calls[id];
    assert.ok(table, `${id} has no caller-card table`);
    for (const key of KEYS) {
      assert.equal(typeof table[key], 'string', `${id} is missing «${key}»`);
      assert.ok(table[key].trim().length > 0, `${id}.${key} is empty`);
    }
  }
});

test('the count placeholder survives in every language', () => {
  for (const { id } of LANGUAGES) {
    assert.match(calls[id].spamReports, /\{count\}/, `${id}.spamReports lost {count}`);
  }
});

test('a Latin table holds no Arabic letter, so nothing was left untranslated', () => {
  const arabic = /[\u0600-\u06FF]/;
  for (const { id } of LANGUAGES) {
    if (id === 'Arabic') continue;
    for (const key of KEYS) {
      assert.equal(arabic.test(calls[id][key]), false, `${id}.${key} is still Arabic`);
    }
  }
});
