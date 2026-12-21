import test from 'node:test';
import assert from 'node:assert/strict';
import { domainToUnicode } from 'node:url';

import { checkMessage } from '../src/lib/message-check.ts';
import { extractUrl } from '../src/lib/share.ts';
import { decodeHostPunycode, hostSkeleton, stripInvisible } from '../src/lib/host-skeleton.ts';
import { registrableDomain, threatLookupKeys, typosquatBrand, brandInTitle } from '../signals.ts';
import { moroccanBrandInHost } from '../moroccan-brands.ts';

// ---------------------------------------------------------------------------
// The bypasses that were reproduced against the engine before this file existed.
//
// Each of these used to get past the scanner with one character, and each is a
// case a scammer would reach for first because it is free: a zero-width space,
// a soft hyphen, a Cyrillic letter, a domain under a cheap suffix. The tests are
// written against what the engine reports, not against how it is written.
// ---------------------------------------------------------------------------

const ZWSP = '\u200B'; // zero-width space
const SHY = '\u00AD'; // soft hyphen

// --- 1. Invisible characters in the link ------------------------------------

test('a zero-width space inside a domain does not hide the link', () => {
  const report = checkMessage(`Your account is blocked. Verify now: https://attijari-secu${ZWSP}re.com/verify`, 'en');
  assert.equal(report.link, 'https://attijari-secure.com/verify');
  assert.ok(report.signals.some((signal) => signal.code === 'MSG_LINK'));
});

test('a soft hyphen inside a domain does not hide the link', () => {
  const report = checkMessage(`Your account is blocked. Verify now: https://attijari-secu${SHY}re.com/verify`, 'en');
  assert.equal(report.link, 'https://attijari-secure.com/verify');
});

test('a zero-width space in a domain written without a scheme does not invent a different domain', () => {
  // Before: the extractor matched the tail after the invisible character and
  // reported https://re.com, a domain the sender never wrote.
  const report = checkMessage(`attijari-secu${ZWSP}re.com verified your card`, 'en');
  assert.equal(report.link, 'https://attijari-secure.com');
});

test('a soft hyphen in a domain written without a scheme does not invent a different domain', () => {
  const report = checkMessage(`attijari-secu${SHY}re.com verified your card`, 'en');
  assert.equal(report.link, 'https://attijari-secure.com');
});

test('the share extractor reads the address a person was shown', () => {
  assert.equal(extractUrl({ title: '', text: `see https://attijari-secu${ZWSP}re.com/verify`, url: '' }), 'https://attijari-secure.com/verify');
  assert.equal(extractUrl({ title: '', text: `see https://attijari-secu${SHY}re.com/verify`, url: '' }), 'https://attijari-secure.com/verify');
});

test('stripInvisible removes the characters nobody can see and nothing else', () => {
  assert.equal(stripInvisible(`a${ZWSP}b${SHY}c\uFEFFd\u202Ee`), 'abcde');
  assert.equal(stripInvisible('attijari-secure.com'), 'attijari-secure.com');
});

// --- 2. Invisible characters in the path, against the URL feeds --------------

test('an invisible character in the path does not break the threat-table key', () => {
  const keys = threatLookupKeys(`https://evil.tk/pa${ZWSP}th`, 'evil.tk');
  assert.deepEqual(keys, ['https://evil.tk/path', 'evil.tk']);
  assert.equal(keys[0].includes('%e2%80%8b'), false);
});

test('a clean path and a path carrying a zero-width space produce the same key', () => {
  assert.deepEqual(
    threatLookupKeys(`https://evil.tk/pa${ZWSP}th`, 'evil.tk'),
    threatLookupKeys('https://evil.tk/path', 'evil.tk'),
  );
});

// --- 3. Punycode and homoglyph hosts ---------------------------------------

test('a punycode host is read as the brand it imitates', () => {
  assert.equal(typosquatBrand('xn--pple-43d.com'), 'apple');
});

test('the host a Cyrillic lookalike arrives as is the one that is judged', () => {
  // What the browser sends on the wire for https://аpple.com.
  const sent = new URL('https://\u0430pple.com').hostname;
  assert.equal(sent, 'xn--pple-43d.com');
  assert.equal(typosquatBrand(sent), 'apple');
});

test('a punycode lookalike of a Moroccan bank is read as that bank', () => {
  const sent = new URL('https://\u0430ttijariwafa.com').hostname;
  assert.equal(moroccanBrandInHost(sent)?.id, 'attijariwafa');
});

test('the brand name written in Cyrillic is read as the brand', () => {
  assert.equal(typosquatBrand('\u0430pple.com'), 'apple');
  assert.equal(brandInTitle('\u0410pple ID - Sign in', 'example.tk'), 'apple');
});

test('the punycode decoder reads a label the way the resolver does', () => {
  // The decoder is written out in host-skeleton.ts so the browser bundle does
  // not need node:url. Node's own domainToUnicode is the reference it is held to.
  const hosts = [
    'xn--pple-43d.com',
    'xn--80ak6aa92e.com',
    'xn--e1afmkfd.xn--p1ai',
    'xn--mgbh0fb.xn--mgberp4a5d4ar',
    'xn--bcher-kva.de',
    'xn--fiqs8s',
    'xn--p1ai',
    'plain.example.com',
  ];
  for (const host of hosts) {
    assert.equal(decodeHostPunycode(host), domainToUnicode(host), host);
  }
});

test('the skeleton leaves an honest host alone', () => {
  assert.equal(hostSkeleton('www.attijariwafabank.com'), 'www.attijariwafabank.com');
  assert.equal(typosquatBrand('attijariwafabank.com'), null);
  assert.equal(typosquatBrand('apple.com'), null);
});

test('an official brand domain is still its own domain after the skeleton', () => {
  assert.equal(typosquatBrand('login.paypal.com'), null);
  assert.equal(typosquatBrand('xn--e1afmkfd.xn--p1ai'), null); // пример.рф: an unrelated punycode host
});

// --- 4. A bare domain under a suffix nobody listed --------------------------

test('a bare domain under a cheap suffix is seen as a link', () => {
  for (const suffix of ['tk', 'ml', 'ga', 'cf', 'gq', 'cc', 'ws', 'ly']) {
    const report = checkMessage(`attijari-secure.${suffix} verified your card`, 'en');
    assert.equal(report.link, `https://attijari-secure.${suffix}`, `bare .${suffix} was not read as a link`);
  }
});

test('a bare domain under a suffix that was listed still works', () => {
  assert.equal(checkMessage('attijari-secure.com', 'en').link, 'https://attijari-secure.com');
  assert.equal(checkMessage('attijari-secure.com.ma', 'en').link, 'https://attijari-secure.com.ma');
});

test('a file extension is not a link, by decision', () => {
  for (const name of ['report.zip', 'clip.mov', 'notes.md', 'setup.sh', 'script.py', 'photo.jpg']) {
    assert.equal(checkMessage(`sent you ${name}`, 'en').link, null, `${name} was read as a link`);
  }
});

test('a time is not a link', () => {
  assert.equal(checkMessage('the bus leaves at 3.pm', 'en').link, null);
});

test('a dotted word is not a link', () => {
  assert.equal(checkMessage('\u0634\u0643\u0631\u0627.\u0646\u062a\u0643\u0644\u0645 \u063a\u062f\u0627', 'ar').link, null);
  assert.equal(checkMessage('Mr.Smith called', 'en').link, null);
});

// --- 5. The suffix list itself ---------------------------------------------

test('the registrable domain follows the public suffix list, not a hand-written copy', () => {
  // com.ma is not a public suffix: the registrant holds com.ma, not paypal.com.ma.
  assert.equal(registrableDomain('secure.paypal.com.ma'), 'com.ma');
  // co.ma is one: the registrant holds example.co.ma.
  assert.equal(registrableDomain('www.example.co.ma'), 'example.co.ma');
  assert.equal(registrableDomain('www.example.co.uk'), 'example.co.uk');
  assert.equal(registrableDomain('a.b.example.tk'), 'example.tk');
  assert.equal(registrableDomain('login.paypal.com'), 'paypal.com');
  assert.equal(registrableDomain('127.0.0.1'), '127.0.0.1');
});

// --- What already worked has to keep working -------------------------------

test('Arabic is still normalised before the rules read it', () => {
  const report = checkMessage(
    '\u0639\u0627\u062C\u0644: \u062A\u0645 \u0625\u064A\u0642\u0627\u0641 \u062D\u0633\u0627\u0628\u0643. \u0623\u0643\u062F \u0628\u064A\u0627\u0646\u0627\u062A \u0628\u0637\u0627\u0642\u062A\u0643 \u0627\u0644\u0622\u0646 \u0639\u0628\u0631 https://cih-secure.example/verify',
    'ar',
  );
  assert.equal(report.verdict, 'dangerous');
  assert.ok(report.signals.some((signal) => signal.code === 'MSG_CREDENTIAL_ASK'));
});

test('an Arabic message with an invisible character still reads the same', () => {
  const report = checkMessage(
    `\u0639\u0627\u062C\u0644: \u062A\u0645 \u0625\u064A\u0642\u0627\u0641 \u062D\u0633\u0627\u0628\u0643. \u0623\u0643\u062F \u0628\u064A\u0627\u0646\u0627\u062A \u0628\u0637\u0627\u0642\u062A\u0643 \u0627\u0644\u0622\u0646 \u0639\u0628\u0631 https://attijari-secu${ZWSP}re.com/verify \u0648\u0625\u0644\u0627 \u0633\u064A\u062A\u0645 \u0625\u063A\u0644\u0627\u0642 \u062D\u0633\u0627\u0628\u0643.`,
    'ar',
  );
  assert.equal(report.link, 'https://attijari-secure.com/verify');
  assert.equal(report.verdict, 'dangerous');
});

test('a family message is still clean', () => {
  const report = checkMessage('\u0633\u0644\u0627\u0645\u060C \u063A\u0627\u062F\u064A \u0646\u0648\u0635\u0644 \u0644\u0644\u062F\u0627\u0631 \u0639\u0644\u0649 \u0627\u0644\u0633\u0627\u0639\u0629 \u0627\u0644\u0633\u0627\u0628\u0639\u0629.', 'ar');
  assert.equal(report.verdict, 'clean');
});

test('an ordinary sentence with a real link is still read as a link', () => {
  const report = checkMessage('Look at this: https://www.hespress.com/article/12345', 'en');
  assert.equal(report.link, 'https://www.hespress.com/article/12345');
});

test('a message of nothing but invisible characters is empty, not clean', () => {
  assert.equal(checkMessage(`${ZWSP}${SHY}${ZWSP}`, 'en').verdict, 'empty');
});
