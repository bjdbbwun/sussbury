// ---------------------------------------------------------------------------
// The first time we saw the domain.
//
// Every other signal in the engine comes from somewhere else: a list, a
// certificate, a page. This one comes from us. The day a domain first appears
// in a check is a fact only Sussbury holds, and a domain that is three days old
// and has just appeared for the first time is exactly the case the lists miss,
// because a list can only report what it has already seen hurting someone.
//
// Three things are read from that history, and none of them can lower a verdict:
//
//   a young domain we have just met   the window where a check is worth most
//   a domain spreading between people many different people met it in one day
//   a long clean record               context on the card, never a discount
//
// The counts are the whole of what is kept. No row says who checked what: the
// reporter is a per-domain key, so the same person at two domains is two
// unrelated keys, and nothing here can turn a key back into a person.
//
// When the history has nothing to say - a domain we have never recorded, an age
// the registry did not return - this returns no signal at all. Silence is not a
// clean record, and the card must not read it as one.
// ---------------------------------------------------------------------------

import type { ScanSignal } from './reasons.js';

/** One row of the domain's history, as the recording function returns it. */
export interface DomainSighting {
  domain: string;
  /** The first time a check carried this domain. */
  firstSeenAt: string;
  lastSeenAt?: string | null;
  /** How many checks carried it. */
  scanCount: number;
  /** How many different people, counted by per-domain key. Never a list. */
  reporterCount: number;
  /** How many of those checks came back suspicious or dangerous. */
  flaggedCount: number;
  lastVerdict?: string | null;
}

export interface SightingInput {
  /** The row, or null when this domain has never been recorded. */
  sighting: DomainSighting | null;
  /**
   * The domain's age in days, from the registry record, or null when the
   * registry did not answer. A young domain is the point of the first signal,
   * so an unknown age produces nothing rather than a guess.
   */
  domainAgeDays?: number | null;
  /**
   * How long the domain has existed at least, from the certificate it serves.
   *
   * It is accepted and it only ever suppresses: a bound of 400 days means the
   * domain is not new, and a bound of one day means nothing at all, because a
   * ten-year-old domain is issued a new certificate every year. There is no
   * value of this number that can make a domain look young.
   */
  domainAgeLowerBoundDays?: number | null;
  /** For tests. */
  now?: Date;
}

/**
 * The thresholds, and where each one comes from.
 *
 * They are set from the volume the project actually has - tens of checks, not
 * millions - and each one is a round number chosen so that the case it names is
 * unambiguous rather than borderline. They are meant to be revisited when the
 * history is large enough to measure the false-positive rate instead of
 * reasoning about it.
 */

/** A domain registered within two days. The same line `DOMAIN_AGE_NEW` draws. */
export const YOUNG_DOMAIN_HOURS = 48;

/** Seen for the first time within three days: the sighting is still fresh. */
export const FRESH_SIGHTING_HOURS = 72;

/**
 * And seen only a handful of times. A domain we met once or twice and that was
 * registered two days ago is the case; a domain we have met forty times over a
 * month is not new to us, whatever the registry says.
 */
export const EARLY_SCANS_MAX = 3;

/** Five different people in one day is spread; one person twenty times is not. */
export const SPREAD_REPORTERS = 5;
export const SPREAD_WINDOW_HOURS = 24;

/** A record long enough to mean something: 100 checks across three months. */
export const CLEAN_RECORD_SCANS = 100;
export const CLEAN_RECORD_DAYS = 90;

function hoursSince(iso: string | null | undefined, now: Date): number | null {
  if (!iso) return null;
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return null;
  return (now.getTime() - then) / 3_600_000;
}

/**
 * What the history says about this domain, in signals the engine already knows.
 *
 * The order is strongest first: a young domain we have just met, then spread,
 * then context. Nothing here is ever "safe", and nothing here ever subtracts.
 */
export function sightingSignals(input: SightingInput): ScanSignal[] {
  const now = input.now ?? new Date();
  const sighting = input.sighting;
  if (!sighting) return [];

  const signals: ScanSignal[] = [];
  const scans = Number(sighting.scanCount) || 0;
  const reporters = Number(sighting.reporterCount) || 0;
  const flagged = Number(sighting.flaggedCount) || 0;

  const ageHours =
    typeof input.domainAgeDays === 'number' && Number.isFinite(input.domainAgeDays)
      ? input.domainAgeDays * 24
      : null;
  const firstSeenHours = hoursSince(sighting.firstSeenAt, now);

  if (
    ageHours !== null &&
    ageHours >= 0 &&
    ageHours <= YOUNG_DOMAIN_HOURS &&
    firstSeenHours !== null &&
    firstSeenHours >= 0 &&
    firstSeenHours <= FRESH_SIGHTING_HOURS &&
    scans <= EARLY_SCANS_MAX
  ) {
    signals.push({
      code: 'DOMAIN_FIRST_SEEN_YOUNG',
      severity: 'high',
      params: { hours: Math.max(0, Math.round(ageHours)) },
    });
  }

  if (
    reporters >= SPREAD_REPORTERS &&
    firstSeenHours !== null &&
    firstSeenHours >= 0 &&
    firstSeenHours <= SPREAD_WINDOW_HOURS
  ) {
    signals.push({
      code: 'DOMAIN_SPREADING_FAST',
      severity: 'medium',
      params: { reporters, hours: Math.max(1, Math.round(firstSeenHours)) },
    });
  }

  const ageDays = ageHours === null ? null : ageHours / 24;
  if (
    scans >= CLEAN_RECORD_SCANS &&
    flagged === 0 &&
    ageDays !== null &&
    ageDays >= CLEAN_RECORD_DAYS
  ) {
    // Info, and only info. This is the one the card may show as reassurance, and
    // it is deliberately unable to move a score: a quiet history is not a check
    // that the domain is good today.
    signals.push({
      code: 'DOMAIN_LONG_CLEAN_RECORD',
      severity: 'info',
      params: { scans, days: Math.round(ageDays) },
    });
  }

  if (scans >= 2) {
    const last = sighting.lastSeenAt ?? sighting.firstSeenAt;
    signals.push({
      code: 'DOMAIN_SEEN_BEFORE',
      severity: 'info',
      params: { scans, last: String(last).slice(0, 10) },
    });
  }

  return signals;
}

/**
 * The domain as the history stores it: lowercased, no `www.`, no trailing dot.
 *
 * The same normalisation the graph and the age check use, so one domain is one
 * row rather than four.
 */
export function historyDomain(value: string): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/^www\./, '')
    .replace(/\.$/, '');
}

/**
 * The key that counts a reporter without naming them.
 *
 * One key per person per domain, so two domains cannot be joined by the person
 * who checked both, and the key cannot be turned back into an account. The
 * caller supplies the HMAC; this only states the shape and refuses anything
 * that is not a hex digest.
 */
export function isReporterKey(value: string): boolean {
  return /^[a-f0-9]{64}$/.test(String(value ?? ''));
}
