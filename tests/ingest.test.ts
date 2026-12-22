import test from 'node:test';
import assert from 'node:assert/strict';

import {
  chooseThreatHit,
  isSharedPlatformHost,
  SHARED_PLATFORM_HOSTS,
  isCommerciallyUsable,
  isThreatTableStale,
  LICENSED_COMMERCIAL_USE,
  MAX_ENTRY_LENGTH,
  parseCsvRow,
  parseDohAnswer,
  parseFeed,
  sourcesWithFeeds,
  staleSources,
  THREAT_TABLE_MAX_AGE_HOURS,
} from '../ingest.ts';

test('domain feeds drop comments, blanks and junk', () => {
  const body = `# comment
// another comment

bad-domain.example
*.wildcard.example
.bare.example
not a domain line
bad-domain.example
`;
  const entries = parseFeed('domains', body);
  assert.deepEqual(
    entries.map((e) => e.entry),
    ['bad-domain.example', 'wildcard.example', 'bare.example'],
  );
});

test('url feeds keep the host and normalise the url', () => {
  const body = `https://Evil.Example/login?x=1
http://evil.example/phish/
not a url
ftp://evil.example/file
`;
  const entries = parseFeed('urls', body);
  assert.equal(entries.length, 2);
  assert.deepEqual(entries[0], { entry: 'https://evil.example/login?x=1', host: 'evil.example' });
  assert.deepEqual(entries[1], { entry: 'http://evil.example/phish', host: 'evil.example' });
});

test('hosts feeds read the hostname and skip the machine entries', () => {
  const body = `# hosts file
127.0.0.1 localhost
127.0.0.1 localhost.localdomain
255.255.255.255 broadcasthost
0.0.0.0 ads.example.com  # tracker
0.0.0.0 malware.example
::1 ip6-localhost
`;
  const entries = parseFeed('hosts', body);
  assert.deepEqual(
    entries.map((e) => e.entry),
    ['ads.example.com', 'malware.example'],
  );
});

test('a table with no successful pull is stale', () => {
  assert.equal(isThreatTableStale(null), true);
  assert.equal(isThreatTableStale(undefined), true);
  assert.equal(isThreatTableStale('not-a-date'), true);
});

test('the table goes stale after the documented window, not before', () => {
  const now = Date.parse('2026-12-17T12:00:00Z');
  const fresh = new Date(now - 2 * 3600 * 1000).toISOString();
  const old = new Date(now - (THREAT_TABLE_MAX_AGE_HOURS + 1) * 3600 * 1000).toISOString();
  assert.equal(isThreatTableStale(fresh, now), false);
  assert.equal(isThreatTableStale(old, now), true);
});

test('DNS answers are read as resolves, no record, or unknown', () => {
  assert.equal(parseDohAnswer({ Status: 0, Answer: [{ data: '1.2.3.4' }] }), 'resolves');
  assert.equal(parseDohAnswer({ Status: 0, Answer: [] }), 'no-record');
  assert.equal(parseDohAnswer({ Status: 3 }), 'no-record');
  assert.equal(parseDohAnswer({ Status: 2 }), 'unknown');
  assert.equal(parseDohAnswer(null), 'unknown');
  assert.equal(parseDohAnswer('nonsense'), 'unknown');
});

test('csv rows survive quoted commas and doubled quotes', () => {
  assert.deepEqual(parseCsvRow('1,"a,b","say ""hi"""'), ['1', 'a,b', 'say "hi"']);
  assert.deepEqual(parseCsvRow('plain,two'), ['plain', 'two']);
});

test('csv feeds read the url column and ignore the rest of the row', () => {
  const body = `phish_id,url,detail,submission_time
1,http://evil.example/login,http://www.phishtank.com/x,2026-12-17T20:50:50+00:00
2,"http://worse.example/a,b?q=1",http://www.phishtank.com/y,2026-12-17T20:50:51+00:00
3,http://evil.example/login,http://www.phishtank.com/z,2026-12-17T20:50:52+00:00
`;
  const entries = parseFeed('csv', body);
  assert.deepEqual(
    entries.map((e) => e.entry),
    ['http://evil.example/login', 'http://worse.example/a,b?q=1'],
  );
  assert.deepEqual(entries.map((e) => e.host), ['evil.example', 'worse.example']);
});

test('a csv feed without a url column yields nothing rather than guessing', () => {
  const body = `id,address\n1,http://evil.example/\n`;
  assert.deepEqual(parseFeed('csv', body), []);
});

test('an over-long url is dropped, not widened to its whole host', () => {
  // Keying it by host made one reported page condemn everything the host
  // serves: a phishtank entry for a google.com/amp link made google.com a
  // known-bad domain. A url feed may only report the address it reported.
  const long = `https://evil.example/${'a'.repeat(MAX_ENTRY_LENGTH + 50)}`;
  assert.equal(parseFeed('urls', long).length, 0);
  // A domain feed still keys by host, which is the whole domain by definition.
  const domain = parseFeed('domains', 'bad.example');
  assert.deepEqual(domain[0], { entry: 'bad.example', host: 'bad.example' });
});

test('a feed is readable only when its terms permit commercial use', () => {
  // enabled is a flag someone can set by accident; this is the gate that a
  // forbidden or unconfirmed feed can never pass, whatever the flag says.
  assert.deepEqual([...LICENSED_COMMERCIAL_USE], ['allowed', 'conditional']);
  assert.equal(isCommerciallyUsable('allowed'), true);
  assert.equal(isCommerciallyUsable('conditional'), true);
  assert.equal(isCommerciallyUsable(' CONDITIONAL '), true);
  assert.equal(isCommerciallyUsable('forbidden'), false);
  assert.equal(isCommerciallyUsable('unconfirmed'), false);
  // A row written before the column existed, or a query that did not select it.
  assert.equal(isCommerciallyUsable(null), false);
  assert.equal(isCommerciallyUsable(undefined), false);
  assert.equal(isCommerciallyUsable(''), false);
});

test('a parent domain only ever matches a domain-kind feed', () => {
  const exactKeys = ['https://secure.listed-domain.tk/login', 'secure.listed-domain.tk'];
  const parentKeys = ['listed-domain.tk'];

  // An exact hit always wins, even when a parent is listed too.
  assert.deepEqual(
    chooseThreatHit(
      [
        { source: 'spam404', kind: 'domains', entry: 'listed-domain.tk' },
        { source: 'phishtank', kind: 'csv', entry: 'secure.listed-domain.tk' },
      ],
      exactKeys,
      parentKeys,
    ),
    { source: 'phishtank', entry: 'secure.listed-domain.tk', evidence: 'confirmed' },
  );

  // A listed registrable domain covers the host under it.
  assert.deepEqual(
    chooseThreatHit([{ source: 'destroylist', kind: 'domains', entry: 'listed-domain.tk' }], exactKeys, parentKeys),
    { source: 'destroylist', entry: 'listed-domain.tk', evidence: 'confirmed' },
  );

  // A url feed reported one page. Its row is never used to condemn the host or
  // a parent of it, which is the mistake that once made google.com known-bad.
  assert.equal(
    chooseThreatHit([{ source: 'phishtank', kind: 'urls', entry: 'listed-domain.tk' }], exactKeys, parentKeys),
    null,
  );
  assert.equal(chooseThreatHit([], exactKeys, parentKeys), null);
});

test('a source with no feed behind it is not asked to report, so it cannot make the table stale', () => {
  // The hand-seeded bank list has url "manual://bank-sweep". The ingest job skips
  // it on purpose and records no run, so a freshness rule that includes it can
  // never be satisfied: the table stayed stale and every link answered "could
  // not verify" until this was separated.
  const rows = [
    { name: 'destroylist', url: 'https://raw.githubusercontent.com/x/domains.txt' },
    { name: 'bank_sweep', url: 'manual://bank-sweep' },
    { name: 'nothing', url: null },
  ];
  assert.deepEqual(sourcesWithFeeds(rows), ['destroylist']);
  assert.deepEqual(sourcesWithFeeds([]), []);
});

test('every source we run has to have reported, not just the newest one', () => {
  const now = Date.parse('2026-12-20T16:00:00Z');
  const fresh = new Date(now - 60 * 60 * 1000).toISOString();
  const old = new Date(now - 48 * 60 * 60 * 1000).toISOString();

  assert.deepEqual(staleSources(['a', 'b'], { a: fresh, b: fresh }, now), []);
  // One source failing every day used to be covered by another's success.
  assert.deepEqual(staleSources(['a', 'b'], { a: fresh, b: old }, now), ['b']);
  // A feed added minutes ago has no successful run yet, and that is stale.
  assert.deepEqual(staleSources(['a', 'b'], { a: fresh }, now), ['b']);
  assert.deepEqual(staleSources(['a'], {}, now), ['a']);
});


test('a domain feed cannot condemn a whole shared platform', () => {
  // Phishing.Database's active file carries both of these. A domain-kind entry
  // for sites.google.com makes every Google Sites page dangerous, and one for
  // 123formbuilder.com does the same to every form built there.
  const body = ['sites.google.com', '123formbuilder.com', 'weebly.com', 'one-scam.weebly.com', 'paypal-verify.tk'].join('\n');
  const entries = parseFeed('domains', body).map((entry) => entry.entry);
  assert.deepEqual(entries, ['one-scam.weebly.com', 'paypal-verify.tk']);
});

test('every host the engine treats as shared is dropped by the ingest', async () => {
  const { FREE_HOSTS, FORM_ENDPOINT_ALLOWLIST } = await import('../signals.ts');
  const missing = [...FREE_HOSTS, ...FORM_ENDPOINT_ALLOWLIST].filter((host) => !SHARED_PLATFORM_HOSTS.has(host));
  assert.deepEqual(missing, [], 'these shared hosts would survive ingest and condemn the platform');
  assert.equal(isSharedPlatformHost('SITES.google.com.'), true);
  assert.equal(isSharedPlatformHost('not-sites.google.com'), false);
});
