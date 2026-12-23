// The Destroy API as one more signal inside a scan.
//
// PhishDestroy's public API (api.destroy.tools) answers a domain check with no
// key, no signup and no quota, and its own published lists are CC0 1.0. The
// community lists are an aggregation of other people's feeds and are not ours
// to read, so a listing only counts here when it is on `primary`.
//
// What a hit is allowed to do to a verdict is deliberately narrow: it is a
// lead. It raises the verdict to suspicious and can never carry it to
// dangerous on its own, the same weight the DNS-verified blocklists get,
// because a curated list is still a list somebody wrote, not a page this
// engine opened and read.
//
// Three rules, two of them the API's own documentation:
//   - only the normalized hostname is sent, never the path or the query
//     string, so a person's private link is not handed to a third party
//   - a 429 is honoured with `Retry-After`, and while we are asked to wait we
//     send nothing at all
//   - a check that could not be made adds no signal, so a busy or broken API
//     never turns a clean answer into "could not verify"

import { retryAfterMs } from './threat-pull.js';

/** The threat_sources row that switches this check on. */
export const DESTROY_CHECK_SOURCE = 'destroy_check';
export const DESTROY_CHECK_URL = 'https://api.destroy.tools/v1/check';

/** Long enough for a fast API, short enough not to hold a scan open. */
export const DESTROY_TIMEOUT_MS = 1500;

/** How long an answer is reused. A listing is news; a clean name stays clean. */
export const DESTROY_LISTED_TTL_MS = 30 * 60 * 1000;
export const DESTROY_CLEAN_TTL_MS = 6 * 60 * 60 * 1000;
export const DESTROY_UNAVAILABLE_TTL_MS = 5 * 60 * 1000;
/** How long a 429 keeps us quiet when the header names no wait. */
export const DESTROY_DEFAULT_BACKOFF_MS = 30 * 1000;
/** A cache that grows without a bound is a leak in a long-lived function. */
const DESTROY_CACHE_MAX = 5_000;

export interface DestroyLead {
  /** listed: on the curated primary list. clean: not listed, or cleared. */
  status: 'listed' | 'clean' | 'unavailable';
  severity?: string;
  riskScore?: number;
  matched?: string;
  lists?: string[];
  /** Why an answer could not be used, for the log. Never shown as a verdict. */
  reason?: string;
}

/**
 * The hostname to ask about, or null when there is nothing worth asking.
 *
 * An address with no dot, a bare IP and a localhost name are not names this API
 * indexes, and sending them spends a request to learn nothing.
 */
export function destroyCheckHost(input: string): string | null {
  const raw = String(input ?? '').trim();
  if (!raw) return null;
  let host: string;
  try {
    host = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`).hostname.toLowerCase();
  } catch {
    return null;
  }
  host = host.replace(/\.$/, '');
  if (!host.includes('.')) return null;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return null;
  if (host.includes(':') || host.startsWith('[')) return null;
  return host;
}

/**
 * Read one `/v1/check` body.
 *
 * `whitelisted` is the API saying the name was cleared on appeal or is on its
 * allowlist. That is not a listing, whatever else the body carries, and a name
 * a list has cleared must not go on being flagged by us.
 *
 * A `threat` that is only on the community lists is not ours to use: those
 * aggregate third-party feeds. Only `lists.primary` makes a lead here.
 */
export function readDestroyCheck(payload: unknown): DestroyLead {
  const body = payload as Record<string, any> | null;
  if (!body || typeof body !== 'object') return { status: 'unavailable', reason: 'unreadable body' };
  if (body.whitelisted === true) return { status: 'clean' };
  if (body.threat !== true) return { status: 'clean' };

  const lists = body.lists && typeof body.lists === 'object' ? body.lists : {};
  const primary = lists.primary === true;
  if (!primary) return { status: 'clean' };
  return {
    status: 'listed',
    severity: typeof body.severity === 'string' ? body.severity : undefined,
    riskScore: typeof body.risk_score === 'number' ? body.risk_score : undefined,
    matched: typeof body.matched_domain === 'string' ? body.matched_domain : undefined,
    lists: Object.entries(lists)
      .filter(([, present]) => present === true)
      .map(([name]) => name),
  };
}

export interface DestroyLeadOptions {
  fetchImpl?: typeof fetch;
  now?: () => number;
  timeoutMs?: number;
  cache?: Map<string, { value: DestroyLead; expiresAt: number }>;
}

export interface DestroyLeadCheck {
  check(input: string): Promise<DestroyLead>;
  /** When the flood guard next allows a request. For tests and for logging. */
  blockedUntil(): number;
}

/**
 * A check with its own cache and its own copy of the flood guard.
 *
 * The guard is per process, which is what the API asks for: it throttles one
 * address, and every instance of this function is one address.
 */
export function createDestroyLeadCheck(options: DestroyLeadOptions = {}): DestroyLeadCheck {
  const doFetch = options.fetchImpl ?? fetch;
  const now = options.now ?? Date.now;
  const timeoutMs = options.timeoutMs ?? DESTROY_TIMEOUT_MS;
  const cache = options.cache ?? new Map<string, { value: DestroyLead; expiresAt: number }>();
  let quietUntil = 0;

  const remember = (host: string, value: DestroyLead): DestroyLead => {
    const ttl =
      value.status === 'listed'
        ? DESTROY_LISTED_TTL_MS
        : value.status === 'clean'
          ? DESTROY_CLEAN_TTL_MS
          : DESTROY_UNAVAILABLE_TTL_MS;
    if (cache.size >= DESTROY_CACHE_MAX) cache.clear();
    cache.set(host, { value, expiresAt: now() + ttl });
    return value;
  };

  return {
    blockedUntil: () => quietUntil,
    async check(input: string): Promise<DestroyLead> {
      const host = destroyCheckHost(input);
      if (!host) return { status: 'unavailable', reason: 'no checkable host' };

      const cached = cache.get(host);
      if (cached && cached.expiresAt > now()) return cached.value;

      // Asked to wait, so wait: no request, no signal, and the scan carries on
      // with the checks that did answer.
      if (quietUntil > now()) return { status: 'unavailable', reason: 'rate limited' };

      try {
        const response = await doFetch(`${DESTROY_CHECK_URL}?domain=${encodeURIComponent(host)}`, {
          headers: {
            Accept: 'application/json',
            'User-Agent': 'Mozilla/5.0 (compatible; sussbury-scan/1.0; +https://sussbury.vercel.app)',
          },
          signal: AbortSignal.timeout(timeoutMs),
        });

        if (response.status === 429) {
          // The header is the API telling us how long to stay quiet, and it is
          // honoured as given. Without one, we take ourselves out of the way
          // for longer than a scan can notice.
          const header = response.headers.get('retry-after');
          const wait = header ? retryAfterMs(header, now()) : DESTROY_DEFAULT_BACKOFF_MS;
          quietUntil = now() + wait;
          return { status: 'unavailable', reason: 'rate limited' };
        }
        if (!response.ok) {
          return remember(host, { status: 'unavailable', reason: `HTTP ${response.status}` });
        }

        const payload = await response.json();
        return remember(host, readDestroyCheck(payload));
      } catch (error: any) {
        console.warn('[Sussbury Destroy Check]:', error?.message || error);
        return remember(host, { status: 'unavailable', reason: 'the check could not be made' });
      }
    },
  };
}
