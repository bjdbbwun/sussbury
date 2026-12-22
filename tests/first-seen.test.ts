// ---------------------------------------------------------------------------
// The history signals, on the project's own scan rows and on the cases the rows
// do not contain yet.
//
// The real half is read from tests/fixtures/scan-history-2026-12-22.json: the
// 1218 URL rows in public.scan_history on 22 December 2026, aggregated per host
// - how many checks, how many different people, the first and last time we saw
// it, how many came back suspicious or dangerous. No account ids, no text.
//
// The constructed half covers what those rows cannot: not one domain in the
// sample was younger than 48 hours when we first met it, and no domain has been
// checked a hundred times. Those cases are labelled as constructed, and the test
// that walks the real rows says so out loud rather than pretending otherwise.
// ---------------------------------------------------------------------------

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  sightingSignals,
  historyDomain,
  type DomainSighting,
} from '../src/lib/first-seen.js';
import { recordDomainSighting, reporterKey } from '../src/lib/first-seen-store.js';

const FIXTURE = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'tests/fixtures/scan-history-2026-12-22.json'), 'utf8'),
) as {
  captured_at: string;
  registered_on: Record<string, string>;
  domains: Array<{
    domain: string;
    scans: number;
    reporters: number;
    firstSeenAt: string;
    lastSeenAt: string;
    flagged: number;
  }>;
};

const NOW = new Date('2026-12-22T23:00:00Z');

function sightingOf(domain: string): DomainSighting {
  const row = FIXTURE.domains.find((entry) => entry.domain === domain);
  assert.ok(row, `no captured row for ${domain}`);
  return {
    domain: row.domain,
    firstSeenAt: row.firstSeenAt,
    lastSeenAt: row.lastSeenAt,
    scanCount: row.scans,
    reporterCount: row.reporters,
    flaggedCount: row.flagged,
  };
}

/** Days between the registry date and the first time a check carried the domain. */
function ageAtFirstSighting(domain: string): number | null {
  const registered = FIXTURE.registered_on[domain];
  if (!registered) return null;
  const row = FIXTURE.domains.find((entry) => entry.domain === domain);
  if (!row) return null;
  // Postgres writes "2026-12-21 22:50:19.767367+00"; Date needs the T and +00:00.
  const first = Date.parse(row.firstSeenAt.replace(' ', 'T').replace(/\+00$/, '+00:00'));
  const born = Date.parse(`${registered}T00:00:00Z`);
  return (first - born) / 86_400_000;
}

const codes = (signals: ReturnType<typeof sightingSignals>) => signals.map((signal) => signal.code);

test('real rows: a domain we have checked 34 times says so, and says nothing more', () => {
  const signals = sightingSignals({
    sighting: sightingOf('example.com'),
    domainAgeDays: ageAtFirstSighting('example.com'),
    now: NOW,
  });
  assert.deepEqual(codes(signals), ['DOMAIN_SEEN_BEFORE']);
  assert.equal(signals[0].severity, 'info');
  assert.equal(signals[0].params?.scans, 34);
});

test('real rows: a domain seen once says nothing at all', () => {
  for (const row of FIXTURE.domains.filter((entry) => entry.scans === 1)) {
    const signals = sightingSignals({
      sighting: { ...row, firstSeenAt: row.firstSeenAt, lastSeenAt: row.lastSeenAt, scanCount: 1, reporterCount: 1, flaggedCount: row.flagged },
      domainAgeDays: ageAtFirstSighting(row.domain),
      now: NOW,
    });
    assert.deepEqual(codes(signals), [], row.domain);
  }
});

test('real rows: a domain registered in September is not young in December', () => {
  // cih-bank.com was registered on 15 September 2026 and first appeared on
  // 21 December: 97 days old, and 17 checks in two days. The young-domain
  // signal must stay quiet, and the repeat signal must speak.
  const age = ageAtFirstSighting('cih-bank.com');
  assert.ok(age !== null && age > 90, `age ${age}`);
  const signals = sightingSignals({ sighting: sightingOf('cih-bank.com'), domainAgeDays: age, now: NOW });
  assert.ok(!codes(signals).includes('DOMAIN_FIRST_SEEN_YOUNG'));
  assert.ok(codes(signals).includes('DOMAIN_SEEN_BEFORE'));
});

test('real rows: an unknown registration date is silence, not a guess', () => {
  // paypal-secure-login.verify-account.info was checked 27 times and flagged
  // every time. Its registry record did not answer, so the young-domain signal
  // cannot fire - even though it is exactly the domain the signal is for.
  const signals = sightingSignals({
    sighting: sightingOf('paypal-secure-login.verify-account.info'),
    domainAgeDays: null,
    now: NOW,
  });
  assert.ok(!codes(signals).includes('DOMAIN_FIRST_SEEN_YOUNG'));
  assert.deepEqual(codes(signals), ['DOMAIN_SEEN_BEFORE']);
});

test('real rows: two of the four signals never fire on today\'s volume, and that is the finding', () => {
  // Stated as a test so it cannot be quietly forgotten: at 1218 URL rows, 581
  // domains and 9 people, no domain is young at first sighting and none has the
  // hundred checks a clean record needs. The thresholds are not wrong; the
  // history is young. The moment the data reaches them, this test fails and the
  // thresholds get measured instead of reasoned about.
  const fired: string[] = [];
  for (const row of FIXTURE.domains) {
    const signals = sightingSignals({
      sighting: sightingOf(row.domain),
      domainAgeDays: ageAtFirstSighting(row.domain),
      now: NOW,
    });
    fired.push(...codes(signals));
  }
  assert.ok(!fired.includes('DOMAIN_FIRST_SEEN_YOUNG'));
  assert.ok(!fired.includes('DOMAIN_LONG_CLEAN_RECORD'));
  assert.ok(!fired.includes('DOMAIN_SPREADING_FAST'));
});

test('constructed: a domain registered six hours ago, met for the first time', () => {
  // Not in the real rows. The case the signal exists for.
  const signals = sightingSignals({
    sighting: {
      domain: 'brand-verify.example',
      firstSeenAt: new Date(NOW.getTime() - 60_000).toISOString(),
      lastSeenAt: new Date(NOW.getTime() - 60_000).toISOString(),
      scanCount: 1,
      reporterCount: 1,
      flaggedCount: 0,
    },
    domainAgeDays: 6 / 24,
    now: NOW,
  });
  assert.deepEqual(codes(signals), ['DOMAIN_FIRST_SEEN_YOUNG']);
  assert.equal(signals[0].severity, 'high');
  assert.equal(signals[0].params?.hours, 6);
});

test('constructed: young is not the same as new to us', () => {
  const many = sightingSignals({
    sighting: {
      domain: 'brand-verify.example',
      firstSeenAt: new Date(NOW.getTime() - 3_600_000).toISOString(),
      lastSeenAt: NOW.toISOString(),
      scanCount: 40,
      reporterCount: 3,
      flaggedCount: 1,
    },
    domainAgeDays: 1,
    now: NOW,
  });
  assert.ok(!codes(many).includes('DOMAIN_FIRST_SEEN_YOUNG'));

  // And a domain we met long ago is not fresh even if the registry says new.
  const stale = sightingSignals({
    sighting: {
      domain: 'brand-verify.example',
      firstSeenAt: new Date(NOW.getTime() - 30 * 86_400_000).toISOString(),
      lastSeenAt: NOW.toISOString(),
      scanCount: 2,
      reporterCount: 2,
      flaggedCount: 0,
    },
    domainAgeDays: 1,
    now: NOW,
  });
  assert.ok(!codes(stale).includes('DOMAIN_FIRST_SEEN_YOUNG'));
});

test('constructed: spread counts people, not checks', () => {
  const spread = sightingSignals({
    sighting: {
      domain: 'spread.example',
      firstSeenAt: new Date(NOW.getTime() - 6 * 3_600_000).toISOString(),
      lastSeenAt: NOW.toISOString(),
      scanCount: 9,
      reporterCount: 6,
      flaggedCount: 0,
    },
    domainAgeDays: 200,
    now: NOW,
  });
  assert.ok(codes(spread).includes('DOMAIN_SPREADING_FAST'));
  assert.ok(codes(spread).includes('DOMAIN_SEEN_BEFORE'));
  assert.equal(spread[0].params?.reporters, 6);

  // One person checking nine times is one reporter.
  const onePerson = sightingSignals({
    sighting: {
      domain: 'spread.example',
      firstSeenAt: new Date(NOW.getTime() - 6 * 3_600_000).toISOString(),
      lastSeenAt: NOW.toISOString(),
      scanCount: 9,
      reporterCount: 1,
      flaggedCount: 0,
    },
    domainAgeDays: 200,
    now: NOW,
  });
  assert.ok(!codes(onePerson).includes('DOMAIN_SPREADING_FAST'));

  // Six people over five days is not a burst.
  const slow = sightingSignals({
    sighting: {
      domain: 'spread.example',
      firstSeenAt: new Date(NOW.getTime() - 5 * 86_400_000).toISOString(),
      lastSeenAt: NOW.toISOString(),
      scanCount: 12,
      reporterCount: 6,
      flaggedCount: 0,
    },
    domainAgeDays: 200,
    now: NOW,
  });
  assert.ok(!codes(slow).includes('DOMAIN_SPREADING_FAST'));
});

test('constructed: a long clean record is context, and it can never lower a verdict', () => {
  const clean = sightingSignals({
    sighting: {
      domain: 'quiet.example',
      firstSeenAt: new Date(NOW.getTime() - 400 * 86_400_000).toISOString(),
      lastSeenAt: NOW.toISOString(),
      scanCount: 340,
      reporterCount: 40,
      flaggedCount: 0,
    },
    domainAgeDays: 900,
    now: NOW,
  });
  assert.ok(codes(clean).includes('DOMAIN_LONG_CLEAN_RECORD'));
  const record = clean.find((signal) => signal.code === 'DOMAIN_LONG_CLEAN_RECORD');
  assert.equal(record?.severity, 'info');
  assert.equal(record?.params?.scans, 340);
  // Nothing the history returns may outrank info when the news is good.
  assert.ok(clean.every((signal) => signal.severity === 'info'));

  // One flagged check and the record is not clean.
  const notClean = sightingSignals({
    sighting: {
      domain: 'quiet.example',
      firstSeenAt: new Date(NOW.getTime() - 400 * 86_400_000).toISOString(),
      lastSeenAt: NOW.toISOString(),
      scanCount: 340,
      reporterCount: 40,
      flaggedCount: 3,
    },
    domainAgeDays: 900,
    now: NOW,
  });
  assert.ok(!codes(notClean).includes('DOMAIN_LONG_CLEAN_RECORD'));
});

test('no history signal is ever a verdict', () => {
  const cases: Array<[string, ReturnType<typeof sightingSignals>]> = [
    ['young', sightingSignals({ sighting: { domain: 'a.example', firstSeenAt: NOW.toISOString(), scanCount: 1, reporterCount: 1, flaggedCount: 0 }, domainAgeDays: 0.1, now: NOW })],
    ['clean', sightingSignals({ sighting: { domain: 'b.example', firstSeenAt: '2024-01-01T00:00:00Z', scanCount: 500, reporterCount: 50, flaggedCount: 0 }, domainAgeDays: 1200, now: NOW })],
    ['repeat', sightingSignals({ sighting: { domain: 'c.example', firstSeenAt: '2024-01-01T00:00:00Z', scanCount: 5, reporterCount: 2, flaggedCount: 1 }, domainAgeDays: 1200, now: NOW })],
  ];
  for (const [name, signals] of cases) {
    for (const signal of signals) {
      assert.ok(['high', 'medium', 'info'].includes(signal.severity), `${name}: ${signal.code} ${signal.severity}`);
      assert.ok(!signal.code.includes('SAFE'), `${name}: ${signal.code}`);
    }
  }
});

test('the reporter key names no one and joins nothing', () => {
  const pepper = 'test-pepper';
  const a = reporterKey('user-1', 'example.com', pepper);
  const b = reporterKey('user-1', 'example.org', pepper);
  const c = reporterKey('user-2', 'example.com', pepper);
  assert.match(a, /^[a-f0-9]{64}$/);
  assert.notEqual(a, b, 'one person at two domains must not be joinable');
  assert.notEqual(a, c, 'two people at one domain must differ');
  assert.equal(a, reporterKey('user-1', 'www.example.com', pepper), 'the same domain normalises to the same key');
  assert.ok(!a.includes('user-1'));
});

test('recording a sighting survives a failure and maps the row', async () => {
  const ok = await recordDomainSighting(
    {
      rpc: async () => ({
        data: [
          {
            domain: 'example.com',
            first_seen_at: '2026-07-20T09:27:41Z',
            last_seen_at: '2026-12-22T18:49:53Z',
            scan_count: 34,
            reporter_count: 6,
            flagged_count: 4,
            first_verdict: 'safe',
            last_verdict: 'safe',
            is_new: false,
          },
        ],
        error: null,
      }),
    },
    { domain: 'www.Example.com', reporterId: 'user-1', verdict: 'safe', pepper: 'p' },
  );
  assert.equal(ok?.domain, 'example.com');
  assert.equal(ok?.scanCount, 34);
  assert.equal(ok?.reporterCount, 6);

  const failed = await recordDomainSighting(
    { rpc: async () => ({ data: null, error: { message: 'nope' } }) },
    { domain: 'example.com', reporterId: 'user-1', verdict: 'safe', pepper: 'p' },
  );
  assert.equal(failed, null, 'a failure returns silence, never a throw');

  const thrown = await recordDomainSighting(
    { rpc: async () => { throw new Error('network'); } },
    { domain: 'example.com', reporterId: 'user-1', verdict: 'safe', pepper: 'p' },
  );
  assert.equal(thrown, null);

  // Without a pepper the sighting is still recorded, only the people count is lost.
  let seenKey: unknown = 'unset';
  await recordDomainSighting(
    { rpc: async (_name, params) => { seenKey = params.p_reporter_key; return { data: [], error: null }; } },
    { domain: 'example.com', reporterId: 'user-1', verdict: 'safe', pepper: '' },
  );
  assert.equal(seenKey, '');
});

test('historyDomain strips what the real rows show', () => {
  // The rows hold www.irs.gov, www.coinbase.com and www.google.com next to their
  // bare names; one domain must be one row.
  assert.equal(historyDomain('www.irs.gov'), 'irs.gov');
  assert.equal(historyDomain('https://WWW.Example.com/path?q=1'), 'example.com');
  assert.equal(historyDomain('example.com.'), 'example.com');
});

test('the migration keeps the table shut and the key expiring', () => {
  const sql = fs.readFileSync(path.join(process.cwd(), 'supabase_migration_domain_first_seen.sql'), 'utf8');
  assert.match(sql, /create table if not exists public\.domain_first_seen/);
  assert.match(sql, /enable row level security/);
  assert.match(sql, /revoke all on public\.domain_first_seen from anon, authenticated/);
  assert.match(sql, /revoke all on public\.domain_reporter_key from anon, authenticated/);
  assert.match(sql, /interval '30 days'/);
  assert.match(sql, /reporter_key ~ '\^\[a-f0-9\]\{64\}\$'/);
  assert.match(sql, /revoke all on function public\.record_domain_sighting\(text, text, text\) from public, anon, authenticated/);
  // The rule the whole table exists for: no account id anywhere in it.
  assert.ok(!/user_id/.test(sql), 'the history must not carry an account id');
});
