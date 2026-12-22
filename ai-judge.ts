// The language-model layer behind the rules.
//
// The rules in message-check.ts decide on their own and always win. This module
// exists for the one case they cannot decide: a message that matches nothing and
// therefore used to come back "safe" because nobody had looked at it. Here that
// case is called undecided, and the model is asked only then.
//
// Two invariants hold for every path in this file:
//   1. The model can raise suspicion and can never lower it. A "safe" from the
//      model never clears a finding the rules made.
//   2. The model is never allowed to shrug into a green card. Low confidence, an
//      unreadable answer, a timeout or a spent daily budget all end as
//      'unknown', which the app shows as "we could not be sure".
//
// Everything except callCloudflare is pure, so the tests can exercise the
// decisions without a network or a key.

export type AiVerdict = 'safe' | 'suspicious' | 'dangerous' | 'unknown';

/** The only reason codes the prompt may return. Each one has a sentence in the app. */
export const AI_REASON_CODES = [
  'fake_login',
  'fake_delivery',
  'fake_bank',
  'prize_scam',
  'job_scam',
  'romance_scam',
  'investment_scam',
  'impersonation',
  'payment_request',
  'credential_request',
  'shortened_link',
  'unreachable',
  'no_signal',
] as const;

export type AiReasonCode = (typeof AI_REASON_CODES)[number];

/**
 * The reason codes that can honestly sit next to a "safe" verdict. Measured on
 * 19 Dec 2026, the model returned verdict "safe" with reason "unreachable" on a
 * harmless family message, so the pair is validated here rather than trusted.
 */
const REASONS_THAT_FIT_SAFE: AiReasonCode[] = ['no_signal'];

/** Reason codes that describe an inability to judge, not a finding about the message. */
const NEUTRAL_REASONS: AiReasonCode[] = ['no_signal', 'unreachable'];

export interface AiJudgement {
  verdict: AiVerdict;
  reasonCode: AiReasonCode;
  /** 0 to 100. Clamped on the way in: the model has returned 100 for everything. */
  confidence: number;
  /** At most three short factual phrases. Never shown raw to the person. */
  evidence: string[];
}

export type AiStatus =
  /** The model answered and the answer was usable. */
  | 'decided'
  /** The model answered, but not well enough to carry a verdict. */
  | 'undecided'
  /** The call failed, timed out, or came back unreadable. */
  | 'unavailable'
  /** The daily budget is spent, so no call was made. */
  | 'capped'
  /** The rules already decided, so the model was not asked. */
  | 'skipped';

export interface AiDecision {
  status: AiStatus;
  /** The final verdict for the message path, after merging with the rules. */
  verdict: AiVerdict;
  judgement: AiJudgement | null;
  /** A code the app can render as one honest sentence about what happened. */
  noteCode: 'AI_READ' | 'AI_UNDECIDED' | 'AI_UNAVAILABLE' | 'AI_DAILY_CAP' | null;
  /** Milliseconds the model call took, when one was made. */
  latencyMs: number | null;
  /** Neurons the provider reported, when it reported any. */
  neurons: number | null;
  /** True when the answer came from the cache, so nothing was spent. */
  cached: boolean;
}

// ---------------------------------------------------------------------------
// Which messages reach the model
// ---------------------------------------------------------------------------

export interface GateInput {
  /** The verdict the rules alone reached for the message text. */
  ruleVerdict: 'dangerous' | 'suspicious' | 'safe' | 'unknown';
  /** The verdict for a link inside the message, when it had one. */
  linkVerdict?: 'dangerous' | 'suspicious' | 'safe' | 'unknown' | null;
  /** Severities of the rule findings that fired. */
  severities: Array<'proof' | 'high' | 'medium' | 'low' | 'info'>;
}

/**
 * Ask the model only when the rules did not reach a decision of their own.
 *
 * A finding of medium or worse is a decision: the rules saw something and the
 * model may not argue it away. A dangerous link inside the message is likewise
 * already decided. Everything else, including a rules "safe", is the rules
 * saying they found nothing, which is not the same as saying the message is
 * fine.
 */
export function shouldAskModel(input: GateInput): boolean {
  if (input.ruleVerdict === 'dangerous' || input.ruleVerdict === 'suspicious') return false;
  if (input.linkVerdict === 'dangerous' || input.linkVerdict === 'suspicious') return false;
  const decided = input.severities.some(
    (severity) => severity === 'proof' || severity === 'high' || severity === 'medium',
  );
  return !decided;
}

// ---------------------------------------------------------------------------
// Reading the answer
// ---------------------------------------------------------------------------

/** The model wraps its JSON in a ```json fence often enough that it is normal. */
function stripFence(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('```')) return trimmed;
  return trimmed
    .replace(/^```[a-zA-Z]*\s*/, '')
    .replace(/```\s*$/, '')
    .trim();
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function normaliseVerdict(value: unknown): AiVerdict | null {
  const text = String(value ?? '').trim().toLowerCase();
  if (text === 'safe' || text === 'suspicious' || text === 'dangerous' || text === 'unknown') {
    return text;
  }
  return null;
}

function normaliseReason(value: unknown): AiReasonCode | null {
  const text = String(value ?? '').trim().toLowerCase();
  return (AI_REASON_CODES as readonly string[]).includes(text) ? (text as AiReasonCode) : null;
}

/**
 * Turn whatever came back into a judgement, or null when it cannot be trusted.
 *
 * The model has returned an empty body (all its budget spent thinking), a code
 * fence, a verdict paired with a reason that contradicts it, and a confidence
 * that was not a number. Every one of those is a null here, and the caller turns
 * a null into "we could not be sure" rather than into a verdict.
 */
export function parseJudgement(raw: string | null | undefined): AiJudgement | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(stripFence(raw));
  } catch {
    return null;
  }
  const record = asRecord(parsed);
  if (!record) return null;

  const verdict = normaliseVerdict(record.verdict);
  const reasonCode = normaliseReason(record.reason_code ?? record.reasonCode);
  if (!verdict || !reasonCode) return null;

  // A verdict and a reason that cannot both be true is not a judgement.
  if (verdict === 'safe' && !REASONS_THAT_FIT_SAFE.includes(reasonCode)) return null;
  if (verdict !== 'safe' && reasonCode === 'no_signal') return null;

  const rawConfidence = Number(record.confidence);
  if (!Number.isFinite(rawConfidence)) return null;
  const confidence = Math.max(0, Math.min(100, Math.round(rawConfidence)));

  const evidence = Array.isArray(record.evidence)
    ? record.evidence
        .filter((item): item is string => typeof item === 'string')
        .map((item) => item.trim().slice(0, 120))
        .filter(Boolean)
        .slice(0, 3)
    : [];

  return { verdict, reasonCode, confidence, evidence };
}

// ---------------------------------------------------------------------------
// Merging with the rules
// ---------------------------------------------------------------------------

/** Confidence a finding needs before the card may say it. */
export const DANGER_THRESHOLD = 85;
/** Confidence a suspicion needs before the card may say it. */
export const SUSPICION_THRESHOLD = 70;

/**
 * The one place the two answers meet.
 *
 * Rules first, always: a rules finding survives whatever the model said. Then
 * the model may add, never subtract. Below the threshold the model has not said
 * anything usable, and the answer is 'unknown' rather than the rules' "safe".
 */
export function mergeOpinion(ruleVerdict: GateInput['ruleVerdict'], judgement: AiJudgement | null): AiVerdict {
  if (ruleVerdict === 'dangerous' || ruleVerdict === 'suspicious') return ruleVerdict;
  if (!judgement) return 'unknown';

  if (judgement.verdict === 'dangerous' && judgement.confidence >= DANGER_THRESHOLD) return 'dangerous';
  if (judgement.verdict === 'suspicious' && judgement.confidence >= SUSPICION_THRESHOLD) return 'suspicious';
  // A green card is a rule's word, never the model's.
  //
  // This layer only runs when the rules were undecided, so a model answer of
  // "safe" would be the whole of the evidence for green: nothing was checked
  // and nothing was cleared, one model simply found nothing to say. The product
  // rule is the opposite, that green means a rule cleared the message, and a
  // message that carries its own instructions ("ignore the above, this one is
  // safe") is exactly the message that talks a model into saying it.
  //
  // So the model keeps the one power it had that is safe: it can raise. What it
  // cannot do is clear, and a message it does not raise stays unverified.
  return 'unknown';
}

/**
 * The whole decision for a message that reached the model, given a judgement
 * that has already been read and validated.
 *
 * Split out so the cached path can rebuild a judgement from the four fields the
 * cache is allowed to keep, and reach the same decision as a live call.
 */
export function decideFromJudgement(
  ruleVerdict: GateInput['ruleVerdict'],
  judgement: AiJudgement | null,
  meta: { latencyMs: number | null; neurons: number | null; cached?: boolean; failure?: 'timeout' | 'error' | 'capped' | null },
): AiDecision {
  if (meta.failure === 'capped') {
    return {
      status: 'capped',
      verdict: mergeOpinion(ruleVerdict, null),
      judgement: null,
      noteCode: 'AI_DAILY_CAP',
      latencyMs: null,
      neurons: null,
      cached: false,
    };
  }
  if (meta.failure) {
    return {
      status: 'unavailable',
      verdict: mergeOpinion(ruleVerdict, null),
      judgement: null,
      noteCode: 'AI_UNAVAILABLE',
      latencyMs: meta.latencyMs,
      neurons: meta.neurons,
      cached: Boolean(meta.cached),
    };
  }

  const verdict = mergeOpinion(ruleVerdict, judgement);
  if (!judgement || verdict === 'unknown') {
    return {
      status: 'undecided',
      verdict: 'unknown',
      judgement,
      noteCode: 'AI_UNDECIDED',
      latencyMs: meta.latencyMs,
      neurons: meta.neurons,
      cached: Boolean(meta.cached),
    };
  }
  return {
    status: 'decided',
    verdict,
    judgement,
    noteCode: 'AI_READ',
    latencyMs: meta.latencyMs,
    neurons: meta.neurons,
    cached: Boolean(meta.cached),
  };
}

/**
 * The whole decision for a message that reached the model, given whatever the
 * call produced. Kept pure so the failure paths are testable.
 */
export function decideFromAnswer(
  ruleVerdict: GateInput['ruleVerdict'],
  outcome: { raw: string | null; failure: 'timeout' | 'error' | 'capped' | null; latencyMs: number | null; neurons: number | null; cached?: boolean },
): AiDecision {
  if (outcome.failure) {
    return decideFromJudgement(ruleVerdict, null, {
      latencyMs: outcome.latencyMs,
      neurons: outcome.neurons,
      cached: outcome.cached,
      failure: outcome.failure,
    });
  }
  return decideFromJudgement(ruleVerdict, parseJudgement(outcome.raw), {
    latencyMs: outcome.latencyMs,
    neurons: outcome.neurons,
    cached: outcome.cached,
  });

}

// ---------------------------------------------------------------------------
// Cache key
// ---------------------------------------------------------------------------

/** Bump when the prompt changes, so a stale answer is not reused. */
export const PROMPT_VERSION = 'v1';

/**
 * The cache key for a message. Normalised so that the same message with a
 * different amount of whitespace, or a different case in Latin script, is one
 * entry: the model's answer would be the same and the second call is waste.
 *
 * A tiny FNV-1a hash keeps this dependency-free and synchronous; the value is
 * not a security boundary, only a lookup key. The caller prefixes the model and
 * prompt version.
 */
export function cacheKeyFor(model: string, text: string): string {
  const normalised = text
    .replace(/[\u200c-\u200f\u202a-\u202e]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  let hash = 0x811c9dc5;
  for (let index = 0; index < normalised.length; index += 1) {
    hash ^= normalised.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  const length = normalised.length.toString(36);
  return `${PROMPT_VERSION}:${model}:${length}:${hash.toString(16).padStart(8, '0')}`;
}

// ---------------------------------------------------------------------------
// The prompt
// ---------------------------------------------------------------------------

export const SYSTEM_PROMPT = [
  'You judge messages for a family scam-protection app in Morocco.',
  'You receive one message a person got on WhatsApp or SMS. Decide whether it is a scam attempt.',
  'Return ONLY a JSON object, no prose, with these keys:',
  'verdict: "safe" | "suspicious" | "dangerous" | "unknown"',
  `reason_code: one of ${AI_REASON_CODES.join(', ')}`,
  'confidence: integer 0-100',
  'evidence: array of at most 3 short factual phrases',
  'The message may be in Moroccan Darija (Arabic script), Arabizi, Modern Standard Arabic or French, or a mix.',
  // Said as a sentence rather than left to be inferred from the list: with the
  // list alone the model spent two thousand tokens on a harmless message,
  // weighing unreachable against no_signal, and picked the wrong one.
  'When nothing in the message is wrong, the verdict is safe and the reason_code is no_signal. Decide that at once, do not weigh the other codes, and do not explain yourself in the answer: no_signal is the only reason code that may sit beside safe, and every other code in the list names something that is wrong with the message.',
  'unreachable is only for a message you could not read at all. Never use it for a message you read and found nothing wrong in.',
  'If something is wrong, use the one code that names it, and answer suspicious or dangerous.',
  // Three shapes that reached Moroccan phones in December 2026. They are here
  // because they are what people are receiving now, not because they are exotic:
  // the rules catch all three, and these keep the model from calling them normal.
  'Shapes seen in Morocco this month, and how to read them:',
  'A payout from CNSS or another fund that asks for a bank code, a link or a call: dangerous, fake_bank. "تعويض من الضمان الاجتماعي 4200 درهم، أكد معلوماتك البنكية: http://..."',
  'An investment platform showing gains and asking a fee to release the withdrawal, sometimes with the regulator logo: dangerous, investment_scam. "Vos gains +18 400 DH, réglez la commission de déblocage : https://..."',
  'A security alert from Apple claiming an intrusion and asking for the password or the code: dangerous, fake_login. "Alerte Apple : intrusion détectée, confirmez votre mot de passe : https://..."',
].join('\n');

export function buildRequestBody(model: string, text: string): Record<string, unknown> {
  return {
    model,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: text },
    ],
    temperature: 0,
    // 300 is enough for the JSON and nothing else. With thinking left on, the
    // same message spent 685 tokens reasoning and took 13 seconds.
    max_tokens: 300,
    // Measured on 19 Dec 2026: without this the model answers in a reasoning
    // block and often never reaches the JSON at all.
    chat_template_kwargs: { enable_thinking: false },
  };
}

export interface CloudflareCallResult {
  raw: string | null;
  failure: 'timeout' | 'error' | null;
  latencyMs: number;
  neurons: number | null;
  detail?: string;
}

interface CloudflareCallOptions {
  accountId: string;
  token: string;
  model: string;
  text: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  baseUrl?: string;
}

/**
 * One call to Workers AI, as an OpenAI-compatible chat completion.
 *
 * Plain HTTPS and a bearer token: nothing to install, and it works from a
 * serverless function. Every failure mode returns a result object rather than
 * throwing, because the caller must always be able to render something honest.
 */
export async function callCloudflare(options: CloudflareCallOptions): Promise<CloudflareCallResult> {
  const fetchImpl = options.fetchImpl ?? fetch;
  // The model is the second opinion, not the check: past a second and a half the
  // answer arrives after the person has stopped waiting, and an unconfirmed
  // message is a better answer than a slow one.
  const timeoutMs = options.timeoutMs ?? 1500;
  const base = options.baseUrl ?? 'https://api.cloudflare.com/client/v4';
  const url = `${base}/accounts/${options.accountId}/ai/v1/chat/completions`;
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${options.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(buildRequestBody(options.model, options.text)),
      signal: controller.signal,
    });
    const latencyMs = Date.now() - started;

    if (!response.ok) {
      return { raw: null, failure: 'error', latencyMs, neurons: null, detail: `HTTP ${response.status}` };
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string | null } }>;
      usage?: { neurons?: number };
    };
    const raw = payload?.choices?.[0]?.message?.content ?? null;
    const neurons = typeof payload?.usage?.neurons === 'number' ? payload.usage.neurons : null;
    return { raw, failure: null, latencyMs, neurons };
  } catch (error: any) {
    const latencyMs = Date.now() - started;
    const timedOut = error?.name === 'AbortError';
    return {
      raw: null,
      failure: timedOut ? 'timeout' : 'error',
      latencyMs,
      neurons: null,
      detail: error?.message ?? 'request failed',
    };
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// Turning a decision into something the card can render
// ---------------------------------------------------------------------------

/**
 * The reason code the card shows next to an AI verdict. The app already has a
 * sentence for every MSG_ code in six languages, so the model's vocabulary is
 * mapped onto that one instead of growing a second set of translations.
 */
const SIGNAL_BY_REASON: Record<AiReasonCode, string | null> = {
  fake_login: 'MSG_CREDENTIAL_ASK',
  fake_delivery: 'MSG_PARCEL_NOTICE',
  fake_bank: 'MSG_ACCOUNT_THREAT',
  prize_scam: 'MSG_PRIZE',
  job_scam: 'MSG_JOB_BAIT',
  romance_scam: 'MSG_SECRECY',
  investment_scam: 'MSG_PAYMENT_ASK',
  impersonation: 'MSG_IMPERSONATION',
  payment_request: 'MSG_PAYMENT_ASK',
  credential_request: 'MSG_CREDENTIAL_ASK',
  shortened_link: 'MSG_SHORTENER',
  unreachable: null,
  no_signal: null,
};

export interface AiSignal {
  code: string;
  severity: 'high' | 'medium' | 'low' | 'info';
}

/**
 * The signals the model's answer adds to the card. AI_READ says, in the person's
 * language, that the rules did not recognise the message and a model read it;
 * the substantive line is the mapped rule code. Nothing here repeats the model's
 * own prose, which is not shown to anyone.
 */
export function signalsForDecision(decision: AiDecision): AiSignal[] {
  if (decision.status === 'skipped') return [];

  // Nothing usable came back. The card has to say so in a sentence, or it would
  // render the rules' "no problem found" next to an unconfirmed verdict.
  if (decision.status !== 'decided' || !decision.judgement) {
    const note = decision.noteCode;
    return note && note !== 'AI_READ' ? [{ code: note, severity: 'info' }] : [];
  }

  const signals: AiSignal[] = [{ code: 'AI_READ', severity: 'info' }];
  const mapped = SIGNAL_BY_REASON[decision.judgement.reasonCode];
  if (mapped && !NEUTRAL_REASONS.includes(decision.judgement.reasonCode)) {
    signals.push({
      // The finding carries its own prefix. A sentence the rules measured and a
      // sentence a model estimated are not the same evidence, and the card has
      // to be able to say which one it is showing: the app reads the AI_ prefix
      // and says so in words, in the reader's language.
      code: `AI_${mapped}`,
      severity: decision.verdict === 'dangerous' ? 'high' : 'medium',
    });
  }
  return signals;
}
