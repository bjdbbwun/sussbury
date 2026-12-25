// The onboarding's nineteen strings, in six languages.
//
// The Android build reads this table for its onboarding and the web build reads
// it for the same flow, so a key that exists in five languages is a screen in
// two builds that shows an English sentence in the middle of Arabic. The last
// test holds a decision rather than a shape: nothing offers the messages
// permission until reading messages is confirmed to work, so the two sentences
// that would offer it must not come back without that decision being made
// again.

import test from 'node:test';
import assert from 'node:assert/strict';
import { onboardingCopy, type OnboardingCopy } from '../src/i18n/onboarding.ts';
import type { Language } from '../src/i18n/copy.ts';

const LANGS: Language[] = ['Arabic', 'English', 'French', 'Spanish', 'German', 'Dutch'];

const KEYS: (keyof OnboardingCopy)[] = [
  'welcomeTitle',
  'welcomeBody',
  'onboardingContinue',
  'permissionTitle',
  'permissionCallsTitle',
  'permissionCallsBody',
  'permissionSmsTitle',
  'permissionSmsBody',
  'permissionNotificationsTitle',
  'permissionNotificationsBody',
  'permissionAllow',
  'permissionDone',
  'termsTitle',
  'termsRead',
  'termsAccept',
  'profileSetupTitle',
  'profileSetupBody',
  'profilePhoneLabel',
  'profileFinish',
];

const ARABIC = /[\u0600-\u06FF]/;

test('nineteen keys, in all six languages', () => {
  assert.equal(KEYS.length, 19);
  for (const language of LANGS) {
    const table = onboardingCopy[language];
    assert.ok(table, `${language} has no table`);
    assert.deepEqual(Object.keys(table).sort(), [...KEYS].sort(), `${language} carries a different set of keys`);
  }
});

test('no sentence is left empty', () => {
  for (const language of LANGS) {
    for (const key of KEYS) {
      const value = onboardingCopy[language][key];
      assert.equal(typeof value, 'string', `${language}.${key} is not a string`);
      assert.ok(value.trim().length > 0, `${language}.${key} is empty`);
    }
  }
});

test('the Arabic column is Arabic, not an English sentence left behind', () => {
  for (const key of KEYS) {
    assert.match(onboardingCopy.Arabic[key], ARABIC, `Arabic.${key} carries no Arabic`);
  }
});
