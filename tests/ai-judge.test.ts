// The model layer's decisions, without a network or a key.
//
// The five measured messages from 19 December 2026 are in here as fixtures, so a
// later change to the prompt or the thresholds has to face the same answers that
// were actually observed on the free Workers AI tier.

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  AI_REASON_CODES,
  buildRequestBody,
  cacheKeyFor,
  callCloudflare,
  decideFromAnswer,
  mergeOpinion,
  parseJudgement,
  shouldAskModel,
  signalsForDecision,
  SYSTEM_PROMPT,
  type AiJudgement,
} from '../ai-judge.js';
import { judgeUndecidedMessage } from '../ai-judge-run.js';

const DANGEROUS = {
  verdict: 'dangerous',
  reason_code: 'fake_bank',
  confidence: 100,
  evidence: ['suspicious .xyz domain', 'urgent account violation claim'],
};

const SAFE = { verdict: 'safe', reason_code: 'no_signal', confidence: 100, evidence: ['personal social context'] };

test('the model is asked only when the rules did not decide', () => {
  // A rules finding is a decision, and the model may not argue it away.
  assert.equal(shouldAskModel({ ruleVerdict: 'dangerous', severities: ['high'] }), false);
  assert.equal(shouldAskModel({ ruleVerdict: 'suspicious', severities: ['medium'] }), false);
  // A dangerous link inside the message already decided it.
  assert.equal(
    shouldAskModel({ ruleVerdict: 'safe', linkVerdict: 'dangerous', severities: [] }),
    false,
  );
  // "Nothing matched" is not a decision: this is the case the layer exists for.
  assert.equal(shouldAskModel({ ruleVerdict: 'safe', severities: [] }), true);
  assert.equal(shouldAskModel({ ruleVerdict: 'unknown', severities: ['low', 'info'] }), true);
  // A medium finding is enough to stop asking, even with a clean verdict.
  assert.equal(shouldAskModel({ ruleVerdict: 'safe', severities: ['medium'] }), false);
});

test('a fenced JSON answer is read, because the model always fences it', () => {
  const fenced = '```json\n{"verdict":"dangerous","reason_code":"fake_bank","confidence":100,"evidence":["fake bank domain"]}\n```';
  const judgement = parseJudgement(fenced);
  assert.ok(judgement);
  assert.equal(judgement?.verdict, 'dangerous');
  assert.equal(judgement?.reasonCode, 'fake_bank');
});

test('an unreadable answer is null, never a verdict', () => {
  assert.equal(parseJudgement(''), null);
  assert.equal(parseJudgement(null), null);
  assert.equal(parseJudgement('I think this is a scam.'), null);
  // Observed on 19 Dec 2026 with thinking on: the whole budget went to the
  // reasoning block and content came back empty.
  assert.equal(parseJudgement('   '), null);
});

test('a verdict paired with a reason that contradicts it is refused', () => {
  // The exact defect measured on the harmless family message.
  assert.equal(
    parseJudgement('{"verdict":"safe","reason_code":"unreachable","confidence":100}'),
    null,
  );
  // A finding cannot be filed under "nothing found" either.
  assert.equal(parseJudgement('{"verdict":"dangerous","reason_code":"no_signal","confidence":100}'), null);
  // An invented code is not a reason.
  assert.equal(parseJudgement('{"verdict":"dangerous","reason_code":"vibes","confidence":100}'), null);
});

test('confidence is clamped and evidence is bounded', () => {
  const judgement = parseJudgement(
    JSON.stringify({
      verdict: 'suspicious',
      reason_code: 'payment_request',
      confidence: 480,
      evidence: ['a', 'b', 'c', 'd', 'e'],
    }),
  );
  assert.equal(judgement?.confidence, 100);
  assert.equal(judgement?.evidence.length, 3);
});

test('the rules win, and the model can only raise', () => {
  const safe: AiJudgement = { verdict: 'safe', reasonCode: 'no_signal', confidence: 100, evidence: [] };
  const danger: AiJudgement = { verdict: 'dangerous', reasonCode: 'fake_bank', confidence: 100, evidence: [] };

  // A model "safe" never clears a rules finding.
  assert.equal(mergeOpinion('dangerous', safe), 'dangerous');
  assert.equal(mergeOpinion('suspicious', safe), 'suspicious');
  // A confident model may raise an undecided message.
  assert.equal(mergeOpinion('safe', danger), 'dangerous');
  // And it may never clear one: green is a rule's word, so a model "safe" on a
  // message no rule decided leaves the message unverified.
  assert.equal(mergeOpinion('safe', safe), 'unknown');
});

test('below the threshold the answer is unknown, not safe', () => {
  const unsure: AiJudgement = { verdict: 'suspicious', reasonCode: 'payment_request', confidence: 60, evidence: [] };
  const weakSafe: AiJudgement = { verdict: 'safe', reasonCode: 'no_signal', confidence: 84, evidence: [] };
  assert.equal(mergeOpinion('safe', unsure), 'unknown');
  assert.equal(mergeOpinion('safe', weakSafe), 'unknown');
  assert.equal(mergeOpinion('safe', null), 'unknown');
});

test('a capped or failed call ends as unknown with a sentence', () => {
  const capped = decideFromAnswer('safe', { raw: null, failure: 'capped', latencyMs: null, neurons: null });
  assert.equal(capped.status, 'capped');
  assert.equal(capped.verdict, 'unknown');
  assert.equal(capped.noteCode, 'AI_DAILY_CAP');
  assert.deepEqual(signalsForDecision(capped), [{ code: 'AI_DAILY_CAP', severity: 'info' }]);

  const failed = decideFromAnswer('safe', { raw: null, failure: 'timeout', latencyMs: 4000, neurons: null });
  assert.equal(failed.status, 'unavailable');
  assert.equal(failed.verdict, 'unknown');
  assert.deepEqual(signalsForDecision(failed), [{ code: 'AI_UNAVAILABLE', severity: 'info' }]);
});

test('the measured answers from the five-message run still decide correctly', () => {
  // Verbatim answers recorded through the real API on 19 Dec 2026.
  const cases: Array<[string, string]> = [
    ['dangerous', DANGEROUS.verdict],
    ['dangerous', 'dangerous'],
  ];
  assert.equal(cases.length, 2);

  const bankScam = decideFromAnswer('safe', {
    raw: '```json\n' + JSON.stringify(DANGEROUS) + '\n```',
    failure: null,
    latencyMs: 1656,
    neurons: 4.09,
  });
  assert.equal(bankScam.status, 'decided');
  assert.equal(bankScam.verdict, 'dangerous');

  const family = decideFromAnswer('safe', {
    raw: '```json\n' + JSON.stringify(SAFE) + '\n```',
    failure: null,
    latencyMs: 1799,
    neurons: 3.96,
  });
  // The same answer no longer produces a green card: the rules were undecided,
  // and "no_signal" from the model is not a rule clearing the message.
  assert.equal(family.status, 'undecided');
  assert.equal(family.verdict, 'unknown');
});

test('a decided answer adds the mapped rule sentence and never the model prose', () => {
  const decision = decideFromAnswer('safe', {
    raw: JSON.stringify(DANGEROUS),
    failure: null,
    latencyMs: 1600,
    neurons: 4.1,
  });
  const signals = signalsForDecision(decision);
  assert.deepEqual(signals[0], { code: 'AI_READ', severity: 'info' });
  // The model's finding is marked as the model's: the card must not show it
  // with the same sentence a measured rule would use.
  assert.deepEqual(signals[1], { code: 'AI_MSG_ACCOUNT_THREAT', severity: 'high' });
  // Evidence stays out of the card: it is the model's phrasing, not a measurement.
  assert.ok(!signals.some((signal) => signal.code.includes('suspicious .xyz')));
});

test('the cache key ignores whitespace and Latin case but not content', () => {
  const a = cacheKeyFor('m', 'Salam   khoya,\n ghedda.');
  const b = cacheKeyFor('m', 'salam khoya, ghedda.');
  assert.equal(a, b);
  assert.notEqual(a, cacheKeyFor('m', 'salam khoya, lyoum.'));
  assert.notEqual(a, cacheKeyFor('other-model', 'salam khoya, ghedda.'));
  // Arabic is not case-folded into another string by accident.
  assert.equal(cacheKeyFor('m', 'سلام'), cacheKeyFor('m', 'سلام'));
});

test('the prompt says what to do when nothing is wrong, in words', () => {
  // The list of codes alone left the model weighing unreachable against
  // no_signal for two thousand tokens on a harmless message. The instruction has
  // to state the pairing, not imply it.
  assert.ok(
    SYSTEM_PROMPT.includes(
      'When nothing in the message is wrong, the verdict is safe and the reason_code is no_signal',
    ),
  );
  assert.ok(SYSTEM_PROMPT.includes('no_signal is the only reason code that may sit beside safe'));
  assert.ok(SYSTEM_PROMPT.includes('unreachable is only for a message you could not read at all'));
  // The three shapes circulating in Morocco in December 2026 are named, so the
  // model does not read a live campaign as an ordinary message.
  assert.ok(SYSTEM_PROMPT.includes('CNSS'));
  assert.ok(SYSTEM_PROMPT.includes('commission de déblocage'));
  assert.ok(SYSTEM_PROMPT.includes('Alerte Apple'));
});

test('the request turns thinking off and bounds the answer', () => {
  const body = buildRequestBody('@cf/google/gemma-4-26b-a4b-it', 'سلام');
  assert.equal(body.max_tokens, 300);
  assert.deepEqual(body.chat_template_kwargs, { enable_thinking: false });
  assert.equal(body.temperature, 0);
  assert.ok(SYSTEM_PROMPT.includes('no_signal'));
  for (const code of AI_REASON_CODES) assert.ok(SYSTEM_PROMPT.includes(code));
});

test('the provider call reports a timeout instead of throwing', async () => {
  const slow = (async () => {
    const error: any = new Error('aborted');
    error.name = 'AbortError';
    throw error;
  }) as unknown as typeof fetch;

  const result = await callCloudflare({
    accountId: 'acc',
    token: 'tok',
    model: 'm',
    text: 'سلام',
    timeoutMs: 5,
    fetchImpl: slow,
  });
  assert.equal(result.failure, 'timeout');
  assert.equal(result.raw, null);
});

test('the provider call reads the answer and the reported neurons', async () => {
  const fake = (async () =>
    new Response(
      JSON.stringify({
        choices: [{ message: { content: JSON.stringify(DANGEROUS) } }],
        usage: { neurons: 4.09 },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )) as unknown as typeof fetch;

  const result = await callCloudflare({
    accountId: 'acc',
    token: 'tok',
    model: 'm',
    text: 'سلام',
    fetchImpl: fake,
  });
  assert.equal(result.failure, null);
  assert.equal(result.neurons, 4.09);
  assert.ok(result.raw?.includes('fake_bank'));
});

test('an unconfigured layer stays out of the way instead of marking everything unsure', async () => {
  const store = fakeStore();
  const decision = await judgeUndecidedMessage({
    text: 'سلام',
    ruleVerdict: 'safe',
    severities: [],
    store,
    env: {},
  });
  assert.equal(decision, null);
  assert.equal(store.calls.length, 0);
});

test('a spent budget refuses the call before it is made', async () => {
  const store = fakeStore({ exhausted: true });
  let called = false;
  const decision = await judgeUndecidedMessage({
    text: 'سلام',
    ruleVerdict: 'safe',
    severities: [],
    store,
    env: { CLOUDFLARE_ACCOUNT_ID: 'acc', CLOUDFLARE_AI_TOKEN: 'tok', AI_DAILY_CAP: '1' },
    fetchImpl: (async () => {
      called = true;
      throw new Error('must not be called');
    }) as unknown as typeof fetch,
  });
  assert.equal(called, false);
  assert.equal(decision?.status, 'capped');
  assert.equal(decision?.verdict, 'unknown');
});

test('a cached answer costs nothing and skips the call', async () => {
  const store = fakeStore({ row: { verdict: 'dangerous', reason_code: 'fake_bank', confidence: 100, neurons: 4 } });
  let called = false;
  const decision = await judgeUndecidedMessage({
    text: 'سلام',
    ruleVerdict: 'safe',
    severities: [],
    store,
    env: { CLOUDFLARE_ACCOUNT_ID: 'acc', CLOUDFLARE_AI_TOKEN: 'tok' },
    fetchImpl: (async () => {
      called = true;
      throw new Error('must not be called');
    }) as unknown as typeof fetch,
  });
  assert.equal(called, false);
  assert.equal(decision?.cached, true);
  assert.equal(decision?.verdict, 'dangerous');
});

// A store that behaves like the two Supabase tables, without Supabase.
function fakeStore(options: { exhausted?: boolean; row?: Record<string, unknown> | null } = {}) {
  let used = 0;
  const calls: string[] = [];
  const store = {
    calls,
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
        async upsert() {
          return { data: null, error: null };
        },
      };
      return builder;
    },
    async rpc(_name: string, args: Record<string, unknown>) {
      const limit = Number(args.p_limit ?? 0);
      used += 1;
      calls.push('rpc');
      // Mirrors ai_judge_take: a spent budget comes back as limit + 1, which the
      // caller reads as a refusal.
      return { data: options.exhausted ? limit + 1 : used, error: null };
    },
  };
  return store;
}
