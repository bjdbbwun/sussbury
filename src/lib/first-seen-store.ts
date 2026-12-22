// ---------------------------------------------------------------------------
// Recording the sighting, without recording the person.
//
// The scan already wrote its row. This adds one fact to the domain's history:
// that a check carried it, what the check said, and - counted, never named - one
// more reporter if this person has not reported this domain before.
//
// The reporter is an HMAC over the account and the domain, with a pepper that
// lives in the server environment. One key per person per domain: the same
// person at two domains gives two keys that share nothing, and no key can be
// turned back into an account. Without the pepper there is no key at all, and
// the sighting is still recorded - the counts of people are the only thing lost.
//
// Nothing here may cost a caller their verdict. Every failure is logged and
// swallowed, and a null return means "no history to speak of", which the signal
// code already treats as silence.
// ---------------------------------------------------------------------------

import { createHmac } from 'node:crypto';
import type { DomainSighting } from './first-seen.js';
import { historyDomain } from './first-seen.js';

/** The slice of the Supabase client this module needs. */
export interface SightingStore {
  rpc: (name: string, params: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message?: string } | null }>;
}

export interface RecordSightingInput {
  domain: string;
  /** The signed-in account, or null for a scan the project ran itself. */
  reporterId?: string | null;
  verdict?: string | null;
  /** For tests. */
  pepper?: string | null;
}

/**
 * The per-domain key for one person.
 *
 * Exported so the privacy rule can be tested: the same person at two domains
 * must produce two keys that share nothing, and the key must not contain the
 * account id in any form.
 */
export function reporterKey(
  reporterId: string,
  domain: string,
  pepper: string,
): string {
  return createHmac('sha256', pepper)
    .update(`${reporterId}|${historyDomain(domain)}`)
    .digest('hex');
}

function mapRow(row: Record<string, unknown> | null | undefined): DomainSighting | null {
  if (!row || typeof row.domain !== 'string') return null;
  return {
    domain: row.domain,
    firstSeenAt: String(row.first_seen_at ?? ''),
    lastSeenAt: row.last_seen_at ? String(row.last_seen_at) : null,
    scanCount: Number(row.scan_count ?? 0),
    reporterCount: Number(row.reporter_count ?? 0),
    flaggedCount: Number(row.flagged_count ?? 0),
    lastVerdict: row.last_verdict ? String(row.last_verdict) : null,
  };
}

/**
 * Record this scan against the domain's history and return the row as it now
 * stands. The row is what the caller reads first_seen_at from, so the first scan
 * of a new domain is the one that can say "this is the first time".
 */
export async function recordDomainSighting(
  store: SightingStore,
  input: RecordSightingInput,
): Promise<DomainSighting | null> {
  const domain = historyDomain(input.domain);
  if (!domain || !domain.includes('.')) return null;

  const pepper = input.pepper === undefined ? process.env.SIGHTING_PEPPER ?? '' : input.pepper ?? '';
  const key =
    pepper && input.reporterId
      ? reporterKey(input.reporterId, domain, pepper)
      : '';

  try {
    const { data, error } = await store.rpc('record_domain_sighting', {
      p_domain: domain,
      p_reporter_key: key,
      p_verdict: input.verdict ?? null,
    });
    if (error) {
      console.warn('[Sussbury Sightings]: record rejected:', error.message ?? error);
      return null;
    }
    const row = Array.isArray(data) ? (data[0] as Record<string, unknown>) : (data as Record<string, unknown>);
    return mapRow(row);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn('[Sussbury Sightings]: record failed:', message);
    return null;
  }
}
