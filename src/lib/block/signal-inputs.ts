// What the score is fed, and what counts as conclusive.
//
// The facts here are the ones the product really holds: reports with their
// registry weight, a template similarity, a campaign of numbers, whether the
// sender says it is an institution and whether it is that institution's own
// channel, and how old the domain it carries is. This file turns those into
// 0..1 signals for risk-score.ts and says which of them are conclusive on their
// own. A fact nobody measured stays absent and adds nothing; it is never
// replaced by a guess.

import { weightedScore, type WeightedReport } from '../../components/family-v2/trust-weight.ts';
import type { ConclusiveEvidence } from './block-decision';
import type { RiskSignals } from './risk-score';

/** Weighted reports that mean "everybody has met this number". */
export const REPORT_SATURATION = 24;
/** Below this, two texts are not the same template. */
export const TEMPLATE_FLOOR = 0.55;
/** At or above this, the template is conclusive on its own. */
export const TEMPLATE_CONCLUSIVE = 0.8;
/** Distinct numbers in one campaign before the campaign is conclusive. */
export const NETWORK_CONCLUSIVE = 3;
/** Numbers in one campaign that mean "a whole network", for saturation. */
export const NETWORK_SATURATION = 5;
/** A domain younger than this is as fresh as a campaign gets. */
export const FRESH_DOMAIN_DAYS = 7;
/** Past this age a domain tells us nothing about urgency. */
export const AGED_DOMAIN_DAYS = 365;

export interface SignalFacts {
  /** The registry's reports, already weighted by recency and by family. */
  reports?: WeightedReport[];
  /** The closest template match found in the circle or in known campaigns. */
  bestTemplateSimilarity?: number | null;
  /** How many distinct numbers share this campaign, this one included. */
  networkSize?: number | null;
  /** The message says it comes from a bank, a carrier, a ministry, a courier. */
  claimsInstitution?: boolean;
  /** It is that institution's own published channel, when we know it. */
  officialChannel?: boolean | null;
  /** Age of the domain the message carries, in days. */
  domainAgeDays?: number | null;
}

function unit(value: unknown): number {
  const number = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  return Math.max(0, Math.min(1, number));
}

function ageSignal(days: number | null | undefined): number {
  if (typeof days !== 'number' || !Number.isFinite(days) || days < 0) return 0;
  if (days <= FRESH_DOMAIN_DAYS) return 1;
  if (days >= AGED_DOMAIN_DAYS) return 0;
  const span = Math.log(AGED_DOMAIN_DAYS / FRESH_DOMAIN_DAYS);
  return unit(1 - Math.log(days / FRESH_DOMAIN_DAYS) / span);
}

/** The facts as 0..1 signals. A fact that was not measured is left out. */
export function toSignals(facts: SignalFacts): RiskSignals {
  const signals: RiskSignals = {};

  if (facts.reports && facts.reports.length > 0) {
    signals.reports = unit(weightedScore(facts.reports) / REPORT_SATURATION);
  }

  const similarity = facts.bestTemplateSimilarity;
  if (typeof similarity === 'number' && Number.isFinite(similarity)) {
    signals.template = similarity <= TEMPLATE_FLOOR
      ? 0
      : unit((similarity - TEMPLATE_FLOOR) / (1 - TEMPLATE_FLOOR));
  }

  const network = facts.networkSize;
  if (typeof network === 'number' && Number.isFinite(network) && network > 1) {
    signals.network = unit((network - 1) / (NETWORK_SATURATION - 1));
  }

  if (facts.claimsInstitution === true) signals.institution = 1;

  if (typeof facts.domainAgeDays === 'number' && Number.isFinite(facts.domainAgeDays)) {
    signals.domainAge = ageSignal(facts.domainAgeDays);
  }

  return signals;
}

/**
 * The evidence that may block without waiting for a high score.
 *
 * Each of these is a fact that cannot be explained innocently: a template we
 * have seen before, a network of numbers working the same campaign, or a number
 * that speaks as an institution while not being that institution's channel. A
 * fresh domain is not on this list: new domains belong to real businesses too.
 */
export function conclusiveEvidence(facts: SignalFacts): ConclusiveEvidence[] {
  const evidence: ConclusiveEvidence[] = [];
  if (typeof facts.bestTemplateSimilarity === 'number' && facts.bestTemplateSimilarity >= TEMPLATE_CONCLUSIVE) {
    evidence.push('known_template');
  }
  if (typeof facts.networkSize === 'number' && facts.networkSize >= NETWORK_CONCLUSIVE) {
    evidence.push('reported_network');
  }
  if (facts.claimsInstitution === true && facts.officialChannel === false) {
    evidence.push('impersonated_official');
  }
  return evidence;
}
