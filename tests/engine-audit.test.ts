// Pins from the engine audit of 22 Dec 2026.
//
// Every case here was run against the live API first, and the comment records
// what it answered before the fix. They are here so the answer cannot drift back
// without a test going red.

import test from 'node:test';
import assert from 'node:assert/strict';
import { checkMessage, normalizeArabic } from '../src/lib/message-check.js';

test('a possessive suffix does not hide a credential ask', () => {
  // Arabic writes the ة of "بطاقة" as ت before a pronoun, so the bare-noun rule
  // never saw "بطاقتك". Live on 22 Dec 2026 the first line scored suspicious 25
  // and the second dangerous 100, one word apart.
  const possessive = checkMessage('CIH BANK: تم إيقاف حسابك. أرسل رقم بطاقتك على 0612345678', 'ar');
  const bare = checkMessage('CIH BANK: تم إيقاف حسابك. أرسل رقم البطاقة على 0612345678', 'ar');

  assert.equal(possessive.verdict, 'dangerous');
  assert.equal(bare.verdict, 'dangerous');
  assert.deepEqual(
    possessive.signals.map((signal) => signal.code).sort(),
    bare.signals.map((signal) => signal.code).sort(),
  );
});

test('the construct state is undone before matching, and only there', () => {
  assert.equal(normalizeArabic('بطاقتك'), 'بطاقة');
  assert.equal(normalizeArabic('هويتك'), 'هوية');
  assert.equal(normalizeArabic('شركتكم'), 'شركة');
  assert.equal(normalizeArabic('جائزته'), 'جازة'.replace('جازة', 'جائزة'));
  // The ت of a plural is not a ة and must survive: "معلوماتك" is not "معلومة".
  assert.equal(normalizeArabic('معلوماتك'), 'معلوماتك');
  assert.equal(normalizeArabic('بيت'), 'بيت');
});

test('a prize that names a way to collect it is dangerous, not suspicious', () => {
  // Live on 22 Dec 2026: "مبروك، ربحت 5000 درهم. تواصل معنا على الواتساب
  // 0612345678" came back suspicious 50 with the prize and job-bait hints and
  // nothing else.
  const prize = checkMessage('مبروك، ربحت 5000 درهم. تواصل معنا على الواتساب 0612345678', 'ar');
  assert.equal(prize.verdict, 'dangerous');
  assert.ok(prize.signals.some((signal) => signal.code === 'MSG_PRIZE'));
});

test('a prize with nothing to act on stays a hint', () => {
  // "مبروك على النجاح" is congratulations, not a scam: no prize rule, no contact.
  const congrats = checkMessage('مبروك على النجاح ديالك، تستاهل كل خير', 'ar');
  assert.notEqual(congrats.verdict, 'dangerous');
});

test('an ordinary message with a link is not made dangerous by the rules', () => {
  // Live, this came back dangerous because the model said so, while the rules
  // said clean. The rules keep saying clean; the verdict layer is where a model
  // answer is allowed to raise it, and that is tested in ai-judge.
  const plain = checkMessage('شوف هاد الرابط https://secure-verify-account-2026.com', 'ar');
  assert.equal(plain.verdict, 'clean');
});
