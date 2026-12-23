// Runs the model layer for one message: budget, cache, call, decision.
//
// The order matters. The cache is checked first because a repeat message should
// cost nothing at all, including budget. The budget is taken before the call,
// never after, so a refusal can never be discovered once the money is spent.

import {
  callCloudflare,
  cacheKeyFor,
  decideFromAnswer,
  decideFromJudgement,
  parseJudgement,
  shouldAskModel,
  type AiDecision,
  type GateInput,
} from './ai-judge.js';
import { readCachedJudgement, takeBudget, writeCachedJudgement, type AiStore } from './ai-judge-store.js';

export const DEFAULT_MODEL = '@cf/google/gemma-4-26b-a4b-it';
export const DEFAULT_DAILY_CAP = 500;
// 20 a day per person was below a normal family's use: a parent checking the
// messages that arrived that morning hit the ceiling before lunch. Cloudflare's
// free allocation is 10,000 neurons a day, this model costs 9,091 neurons per
// million input tokens and 27,273 per million output, and the calls measured so
// far average 6.0 neurons each (max 6.48). The global cap of 500 calls is what
// keeps the day inside that allocation: 500 x 6.5 is about 3,250 neurons, a
// third of it, and even the worst case (a full 300-token answer on a long
// message, about 17 neurons) stays under 10,000. Raising the per-person number
// therefore adds no cost; the global cap is the guard.
export const DEFAULT_USER_DAILY_CAP = 50;

export interface JudgeInput {
  text: string;
  ruleVerdict: GateInput['ruleVerdict'];
  linkVerdict?: GateInput['linkVerdict'];
  severities: GateInput['severities'];
  userId?: string | null;
  store: AiStore;
  /** Injected in tests. */
  fetchImpl?: typeof fetch;
  env?: Record<string, string | undefined>;
}

function readLimit(raw: string | undefined, fallback: number): number {
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
}

/**
 * Returns null when the model was not asked: the rules already decided, or the
 * layer is not configured in this environment.
 *
 * An unconfigured layer is a deployment mistake, and it is logged as one. The
 * app keeps working with the rules alone rather than turning every message into
 * "we could not be sure" because a variable is missing.
 */
export async function judgeUndecidedMessage(input: JudgeInput): Promise<AiDecision | null> {
  const env = input.env ?? process.env;

  if (
    !shouldAskModel({
      ruleVerdict: input.ruleVerdict,
      linkVerdict: input.linkVerdict ?? null,
      severities: input.severities,
    })
  ) {
    return null;
  }

  const accountId = (env.CLOUDFLARE_ACCOUNT_ID ?? '').trim();
  const token = (env.CLOUDFLARE_AI_TOKEN ?? '').trim();
  const model = (env.CLOUDFLARE_AI_MODEL ?? '').trim() || DEFAULT_MODEL;

  if (!accountId || !token) {
    console.error(
      '[Sussbury AI] CLOUDFLARE_ACCOUNT_ID or CLOUDFLARE_AI_TOKEN is missing, so the undecided-message layer is off. Add both to the server environment.',
    );
    return null;
  }

  const key = cacheKeyFor(model, input.text);
  const cached = await readCachedJudgement(input.store, key);
  if (cached) {
    // The cached path goes through the same merge as a live call, from the four
    // fields the cache is allowed to hold.
    return decideFromJudgement(input.ruleVerdict, cached.judgement, {
      latencyMs: null,
      neurons: cached.neurons,
      cached: true,
    });
  }

  const dailyCap = readLimit(env.AI_DAILY_CAP, DEFAULT_DAILY_CAP);
  const userCap = readLimit(env.AI_USER_DAILY_CAP, DEFAULT_USER_DAILY_CAP);

  const global = await takeBudget(input.store, 'global', dailyCap);
  if (!global.allowed) {
    return decideFromAnswer(input.ruleVerdict, {
      raw: null,
      failure: 'capped',
      latencyMs: null,
      neurons: null,
    });
  }

  if (input.userId) {
    const perUser = await takeBudget(input.store, `user:${input.userId}`, userCap);
    if (!perUser.allowed) {
      return decideFromAnswer(input.ruleVerdict, {
        raw: null,
        failure: 'capped',
        latencyMs: null,
        neurons: null,
      });
    }
  }

  const result = await callCloudflare({
    accountId,
    token,
    model,
    text: input.text,
    timeoutMs: 4000,
    ...(input.fetchImpl ? { fetchImpl: input.fetchImpl } : {}),
  });

  // Only a validated judgement is written, and only its four fields. The reply
  // itself, with the evidence phrases that quote the message, is dropped here.
  const judgement = result.failure === null ? parseJudgement(result.raw) : null;
  if (judgement) {
    await writeCachedJudgement(input.store, key, judgement, model, result.neurons);
  }

  return decideFromJudgement(input.ruleVerdict, judgement, {
    latencyMs: result.latencyMs,
    neurons: result.neurons,
    failure: result.failure,
  });
}
