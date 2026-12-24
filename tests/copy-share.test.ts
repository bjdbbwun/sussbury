// Copying and sharing what was checked. Both are ways of sending the value to
// someone who can help, so both have to work on the phone the person owns, and
// neither may put anything about the person into the picture.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { copyText, copyWords, shareLineFor } from '../src/lib/copy-text.ts';
import { renderVerdictCard } from '../src/lib/verdict-card-image.ts';

test('the copy words exist in all six languages', () => {
  for (const language of ['ar', 'en', 'fr', 'es', 'de', 'nl']) {
    const words = copyWords(language);
    assert.ok(words.copy && words.copied && words.copyFull && words.share, `missing words in ${language}`);
  }
  assert.equal(copyWords('ar').copied, 'تم النسخ');
});

test('the shared line says what the verdict is, per language', () => {
  assert.equal(shareLineFor('suspicious', 'ar'), 'هذا الرابط مشبوه. افحص قبل ما تفتح.');
  assert.match(shareLineFor('dangerous', 'ar'), /لا تفتحه/);
  for (const language of ['en', 'fr', 'es', 'de', 'nl']) {
    assert.ok(shareLineFor('dangerous', language).length > 20, `thin line in ${language}`);
  }
});

test('copying without a browser says it failed instead of pretending', async () => {
  // No document and no navigator here: the function must answer false, not throw.
  assert.equal(await copyText('+212600000000'), false);
  assert.equal(await copyText(''), false);
});

test('the picture is not drawn without a canvas, and says so', async () => {
  const blob = await renderVerdictCard({
    verdictWord: 'مشبوه',
    tone: 'suspicious',
    headline: 'الاسم يقلّد بنكًا',
    value: 'cih-bank.com',
    score: 30,
    kindWord: 'رابط',
    shareLine: shareLineFor('suspicious', 'ar'),
    date: '22/12/2026',
    appName: 'سُسبري',
    language: 'ar',
  });
  assert.equal(blob, null);
});

test('the card carries no personal data: only what was checked', () => {
  const source = readFileSync(fileURLToPath(new URL('../src/lib/verdict-card-image.ts', import.meta.url)), 'utf8');
  // Nothing that could identify the person is passed in: the input carries only
  // what was checked and what the engine answered.
  const inputBlock = source.slice(source.indexOf('export interface VerdictCardInput'), source.indexOf('const WIDTH'));
  for (const forbidden of ['email', 'phone', 'name:', 'userId', 'profile']) {
    assert.equal(inputBlock.includes(forbidden), false, `the card input carries ${forbidden}`);
  }
  assert.match(source, /WIDTH = 1080/);
  assert.match(source, /HEIGHT = 1350/);
});

test('the verdict screen offers copy and share, and the history row copies on a long press', () => {
  const card = readFileSync(fileURLToPath(new URL('../src/components/ScanNeon.tsx', import.meta.url)), 'utf8');
  assert.match(card, /onClick=\{\(\) => void doCopy\(valueToCopy\)\}/);
  assert.match(card, /onClick=\{\(\) => void doShare\(\)\}/);
  assert.match(card, /copyLabels\.copied/);

  const history = readFileSync(fileURLToPath(new URL('../src/components/shell/HistoryScreen.tsx', import.meta.url)), 'utf8');
  assert.match(history, /window\.setTimeout\(async \(\) => \{/);
  assert.match(history, /copyText\(value\)/);
});

test('the picture ladder steps down, remembers what worked, and blames nobody', async () => {
  const source = readFileSync(fileURLToPath(new URL('../src/lib/image-read.ts', import.meta.url)), 'utf8');
  assert.match(source, /export const SHRINK_LADDER = \[TARGET_SIDE, 900, 700\]/);
  assert.match(source, /localStorage\.setItem\(LAST_GOOD_KEY/);
  assert.match(source, /const order = \[start, \.\.\.SHRINK_LADDER\.filter\(\(side\) => side < start\)\]/);
  // The only sentence that mentions the picture being too large is the one where
  // our own shrinking failed, and it asks for a smaller picture, not a retry.
  const copy = readFileSync(fileURLToPath(new URL('../src/i18n/check.ts', import.meta.url)), 'utf8');
  assert.match(copy, /imageTooBig": "لم نتمكن من تصغير هذه الصورة بما يكفي/);
});

test('both models read every picture, at the same time, and the link survives', () => {
  const source = readFileSync(fileURLToPath(new URL('../src/lib/ocr-server.ts', import.meta.url)), 'utf8');
  // The Arabic model reads the words and the Latin model reads the link, so
  // neither pass may be skipped: a picture cannot be known to hold a link before
  // it is read. They run side by side so the wait is the slower of the two.
  assert.match(source, /Promise\.allSettled\(\[/);
  assert.match(source, /mergeReadings\(arabic\.value, latin\.value\)/);
  assert.equal(
    /await readWith\(ARABIC_MODEL, image\);\s*\n\s*(?:if|const latin)/.test(source),
    false,
    'the two readings are sequential again',
  );
  const shrink = readFileSync(fileURLToPath(new URL('../src/lib/image-read.ts', import.meta.url)), 'utf8');
  assert.ok(shrink.includes('export const TARGET_SIDE = 1200;'), 'pictures still start at 1600');
});

test('the reader keeps its worker instead of paying for startup on every picture', () => {
  const source = readFileSync(fileURLToPath(new URL('../src/lib/ocr-server.ts', import.meta.url)), 'utf8');
  assert.ok(source.includes('const workers = new Map'), 'the workers are not cached');
  assert.ok(source.includes('WORKER_TTL_MS'), 'the cache has no lifetime');
  // A successful read must not terminate the worker it just used.
  const readWith = source.slice(source.indexOf('async function readWith'), source.indexOf('export async function readImageText'));
  assert.equal(readWith.includes('finally'), false, 'readWith still terminates in a finally block');
  assert.ok(readWith.includes('workers.delete(model)'), 'a failed worker is never dropped');
});
