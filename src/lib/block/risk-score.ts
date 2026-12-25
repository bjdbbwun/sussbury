// The risk score, on its own.
//
// This file turns signals into one number from 0 to 100 and nothing else. It
// does not know what a blocked call is, where the bands sit, or what evidence is
// conclusive: that lives in block-decision.ts, so the weights here can be tuned
// without touching the blocking logic and the logic can change without moving a
// weight.
//
// Two rules are built into the arithmetic, not into a comment:
//
//   1. No single signal can raise a warning. The most any one signal can add is
//      MAX_SINGLE_SIGNAL_POINTS, which is below the first band in
//      block-decision.ts. A score above it needs two signals that agree.
//   2. Every signal is 0..1 before it is weighed, so a big report count and a
//      template match are compared on the same scale, not on their units.

export type RiskSignalCode = 'engine' | 'reports' | 'template' | 'network' | 'institution' | 'domainAge';

export type RiskSignals = Partial<Record<RiskSignalCode, number>>;

/** Every signal, in a fixed order, so a score never depends on key order. */
export const RISK_SIGNALS: RiskSignalCode[] = ['engine', 'reports', 'template', 'network', 'institution', 'domainAge'];

/** What each signal is worth when it is fully present. The five sum to 100. */
export const RISK_WEIGHTS: Record<RiskSignalCode, number> = {
  // The engine's own verdict, so a message it already calls dangerous is not
  // invisible to the block decision. Weighed below the ceiling on purpose: it is
  // one opinion about the message, and a block also needs a fact about the
  // number or the campaign.
  engine: 25,
  reports: 25,
  template: 20,
  network: 15,
  institution: 5,
  domainAge: 10,
};

/** The ceiling one signal can reach: below the first band, by design. */
export const MAX_SINGLE_SIGNAL_POINTS = 30;

/** A correction moves a weight this far, and never past these bounds. */
export const CORRECTION_STEP = 4;
export const MIN_SIGNAL_WEIGHT = 2;
export const MAX_SIGNAL_WEIGHT = 45;

export interface Contribution {
  code: RiskSignalCode;
  /** The signal as it came in, 0..1. */
  raw: number;
  /** What it added to the score. */
  points: number;
}

export interface RiskScore {
  score: number;
  contributions: Contribution[];
  /** How many signals actually fired. A block needs two. */
  signalsUsed: number;
}

function unit(value: unknown): number {
  const number = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  return Math.max(0, Math.min(1, number));
}

/** One number from the signals, and the sum it came from. */
export function scoreRisk(
  signals: RiskSignals,
  weights: Record<RiskSignalCode, number> = RISK_WEIGHTS,
): RiskScore {
  const contributions: Contribution[] = [];
  let total = 0;
  let signalsUsed = 0;
  for (const code of RISK_SIGNALS) {
    const raw = unit(signals[code]);
    if (raw <= 0) continue;
    const weight = Number.isFinite(weights[code]) ? Math.max(0, weights[code]) : 0;
    const points = Math.min(MAX_SINGLE_SIGNAL_POINTS, raw * weight);
    total += points;
    signalsUsed += 1;
    contributions.push({ code, raw, points });
  }
  return { score: Math.round(Math.max(0, Math.min(100, total))), contributions, signalsUsed };
}

function clampWeight(value: number): number {
  return Math.max(MIN_SIGNAL_WEIGHT, Math.min(MAX_SIGNAL_WEIGHT, value));
}

/**
 * The weights after the person said the product was wrong.
 *
 * A correction is evidence about a signal, not about a number: if a template
 * match is what flagged their doctor, the template signal is what gets lighter.
 * The weight it gives up is shared by the other signals in proportion to what
 * they already hold, so the five still sum to 100 and no weight falls below the
 * floor where a signal would stop counting at all.
 */
export function applyCorrection(
  weights: Record<RiskSignalCode, number>,
  code: RiskSignalCode,
  direction: 'down' | 'up' = 'down',
): Record<RiskSignalCode, number> {
  const next = { ...weights };
  const current = Number.isFinite(next[code]) ? next[code] : 0;
  const target = clampWeight(current + (direction === 'down' ? -CORRECTION_STEP : CORRECTION_STEP));
  const moved = target - current;
  next[code] = target;
  if (moved === 0) return next;

  const others = RISK_SIGNALS.filter((signal) => signal !== code);
  const held = others.reduce((sum, signal) => sum + clampWeight(next[signal] ?? 0), 0);
  if (held <= 0) return next;
  for (const signal of others) {
    next[signal] = clampWeight((next[signal] ?? 0) - moved * ((next[signal] ?? 0) / held));
  }

  // Rounding and clamping leave a few hundredths behind; give them to the
  // heaviest signal that can still take them, so the weights keep summing to 100.
  let drift = 100 - RISK_SIGNALS.reduce((sum, signal) => sum + next[signal], 0);
  for (const signal of [...others].sort((a, b) => next[b] - next[a])) {
    if (Math.abs(drift) < 0.005) break;
    const room = drift > 0 ? MAX_SIGNAL_WEIGHT - next[signal] : next[signal] - MIN_SIGNAL_WEIGHT;
    const take = Math.sign(drift) * Math.min(Math.abs(drift), room);
    next[signal] += take;
    drift -= take;
  }
  return next;
}
