// Ingest of threat data Sussbury stores itself.
//
// Every function here is pure or takes its dependencies as arguments, so the
// parsing and the stale-table decision can be tested without a database and
// without the internet.

import { stripInvisible } from './src/lib/host-skeleton.js';

export interface ThreatSource {
  name: string;
  url: string;
  kind: 'domains' | 'urls' | 'hosts' | 'csv';
}

/**
 * The commercial_use values a feed may carry and still be read.
 *
 * 'conditional' is here because the conditions on those feeds are ones we meet
 * (credit the source, link the licence). A feed whose terms are unconfirmed, or
 * that forbids commercial use, is never read, whatever its enabled flag says.
 * app.ts filters both the scan lookup and the ingest on this, so flipping a
 * source's enabled flag back on is not enough to bring it back.
 */
export const LICENSED_COMMERCIAL_USE = ['allowed', 'conditional'] as const;

export function isCommerciallyUsable(commercialUse: unknown): boolean {
  if (typeof commercialUse !== 'string') return false;
  return (LICENSED_COMMERCIAL_USE as readonly string[]).includes(commercialUse.trim().toLowerCase());
}

export interface ThreatEntry {
  entry: string;
  host: string;
}

/** Longer than this, a url is keyed by its host instead: see parseUrlLine. */
export const MAX_ENTRY_LENGTH = 1800;

/**
 * Hosts shared by thousands of unrelated sites.
 *
 * A domain-kind feed that lists one of these is not reporting a page, it is
 * condemning everyone who uses the platform: a listing for sites.google.com
 * makes every Google Sites page dangerous, and one for 123formbuilder.com does
 * the same to every form built there. Both appear in Phishing.Database's active
 * file. The entry is dropped at ingest rather than softened at lookup, because
 * the claim itself is wrong. Only the exact host is dropped: a listing for
 * one specific scam page on weebly.com is a claim about that page and is kept.
 *
 * This mirrors the lists in signals.ts (FREE_HOSTS, FORM_ENDPOINT_ALLOWLIST);
 * tests/ingest.test.ts asserts that every host on those lists is covered here.
 */
export const SHARED_PLATFORM_HOSTS = new Set([
  'weebly.com', 'wixsite.com', 'blogspot.com', 'wordpress.com', 'github.io',
  'netlify.app', 'vercel.app', 'web.app', 'firebaseapp.com', '000webhostapp.com',
  'glitch.me', 'sites.google.com', 'tumblr.com', 'jimdofree.com', 'webnode.page',
  'pages.dev', 'workers.dev', 'r2.dev', 'webflow.io', 'bubbleapps.io', 'carrd.co',
  'notion.site',
  'formspree.io', 'docs.google.com', 'forms.gle', 'typeform.com', 'jotform.com',
  'mailchimp.com', 'list-manage.com', 'hubspot.com', 'hsforms.com', 'hsforms.net',
  'web3forms.com', 'getform.io', 'usebasin.com', 'formsubmit.co', 'tally.so',
  'airtable.com', 'zapier.com', 'wufoo.com', '123formbuilder.com', 'cognitoforms.com',
  'paperform.co', 'formcarry.com', 'formbold.com', 'staticforms.xyz', 'fabform.io',
]);

export function isSharedPlatformHost(host: string): boolean {
  return SHARED_PLATFORM_HOSTS.has(String(host ?? '').trim().toLowerCase().replace(/\.$/, ''));
}

/** A hosts-format line, e.g. "0.0.0.0 ads.example.com" or "127.0.0.1 example.com". */
function parseHostsLine(line: string): string | null {
  const withoutComment = line.split('#')[0].trim();
  if (!withoutComment) return null;
  const parts = withoutComment.split(/\s+/);
  if (parts.length < 2) return null;
  const host = parts[1].toLowerCase().replace(/\.$/, '');
  if (!host || host === 'localhost' || host === 'localhost.localdomain' || host === 'broadcasthost') return null;
  if (!host.includes('.')) return null;
  if (host === '0.0.0.0' || host === '127.0.0.1' || host === '::1') return null;
  return host;
}

/** A URL line, reduced to a stable key and its host. */
function parseUrlLine(line: string): ThreatEntry | null {
  try {
    // The same invisible characters the scan strips from a pasted link are
    // stripped here, so a stored entry and the lookup for it are the same
    // string. Without this the two sides of the comparison disagree on a link
    // nobody can tell apart from the clean one.
    const url = new URL(stripInvisible(line).trim());
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    const host = url.hostname.toLowerCase();
    if (!host.includes('.')) return null;
    url.hash = '';
    const path = url.pathname.replace(/\/+$/, '');
    const entry = `${url.protocol}//${host}${path}${url.search}`.toLowerCase();
    // The unique key on (source, kind, entry) is a btree, which refuses a row
    // wider than 2704 bytes. A handful of feeds carry absurdly long urls. Those
    // are dropped: keying them by host made one reported page condemn the whole
    // host, which is how a phishtank entry for a google.com/amp link turned
    // google.com itself into a known-bad domain.
    if (entry.length > MAX_ENTRY_LENGTH) return null;
    return { entry, host };
  } catch {
    return null;
  }
}

/**
 * One CSV row, as fields. Quoted fields may contain commas and doubled quotes.
 * Rows are read line by line, which holds for the dumps Sussbury pulls: a
 * record that wrapped inside a quoted field would be dropped rather than
 * misread.
 */
export function parseCsvRow(line: string): string[] {
  const fields: string[] = [];
  let field = '';
  let quoted = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (quoted) {
      if (char === '"') {
        if (line[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') quoted = true;
    else if (char === ',') {
      fields.push(field);
      field = '';
    } else field += char;
  }

  fields.push(field);
  return fields;
}

/**
 * Turns a feed body into entries. Comments, blanks and junk lines are dropped
 * rather than guessed at, so a broken feed produces fewer entries, never wrong
 * ones.
 */
export function parseFeed(kind: ThreatSource['kind'], body: string): ThreatEntry[] {
  const seen = new Set<string>();
  const entries: ThreatEntry[] = [];
  let urlColumn: number | null = null;

  for (const rawLine of body.split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#') || line.startsWith('//')) continue;

    if (kind === 'hosts') {
      const host = parseHostsLine(line);
      if (!host || seen.has(host)) continue;
      seen.add(host);
      entries.push({ entry: host, host });
      continue;
    }

    if (kind === 'urls') {
      const parsed = parseUrlLine(line);
      if (!parsed || seen.has(parsed.entry)) continue;
      seen.add(parsed.entry);
      entries.push(parsed);
      continue;
    }

    if (kind === 'csv') {
      const row = parseCsvRow(line);
      if (!urlColumn) {
        // The first row is the header. Without a url column the dump is not
        // the shape this source was added for, so it yields nothing and the
        // run is recorded as a failure instead of a quiet zero.
        const index = row.findIndex((field) => field.trim().toLowerCase() === 'url');
        if (index < 0) return [];
        urlColumn = index;
        continue;
      }
      const parsed = parseUrlLine((row[urlColumn] ?? '').trim());
      if (!parsed || seen.has(parsed.entry)) continue;
      seen.add(parsed.entry);
      entries.push(parsed);
      continue;
    }

    // domains: a bare hostname per line, sometimes with a leading "*." or ".".
    const host = line.replace(/^\*?\./, '').toLowerCase().replace(/\.$/, '');
    if (!host.includes('.') || /\s/.test(host) || seen.has(host)) continue;
    if (isSharedPlatformHost(host)) continue;
    seen.add(host);
    entries.push({ entry: host, host });
  }

  return entries;
}

export interface ThreatLookup {
  /** hit: the host is listed. clean: the table answered and did not list it. stale: a source we run has not reported inside the window. unavailable: the table could not be read. */
  status: 'hit' | 'clean' | 'stale' | 'unavailable';
  source?: string;
  /** The listed entry that matched, which for a parent match is not the host. */
  matched?: string;
  /**
   * How the listing was established. 'confirmed' is a feed that reported a page
   * or a host it saw; 'candidate' is a name a sweep wrote down because it looks
   * like a brand. A candidate is a lead, not a finding, and the verdict says so.
   */
  evidence?: 'confirmed' | 'candidate';
}

/** One row of a threat_entries lookup, as much of it as choosing a hit needs. */
export interface ThreatRow {
  source: string;
  kind: string;
  entry: string;
  evidence?: string | null;
}

/**
 * Which row of a lookup is the hit.
 *
 * An exact match always wins: a URL feed reported that page, or a domain feed
 * listed that host. A parent match is only ever against a domain-kind feed,
 * because a domain feed lists the registrable domain its owner controls and a
 * URL feed reported one page. Widening a URL feed to its host is the mistake
 * that once made google.com a known-bad domain.
 */
export function chooseThreatHit(
  rows: ThreatRow[],
  exactKeys: string[],
  parentKeys: string[],
): { source: string; entry: string; evidence: 'confirmed' | 'candidate' } | null {
  // A row written before the evidence column existed has no value of its own,
  // and every such row came from a feed, so the default is the feed's word.
  const stateOf = (row: ThreatRow): 'confirmed' | 'candidate' =>
    String(row.evidence ?? '').toLowerCase() === 'candidate' ? 'candidate' : 'confirmed';
  const exact = rows.find((row) => exactKeys.includes(row.entry));
  if (exact) return { source: exact.source, entry: exact.entry, evidence: stateOf(exact) };
  const parent = rows.find(
    (row) => String(row.kind).toLowerCase() === 'domains' && parentKeys.includes(row.entry),
  );
  return parent ? { source: parent.source, entry: parent.entry, evidence: stateOf(parent) } : null;
}

/**
 * The sources that have a feed behind them, and can therefore be fresh.
 *
 * A source whose url is not http is a list seeded by hand: the ingest job skips
 * it on purpose and records no run, so it can never report. It still answers
 * lookups from the rows it wrote, so it stays in the lookup, but it must not be
 * part of the freshness question. Requiring a report from it made the whole
 * table permanently stale, and a stale table answers "could not verify" for
 * every link, which is what happened on 20 Dec 2026 with the hand-seeded bank
 * list.
 */
export function sourcesWithFeeds<T extends { name?: unknown; url?: unknown }>(rows: T[]): string[] {
  return rows
    .filter((row) => /^https?:\/\//i.test(String(row.url ?? '').trim()))
    .map((row) => String(row.name ?? ''));
}

/**
 * The sources that have not reported inside the freshness window.
 *
 * Every source we run has to answer, not just one of them. Reading the newest
 * successful run across the whole table let one small feed keep it looking
 * fresh while the biggest one failed every day, and a scan then trusted a table
 * that was missing the feed it was relying on. A source with no successful run
 * at all counts as stale, which is what a feed added minutes ago is.
 *
 * A feed that has just been added has not had its first turn yet: the cron runs
 * once a day, so a row created this morning would make the whole table stale
 * until tomorrow and every scan would answer "could not verify" in the
 * meantime. Its own creation time is the reference until it reports, and the
 * window is the same one, so a feed that never reports does go stale.
 */
export function staleSources(
  enabled: string[],
  latestOkBySource: Record<string, string | null | undefined>,
  now = Date.now(),
  firstSeenBySource: Record<string, string | null | undefined> = {},
): string[] {
  return enabled.filter((name) => {
    const last = latestOkBySource[name] ?? null;
    const reference = last ?? firstSeenBySource[name] ?? null;
    return isThreatTableStale(reference, now);
  });
}

/** A table older than this is not trusted, and the scanner says so. */
export const THREAT_TABLE_MAX_AGE_HOURS = 36;

export function isThreatTableStale(lastSuccessfulRunIso: string | null | undefined, now = Date.now()): boolean {
  if (!lastSuccessfulRunIso) return true;
  const last = Date.parse(lastSuccessfulRunIso);
  if (Number.isNaN(last)) return true;
  return now - last > THREAT_TABLE_MAX_AGE_HOURS * 3600 * 1000;
}

/** Cloudflare's DNS-over-HTTPS answer, reduced to "does this name exist". */
export function parseDohAnswer(payload: unknown): 'resolves' | 'no-record' | 'unknown' {
  const data = payload as { Status?: number; Answer?: unknown[] } | null;
  if (!data || typeof data.Status !== 'number') return 'unknown';
  if (data.Status === 3) return 'no-record'; // NXDOMAIN
  if (data.Status === 0) return Array.isArray(data.Answer) && data.Answer.length > 0 ? 'resolves' : 'no-record';
  return 'unknown';
}
