// The name is evidence.
//
// On 23 Dec 2026 `attijariwafa-bank.secure-login.ma` came back «unknown». The
// domain did not resolve, and the dead-domain path answered before anything
// read the name: nothing was fetched, so nothing was known. That is the wrong
// answer at the wrong moment - a phishing domain is registered days before a
// page is served, and often no page is ever served at all. A Moroccan brand's
// name beside a word that asks for trust is the whole trick, and it is visible
// from the address alone.
//
// The rule is narrow on purpose. `secure-login.ma` is a business, not a crime;
// a brand with no trust word stays a lead; a brand's own domains are never
// touched. The corpus below is the standing proof of both directions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { nameOnlyImpersonation, trustWordInHost } from '../moroccan-brands.ts';
import { decideVerdict, type Signal } from '../signals.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const corpus = JSON.parse(readFileSync(resolve(root, 'tests/fixtures/ma-scam-corpus.json'), 'utf8'));
const dangerous: { id: string; host: string; brand: string; trust: string }[] = corpus.domain_cases.dangerous;
const clean: { id: string; host: string; note: string }[] = corpus.domain_cases.clean;

// What the dead-domain path in app.ts builds for a named impersonation. Kept
// here as the one definition the verdict test and the app must agree on.
function namedImpersonationSignals(host: string): Signal[] {
  const named = nameOnlyImpersonation(host);
  assert.ok(named, `${host} should read as a named impersonation`);
  return [
    { code: 'BRAND_IMPERSONATION', severity: 'high', params: { brand: named.brand, trust: named.trust } },
    { code: 'DNS_NO_RECORD', severity: 'info' },
  ];
}

test('the live miss: attijariwafa-bank.secure-login.ma is dangerous, not unknown', () => {
  const host = 'attijariwafa-bank.secure-login.ma';
  const named = nameOnlyImpersonation(host);
  assert.deepEqual(named, { brand: 'Attijariwafa Bank', trust: 'secure' });
  // No page was reached. The name alone has to carry it.
  const { verdict, riskScore } = decideVerdict(namedImpersonationSignals(host), false, []);
  assert.equal(verdict, 'dangerous');
  assert.ok(typeof riskScore === 'number' && riskScore > 0);
});

test('every fake Moroccan domain in the corpus reads as a named impersonation', () => {
  assert.ok(dangerous.length >= 5, 'the corpus carries at least five fakes');
  for (const row of dangerous) {
    const named = nameOnlyImpersonation(row.host);
    assert.ok(named, `${row.id} ${row.host} should be named impersonation`);
    assert.equal(named?.brand, row.brand, `${row.id} brand`);
    assert.equal(named?.trust, row.trust, `${row.id} trust word`);
    const { verdict } = decideVerdict(namedImpersonationSignals(row.host), false, []);
    assert.equal(verdict, 'dangerous', `${row.id} ${row.host}`);
  }
});

test('no false positives: the clean half of the corpus stays untouched', () => {
  for (const row of clean) {
    assert.equal(nameOnlyImpersonation(row.host), null, `${row.id} ${row.host}: ${row.note}`);
  }
  assert.equal(clean.length >= 10, true);
});

test('a trust word with no brand is not a signal', () => {
  // The rule the parent set: secure-login on a brandless domain is not danger.
  for (const host of ['secure-login.ma', 'verify-account.com', 'login.gov.ma', 'paiement-securise.net']) {
    assert.equal(trustWordInHost(host) !== null, true, `${host} carries a trust word`);
    assert.equal(nameOnlyImpersonation(host), null, `${host} names no brand`);
  }
});

test('a brand with no trust word stays a lead, not a danger', () => {
  for (const host of ['attijariwafabank.cn', 'cihbank-news.com', 'baridbank.info']) {
    assert.equal(nameOnlyImpersonation(host), null, `${host} asks for nothing`);
  }
});

test('the brand own domains never read as impersonation', () => {
  for (const host of ['attijariwafabank.com', 'www.attijariwafabank.ma', 'cihbank.ma', 'inwi.ma', 'groupebcp.com', 'wafacash.com', 'iam.ma', 'albaridbank.ma']) {
    assert.equal(nameOnlyImpersonation(host), null, host);
  }
});

test('a brand beside a trust word reaches dangerous even when the page was never reached', () => {
  const signals = namedImpersonationSignals('cihbank-verification.com');
  const { verdict } = decideVerdict(signals, false, []);
  assert.equal(verdict, 'dangerous');
  // ...and a name-only brand without the trust word does not, so the rule did
  // not swallow the calibration it was added to.
  const brandOnly: Signal[] = [{ code: 'BRAND_IMPERSONATION', severity: 'high', params: { brand: 'CIH Bank' } }];
  assert.notEqual(decideVerdict(brandOnly, false, []).verdict, 'dangerous');
});

// The credential-harvesting case: a live page with a password field whose title
// claims a brand that does not own the domain. Two independent facts about the
// same page, and it used to need three before it could reach dangerous, so a real
// "Sign in - Google Accounts" page on a host called owa.inboxadmin.org stopped at
// suspicious.
test('a password field under a claimed brand is dangerous', () => {
  const signals: Signal[] = [
    { code: 'CONTENT_BRAND_TITLE', severity: 'medium', params: { brand: 'Google' } },
    { code: 'PAGE_PASSWORD_FIELD', severity: 'medium', params: {} },
    { code: 'CERT_AGE_NEW', severity: 'medium', params: { days: 1 } },
  ];
  assert.equal(decideVerdict(signals, true, []).verdict, 'dangerous');
  // The same page without the password field is not: a title alone is a claim.
  const titleOnly = signals.filter((signal) => signal.code !== 'PAGE_PASSWORD_FIELD');
  assert.notEqual(decideVerdict(titleOnly, true, []).verdict, 'dangerous');
});
