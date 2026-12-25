// ---------------------------------------------------------------------------
// A resemblance is a lead, not a finding.
//
// The rule that started this: baridbank.com came back «خطر» because the name
// looks like Al Barid Bank and the domain is offered for sale. Nobody saw it
// phish anyone. A name anyone can register is not evidence that it was used.
//
// So a listing now says how it was established, and the verdict follows:
//   confirmed (a feed saw the page or the host)  -> dangerous is allowed
//   candidate (a sweep wrote the name down)      -> suspicious, and the card
//                                                   says it is a resemblance
// ---------------------------------------------------------------------------

import test from 'node:test';
import assert from 'node:assert/strict';

import { decideVerdict, isDomainForSalePage } from '../signals.ts';
import { chooseThreatHit } from '../ingest.ts';
import { explainVerdict } from '../src/lib/verdict-explanation.ts';
import { REASON_TEMPLATES } from '../src/lib/reasons.ts';

const brand = { code: 'BRAND_IMPERSONATION', severity: 'high' as const, params: { brand: 'البريد بنك' } };
const candidate = { code: 'LISTED_CANDIDATE', severity: 'medium' as const, params: { source: 'bank_sweep_2026-12-19' } };
const listed = { code: 'LISTED_BLOCKLIST', severity: 'high' as const, params: { source: 'phishtank' } };
const forSale = { code: 'PAGE_DOMAIN_FOR_SALE', severity: 'info' as const, params: { host: 'baridbank.com' } };

test('a lookalike name on a candidate list is suspicious, not dangerous', () => {
  const { verdict, riskScore } = decideVerdict([brand, candidate], true);
  assert.equal(verdict, 'suspicious');
  assert.equal(riskScore, 55);
});

test('a name that resembles a brand, with nothing else, is suspicious', () => {
  assert.equal(decideVerdict([brand], true).verdict, 'suspicious');
});

test('a confirmed listing is still evidence enough to be dangerous', () => {
  assert.equal(decideVerdict([listed], true).verdict, 'dangerous');
});

test('a lookalike name with the page itself naming the brand is dangerous', () => {
  // The name (40) plus the page title (40) is the shape of a real phishing page,
  // and it reaches dangerous on the score the two add up to.
  const signals = [brand, { code: 'CONTENT_BRAND_TITLE', severity: 'medium' as const, params: { brand: 'البريد بنك' } }, { code: 'DOMAIN_AGE_NEW', severity: 'high' as const, params: { days: 2 } }];
  assert.equal(decideVerdict(signals, true).verdict, 'dangerous');
});

test('the card says the name is a resemblance, not that the page is impersonating', () => {
  const explanation = explainVerdict({
    verdict: 'suspicious',
    signals: [brand, candidate, forSale],
    kind: 'url',
    content: 'https://baridbank.com',
    language: 'Arabic',
  });
  assert.ok(explanation.headline, 'no headline');
  assert.match(String(explanation.headline), /يقلّد/);
  assert.doesNotMatch(String(explanation.headline), /ينتحل/);
  assert.match(String(explanation.headline), /معروض للبيع/);
  // The sale is in the sentence, so it is not repeated underneath.
  assert.equal((explanation.notes ?? []).some((note) => note.includes('معروض للبيع')), false);
});

test('without a page selling the name, the sentence still refuses to accuse', () => {
  const explanation = explainVerdict({
    verdict: 'suspicious',
    signals: [brand, candidate],
    kind: 'url',
    content: 'https://cih-bank.com',
    language: 'Arabic',
  });
  assert.match(String(explanation.headline), /يقلّد/);
  assert.match(String(explanation.headline), /دليل/);
  assert.doesNotMatch(String(explanation.headline), /ينتحل/);
});

test('the two new reasons exist in all six languages', () => {
  for (const language of ['en', 'ar', 'fr', 'de', 'es', 'nl'] as const) {
    assert.ok(REASON_TEMPLATES[language].LISTED_CANDIDATE, `LISTED_CANDIDATE missing in ${language}`);
    assert.ok(REASON_TEMPLATES[language].PAGE_DOMAIN_FOR_SALE, `PAGE_DOMAIN_FOR_SALE missing in ${language}`);
  }
});

test('a lookup carries how the listing was established', () => {
  const rows = [
    { source: 'bank_sweep_2026-12-19', kind: 'domains', entry: 'baridbank.com', evidence: 'candidate' },
    { source: 'phishtank', kind: 'urls', entry: 'https://bad.example/login', evidence: 'confirmed' },
  ];
  assert.equal(chooseThreatHit(rows, ['baridbank.com'], [])?.evidence, 'candidate');
  assert.equal(chooseThreatHit(rows, ['https://bad.example/login'], [])?.evidence, 'confirmed');
  // A row written before the column existed came from a feed.
  assert.equal(chooseThreatHit([{ source: 'destroylist', kind: 'domains', entry: 'x.tk' }], ['x.tk'], [])?.evidence, 'confirmed');
});

test('a page selling the domain is recognised as a sale, not as phishing', () => {
  assert.equal(isDomainForSalePage('baridbank.com', 'This domain is for sale! Buy this domain today.'), true);
  assert.equal(isDomainForSalePage('HugeDomains', 'baridbank.com is available for purchase'), true);
  assert.equal(isDomainForSalePage('تسجيل الدخول | البريد بنك', 'أدخل رقم حسابك وكلمة المرور'), false);
  assert.equal(isDomainForSalePage('', ''), false);
});

test('the card reads the name the engine judged, not the fragments around an invisible character', () => {
  // attijari-secu[ZWSP]re.com: the card used to print "re.com" as the domain,
  // which is a different site and not the one the person pasted.
  const explanation = explainVerdict({
    verdict: 'suspicious',
    signals: [{ code: 'BRAND_IMPERSONATION', severity: 'medium', params: { brand: 'Attijariwafa Bank' } }],
    kind: 'url',
    content: 'attijari-secu\u200Bre.com',
    language: 'Arabic',
  });
  const domains = (explanation.evidence ?? []).filter((item) => item.kind === 'domain').map((item) => item.value);
  assert.equal(domains.includes('re.com'), false, 'the card still shows re.com');
  assert.ok(domains.some((value) => value.includes('attijari-secure.com')), `domains were ${domains.join(', ')}`);
});
