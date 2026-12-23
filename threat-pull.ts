// Pulling one threat feed, with the two things every feed's own documentation
// asks for and the first version of the ingest did not do.
//
//   - A conditional request. Destroy API and TweetFeed both answer `304 Not
//     Modified` to `If-None-Match` / `If-Modified-Since`, so a list that has
//     not changed costs a header round trip instead of a megabyte and a
//     database write. The validator we sent is remembered on the source row
//     (threat_sources.etag, .last_modified) and the run says "not modified".
//   - The flood guard. Destroy API answers `429` with `Retry-After` when one
//     address bursts it. We wait what the header says, once, inside the
//     function's own budget, and if it still refuses we record a rate-limited
//     run instead of a feed that failed. A feed that is busy is not a feed that
//     is broken, and an alert for it would teach people to ignore the banner.
//
// Everything here takes its database, its clock and its fetch as arguments, so
// the parsing, the validator handling and the backoff can be tested without a
// network and without a database.

import { parseFeed, type ThreatEntry } from './ingest.js';

/** The shortest wait we will honour, when the server names none. */
export const DEFAULT_RETRY_AFTER_MS = 5_000;
/** The longest wait we will sit through inside a serverless function. */
export const MAX_RETRY_AFTER_MS = 15_000;
/** One request for the feed, and at most one retry after a 429. */
export const MAX_FEED_ATTEMPTS = 2;

/** A row of threat_sources, as much of it as a pull reads. */
export interface FeedSourceRow {
  name: string;
  url: string;
  kind: string;
  fallback_url?: string | null;
  /** The validator from the last successful pull, if there was one. */
  etag?: string | null;
  last_modified?: string | null;
}

/** What a fetch is allowed to say. */
export interface FeedFetchResult {
  outcome: 'fetched' | 'not-modified' | 'failed' | 'rate-limited';
  body?: string;
  servedFrom?: string | null;
  etag?: string | null;
  lastModified?: string | null;
  error?: string;
  /** One line per host we tried, so a failure says where it happened. */
  attempts: string[];
}

/**
 * `Retry-After` is either a number of seconds or an HTTP date, and the two are
 * told apart by whether it parses as a number.
 */
export function retryAfterMs(value: string | null | undefined, now = Date.now()): number {
  const raw = String(value ?? '').trim();
  if (!raw) return DEFAULT_RETRY_AFTER_MS;
  const seconds = Number(raw);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(Math.round(seconds * 1000), MAX_RETRY_AFTER_MS);
  }
  const at = Date.parse(raw);
  if (!Number.isNaN(at)) return Math.max(0, Math.min(at - now, MAX_RETRY_AFTER_MS));
  return DEFAULT_RETRY_AFTER_MS;
}

/** The validators to send, from what the last successful pull stored. */
export function conditionalHeaders(state: { etag?: string | null; last_modified?: string | null } | null | undefined): Record<string, string> {
  const headers: Record<string, string> = {};
  const etag = String(state?.etag ?? '').trim();
  const lastModified = String(state?.last_modified ?? '').trim();
  if (etag) headers['If-None-Match'] = etag;
  if (lastModified) headers['If-Modified-Since'] = lastModified;
  return headers;
}

/**
 * A feed url we must never pull, whatever a row says.
 *
 * The same guard the licence list is: a migration that flips a row back on
 * cannot bring these back either. TweetFeed's `/v1/ioc` response carries an
 * `external` block that belongs to abuse.ch and is not CC0, and Destroy's
 * `community` lists aggregate third-party feeds whose terms are not ours to
 * redistribute. Only the curated `primary` lists and TweetFeed's own domain and
 * url feeds are read.
 */
export function refusedFeedUrl(rawUrl: string): string | null {
  let url: URL;
  try {
    url = new URL(String(rawUrl ?? '').trim());
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  const path = url.pathname.toLowerCase();
  if (host === 'api.tweetfeed.live' && path.startsWith('/v1/ioc')) {
    return 'TweetFeed /v1/ioc carries the abuse.ch external block, which is not CC0 and is never ingested';
  }
  if (host === 'api.destroy.tools' && /^\/v1\/feed\/community/.test(path)) {
    return 'Destroy community lists aggregate third-party feeds and are not ours to ingest';
  }
  return null;
}

/** The one place a feed is fetched. Conditional first, then one retry on 429. */
export async function fetchFeedSource(input: {
  source: FeedSourceRow;
  state?: { etag?: string | null; last_modified?: string | null } | null;
  fetchImpl?: typeof fetch;
  budgetMs?: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}): Promise<FeedFetchResult> {
  const doFetch = input.fetchImpl ?? fetch;
  const now = input.now ?? Date.now;
  const sleep = input.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const budgetMs = Math.max(5_000, Math.min(45_000, input.budgetMs ?? 45_000));
  const attempts: string[] = [];

  const candidates = [input.source.url, input.source.fallback_url]
    .map((candidate) => String(candidate ?? '').trim())
    .filter((candidate, index, all) => /^https?:\/\//i.test(candidate) && all.indexOf(candidate) === index);

  const deadline = now() + budgetMs;
  let lastStatus: number | null = null;
  let retryAfter: number | null = null;

  for (const candidate of candidates) {
    const refused = refusedFeedUrl(candidate);
    if (refused) {
      attempts.push(`${candidate}: ${refused}`);
      return { outcome: 'failed', error: refused, attempts };
    }

    for (let attempt = 1; attempt <= MAX_FEED_ATTEMPTS; attempt += 1) {
      const remaining = deadline - now();
      if (remaining < 2_000) {
        attempts.push(`${new URL(candidate).host}: no time left in the function`);
        break;
      }
      try {
        const response = await doFetch(candidate, {
          headers: {
            "User-Agent": "Mozilla/5.0 (compatible; sussbury-ingest/1.0; +https://sussbury.vercel.app)",
            ...conditionalHeaders(input.state),
          },
          signal: AbortSignal.timeout(Math.min(remaining, 45_000)),
        });

        if (response.status === 304) {
          return { outcome: 'not-modified', servedFrom: candidate, attempts };
        }

        if (response.status === 429) {
          lastStatus = 429;
          retryAfter = retryAfterMs(response.headers.get('retry-after'), now());
          attempts.push(`${new URL(candidate).host}: HTTP 429 (retry after ${Math.round(retryAfter / 1000)}s)`);
          // The header is the whole point of the guard: wait what it asks, and
          // only when there is room left in this function to use the answer.
          if (attempt < MAX_FEED_ATTEMPTS && deadline - now() > retryAfter + 5_000) {
            await sleep(retryAfter);
            continue;
          }
          break;
        }

        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const body = await response.text();
        return {
          outcome: 'fetched',
          body,
          servedFrom: candidate,
          etag: response.headers.get('etag'),
          lastModified: response.headers.get('last-modified'),
          attempts,
        };
      } catch (error: any) {
        attempts.push(`${new URL(candidate).host}: ${error?.message || error}`);
        break;
      }
    }
  }

  if (lastStatus === 429) {
    return {
      outcome: 'rate-limited',
      error: `rate limited by the feed; retry after ${Math.round((retryAfter ?? DEFAULT_RETRY_AFTER_MS) / 1000)}s`,
      attempts,
    };
  }
  return { outcome: 'failed', error: attempts.join('; ') || 'no url to fetch', attempts };
}

/** The result of pulling one source, as the ingest endpoint reports it. */
export interface PullResult {
  source: string;
  ok: boolean;
  notModified?: boolean;
  fetched?: number;
  written?: number;
  pruned?: number;
  servedFrom?: string | null;
  error?: string;
}

/** Rows per statement. One statement over 200k rows hits the database timeout. */
export const WRITE_BATCH_SIZE = 25_000;
/**
 * A pull that comes back with less than this share of what the table already
 * holds for the source is not trusted to prune: a truncated download would
 * otherwise delete a working list.
 */
export const PRUNE_MIN_RATIO = 0.5;

/**
 * Whether a full pull may delete the rows it did not contain.
 *
 * Only a complete 200 answer can prune, and only when it is close enough to the
 * size we already hold to be the same list. A 304 means the list did not change,
 * so there is nothing to delete.
 */
export function shouldPrune(previousCount: number, fetched: number): boolean {
  if (!Number.isFinite(previousCount) || previousCount <= 0) return false;
  if (!Number.isFinite(fetched) || fetched <= 0) return false;
  return fetched >= Math.floor(previousCount * PRUNE_MIN_RATIO);
}

type SupabaseLike = {
  from: (table: string) => any;
  rpc: (fn: string, args?: any) => any;
};

/**
 * Pull one source into threat_entries and record the run.
 *
 * The shape of the write is the one the endpoint used: batches of 25k through
 * `ingest_threat_entries`, a batch the database refuses for its own statement
 * timeout split in half rather than the whole feed failing, and a run row that
 * says whether it worked either way.
 */
export async function pullThreatSource(input: {
  supabase: SupabaseLike;
  source: FeedSourceRow;
  budgetMs?: number;
  fetchImpl?: typeof fetch;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}): Promise<PullResult> {
  const { supabase, source } = input;
  const now = input.now ?? Date.now;
  const budgetMs = input.budgetMs ?? 45_000;

  const startedAt = new Date(now()).toISOString();
  const { data: run } = await supabase
    .from('threat_feed_runs')
    .insert({ source: source.name, started_at: startedAt })
    .select('id')
    .single();

  // The run row is what the freshness check reads, so it is written even on a
  // database that has not had the migration that adds `note` yet: the note is
  // dropped, the run is not.
  const finish = async (patch: Record<string, unknown>) => {
    const base: Record<string, unknown> = { finished_at: new Date().toISOString(), ...patch };
    const note = base.note;
    delete base.note;
    const first = await supabase.from('threat_feed_runs').update({ ...base, note }).eq('id', run?.id);
    if (first?.error && /note/i.test(String(first.error.message))) {
      await supabase.from('threat_feed_runs').update(base).eq('id', run?.id);
    }
  };

  const raiseAlert = async (message: string) => {
    try {
      await supabase.from('feed_alerts').insert({ source: source.name, message });
    } catch (alertError: any) {
      console.error('[Sussbury Feed Alert Failed]:', alertError?.message || alertError);
    }
  };

  try {
    const refusal = refusedFeedUrl(source.url);
    if (refusal) throw new Error(refusal);

    const result = await fetchFeedSource({
      source,
      state: { etag: source.etag, last_modified: source.last_modified },
      fetchImpl: input.fetchImpl,
      budgetMs,
      now: input.now,
      sleep: input.sleep,
    });

    if (result.outcome === 'not-modified') {
      // The list did not change. Writing nothing is the point: the rows keep
      // their first_seen, and the run is still recorded as a success so the
      // freshness check does not call the table stale.
      await finish({ ok: true, fetched: 0, written: 0, served_from: result.servedFrom, note: 'not modified (304)' });
      return { source: source.name, ok: true, notModified: true, fetched: 0, written: 0, servedFrom: result.servedFrom };
    }

    if (result.outcome !== 'fetched' || result.body === undefined) {
      throw new Error(result.error || 'the feed could not be read');
    }

    const entries: ThreatEntry[] = parseFeed(source.kind as any, result.body);
    if (entries.length === 0) throw new Error('Feed returned no usable entries');

    // How many rows this source already holds, so a truncated download cannot
    // be mistaken for a shorter list and empty the table.
    let previousCount = 0;
    try {
      const { count, error: countError } = await supabase
        .from('threat_entries')
        .select('id', { count: 'exact', head: true })
        .eq('source', source.name);
      if (countError) throw new Error(countError.message);
      previousCount = typeof count === 'number' ? count : 0;
    } catch (countError: any) {
      console.warn(`[Sussbury Ingest] ${source.name}: could not count the existing rows:`, countError?.message || countError);
    }

    let written = 0;
    const batchDeadline = now() + budgetMs;
    const writeBatch = async (batch: ThreatEntry[]): Promise<number> => {
      const { data: batchWritten, error } = await supabase.rpc('ingest_threat_entries', {
        p_source: source.name,
        p_kind: source.kind,
        p_entries: batch,
      });
      if (!error) return typeof batchWritten === 'number' ? batchWritten : batch.length;
      const timedOut = /statement timeout|canceling statement/i.test(error.message);
      if (timedOut && batch.length > 500) {
        const half = Math.ceil(batch.length / 2);
        console.warn(`[Sussbury Ingest] ${source.name}: a ${batch.length}-row statement timed out; splitting it.`);
        return (await writeBatch(batch.slice(0, half))) + (await writeBatch(batch.slice(half)));
      }
      throw new Error(error.message);
    };

    for (let i = 0; i < entries.length; i += WRITE_BATCH_SIZE) {
      if (batchDeadline - now() < 5_000) {
        throw new Error(`time budget exhausted after ${written} of ${entries.length} entries`);
      }
      written += await writeBatch(entries.slice(i, i + WRITE_BATCH_SIZE));
    }

    // A list is authoritative about what it no longer contains: an appealed
    // domain comes off it, and a row we keep would go on calling that domain
    // suspicious. Only a complete pull can say that, so a 304 never prunes.
    let pruned = 0;
    if (shouldPrune(previousCount, entries.length)) {
      try {
        const { data: removed, error } = await supabase.rpc('prune_threat_entries', {
          p_source: source.name,
          p_before: startedAt,
        });
        if (error) throw new Error(error.message);
        pruned = typeof removed === 'number' ? removed : 0;
      } catch (pruneError: any) {
        // The prune is a correction, not the pull: a database that has not had
        // the migration yet must not fail a source that just wrote correctly.
        console.warn(`[Sussbury Ingest] ${source.name}: could not prune removed entries:`, pruneError?.message || pruneError);
      }
    }

    // The validators are only stored when the pull succeeded, so a 304 is only
    // ever sent for a body we actually hold. A database without the columns
    // stores nothing and the pull still counts: it just cannot answer 304.
    try {
      const { error: stateError } = await supabase
        .from('threat_sources')
        .update({ etag: result.etag ?? null, last_modified: result.lastModified ?? null })
        .eq('name', source.name);
      if (stateError && !/etag|last_modified/i.test(String(stateError.message))) {
        console.warn(`[Sussbury Ingest] ${source.name}: could not store the validator:`, stateError.message);
      }
    } catch (stateError: any) {
      console.warn(`[Sussbury Ingest] ${source.name}: could not store the validator:`, stateError?.message || stateError);
    }

    await finish({
      ok: true,
      fetched: entries.length,
      written,
      served_from: result.servedFrom,
      note: pruned > 0 ? `pruned ${pruned} removed entries` : null,
    });
    return { source: source.name, ok: true, fetched: entries.length, written, pruned, servedFrom: result.servedFrom };
  } catch (error: any) {
    const message = String(error?.message || error).slice(0, 500);
    await finish({ ok: false, error: message });
    await raiseAlert(message);
    return { source: source.name, ok: false, error: message };
  }
}
