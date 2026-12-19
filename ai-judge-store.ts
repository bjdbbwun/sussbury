// Storage for the model layer: the answer cache and the daily budget.
//
// Both live in Supabase next to the rest of the app, so a spent budget is spent
// across every serverless instance at once. An in-memory counter would reset on
// every cold start and the cap would mean nothing.
//
// What the cache keeps is deliberately narrow: the verdict, the reason code, the
// confidence and the model name. Not the model's reply, and not the evidence
// phrases in it, which quote the message back. Cloudflare's non-retention
// promise covers Cloudflare; it says nothing about a table of ours, and a
// family's message should not end up in one.

import type { AiJudgement, AiReasonCode, AiVerdict } from './ai-judge.js';
import { AI_REASON_CODES } from './ai-judge.js';

export interface AiStore {
  from: (table: string) => any;
  rpc: (name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;
}

export interface CachedJudgement {
  judgement: AiJudgement;
  neurons: number | null;
}

function asVerdict(value: unknown): AiVerdict | null {
  const text = String(value ?? '').trim().toLowerCase();
  return text === 'safe' || text === 'suspicious' || text === 'dangerous' || text === 'unknown'
    ? text
    : null;
}

function asReason(value: unknown): AiReasonCode | null {
  const text = String(value ?? '').trim().toLowerCase();
  return (AI_REASON_CODES as readonly string[]).includes(text) ? (text as AiReasonCode) : null;
}

/**
 * Reads a cached judgement for this key, or null.
 *
 * The judgement is rebuilt from the four stored columns, so the cached path and
 * the live path go through exactly the same merge. Evidence is empty: it was
 * never stored, and nothing on the card uses it.
 */
export async function readCachedJudgement(
  store: AiStore,
  key: string,
): Promise<CachedJudgement | null> {
  try {
    const { data, error } = await store
      .from('ai_judge_cache')
      .select('verdict, reason_code, confidence, neurons')
      .eq('key', key)
      .maybeSingle();
    if (error || !data) return null;
    const verdict = asVerdict(data.verdict);
    const reasonCode = asReason(data.reason_code);
    const confidence = Number(data.confidence);
    if (!verdict || !reasonCode || !Number.isFinite(confidence)) return null;
    return {
      judgement: {
        verdict,
        reasonCode,
        confidence: Math.max(0, Math.min(100, Math.round(confidence))),
        evidence: [],
      },
      neurons: typeof data.neurons === 'number' ? data.neurons : null,
    };
  } catch {
    return null;
  }
}

/** Writes the four fields. The reply itself never reaches this function. */
export async function writeCachedJudgement(
  store: AiStore,
  key: string,
  judgement: AiJudgement,
  model: string,
  neurons: number | null,
): Promise<void> {
  try {
    await store.from('ai_judge_cache').upsert(
      {
        key,
        verdict: judgement.verdict,
        reason_code: judgement.reasonCode,
        confidence: judgement.confidence,
        model,
        neurons,
        created_at: new Date().toISOString(),
      },
      { onConflict: 'key' },
    );
  } catch {
    // A cache that cannot be written is a slower app, not a broken one.
  }
}

/**
 * Takes one unit from today's budget, in a single statement.
 *
 * The RPC increments and returns the new count only while it is under the limit,
 * so two instances cannot both slip past the cap. A null return means the
 * budget is gone. When the database is unreachable the call is refused rather
 * than allowed: an uncountable spend is how a free allowance disappears.
 */
export async function takeBudget(
  store: AiStore,
  scope: string,
  limit: number,
): Promise<{ allowed: boolean; count: number | null }> {
  try {
    const { data, error } = await store.rpc('ai_judge_take', { p_scope: scope, p_limit: limit });
    if (error) return { allowed: false, count: null };
    const count = typeof data === 'number' ? data : Number(data);
    if (!Number.isFinite(count)) return { allowed: false, count: null };
    return { allowed: count <= limit, count };
  } catch {
    return { allowed: false, count: null };
  }
}
