// ---------------------------------------------------------------------------
// The two sources added on 23 December 2026, and the line they must not cross.
//
//   TweetFeed (CC0) and the Destroy API (CC0 for its own lists) are both lists
//   somebody wrote, not pages this engine opened. So a hit from either one may
//   raise a verdict to suspicious and may never carry it to dangerous on its
//   own. The four cases this file exists for are the four ways that rule can
//   break: a clean domain that a lead quietly changes, a TweetFeed hit that
//   reaches dangerous, a Destroy hit that reaches dangerous, and a 429 from the
//   API that fails the scan instead of being ignored.
//
// Everything here runs without a network and without a database: the pull, the
// check and the verdict all take their fetch, clock and client as arguments.
// ---------------------------------------------------------------------------

import test from 'node:test';
import assert from 'node:assert/strict';

import { decideVerdict, leadSignals, blocklistHitSeverity, type Signal } from '../signals.ts';
import {
  DESTROY_CHECK_SOURCE,
  createDestroyLeadCheck,
  destroyCheckHost,
  readDestroyCheck,
} from '../destroy-lead.ts';
import {
  conditionalHeaders,
  fetchFeedSource,
  refusedFeedUrl,
  retryAfterMs,
  pullThreatSource,
  shouldPrune,
  DEFAULT_RETRY_AFTER_MS,
  MAX_RETRY_AFTER_MS,
} from '../threat-pull.ts';
import { parseFeed, staleSources } from '../ingest.ts';

// ---------------------------------------------------------------------------
// The verdict rule
// ---------------------------------------------------------------------------

const tweetFeedHit: Signal = { code: 'LISTED_BLOCKLIST', severity: 'medium', params: { source: 'tweetfeed_domains' } };
const destroyHit: Signal = { code: 'LISTED_LEAD', severity: 'medium', params: { source: DESTROY_CHECK_SOURCE } };

test('a TweetFeed hit is a lead, so it is weighed as one', () => {
  assert.equal(blocklistHitSeverity('tweetfeed_domains'), 'medium');
  assert.equal(blocklistHitSeverity('tweetfeed_urls'), 'medium');
  // The two feeds that keep the full weight are untouched.
  assert.equal(blocklistHitSeverity('phishtank'), 'high');
  assert.equal(blocklistHitSeverity('destroylist_verified'), 'high');
});

test('a TweetFeed-only hit cannot reach dangerous', () => {
  const { verdict } = decideVerdict([tweetFeedHit], true);
  assert.equal(verdict, 'suspicious');
});

test('a Destroy-only hit cannot reach dangerous', () => {
  const signals = leadSignals([{ source: DESTROY_CHECK_SOURCE, status: 'listed' }]);
  assert.equal(signals.length, 1);
  assert.equal(signals[0].code, 'LISTED_LEAD');
  assert.equal(signals[0].severity, 'medium');
  const { verdict } = decideVerdict(signals, true);
  assert.equal(verdict, 'suspicious');
  assert.notEqual(verdict, 'dangerous');
});

test('a lead does not soften a finding that is already dangerous', () => {
  // A lead is a floor of "suspicious", not a ceiling: a page that asks for a
  // seed phrase is still dangerous with a lead next to it.
  const proof: Signal = { code: 'PROOF_SEED_PHRASE', severity: 'proof' };
  assert.equal(decideVerdict([proof, destroyHit], true).verdict, 'dangerous');
});

test('an unknown clean domain stays exactly as it was', () => {
  // The check answered, and it did not know the name. That is not evidence, so
  // nothing is added and the verdict is the one the other rules produced.
  assert.deepEqual(leadSignals([{ source: DESTROY_CHECK_SOURCE, status: 'clean' }]), []);
  const cleanSignals: Signal[] = [];
  assert.equal(decideVerdict(cleanSignals, true).verdict, 'safe');
  assert.equal(decideVerdict([...cleanSignals, ...leadSignals([{ source: DESTROY_CHECK_SOURCE, status: 'clean' }])], true).verdict, 'safe');
});

test('a list that could not answer is not "could not verify"', () => {
  // This is the case that matters for an outage: "unknown" would be a worse
  // answer than the one we have, and a third party being down must not be able
  // to take the green verdict away from a clean link.
  assert.deepEqual(leadSignals([{ source: DESTROY_CHECK_SOURCE, status: 'unavailable' }]), []);
  assert.equal(decideVerdict([], true, []).verdict, 'safe');
});

// ---------------------------------------------------------------------------
// The Destroy check
// ---------------------------------------------------------------------------

const jsonResponse = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(headers),
    json: async () => body,
    text: async () => JSON.stringify(body),
  }) as unknown as Response;

test('only the hostname is sent, and only when it is a name worth asking about', () => {
  assert.equal(destroyCheckHost('https://Evil.Example/login?token=secret#x'), 'evil.example');
  assert.equal(destroyCheckHost('evil.example.'), 'evil.example');
  assert.equal(destroyCheckHost('1.2.3.4'), null);
  assert.equal(destroyCheckHost('localhost'), null);
  assert.equal(destroyCheckHost('not a host'), null);
});

test('a primary listing is a lead, a cleared name is clean', () => {
  assert.equal(readDestroyCheck({ threat: true, lists: { primary: true } }).status, 'listed');
  assert.equal(readDestroyCheck({ threat: false, whitelisted: true }).status, 'clean');
  assert.equal(readDestroyCheck({ threat: false }).status, 'clean');
  // Community lists aggregate other people's feeds and are not ours to use.
  assert.equal(readDestroyCheck({ threat: true, lists: { community: true } }).status, 'clean');
  assert.equal(readDestroyCheck('nonsense').status, 'unavailable');
});

test('a 429 does not fail a scan, and stops the next request', async () => {
  let calls = 0;
  const check = createDestroyLeadCheck({
    fetchImpl: (async () => {
      calls += 1;
      return jsonResponse({ error: 'rate_limited' }, 429, { 'retry-after': '5' });
    }) as unknown as typeof fetch,
  });

  const first = await check.check('listed.example');
  assert.equal(first.status, 'unavailable');
  // The guard is now in the future, so a second scan sends nothing at all.
  const second = await check.check('another.example');
  assert.equal(second.status, 'unavailable');
  assert.equal(calls, 1, 'a 429 must not be followed by another request');

  // And the scan is unaffected: no signal, no failure, same verdict.
  const leads = [first, second].map((lead) => ({ source: DESTROY_CHECK_SOURCE, status: lead.status }));
  assert.deepEqual(leadSignals(leads), []);
  assert.equal(decideVerdict([], true, []).verdict, 'safe');
});

test('a 429 waits what the header asks, not a fixed guess', async () => {
  const check = createDestroyLeadCheck({
    now: () => 1_000_000,
    fetchImpl: (async () => jsonResponse({}, 429, { 'retry-after': '7' })) as unknown as typeof fetch,
  });
  await check.check('listed.example');
  assert.equal(check.blockedUntil(), 1_000_000 + 7000);
});

test('a listed answer is a lead and is cached, so one scan costs one request', async () => {
  let calls = 0;
  const check = createDestroyLeadCheck({
    fetchImpl: (async () => {
      calls += 1;
      return jsonResponse({ threat: true, severity: 'critical', risk_score: 100, lists: { primary: true } });
    }) as unknown as typeof fetch,
  });
  const first = await check.check('bad.example');
  const second = await check.check('bad.example');
  assert.equal(first.status, 'listed');
  assert.equal(second.status, 'listed');
  assert.equal(calls, 1);
});

test('a request that throws is unavailable, not a verdict', async () => {
  const check = createDestroyLeadCheck({
    fetchImpl: (async () => {
      throw new Error('network down');
    }) as unknown as typeof fetch,
  });
  assert.equal((await check.check('quiet.example')).status, 'unavailable');
});

// ---------------------------------------------------------------------------
// The ingest transport
// ---------------------------------------------------------------------------

test('Retry-After is read as seconds or as a date, and capped', () => {
  assert.equal(retryAfterMs('5'), 5000);
  assert.equal(retryAfterMs('0'), 0);
  assert.equal(retryAfterMs(null), DEFAULT_RETRY_AFTER_MS);
  assert.equal(retryAfterMs('soon'), DEFAULT_RETRY_AFTER_MS);
  assert.equal(retryAfterMs('99999'), MAX_RETRY_AFTER_MS);
  const at = Date.parse('2026-12-23T18:00:10Z');
  assert.equal(retryAfterMs('Wed, 23 Dec 2026 18:00:10 GMT', at - 4000), 4000);
});

test('the validators from the last pull are the headers of the next one', () => {
  assert.deepEqual(conditionalHeaders({ etag: 'W/"abc"', last_modified: 'Wed, 23 Dec 2026 11:22:13 GMT' }), {
    'If-None-Match': 'W/"abc"',
    'If-Modified-Since': 'Wed, 23 Dec 2026 11:22:13 GMT',
  });
  assert.deepEqual(conditionalHeaders(null), {});
  assert.deepEqual(conditionalHeaders({ etag: '  ' }), {});
});

test('a 304 means the list did not change, and nothing is re-read', async () => {
  let sent: Record<string, string> = {};
  const result = await fetchFeedSource({
    source: { name: 'destroylist', url: 'https://api.destroy.tools/v1/feed/primary_active.txt', kind: 'domains' },
    state: { etag: 'W/"6b2baee5-e8826"' },
    fetchImpl: (async (_url: string, init: any) => {
      sent = init.headers;
      return { ok: false, status: 304, headers: new Headers({}) } as unknown as Response;
    }) as unknown as typeof fetch,
  });
  assert.equal(result.outcome, 'not-modified');
  assert.equal(sent['If-None-Match'], 'W/"6b2baee5-e8826"');
});

test('a 429 is waited out once and then used', async () => {
  const waits: number[] = [];
  let attempt = 0;
  const result = await fetchFeedSource({
    source: { name: 'tweetfeed_domains', url: 'https://api.tweetfeed.live/v1/blocklist/domains.txt', kind: 'domains' },
    now: () => 0,
    sleep: async (ms) => {
      waits.push(ms);
    },
    fetchImpl: (async () => {
      attempt += 1;
      if (attempt === 1) return { ok: false, status: 429, headers: new Headers({ 'retry-after': '2' }) } as unknown as Response;
      return {
        ok: true,
        status: 200,
        headers: new Headers({ etag: '"5c75b96736cd4fbd"' }),
        text: async () => 'bad.example\n',
      } as unknown as Response;
    }) as unknown as typeof fetch,
  });
  assert.equal(result.outcome, 'fetched');
  assert.deepEqual(waits, [2000]);
  assert.equal(result.etag, '"5c75b96736cd4fbd"');
});

test('a feed that keeps refusing is rate-limited, not broken', async () => {
  const result = await fetchFeedSource({
    source: { name: 'tweetfeed_domains', url: 'https://api.tweetfeed.live/v1/blocklist/domains.txt', kind: 'domains' },
    now: () => 0,
    sleep: async () => {},
    fetchImpl: (async () => ({ ok: false, status: 429, headers: new Headers({ 'retry-after': '1' }) }) as unknown as Response) as unknown as typeof fetch,
  });
  assert.equal(result.outcome, 'rate-limited');
  assert.match(String(result.error), /rate limited/);
});

test('the two urls we must never ingest are refused in code', () => {
  // TweetFeed's /v1/ioc carries abuse.ch data, which is not CC0.
  assert.match(String(refusedFeedUrl('https://api.tweetfeed.live/v1/ioc?value=x')), /abuse\.ch/);
  // Destroy's community lists aggregate third-party feeds.
  assert.match(String(refusedFeedUrl('https://api.destroy.tools/v1/feed/community_active.txt')), /community/);
  // The lists we do read are not refused.
  assert.equal(refusedFeedUrl('https://api.destroy.tools/v1/feed/primary_active.txt'), null);
  assert.equal(refusedFeedUrl('https://api.tweetfeed.live/v1/blocklist/domains.txt'), null);
  assert.equal(refusedFeedUrl('https://raw.githubusercontent.com/Spam404/lists/master/main-blacklist.txt'), null);
});

test('a TweetFeed blocklist body is read by the existing domain and url parsers', () => {
  // The real file opens with five comment lines, then one entry per line.
  const domains = `# TweetFeed blocklist - plain domain list (Pi-hole compatible)
# Window: 30 days
# Entries: 2728
# Updated: 2026-12-23T18:15:22Z
# Regenerated every 15 min - poll at most every 15 min
03zoom.us
05teste.im
`;
  assert.deepEqual(
    parseFeed('domains', domains).map((entry) => entry.entry),
    ['03zoom.us', '05teste.im'],
  );

  const urls = `# TweetFeed blocklist - full URL list (proxy / IDS / enrichment)
# Window: 30 days
http://03zoom.us
http://05teste.im
`;
  assert.deepEqual(
    parseFeed('urls', urls).map((entry) => entry.entry),
    ['http://03zoom.us', 'http://05teste.im'],
  );
});

test('a complete pull may prune, a truncated one may not', () => {
  assert.equal(shouldPrune(0, 100), false, 'nothing stored yet: nothing to prune');
  assert.equal(shouldPrune(1000, 1000), true);
  assert.equal(shouldPrune(1000, 400), false, 'a body less than half the table is a bad download');
  assert.equal(shouldPrune(1000, 0), false);
});

// ---------------------------------------------------------------------------
// The pull, against a fake database
// ---------------------------------------------------------------------------

function fakeSupabase(entryCount = 0) {
  const runs: any[] = [];
  const updates: any[] = [];
  const alerts: any[] = [];
  const rpcCalls: { fn: string; args: any }[] = [];
  const client = {
    from(table: string) {
      if (table === 'threat_feed_runs') {
        return {
          insert: (row: any) => {
            const id = runs.length + 1;
            runs.push({ id, ...row });
            return { select: () => ({ single: async () => ({ data: { id }, error: null }) }) };
          },
          update: (patch: any) => ({
            eq: async () => {
              updates.push({ table, patch });
              return { error: null };
            },
          }),
        };
      }
      if (table === 'threat_sources') {
        return {
          update: (patch: any) => ({
            eq: async () => {
              updates.push({ table, patch });
              return { error: null };
            },
          }),
        };
      }
      if (table === 'feed_alerts') {
        return { insert: async (row: any) => (alerts.push(row), { error: null }) };
      }
      if (table === 'threat_entries') {
        return { select: () => ({ eq: async () => ({ count: entryCount, error: null }) }) };
      }
      throw new Error(`unexpected table ${table}`);
    },
    rpc: async (fn: string, args: any) => {
      rpcCalls.push({ fn, args });
      if (fn === 'ingest_threat_entries') return { data: args.p_entries.length, error: null };
      if (fn === 'prune_threat_entries') return { data: 0, error: null };
      return { data: null, error: { message: 'unknown function' } };
    },
  };
  return { client, runs, updates, alerts, rpcCalls };
}

test('a 304 records a successful run and writes no entries', async () => {
  const db = fakeSupabase(1000);
  const result = await pullThreatSource({
    supabase: db.client as any,
    source: {
      name: 'destroylist',
      url: 'https://api.destroy.tools/v1/feed/primary_active.txt',
      kind: 'domains',
      etag: 'W/"old"',
    },
    fetchImpl: (async () => ({ ok: false, status: 304, headers: new Headers({}) }) as unknown as Response) as unknown as typeof fetch,
  });
  assert.equal(result.ok, true);
  assert.equal(result.notModified, true);
  // The freshness check reads this row: a 304 that did not say ok would make
  // the whole table stale and every scan answer "could not verify".
  const run = db.updates.find((entry) => entry.table === 'threat_feed_runs' && entry.patch.ok === true);
  assert.ok(run, 'no successful run recorded');
  assert.equal(db.rpcCalls.length, 0, 'a 304 must not write entries');
});

test('a full pull writes its entries and keeps the validators for next time', async () => {
  const db = fakeSupabase(10);
  const result = await pullThreatSource({
    supabase: db.client as any,
    source: { name: 'tweetfeed_domains', url: 'https://api.tweetfeed.live/v1/blocklist/domains.txt', kind: 'domains' },
    fetchImpl: (async () => ({
      ok: true,
      status: 200,
      headers: new Headers({ etag: '"abc"', 'last-modified': 'Wed, 23 Dec 2026 18:15:22 GMT' }),
      text: async () => '# header\nbad.example\nworse.example\n',
    }) as unknown as Response) as unknown as typeof fetch,
  });
  assert.equal(result.ok, true);
  assert.equal(result.written, 2);
  const ingest = db.rpcCalls.find((call) => call.fn === 'ingest_threat_entries');
  assert.ok(ingest, 'nothing was written');
  assert.deepEqual(ingest!.args.p_entries.map((entry: any) => entry.entry), ['bad.example', 'worse.example']);
  const validator = db.updates.find((entry) => entry.table === 'threat_sources');
  assert.equal(validator?.patch.etag, '"abc"');
  assert.equal(validator?.patch.last_modified, 'Wed, 23 Dec 2026 18:15:22 GMT');
  // Ten rows stored, two returned: less than half, so nothing is pruned. A
  // truncated download must not be able to empty a working list.
  assert.equal(db.rpcCalls.some((call) => call.fn === 'prune_threat_entries'), false);
});

test('a refused feed is a failed run with an alert, not a quiet zero', async () => {
  const db = fakeSupabase();
  const result = await pullThreatSource({
    supabase: db.client as any,
    source: { name: 'tweetfeed_ioc', url: 'https://api.tweetfeed.live/v1/ioc?value=x', kind: 'urls' },
    fetchImpl: (async () => {
      throw new Error('this url must never be fetched');
    }) as unknown as typeof fetch,
  });
  assert.equal(result.ok, false);
  assert.match(String(result.error), /abuse\.ch/);
  assert.equal(db.alerts.length, 1);
});

// ---------------------------------------------------------------------------
// A feed that has just been added is not a feed that has stopped reporting
// ---------------------------------------------------------------------------

test('a newly added source gets the freshness window to have its first turn', () => {
  const now = Date.parse('2026-12-23T18:00:00Z');
  const fresh = new Date(now - 60 * 60 * 1000).toISOString();
  const old = new Date(now - 40 * 60 * 60 * 1000).toISOString();
  // No run yet, added an hour ago: the nightly cron has not had its turn, so
  // the table is not stale and scans keep their verdicts.
  assert.deepEqual(staleSources(['tweetfeed_domains'], {}, now, { tweetfeed_domains: fresh }), []);
  // No run and added two days ago: it has had its turns and missed them.
  assert.deepEqual(staleSources(['tweetfeed_domains'], {}, now, { tweetfeed_domains: old }), ['tweetfeed_domains']);
  // A successful run still wins over the creation time.
  assert.deepEqual(
    staleSources(['tweetfeed_domains'], { tweetfeed_domains: fresh }, now, { tweetfeed_domains: old }),
    [],
  );
});
