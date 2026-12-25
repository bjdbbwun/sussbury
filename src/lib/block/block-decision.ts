// The decision: pass, warn, block. Only the bands and the person's own setting
// live here.
//
// A score is not a decision. The score says how much the signals add up to; this
// file says what the product does about it, and the person owns that answer.
//
// Three levels, and the middle one is the default:
//
//   conclusive  block only what conclusive evidence explains (default)
//   strict      block everything the score calls suspicious
//   warn_only   never block, only warn
//
// Nothing is blocked invisibly: a block is a record with the number, the
// category, the score, the signals that fired and the evidence, and the record
// is released the moment the person says it was wrong. The score module stays
// untouched by all of this; the thresholds are read from LEVEL_RULES, so a
// person changing their mind never moves a weight.

import { applyCorrection, type Contribution, type RiskSignalCode, type RiskSignals } from './risk-score.js';

export type BlockingLevel = 'conclusive' | 'strict' | 'warn_only';

/** What a person gets before they change anything. */
export const DEFAULT_BLOCKING_LEVEL: BlockingLevel = 'conclusive';

export interface LevelRules {
  /** At or above this, the person is warned. */
  warnAt: number;
  /** At or above this, a block is allowed. Null means never. */
  blockAt: number | null;
  /** Conclusive evidence is required before blocking. */
  requiresEvidence: boolean;
  /** Two signals must agree before blocking. */
  requiresTwoSignals: boolean;
}

export const LEVEL_RULES: Record<BlockingLevel, LevelRules> = {
  // 71 is "over 70": the score has to pass the band, not sit on its edge.
  conclusive: { warnAt: 40, blockAt: 71, requiresEvidence: true, requiresTwoSignals: true },
  strict: { warnAt: 40, blockAt: 40, requiresEvidence: false, requiresTwoSignals: false },
  warn_only: { warnAt: 40, blockAt: null, requiresEvidence: false, requiresTwoSignals: false },
};

export const MIN_SIGNALS_TO_BLOCK = 2;

/**
 * What may stand behind conclusive evidence, besides the evidence itself.
 *
 * The engine verdict is not on this list because it is already part of what
 * makes a template conclusive, and the template is not on it because the
 * template is the conclusive evidence. What is left is a measured fact about
 * this number or this link, which is the thing a person cannot argue with and
 * cannot produce by accident.
 */
export const SUPPORTING_SIGNALS: RiskSignalCode[] = ['reports', 'network', 'domainAge', 'institution'];

export type BlockBand = 'pass' | 'warn' | 'block';

export type ConclusiveEvidence =
  | 'impersonated_official'
  | 'known_template'
  | 'reported_network'
  | 'authoritative_listing';

/**
 * Evidence that blocks without anything else agreeing.
 *
 * A listing by a body that investigates and publishes what it found is not a
 * measurement and not a resemblance: it is a finding, and waiting for a second
 * signal would mean a host a national CERT has published stays reachable
 * because its certificate happened to be old. The person still sees the reason
 * and can still undo it, and a correction or a saved contact still wins.
 */
export const AUTHORITATIVE_EVIDENCE: ConclusiveEvidence[] = ['authoritative_listing'];

export interface DecisionInput {
  /** The 0..100 from scoreRisk. */
  score: number;
  /** How many signals fired. */
  signalsUsed: number;
  evidence: ConclusiveEvidence[];
  /** The signals themselves, so the decision can see which facts stand behind the evidence. */
  signals?: RiskSignals;
  /** The person's own setting. Defaults to the conclusive level. */
  level?: BlockingLevel;
  /** The number is in the person's own contacts, or in their family circle. */
  trustedContact?: boolean;
  /** The person already said "this is not a scam" about this number. */
  corrected?: boolean;
}

export type DecisionReason =
  | 'below_block'
  | 'conclusive_supported'
  | 'no_supporting_signal'
  | 'corrected'
  | 'trusted_contact'
  | 'no_conclusive_evidence'
  | 'single_signal'
  | 'conclusive'
  | 'authoritative_listing'
  | 'user_level';

export interface BlockDecision {
  band: BlockBand;
  autoBlock: boolean;
  evidence: ConclusiveEvidence[];
  reason: DecisionReason;
  level: BlockingLevel;
}

function clampScore(score: number): number {
  const value = Number.isFinite(score) ? score : 0;
  return Math.max(0, Math.min(100, value));
}

/** Which band a score sits in, under one level, before evidence is considered. */
export function bandOf(score: number, level: BlockingLevel = DEFAULT_BLOCKING_LEVEL): BlockBand {
  const value = clampScore(score);
  const rules = LEVEL_RULES[level] ?? LEVEL_RULES[DEFAULT_BLOCKING_LEVEL];
  if (rules.blockAt !== null && value >= rules.blockAt) return 'block';
  if (value >= rules.warnAt) return 'warn';
  return 'pass';
}

/** What the product does with this number, under the person's own setting. */
export function decide(input: DecisionInput): BlockDecision {
  const level = input.level ?? DEFAULT_BLOCKING_LEVEL;
  const rules = LEVEL_RULES[level] ?? LEVEL_RULES[DEFAULT_BLOCKING_LEVEL];
  const evidence = [...new Set(input.evidence)];

  // A correction is the person's own answer. It wins over every signal, at once.
  if (input.corrected === true) {
    return { band: 'pass', autoBlock: false, evidence, reason: 'corrected', level };
  }

  // A call from a saved contact or from the family circle is never blocked, at
  // any level. That is the promise that makes the strict level usable.
  if (input.trustedContact === true) {
    const band = bandOf(input.score, level);
    return {
      band: band === 'block' ? 'warn' : band,
      autoBlock: false,
      evidence,
      reason: 'trusted_contact',
      level,
    };
  }

  // A finding by an authoritative body blocks at any level except the person's
  // own "never block" setting, which is theirs to make.
  if (rules.blockAt !== null && evidence.some((item) => AUTHORITATIVE_EVIDENCE.includes(item))) {
    return { band: 'block', autoBlock: true, evidence, reason: 'authoritative_listing', level };
  }

  const band = bandOf(input.score, level);

  // At the default level, conclusive evidence plus one measured fact behind it
  // blocks, and the score stops being the gate. The score was only ever meant to
  // rank; a known campaign, the same claimed institution, a dangerous verdict
  // and one real fact is not a guess, and the person can undo it in one tap.
  if (rules.requiresEvidence && evidence.length > 0) {
    const supporting = SUPPORTING_SIGNALS.filter((code) => (input.signals?.[code] ?? 0) > 0).length;
    if (supporting >= 1) {
      return { band: 'block', autoBlock: true, evidence, reason: 'conclusive_supported', level };
    }
    // Nothing measured stands behind it: the evidence alone is a warning.
    return { band: band === 'block' ? 'warn' : band, autoBlock: false, evidence, reason: 'no_supporting_signal', level };
  }

  if (band !== 'block') {
    return { band, autoBlock: false, evidence, reason: 'below_block', level };
  }

  if (rules.requiresEvidence && evidence.length === 0) {
    return { band: 'warn', autoBlock: false, evidence, reason: 'no_conclusive_evidence', level };
  }

  if (rules.requiresTwoSignals && input.signalsUsed < MIN_SIGNALS_TO_BLOCK) {
    return { band: 'warn', autoBlock: false, evidence, reason: 'single_signal', level };
  }

  return {
    band: 'block',
    autoBlock: true,
    evidence,
    reason: rules.requiresEvidence ? 'conclusive' : 'user_level',
    level,
  };
}

/** What the app writes down for one blocked number. Nothing blocks without it. */
export interface BlockRecord {
  number: string;
  score: number;
  category: string | null;
  evidence: ConclusiveEvidence[];
  signals: RiskSignalCode[];
  level: BlockingLevel;
  /** The feed that made the finding, when the evidence came from one. */
  evidenceSource?: string | null;
  /** Whether the algorithm blocked it or the person did. */
  source: 'algorithm' | 'manual';
  blockedAt: string;
  releasedAt: string | null;
}

/** The record to store when a number is blocked, or null when it is not. */
export function blockedFrom(
  number: string,
  score: number,
  decision: BlockDecision,
  at: string,
  details: { category?: string | null; signals?: RiskSignalCode[]; evidenceSource?: string | null } = {},
): BlockRecord | null {
  if (!decision.autoBlock) return null;
  return {
    number,
    score: clampScore(score),
    category: details.category ?? null,
    evidence: decision.evidence,
    evidenceSource: details.evidenceSource ?? null,
    signals: details.signals ?? [],
    level: decision.level,
    source: 'algorithm',
    blockedAt: at,
    releasedAt: null,
  };
}

/** A number the person blocked by hand. No score, no evidence, still reversible. */
export function manualBlock(number: string, at: string, category: string | null = null): BlockRecord {
  return {
    number,
    score: 0,
    category,
    evidence: [],
    signals: [],
    level: DEFAULT_BLOCKING_LEVEL,
    source: 'manual',
    blockedAt: at,
    releasedAt: null,
  };
}

/** One tap: the block ends now, and the record says when and why. */
export function releaseFromBlock(record: BlockRecord, at: string): BlockRecord {
  return { ...record, releasedAt: at };
}

/** Whether calls from this number are being blocked right now. */
export function isBlocked(record: BlockRecord): boolean {
  return record.releasedAt === null;
}

/**
 * The signal that took the decision, so an unblock corrects the right weight.
 *
 * It is the heaviest contribution, not the first: if a number was blocked mostly
 * because it repeated a template, the template weight is the one that was wrong.
 */
export function dominantSignal(contributions: Contribution[]): RiskSignalCode | null {
  let best: Contribution | null = null;
  for (const contribution of contributions) {
    if (contribution.points <= 0) continue;
    if (!best || contribution.points > best.points) best = contribution;
  }
  return best ? best.code : null;
}

/** What an unblock teaches the score. Nothing when no signal took the decision. */
export function learnFromRelease(
  weights: Record<RiskSignalCode, number>,
  contributions: Contribution[],
): Record<RiskSignalCode, number> {
  const signal = dominantSignal(contributions);
  if (!signal) return weights;
  return applyCorrection(weights, signal, 'down');
}
