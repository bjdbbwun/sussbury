import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DAILY_CAP_CODE, ranOutOfAutomatedChecks, storedCodes, unknownReasonLine } from '../src/lib/unknown-reason.js';

// A check that came back without a verdict must say why. These tests hold the
// sentence that appears when the day's automated verification is spent: Arabic
// in the Arabic app, no Latin, and never a word that reads as "safe".

const ROOT = fileURLToPath(new URL('..', import.meta.url));

test('the stored codes are read from the row, whatever else it carries', () => {
  assert.deepEqual(storedCodes('MSG_LINK; AI_DAILY_CAP'), ['MSG_LINK', 'AI_DAILY_CAP']);
  assert.deepEqual(storedCodes('CERT_AGE_NEW {"days":30,"issuer":"Google Trust Services"}'), ['CERT_AGE_NEW']);
  assert.deepEqual(storedCodes(null), []);
  assert.deepEqual(storedCodes('   '), []);
  assert.equal(ranOutOfAutomatedChecks('MSG_LINK; AI_DAILY_CAP'), true);
  assert.equal(ranOutOfAutomatedChecks('AI_UNDECIDED'), false);
  assert.equal(ranOutOfAutomatedChecks(null), false);
});

test('an unknown verdict with the spent budget carries a sentence', () => {
  const line = unknownReasonLine('MSG_LINK; AI_DAILY_CAP', 'Arabic');
  assert.ok(line && line.length > 20, 'the sentence is there');
  assert.match(line!, /[\u0600-\u06FF]/, 'it is written in Arabic');
  assert.ok(!/[A-Za-z]{2,}/.test(line!), `no Latin words: ${line}`);
  assert.ok(!/cap|quota|limit|budget/i.test(line!), 'no technical word reached the screen');
});

test('the Arabic sentence never reads as safe, and never promises a saved check', () => {
  const line = unknownReasonLine('AI_DAILY_CAP', 'Arabic') ?? '';
  for (const safe of ['سليم', 'آمن', 'محمي', 'لا خطر']) {
    assert.ok(!line.includes(safe), `«${safe}» must not appear: ${line}`);
  }
  // It says the check can be done again tomorrow, and says the verdict is
  // missing now. Both halves matter: one without the other misleads.
  assert.ok(/غداً|غدا/.test(line), 'it says when to come back');
  assert.ok(/بلا حكم|لم نتأكد|تعذر/.test(line), 'it says the verdict is missing');
});

test('every language has the sentence, and the Arabic one is not the English fallback', () => {
  const languages = ['Arabic', 'English', 'French', 'Spanish', 'German', 'Dutch'];
  for (const language of languages) {
    const line = unknownReasonLine('AI_DAILY_CAP', language);
    assert.ok(line && line.length > 20, `${language} has a sentence`);
  }
  assert.notEqual(unknownReasonLine('AI_DAILY_CAP', 'Arabic'), unknownReasonLine('AI_DAILY_CAP', 'English'));
});

test('another unknown reason gets no daily-budget sentence', () => {
  assert.equal(unknownReasonLine('AI_UNDECIDED', 'Arabic'), null);
  assert.equal(unknownReasonLine('CERT_AGE_NEW {"days":27}', 'Arabic'), null);
  assert.equal(unknownReasonLine(null, 'Arabic'), null);
});

test('the screen wires the sentence to the unknown verdict', () => {
  const screen = readFileSync(`${ROOT}src/components/ScanNeonScreen.tsx`, 'utf8');
  assert.ok(screen.includes('unknownReasonLine'), 'the scan screen asks for the reason');
  assert.ok(/tone === 'unknown'/.test(screen), 'only an unknown verdict gets it');
  const result = readFileSync(`${ROOT}src/components/ResultScreen.tsx`, 'utf8');
  assert.ok(result.includes('reasonLine'), 'the result screen has a place to show it');
});

test('the per-person budget is the raised one, and the global guard stays', () => {
  const run = readFileSync(`${ROOT}ai-judge-run.ts`, 'utf8');
  assert.match(run, /DEFAULT_USER_DAILY_CAP = 50/, 'a family can check what arrives in a day');
  assert.match(run, /DEFAULT_DAILY_CAP = 500/, 'the global guard that keeps the day free is unchanged');
});
