// The two release gates, as tests.
//
// 1. Green with the word "سالم" is a promise that something checked the message.
//    Only a rule may make it. A model's own confidence never unlocks it, and an
//    unconfirmed message is never green at all.
// 2. What reaches the cache is the verdict and nothing that can carry the
//    message back. The reply quotes the message in its evidence phrases, so it
//    is dropped before it is stored.

import test from 'node:test';
import assert from 'node:assert/strict';

import { cardStateFor } from '../src/lib/verdict-card.js';
import { decideFromAnswer, decideFromJudgement, parseJudgement } from '../ai-judge.js';
import { judgeUndecidedMessage } from '../ai-judge-run.js';
import { readCachedJudgement, writeCachedJudgement } from '../ai-judge-store.js';

const CONFIDENT_SAFE = JSON.stringify({
  verdict: 'safe',
  reason_code: 'no_signal',
  confidence: 100,
  evidence: ['personal social context'],
});

test('a safe that only the model reached is not a verdict at all', () => {
  // The rules were undecided, the model came back confident and safe.
  const decision = decideFromAnswer('safe', {
    raw: CONFIDENT_SAFE,
    failure: null,
    latencyMs: 1200,
    neurons: 3.6,
  });
  // Green is a rule's word. A model that finds nothing has not cleared the
  // message, so it stays unverified rather than becoming a calm green card.
  assert.equal(decision.verdict, 'unknown');
  assert.equal(decision.status, 'undecided');

  const card = cardStateFor({ verdict: decision.verdict, basis: 'model', kind: 'message' });
  assert.equal(card.label, 'unsure');
  assert.notEqual(card.label, 'safe');
  assert.notEqual(card.label, 'noKnownSign');
  assert.equal(card.green, false);
  assert.equal(card.tone, 'unknown');
});

test('a quiet scan says we found no evidence, and is not green', () => {
  // The green word is kept for a domain proven to belong to the name it
  // carries. A scan where the rules found nothing is a fact about our search.
  const card = cardStateFor({ verdict: 'safe', basis: 'rules', kind: 'message' });
  assert.equal(card.label, 'nothingFound');
  assert.equal(card.green, false);
  assert.equal(card.tone, 'unknown');
});

test('a proven domain is the only thing that earns the green word', () => {
  const card = cardStateFor({ verdict: 'safe', basis: 'rules', kind: 'url', verified: true });
  assert.equal(card.label, 'verified');
  assert.equal(card.green, true);
  assert.equal(card.tone, 'safe');
});

test('nothing unconfirmed is ever green', () => {
  const cases = [
    // A timeout.
    decideFromAnswer('safe', { raw: null, failure: 'timeout', latencyMs: 4000, neurons: null }),
    // A spent budget.
    decideFromAnswer('safe', { raw: null, failure: 'capped', latencyMs: null, neurons: null }),
    // An answer that could not be read.
    decideFromAnswer('safe', { raw: 'I think it is fine.', failure: null, latencyMs: 900, neurons: 3 }),
    // A model that was not sure enough.
    decideFromAnswer('safe', {
      raw: JSON.stringify({ verdict: 'suspicious', reason_code: 'payment_request', confidence: 55 }),
      failure: null,
      latencyMs: 900,
      neurons: 3,
    }),
  ];

  for (const decision of cases) {
    assert.equal(decision.verdict, 'unknown');
    const card = cardStateFor({ verdict: decision.verdict, basis: 'rules', kind: 'message' });
    assert.equal(card.green, false);
    assert.equal(card.tone, 'unknown');
    assert.equal(card.label, 'unsure');
  }
});

test('a missing configuration never renders green either', async () => {
  // The layer is off, so the app keeps the rules' answer. That answer is what
  // the card renders, and it is not green unless a rule said safe.
  const decision = await judgeUndecidedMessage({
    text: 'سلام',
    ruleVerdict: 'unknown',
    severities: [],
    store: captureStore().store,
    env: {},
  });
  assert.equal(decision, null);
  const card = cardStateFor({ verdict: 'unknown', basis: 'rules', kind: 'message' });
  assert.equal(card.green, false);
});

test('the cache is written with four fields and no part of the message', async () => {
  const sensitive = {
    verdict: 'dangerous' as const,
    reasonCode: 'fake_bank' as const,
    confidence: 100,
    evidence: ['message names 0612345678', 'card 4111111111111111 mentioned', 'address Rue X'],
  };
  const captured = captureStore();

  await writeCachedJudgement(captured.store, 'key-1', sensitive, '@cf/google/gemma-4-26b-a4b-it', 4.1);

  assert.equal(captured.writes.length, 1);
  const row = captured.writes[0];
  assert.deepEqual(Object.keys(row).sort(), [
    'confidence',
    'created_at',
    'key',
    'model',
    'neurons',
    'reason_code',
    'verdict',
  ]);
  const serialised = JSON.stringify(row);
  for (const leak of ['0612345678', '4111111111111111', 'Rue X', 'evidence']) {
    assert.ok(!serialised.includes(leak), `the cache row must not carry ${leak}`);
  }
});

test('the whole path stores nothing that repeats the message', async () => {
  // A reply whose evidence quotes the message back, as the model's answers do.
  const reply = JSON.stringify({
    verdict: 'dangerous',
    reason_code: 'fake_bank',
    confidence: 100,
    evidence: ['asks to verify at cih-secure-verify.xyz', '24 hour deadline', 'bank claim'],
  });
  const captured = captureStore();
  const message = 'سلام، هاد رسالة من البنك: خاصك تدخل لهاد الرابط http://cih-secure-verify.xyz/login عندك 24 ساعة.';

  const decision = await judgeUndecidedMessage({
    text: message,
    ruleVerdict: 'safe',
    severities: [],
    store: captured.store,
    env: { CLOUDFLARE_ACCOUNT_ID: 'acc', CLOUDFLARE_AI_TOKEN: 'tok' },
    fetchImpl: (async () =>
      new Response(
        JSON.stringify({ choices: [{ message: { content: reply } }], usage: { neurons: 4.1 } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )) as unknown as typeof fetch,
  });

  assert.equal(decision?.verdict, 'dangerous');
  assert.equal(captured.writes.length, 1);
  const serialised = JSON.stringify(captured.writes[0]);
  for (const leak of ['cih-secure-verify.xyz', '24 ساعة', '24 hour deadline', 'رسالة من البنك', 'evidence']) {
    assert.ok(!serialised.includes(leak), `the cache row must not carry ${leak}`);
  }
  // What it does carry is enough to reach the same decision next time.
  assert.equal(captured.writes[0].verdict, 'dangerous');
  assert.equal(captured.writes[0].reason_code, 'fake_bank');
  assert.equal(captured.writes[0].confidence, 100);
});

test('a cached row rebuilds the same decision without any message text', async () => {
  const captured = captureStore({
    row: { verdict: 'safe', reason_code: 'no_signal', confidence: 100, neurons: 3.6 },
  });

  const cached = await readCachedJudgement(captured.store, 'key-2');
  assert.ok(cached);
  assert.deepEqual(cached?.judgement.evidence, []);

  const decision = decideFromJudgement('safe', cached!.judgement, {
    latencyMs: null,
    neurons: cached!.neurons,
    cached: true,
  });
  assert.equal(decision.status, 'undecided');
  assert.equal(decision.cached, true);
  // A cached safe from the model is not the green word either: the cache cannot
  // make the model's opinion into a rule's clearance.
  assert.equal(cardStateFor({ verdict: decision.verdict, basis: 'model', kind: 'message' }).label, 'unsure');
});

test('an unreadable reply is never cached', async () => {
  const captured = captureStore();
  await judgeUndecidedMessage({
    text: 'سلام',
    ruleVerdict: 'safe',
    severities: [],
    store: captured.store,
    env: { CLOUDFLARE_ACCOUNT_ID: 'acc', CLOUDFLARE_AI_TOKEN: 'tok' },
    fetchImpl: (async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: 'not json' } }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })) as unknown as typeof fetch,
  });
  assert.equal(captured.writes.length, 0);
});

test('a reply with a contradictory pair is never cached', async () => {
  const captured = captureStore();
  const bad = JSON.stringify({ verdict: 'safe', reason_code: 'unreachable', confidence: 100 });
  assert.equal(parseJudgement(bad), null);
  const decision = await judgeUndecidedMessage({
    text: 'سلام',
    ruleVerdict: 'safe',
    severities: [],
    store: captured.store,
    env: { CLOUDFLARE_ACCOUNT_ID: 'acc', CLOUDFLARE_AI_TOKEN: 'tok' },
    fetchImpl: (async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: bad } }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })) as unknown as typeof fetch,
  });
  assert.equal(decision?.verdict, 'unknown');
  assert.equal(captured.writes.length, 0);
});

// A store that records every write, and answers reads from a fixed row.
function captureStore(options: { row?: Record<string, unknown> | null } = {}) {
  const writes: Array<Record<string, unknown>> = [];
  const store = {
    from(_table: string) {
      const builder = {
        select() {
          return builder;
        },
        eq() {
          return builder;
        },
        async maybeSingle() {
          return { data: options.row ?? null, error: null };
        },
        async upsert(row: Record<string, unknown>) {
          writes.push(row);
          return { data: null, error: null };
        },
      };
      return builder;
    },
    async rpc(_name: string, args: Record<string, unknown>) {
      return { data: 1, error: null, ...(args ? {} : {}) };
    },
  };
  return { store, writes };
}
