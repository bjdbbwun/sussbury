import test from 'node:test';
import assert from 'node:assert/strict';

import { cardStateFor, verdictFromScan } from '../src/lib/verdict-card.ts';

// The rule the whole AI layer exists to keep: green with the word safe is a
// promise that something checked the message. Only a rule may make it.

test('a rule-cleared message is the green word', () => {
  const state = cardStateFor({ verdict: 'safe', basis: 'rules', kind: 'message' });
  assert.equal(state.label, 'safe');
  assert.equal(state.green, true);
});

test('a model-only clear keeps the calm treatment and loses the word safe', () => {
  const state = cardStateFor({ verdict: 'safe', basis: 'model', kind: 'message' });
  assert.equal(state.label, 'noKnownSign');
  assert.equal(state.tone, 'safe');
});

test('an unconfirmed message is never green, whatever the model said', () => {
  for (const basis of ['rules', 'model', null, undefined] as const) {
    const state = cardStateFor({ verdict: 'unknown', basis, kind: 'message' });
    assert.equal(state.label, 'unsure', String(basis));
    assert.equal(state.green, false, String(basis));
    assert.notEqual(state.tone, 'safe', String(basis));
  }
});

test('dangerous and suspicious come from the verdict, whoever decided', () => {
  assert.equal(cardStateFor({ verdict: 'dangerous', basis: 'model', kind: 'message' }).label, 'dangerous');
  assert.equal(cardStateFor({ verdict: 'suspicious', basis: 'rules', kind: 'message' }).label, 'suspicious');
  assert.equal(cardStateFor({ verdict: 'dangerous', kind: 'message' }).green, false);
});

test('the server verdict is mapped honestly, never coerced to safe', () => {
  assert.equal(verdictFromScan('safe'), 'safe');
  assert.equal(verdictFromScan('suspicious'), 'suspicious');
  assert.equal(verdictFromScan('dangerous'), 'dangerous');
  // Everything else is unconfirmed: a missing field, an empty string, a typo,
  // the word the server uses when neither the rules nor the model could tell.
  for (const value of ['unknown', '', null, undefined, 'SAFE', 'maybe', 1]) {
    assert.equal(verdictFromScan(value), 'unknown', String(value));
  }
});
