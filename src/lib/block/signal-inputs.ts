// What the score is fed, and what counts as conclusive.
//
// The facts here are the ones the product really holds: reports with their
// registry weight, a template similarity, a campaign of numbers, whether the
// sender says it is an institution and whether it is that institution's own
// channel, and how old the domain it carries is. This file turns those into
// 0..1 signals for risk-score.ts and says which of them are conclusive on their
// own. A fact nobody measured stays absent and adds nothing; it is never
// replaced by a guess.

import { weightedScore, type WeightedReport } from './family-weight.js';
import type { ConclusiveEvidence } from './block-decision.js';
import type { RiskSignals } from './risk-score.js';

/** Weighted reports that mean "everybody has met this number". */
export const REPORT_SATURATION = 24;
/** Below this, two texts are not the same template. */
export const TEMPLATE_FLOOR = 0.55;
/** At or above this, a template match may be conclusive. Measured, not guessed:
     real reworded sightings of one campaign land around 0.67. */
export const TEMPLATE_CONCLUSIVE = 0.65;

/**
 * What makes a template match conclusive, as a rule rather than a comment.
 *
 * A similarity says "this looks like that campaign". That is not enough to block
 * a call, because two different banks can produce the same shape. All three
 * conditions must hold:
 *   1. the similarity is at or above TEMPLATE_CONCLUSIVE,
 *   2. the engine already called this message dangerous,
 *   3. the campaign and the message claim the same institution, or neither
 *      names one.
 * A match that fails 2 or 3 is still worth its points as a warning signal; it is
 * never the evidence that unlocks an automatic block.
 */
export const TEMPLATE_CONCLUSIVE_RULES = {
  minSimilarity: TEMPLATE_CONCLUSIVE,
  requiresDangerousVerdict: true,
  requiresSameInstitution: true,
} as const;
/** Distinct numbers in one campaign before the campaign is conclusive. */
export const NETWORK_CONCLUSIVE = 3;
/** Numbers in one campaign that mean "a whole network", for saturation. */
export const NETWORK_SATURATION = 5;
/** A domain younger than this is as fresh as a campaign gets. */
export const FRESH_DOMAIN_DAYS = 7;
/** Past this age a domain tells us nothing about urgency. */
export const AGED_DOMAIN_DAYS = 365;

export type EngineVerdict = 'dangerous' | 'suspicious' | 'clean' | 'unknown';

export interface SignalFacts {
  /** What the engine said about the message itself. */
  engineVerdict?: EngineVerdict | null;
  /** Whether the number or the host was already in the radar feed. */
  feedHit?: boolean | null;
  /** How many redirects the link took before it landed. */
  redirectHops?: number | null;
  /** The registry's reports, already weighted by recency and by family. */
  reports?: WeightedReport[];
  /** The closest template match found in the circle or in known campaigns. */
  bestTemplateSimilarity?: number | null;
  /** What the matched campaign claims to be, and what this message claims. */
  templateInstitution?: { matched: string; message: string } | null;
  /** How many distinct numbers share this campaign, this one included. */
  networkSize?: number | null;
  /** How many hosts one feed lists under this host's registration. */
  campaignNetwork?: number | null;
  /** The message says it comes from a bank, a carrier, a ministry, a courier. */
  claimsInstitution?: boolean;
  /** It is that institution's own published channel, when we know it. */
  officialChannel?: boolean | null;
  /** Age of the domain the message carries, in days. */
  domainAgeDays?: number | null;
  /**
   * The authoritative feed that listed this host, when one did. The name is kept
   * so the block can say which body made the finding instead of "a list".
   */
  authoritativeFeed?: string | null;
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
/** Redirect chains: none is nothing, two is a redirection habit, four is a cloak. */
export const REDIRECT_SATURATION = 4;

function engineSignal(verdict: EngineVerdict | null | undefined): number {
  if (verdict === 'dangerous') return 1;
  if (verdict === 'suspicious') return 0.6;
  return 0;
}

export function toSignals(facts: SignalFacts): RiskSignals {
  const signals: RiskSignals = {};

  if (facts.engineVerdict) {
    const engine = engineSignal(facts.engineVerdict);
    if (engine > 0) signals.engine = engine;
  }

  // A hit in the radar feed is a report that reached us before this person did,
  // so it is weighed with the reports and never instead of them.
  // A hit in the radar feed is a report that reached us before this person did,
  // so it fills the reports signal to the top and is never counted instead of a
  // measured report.
  if (facts.feedHit === true) signals.reports = 1;

  // A chain: numbers working one campaign, or a link that hides where it lands.
  // Two hops is a redirection habit, four is a cloak.
  if (typeof facts.redirectHops === 'number' && Number.isFinite(facts.redirectHops) && facts.redirectHops > 0) {
    signals.network = Math.max(signals.network ?? 0, unit(facts.redirectHops / REDIRECT_SATURATION));
  }

  if (facts.reports && facts.reports.length > 0) {
    signals.reports = Math.max(signals.reports ?? 0, unit(weightedScore(facts.reports) / REPORT_SATURATION));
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

  // A host one feed lists with many others under one registration is company,
  // not a finding: it moves the network signal and nothing else.
  const campaign = facts.campaignNetwork;
  if (typeof campaign === 'number' && Number.isFinite(campaign) && campaign > 1) {
    signals.network = Math.max(signals.network ?? 0, unit((campaign - 1) / (NETWORK_SATURATION - 1)));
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
    const dangerous = !TEMPLATE_CONCLUSIVE_RULES.requiresDangerousVerdict || facts.engineVerdict === 'dangerous';
    const claims = facts.templateInstitution;
    const sameInstitution = !TEMPLATE_CONCLUSIVE_RULES.requiresSameInstitution
      || !claims
      || claims.matched === claims.message
      || claims.matched === 'none'
      || claims.message === 'none';
    if (dangerous && sameInstitution) evidence.push('known_template');
  }
  if (typeof facts.networkSize === 'number' && facts.networkSize >= NETWORK_CONCLUSIVE) {
    evidence.push('reported_network');
  }
  if (facts.claimsInstitution === true && facts.officialChannel === false) {
    evidence.push('impersonated_official');
  }
  // A CERT listing a host is a finding by the body whose job it is to make it,
  // so it is evidence in its own right. A community feed never reaches here:
  // the route only sets this from an authoritative feed.
  if (facts.authoritativeFeed) {
    evidence.push('authoritative_listing');
  }
  return evidence;
}

/**
 * The facts the link scan already measured, in the shape the score reads.
 *
 * The link path does the network work: `fastScan` asks the server for the domain
 * registration age (RDAP, cached, with a timeout) and the URL scan carries the
 * redirect chain. Those facts were being thrown away before the block decision
 * saw them, so this adapter is the wiring, not a new collector.
 *
 * A fact that was not measured stays absent. An RDAP lookup that came back
 * "unknown" is not a zero and not a safe sign: it simply does not contribute.
 */
export interface LinkScanFacts {
  domainAge?: { status: 'known' | 'unknown'; ageDays?: number } | null;
  /** The redirect chain the scan followed, in order. */
  redirects?: string[] | null;
  /** What the engine said about the message or the page. */
  engineVerdict?: EngineVerdict | null;
  /** A shared, recent report about the sender number. */
  reportedNumber?: { report_count: number; active: boolean } | null;
  /** The person's own circle's reports, already weighted. */
  familyReports?: WeightedReport[] | null;
  claimsInstitution?: boolean;
  officialChannel?: boolean | null;
  /**
   * How many hosts one feed lists under this host's registration. It feeds the
   * network signal, which is a supporting fact, and it is deliberately kept out
   * of `networkSize`: that one is conclusive evidence, and a family is not.
   */
  campaignNetwork?: number | null;
  feedHit?: boolean | null;
  /**
   * The authoritative feed that listed this host, when one did. The name is kept
   * so the block can say which body made the finding instead of "a list".
   */
  authoritativeFeed?: string | null;
}

export function fromLinkScan(facts: LinkScanFacts): SignalFacts {
  const out: SignalFacts = {
    engineVerdict: facts.engineVerdict ?? null,
    claimsInstitution: facts.claimsInstitution === true,
    officialChannel: facts.officialChannel ?? null,
    campaignNetwork: facts.campaignNetwork ?? null,
    feedHit: facts.feedHit ?? null,
    authoritativeFeed: facts.authoritativeFeed ?? null,
  };

  if (facts.domainAge && facts.domainAge.status === 'known' && typeof facts.domainAge.ageDays === 'number') {
    out.domainAgeDays = facts.domainAge.ageDays;
  }

  if (facts.redirects && facts.redirects.length > 0) {
    out.redirectHops = facts.redirects.length;
  }

  const reports: WeightedReport[] = [];
  if (facts.reportedNumber && facts.reportedNumber.active && facts.reportedNumber.report_count > 0) {
    const count = Math.min(20, facts.reportedNumber.report_count);
    for (let i = 0; i < count; i += 1) reports.push({ fromFamily: false, weight: 1 });
  }
  if (facts.familyReports && facts.familyReports.length > 0) reports.push(...facts.familyReports);
  if (reports.length > 0) out.reports = reports;

  return out;
}

/** The signals for a block decision, straight from a finished link scan. */
export function signalsFromScan(facts: LinkScanFacts): RiskSignals {
  return toSignals(fromLinkScan(facts));
}
