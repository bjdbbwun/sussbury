// A time reads in the language of the screen it is on.
//
// The history's relative time was Arabic or English and nothing else, so a
// French screen said «Dernière vérification 16 h ago» and a German one said the
// same in English. These tests hold all six, and hold the two shapes that made
// the bug visible: no English word inside another language, and no Arabic
// inside a Latin one.

import test from 'node:test';
import assert from 'node:assert/strict';

import { timeAgo, localeFor } from '../src/lib/ago.ts';

const minutesAgo = (n: number) => new Date(Date.now() - n * 60000);
const hoursAgo = (n: number) => new Date(Date.now() - n * 3600000);
const daysAgo = (n: number) => new Date(Date.now() - n * 86400000);

const LANGS = ['Arabic', 'English', 'French', 'Spanish', 'German', 'Dutch'] as const;
const ARABIC = /[\u0600-\u06FF]/;

test('no language borrows another language\'s word for "ago"', () => {
  for (const lang of LANGS) {
    const text = timeAgo(hoursAgo(16), lang);
    if (lang === 'English' || lang === 'Arabic') continue;
    assert.ok(!/\bago\b/.test(text), `${lang} says "${text}"`);
    assert.ok(!ARABIC.test(text), `${lang} says Arabic "${text}"`);
  }
});

test('each language says it in its own words', () => {
  assert.equal(timeAgo(hoursAgo(16), 'French'), 'il y a 16 h');
  assert.equal(timeAgo(hoursAgo(16), 'Spanish'), 'hace 16 h');
  assert.equal(timeAgo(hoursAgo(16), 'German'), 'vor 16 Std.');
  assert.equal(timeAgo(hoursAgo(16), 'Dutch'), '16 uur geleden');
  assert.equal(timeAgo(hoursAgo(16), 'English'), '16 h ago');
  assert.equal(timeAgo(hoursAgo(16), 'Arabic'), 'قبل 16 ساعة');
});

test('minutes, now, days and the fallback date follow the language too', () => {
  assert.equal(timeAgo(minutesAgo(0), 'French'), 'à l’instant');
  assert.equal(timeAgo(minutesAgo(5), 'German'), 'vor 5 Min.');
  assert.equal(timeAgo(daysAgo(3), 'Spanish'), 'hace 3 d');
  assert.ok(!/ago/.test(timeAgo(daysAgo(3), 'Dutch')));
  const old = timeAgo(daysAgo(30), 'French');
  assert.match(old, /^\d{2}\/\d{2}\/\d{4}$/, `the fallback date is a date, not a sentence: "${old}"`);
});

test('the date locale belongs to the language, never the device', () => {
  assert.equal(localeFor('French'), 'fr-FR');
  assert.equal(localeFor('Arabic'), 'ar-MA-u-nu-latn');
  assert.equal(localeFor('Dutch'), 'nl-NL');
  assert.equal(localeFor(undefined), 'en-GB');
});
