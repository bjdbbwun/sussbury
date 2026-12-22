// ---------------------------------------------------------------------------
// Two ways a real site was judged on the wrong question.
//
// 1. A phishing page hosted on a shared host the brand owns. phishtank listed
//    five Google Docs pages; the engine saw "the host belongs to Google", took
//    the listing for a feed error, could not open the page, and answered
//    "could not be verified" instead of "dangerous". The listing is the
//    evidence; the host's owner is not.
//
// 2. A brand's own site whose ownership is proven in the registry but not in
//    the engine's static copy of it. attijariwafabank.com is recorded in
//    brand_registry with the proof that established it (the bank published a
//    notice in its own name, and its SSO lives on attijariwafa.com), and the
//    engine still did not know it owned the domain. Behind its bot check the
//    page cannot be read, so the bank's own site came back "could not be
//    verified" — and the same held for wafacash.com, iam.ma, avito.ma and
//    marjane.ma.
//
// Both are fixed in one place each, and both tests below are the before/after.
// ---------------------------------------------------------------------------

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  decideVerdict,
  feedHitIsBrandError,
  isBrandOwnedHost,
  setRegistryOwnedDomains,
  type Signal,
} from '../signals.ts';

// The rows brand_registry holds today with confidence = 'own-page'.
const PROVEN = [
  { brand: 'attijariwafa', domain: 'attijariwafabank.com' },
  { brand: 'attijariwafa', domain: 'attijariwafa.com' },
  { brand: 'wafacash', domain: 'wafacash.com' },
  { brand: 'iam', domain: 'iam.ma' },
  { brand: 'avito', domain: 'avito.ma' },
  { brand: 'marjane', domain: 'marjane.ma' },
  { brand: 'inwi', domain: 'inwi.ma' },
  { brand: 'cmi', domain: 'cmi.co.ma' },
];

test('a listing on a shared host the brand owns is not a feed error', () => {
  // docs.google.com is Google's, and the listed page is a Google Docs phishing
  // page. Ownership of the host says nothing about the page.
  assert.equal(feedHitIsBrandError('docs.google.com', 'google'), false);
  assert.equal(feedHitIsBrandError('forms.office.com', 'microsoft'), false);
  assert.equal(feedHitIsBrandError('sites.google.com', 'google'), false);
});

test('a listing on the brand own apex is a feed error, as before', () => {
  assert.equal(feedHitIsBrandError('google.com', 'google'), true);
  assert.equal(feedHitIsBrandError('www.google.com', 'google'), true);
  assert.equal(feedHitIsBrandError('GOOGLE.COM.', 'google'), true);
});

test('a host nobody proved owns it is never a feed error', () => {
  assert.equal(feedHitIsBrandError('docs.google.com', null), false);
  assert.equal(feedHitIsBrandError('google.com', ''), false);
});

test('the phishtank Google Docs listing stays dangerous', () => {
  // The signals recorded for the real scan: a confirmed listing, plus the feed
  // error line the old code wrote on top of it.
  const signals: Signal[] = [
    { code: 'LISTED_BLOCKLIST', severity: 'high', params: { source: 'phishtank' } },
    { code: 'FEED_ERROR_BRAND_OWNED', severity: 'info', params: { brand: 'google' } },
  ];
  const { verdict } = decideVerdict(signals, false, []);
  assert.equal(verdict, 'dangerous');
});

test('the old behaviour is what the fix removes', () => {
  // Before: the exemption was applied to any host the brand owned, so the page
  // that could not be opened overrode a confirmed listing.
  const ownedBrand = 'google';
  const feedHit = true;
  const pageOpened = false;
  const before = Boolean(ownedBrand) && feedHit && !pageOpened;
  assert.equal(before, true);
  // After: the same scan, gated by the ownership rule.
  const after = feedHit && !pageOpened && feedHitIsBrandError('docs.google.com', ownedBrand);
  assert.equal(after, false);
});

test('a bank domain proven in the registry is owned, without reading its page', () => {
  setRegistryOwnedDomains(PROVEN);
  assert.equal(isBrandOwnedHost('www.attijariwafabank.com'), 'attijariwafa');
  assert.equal(isBrandOwnedHost('attijariwafabank.com'), 'attijariwafa');
  assert.equal(isBrandOwnedHost('oauth.attijariwafa.com'), 'attijariwafa');
  assert.equal(isBrandOwnedHost('wafacash.com'), 'wafacash');
  assert.equal(isBrandOwnedHost('iam.ma'), 'iam');
  assert.equal(isBrandOwnedHost('avito.ma'), 'avito');
  assert.equal(isBrandOwnedHost('marjane.ma'), 'marjane');
});

test('a lookalike is still not owned by the brand it copies', () => {
  setRegistryOwnedDomains(PROVEN);
  assert.equal(isBrandOwnedHost('attijari-secure.com'), null);
  assert.equal(isBrandOwnedHost('attijariwafabank.secure-login.com'), null);
  assert.equal(isBrandOwnedHost('wafacash.net'), null);
  assert.equal(isBrandOwnedHost('cih-bank.com'), null);
});

test('an unproven registry row proves nothing', () => {
  // Only confidence = 'own-page' rows are handed to the engine, so a row marked
  // unconfirmed never reaches this map. The setter takes what it is given, and
  // an empty set leaves the static list in charge.
  setRegistryOwnedDomains([]);
  assert.equal(isBrandOwnedHost('attijariwafabank.com'), null);
  // The static list still answers for the brands it covers.
  assert.equal(isBrandOwnedHost('www.google.com'), 'google');
});
