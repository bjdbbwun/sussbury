// A number the registry knows is not "unknown".
//
// The card used to say «تعذر التحقق» and «لا نعرف هذا» about a bank's own
// published line, right under a sentence naming the bank. These tests hold the
// two halves of the decision: a known number says what is known and keeps the
// warning, and a number nobody published keeps exactly the old behaviour.

import test from 'node:test';
import assert from 'node:assert/strict';

import { KNOWN_PHONE } from '../src/lib/next-steps.ts';
import { STEPS_FOR_TEST } from './helpers/steps.ts';

test('a known number says what is known instead of "unknown"', () => {
  const ar = KNOWN_PHONE.ar;
  assert.equal(ar.label, 'رقم منشور');
  assert.ok(!ar.steps.join(' ').includes('لا نعرف'), 'the known card must not say we do not know the number');
  assert.ok(ar.steps.some((step) => step.includes('الرقم الذي تعرفه')), 'it sends the person to the number they already have');
});

test('the warning that a published number proves nothing stays', () => {
  assert.match(KNOWN_PHONE.ar.line, /لا يضمن/);
});

test('a number nobody published keeps the old unknown steps', () => {
  const unknown = STEPS_FOR_TEST.ar.unknown.join(' ');
  assert.match(unknown, /لا تدخل معلوماتك/);
});

test('every language has the known-number copy', () => {
  for (const lang of ['ar', 'en', 'fr', 'es', 'de', 'nl'] as const) {
    const entry = KNOWN_PHONE[lang];
    assert.ok(entry.label.trim().length > 0, `${lang} label`);
    assert.ok(entry.line.trim().length > 0, `${lang} line`);
    assert.ok(entry.steps.length >= 2, `${lang} steps`);
  }
});
