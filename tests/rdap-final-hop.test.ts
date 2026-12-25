// The RDAP answer's own URL is checked before its body is read.
//
// The hop is vetted before the request; this is the second look, for the case
// where the runtime lands somewhere other than the URL that was checked.

import test from 'node:test';
import assert from 'node:assert/strict';
import { rdapHopNeedsRecheck } from '../app.ts';

test('a hop that stayed on the checked origin needs no second look', () => {
  assert.equal(rdapHopNeedsRecheck('https://rdap.verisign.com/com/v1/domain/x.com', 'https://rdap.verisign.com/com/v1/domain/x.com'), false);
});

test('a hop that changed origin is checked again', () => {
  assert.equal(rdapHopNeedsRecheck('https://rdap.org/domain/x.com', 'http://169.254.169.254/latest/meta-data/'), true);
  assert.equal(rdapHopNeedsRecheck('https://rdap.org/domain/x.com', 'https://evil.example/answer'), true);
});

test('a URL that cannot be parsed is never trusted', () => {
  assert.equal(rdapHopNeedsRecheck('https://rdap.org/domain/x.com', 'not a url'), true);
  assert.equal(rdapHopNeedsRecheck('', ''), true);
});
