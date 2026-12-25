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

// A Latin message read by the Arabic model. Measured on a real parcel picture:
// the Arabic model returned Arabic-looking fragments at 42, the Latin model
// returned the message at 95, and the card showed the fragments.
test('a decisive Latin reading replaces a misread, and the link stays', () => {
  const gibberish = { text: '.5 ]3 لواعط ذأ اعع36م ناملا\n/ا3م/ممغ.3 مأداعء3ةم//:مغط', model: 'ara', confidence: 42 };
  const latin = {
    text: 'Your parcel is held at customs.\nPay 12.99 MAD to release it:\nhttp://parcel-ma.top/pay',
    model: 'fra+eng',
    confidence: 95,
  };
  const merged = mergeReadings(gibberish, latin);
  assert.equal(merged.text, latin.text);
  assert.equal(merged.confidence, 95);
});

// The Arabic message keeps its own reading: measured at 82 for the Arabic model
// against 48 for the Latin one, and the link the Latin model read is added.
test('an Arabic message keeps the Arabic reading and gains the link', () => {
  const arabic = { text: 'البنك: تم رصد عملية مشبوهة على حسابك\nأكد بياناتك الآن', model: 'ara', confidence: 82 };
  const latin = { text: 'CIH Bank\nhttp://cih-secure.top/verify', model: 'fra+eng', confidence: 48 };
  const merged = mergeReadings(arabic, latin);
  assert.ok(merged.text.includes('البنك'));
  assert.ok(merged.text.includes('http://cih-secure.top/verify'));
  assert.equal(merged.confidence, 82);
});

test('a close reading is merged, not replaced', () => {
  const arabic = { text: 'البنك: تم رصد عملية\nأكد بياناتك الآن', model: 'ara', confidence: 60 };
  const latin = { text: 'CIH Bank\nhttp://cih-secure.top/verify', model: 'fra+eng', confidence: 70 };
  const merged = mergeReadings(arabic, latin);
  assert.ok(merged.text.includes('البنك'));
});
