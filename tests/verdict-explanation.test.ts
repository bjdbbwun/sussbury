// ---------------------------------------------------------------------------
// The result screen leads with one sentence: why this verdict.
//
// These tests hold that sentence to what the engine measured. The example
// that started it: a real smish naming CIH Bank. The card used to print seven
// lines, three of them saying what could not be checked, and the sentence
// that mattered was the second one. Now the first thing a person reads is
// "this message carries a link that imitates CIH Bank", and the rest is
// underneath, closed.
// ---------------------------------------------------------------------------

import test from 'node:test';
import assert from 'node:assert/strict';
import { explainVerdict, ageText, hostInText, EXPLANATION_LABELS } from '../src/lib/verdict-explanation.js';
import type { ScanSignal } from '../src/lib/reasons.js';

const CIH_SIGNALS: ScanSignal[] = [
  { code: 'MSG_ACCOUNT_THREAT', severity: 'high' },
  { code: 'BRAND_IMPERSONATION', severity: 'high', params: { brand: 'CIH Bank' } },
  { code: 'MSG_URGENCY', severity: 'medium' },
  { code: 'MSG_LINK', severity: 'info' },
  { code: 'DNS_NO_RECORD', severity: 'low' },
  { code: 'DOMAIN_AGE_UNKNOWN', severity: 'info' },
  { code: 'PAGE_UNREACHABLE', severity: 'info' },
];

const CIH_MESSAGE =
  'CIH Bank: تم إيقاف حسابكم مؤقتاً بسبب نشاط مشبوه. لتفعيل الحساب خلال 24 ساعة: https://cih-secure-verification.com/login';

test('the smish names the brand in the first sentence', () => {
  const explanation = explainVerdict({
    verdict: 'dangerous',
    signals: CIH_SIGNALS,
    kind: 'message',
    content: CIH_MESSAGE,
    language: 'Arabic',
  });

  assert.ok(explanation.headline, 'there is a headline');
  assert.match(explanation.headline!, /CIH Bank/);
  // One sentence, in the reader's words: it ends with a full stop and does not
  // carry a code name.
  assert.match(explanation.headline!, /\.$/);
  for (const code of ['BRAND_IMPERSONATION', 'MSG_ACCOUNT_THREAT', 'MSG_LINK']) {
    assert.ok(!explanation.headline!.includes(code));
  }
  // The threat is still there, but underneath.
  assert.ok(explanation.supporting.some((line) => line.includes('حسابك')));
  assert.ok(!explanation.supporting.some((line) => line === explanation.headline));
});

test('what could not be checked is kept out of the reasons', () => {
  const explanation = explainVerdict({
    verdict: 'dangerous',
    signals: CIH_SIGNALS,
    kind: 'message',
    content: CIH_MESSAGE,
    language: 'Arabic',
  });

  // "The registry returned no date" is a note, not a reason the message is a scam.
  assert.ok(explanation.notes.length >= 2, 'the unverified checks are carried as notes');
  for (const note of explanation.notes) {
    assert.ok(!explanation.supporting.includes(note), 'a note is never repeated as a reason');
  }
  assert.ok(!explanation.supporting.some((line) => line.includes('السجل لم يُرجع')));
});

test('the evidence is the domain and the brand, not the codes', () => {
  const explanation = explainVerdict({
    verdict: 'dangerous',
    signals: CIH_SIGNALS,
    kind: 'message',
    content: CIH_MESSAGE,
    language: 'Arabic',
  });

  const domain = explanation.evidence.find((item) => item.kind === 'domain');
  const brand = explanation.evidence.find((item) => item.kind === 'brand');
  assert.equal(domain?.value, 'cih-secure-verification.com');
  assert.equal(brand?.value, 'CIH Bank');
});

test('an imitation on a young domain is one sentence with both facts', () => {
  const explanation = explainVerdict({
    verdict: 'dangerous',
    signals: [
      { code: 'BRAND_IMPERSONATION', severity: 'high', params: { brand: 'CIH Bank' } },
      { code: 'DOMAIN_AGE_NEW', severity: 'high', params: { days: 3 } },
      { code: 'LISTED_BLOCKLIST', severity: 'high', params: { source: 'openphish' } },
    ],
    kind: 'url',
    content: 'https://cih-bank-secure.com/login',
    language: 'Arabic',
  });

  assert.ok(explanation.headline?.includes('CIH Bank'));
  assert.ok(explanation.headline?.includes('3'), 'the age is in the sentence');
  // The age is spent in the headline, so it is not repeated underneath.
  assert.ok(!explanation.supporting.some((line) => line.includes('3 أيام')));
  // The blocklist hit is still a separate reason, and its source is evidence.
  assert.ok(explanation.supporting.some((line) => line.includes('قائمة')));
  assert.equal(explanation.evidence.find((item) => item.kind === 'list')?.value, 'OpenPhish');
  assert.equal(explanation.evidence.find((item) => item.kind === 'age')?.value, '3 أيام');
});

test('a listed address with no brand still leads with the list', () => {
  const explanation = explainVerdict({
    verdict: 'dangerous',
    signals: [{ code: 'LISTED_BLOCKLIST', severity: 'high', params: { source: 'urlhaus' } }],
    kind: 'url',
    content: 'https://bad.example',
    language: 'English',
  });
  assert.match(explanation.headline!, /public list/i);
  assert.equal(explanation.supporting.length, 0);
});

test('the headline exists in all six languages and names the brand', () => {
  const signals: ScanSignal[] = [
    { code: 'BRAND_IMPERSONATION', severity: 'high', params: { brand: 'CIH Bank' } },
    { code: 'DOMAIN_AGE_NEW', severity: 'high', params: { days: 2 } },
  ];
  for (const language of ['Arabic', 'English', 'French', 'Spanish', 'German', 'Dutch']) {
    const explanation = explainVerdict({ verdict: 'dangerous', signals, kind: 'url', content: 'https://x.example', language });
    assert.ok(explanation.headline, `${language} has a headline`);
    assert.ok(explanation.headline!.includes('CIH Bank'), `${language} names the brand`);
    assert.ok(!/^[A-Z0-9_]+$/.test(explanation.headline!), `${language} is not a code`);
  }
});

test('a cleared check gets no reason sentence', () => {
  const explanation = explainVerdict({
    verdict: 'safe',
    signals: [{ code: 'NO_SIGNALS', severity: 'info' }],
    kind: 'url',
    content: 'https://example.com',
    language: 'English',
  });
  assert.equal(explanation.headline, null);
  assert.deepEqual(explanation.supporting, []);
  assert.deepEqual(explanation.notes, []);
});

test('nothing the explanation prints is a raw code', () => {
  const codes = ['LISTED_BLOCKLIST', 'BRAND_IMPERSONATION', 'DOMAIN_AGE_NEW', 'MSG_ACCOUNT_THREAT', 'PAGE_UNREACHABLE'];
  const explanation = explainVerdict({
    verdict: 'dangerous',
    signals: codes.map((code) => ({ code, severity: code === 'PAGE_UNREACHABLE' ? 'info' : 'high' })),
    kind: 'url',
    content: 'https://cih.example/login',
    language: 'English',
  });
  const printed = [explanation.headline, ...explanation.supporting, ...explanation.notes].filter(Boolean) as string[];
  for (const line of printed) {
    for (const code of codes) assert.ok(!line.includes(code), `${line} contains ${code}`);
  }
});

test('the domain is read from a message, and a file name is not a domain', () => {
  assert.equal(hostInText('pay here: https://www.cihbank-secure.com/pay'), 'cihbank-secure.com');
  assert.equal(hostInText('no link at all'), null);
  assert.equal(hostInText('see photo.jpg'), null);
});

test('ages read the way the language says them', () => {
  assert.equal(ageText(3, 'Arabic'), '3 أيام');
  assert.equal(ageText(1, 'Arabic'), 'يوم واحد');
  assert.equal(ageText(0, 'Arabic'), 'أقل من يوم');
  assert.equal(ageText(3, 'English'), '3 days');
  assert.equal(ageText(1, 'English'), '1 day');
  assert.equal(ageText(3, 'French'), '3 jours');
  assert.equal(ageText(3, 'German'), '3 Tagen');
  assert.equal(ageText(3, 'Spanish'), '3 días');
  assert.equal(ageText(3, 'Dutch'), '3 dagen');
});

test('every evidence kind has a label in every language', () => {
  const kinds = ['domain', 'brand', 'age', 'number', 'template', 'list', 'chain'] as const;
  for (const language of ['en', 'ar', 'fr', 'es', 'de', 'nl'] as const) {
    for (const kind of kinds) {
      const label = EXPLANATION_LABELS[language][kind];
      assert.ok(label && label.length > 0, `${language}.${kind} has no label`);
    }
  }
});
