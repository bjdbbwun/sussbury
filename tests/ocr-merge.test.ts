import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dropMangledLines, isMangledLine, linksAndNumbers, mergeReadings } from '../src/lib/ocr-server.ts';

// A line the Arabic model invented out of a Latin link: Arabic letters and Latin
// fragments in the same line, with no Latin word long enough to be a word.
test('a line mixing Arabic letters with Latin fragments is the model misreading', () => {
  // The two shapes a misread leaves: Arabic words with ASCII punctuation inside
  // them, and Arabic letters mixed with Latin fragments too short to be words.
  assert.equal(isMangledLine('لاع /ا/ ةما مأوها-عاباعع... //:م غم'), true);
  assert.equal(isMangledLine('لاع نارقمم.عفناعع 30-5 زاج'), true);
  assert.equal(isMangledLine('خلصت /a/ غي الفاتورة'), true);
});

test('a brand written in Latin, alone or inside an Arabic line, is never dropped', () => {
  assert.equal(isMangledLine('CIH Bank'), false);
  assert.equal(isMangledLine('CIH Bank : Une transaction suspecte'), false);
  // The line a Moroccan message really carries: the bank in Latin, the sentence
  // in Arabic. Dropping it would lose the brand the check is looking for.
  assert.equal(isMangledLine('CIH Bank: تم رصد عملية مشبوهة على حسابك'), false);
  assert.equal(isMangledLine('البنك: تم رصد عملية مشبوهة على حسابك'), false);
  assert.equal(isMangledLine('+212 522 123 456'), false);
  // A full stop or a comma at the end of a word is punctuation, not a misread.
  assert.equal(isMangledLine('البنك: تم رصد عملية مشبوهة على حسابك, وقال: اتصل بنا.'), false);
});

test('the mangled lines go and the real lines stay', () => {
  const kept = dropMangledLines(
    ['البنك: تم رصد عملية مشبوهة على حسابك،', 'لاع نارقمم.عفناعع 30-5 زاج', 'CIH Bank', 'أكد بياناتك الآن.'].join('\n'),
  );
  assert.match(kept, /تم رصد عملية مشبوهة/);
  assert.match(kept, /CIH Bank/);
  assert.match(kept, /أكد بياناتك الآن/);
  assert.equal(kept.includes('نارقمم'), false);
});

test('the link the Latin model read survives the merge, and the words stay Arabic', () => {
  const merged = mergeReadings(
    { text: 'البنك: تم رصد عملية مشبوهة على حسابك,\nلاع نارقمم.عفناعع 30-5 زاج', confidence: 76, model: 'ara' },
    { text: 'attijari-secure.ma/verify\n+212 522 123 456', confidence: 45, model: 'fra+eng' },
  );
  assert.match(merged.text, /تم رصد عملية مشبوهة/);
  assert.match(merged.text, /attijari-secure\.ma\/verify/);
  assert.equal(merged.text.includes('نارقمم'), false, 'the mangled line is still there');
  assert.equal(merged.model, 'ara+fra+eng');
});

test('a link is found in a Latin reading and a bare number is not a link', () => {
  assert.deepEqual(linksAndNumbers('رابط attijari-secure.ma/verify هنا'), ['attijari-secure.ma/verify']);
  assert.deepEqual(linksAndNumbers('اتصل +212 522 123 456'), ['+212 522 123 456']);
  assert.deepEqual(linksAndNumbers('12:41'), []);
});
