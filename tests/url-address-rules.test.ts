// ---------------------------------------------------------------------------
// What the address itself says, before any network call.
//
// The rule that started this: http://185.220.101.4/login came back "safe". An
// address bar with numbers and a sign-in path is how a page with no domain at
// all asks for a password, and calling that safe is the one thing this product
// must never do.
//
// Every rule here is named, so the card can say which one fired.
// ---------------------------------------------------------------------------

import test from 'node:test';
import assert from 'node:assert/strict';
import { addressSignals, decideVerdict, passwordOverPlainHttp } from '../signals.ts';

const codes = (url: string) => addressSignals(url).map((signal) => signal.code);

test('a bare IP with a sign-in path is a finding, not a safe link', () => {
  const signals = addressSignals('http://185.220.101.4/login');
  assert.ok(signals.some((signal) => signal.code === 'RAW_IP_LOGIN_PATH'));
  // One IP rule fires, not both: two would sum to "dangerous" on heuristics alone.
  assert.equal(signals.filter((s) => s.code.startsWith('RAW_IP_')).length, 1);
  assert.equal(decideVerdict(signals, true).verdict, 'suspicious');
});

test('the sign-in path is matched as a path segment, not as a substring', () => {
  assert.ok(codes('http://185.220.101.4/verify').includes('RAW_IP_LOGIN_PATH'));
  assert.ok(codes('http://185.220.101.4/wallet/top').includes('RAW_IP_LOGIN_PATH'));
  assert.ok(!codes('http://185.220.101.4/about').includes('RAW_IP_LOGIN_PATH'));
});

test('a bare IP over plain HTTP is a finding on its own', () => {
  const signals = addressSignals('http://185.220.101.4/about');
  assert.ok(signals.some((signal) => signal.code === 'RAW_IP_NO_TLS'));
  assert.equal(decideVerdict(signals, true).verdict, 'suspicious');
  // Over TLS, the same address keeps the finding it earned and loses the other.
  assert.ok(!codes('https://185.220.101.4/about').includes('RAW_IP_NO_TLS'));
});

test('a punycode name is a finding: that is how one name imitates another', () => {
  const signals = addressSignals('https://xn--80ak6aa92e.com');
  assert.ok(signals.some((signal) => signal.code === 'PUNYCODE_HOST'));
  assert.equal(decideVerdict(signals, true).verdict, 'suspicious');
});

test('a shortener is shown but does not condemn the link on its own', () => {
  const signals = addressSignals('https://bit.ly/3xyzabc');
  const shortener = signals.find((signal) => signal.code === 'SHORTENER_LINK');
  assert.ok(shortener);
  assert.equal(shortener?.severity, 'low');
  // The person is told where it goes, and the verdict stays "no findings".
  assert.equal(decideVerdict(signals, true).verdict, 'safe');
});

test('an ordinary address produces no address findings', () => {
  assert.deepEqual(codes('https://example.com'), []);
  assert.deepEqual(codes('https://www.sussbury.app/terms'), []);
});

test('a password field on a page without TLS is a finding', () => {
  assert.equal(passwordOverPlainHttp(true, 'http://185.220.101.4/login'), true);
  assert.equal(passwordOverPlainHttp(true, 'https://bank.example/login'), false);
  assert.equal(passwordOverPlainHttp(false, 'http://example.com'), false);
});

test('a garbage string produces nothing rather than throwing', () => {
  assert.deepEqual(addressSignals('not a url at all'), []);
});
