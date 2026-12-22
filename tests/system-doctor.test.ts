// ---------------------------------------------------------------------------
// The system doctor, tested on the snapshot it actually read.
//
// The fixture is the real output of doctor_snapshot(7) on 2026-12-22 22:45 UTC:
// eight licensed sources, thirty-seven runs, the scan window, the evidence
// titles behind every unanswered check, the stuck rows, the storage statistics
// and the ten most-called statements. Nothing in it was written by hand, which
// is the point: a doctor tested on invented numbers proves nothing about the
// system it is meant to judge.
// ---------------------------------------------------------------------------

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  diagnose,
  OUR_FAULT_RATE_FAIL,
  type DoctorSnapshot,
} from '../system-doctor.ts';
import { darijaInText } from './darija.ts';

const fixture = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'tests/fixtures/doctor-snapshot-2026-12-22.json'), 'utf8'),
) as DoctorSnapshot;

const NOW = Date.parse('2026-12-22T22:45:34Z');

/** A copy of the real snapshot, with one field changed by the test. */
function snapshot(mutate: (copy: DoctorSnapshot) => void): DoctorSnapshot {
  const copy = JSON.parse(JSON.stringify(fixture)) as DoctorSnapshot;
  mutate(copy);
  return copy;
}

function ids(report: ReturnType<typeof diagnose>): string[] {
  return report.findings.map((finding) => finding.id);
}

test('the real snapshot is read, and its state is the one the data supports', () => {
  const report = diagnose(fixture, NOW);
  // A licensed source that is enabled and empty, a feed alert nobody read, 17
  // unanswered checks that were ours to answer, a statement averaging 2.7s on
  // 158 calls, and two rows stuck since July.
  assert.equal(report.state, 'critical');
  assert.equal(report.families.feeds, 'fail');
  assert.equal(report.families.infrastructure, 'warn');
  assert.ok(ids(report).includes('feeds.ct_brand.empty'));
  assert.ok(ids(report).includes('feeds.alert.destroylist'));
  assert.ok(ids(report).includes('unverified.ours'));
  assert.ok(ids(report).includes('infrastructure.statement.158'));
});

test('the five licensed feeds that do run are not accused', () => {
  const report = diagnose(fixture, NOW);
  for (const name of ['cert_polska', 'destroylist', 'destroylist_verified', 'phishtank', 'spam404']) {
    assert.equal(ids(report).some((id) => id === `feeds.${name}.stale`), false, `${name} called stale`);
    assert.equal(ids(report).some((id) => id === `feeds.${name}.empty`), false, `${name} called empty`);
  }
});

test('a first-party list is judged by its entries, not by runs it never had', () => {
  // bank_sweep_2026-12-19 and ma_brand_sweep carry manual:// urls: nothing
  // fetches them on a schedule, so "no run recorded" says nothing about them.
  const report = diagnose(fixture, NOW);
  assert.equal(ids(report).some((id) => id.startsWith('feeds.bank_sweep_2026-12-19')), false);
  assert.equal(ids(report).some((id) => id.startsWith('feeds.ma_brand_sweep')), false);
});

test('a feed past the engine own freshness rule fails', () => {
  const stale = snapshot((copy) => {
    for (const run of copy.runs) {
      if (run.source === 'cert_polska') run.finished_at = '2026-12-20T04:36:26Z';
    }
  });
  const report = diagnose(stale, NOW);
  const finding = report.findings.find((row) => row.id === 'feeds.cert_polska.stale');
  assert.ok(finding, 'no stale finding');
  assert.equal(finding.status, 'fail');
  // 36 hours is the engine's own rule, and the report says so.
  assert.match(finding.rule, /36/);
});

test('a feed whose entry count halves is a broken parser, not a smaller list', () => {
  const collapsed = snapshot((copy) => {
    const runs = copy.runs.filter((run) => run.source === 'spam404').sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at));
    // The fixture holds three runs for this source: the newest drops to 900,
    // the two before it stay at 8140.
    runs[0].fetched = 900;
    runs[1].fetched = 8140;
    runs[2].fetched = 8140;
  });
  const report = diagnose(collapsed, NOW);
  const finding = report.findings.find((row) => row.id === 'feeds.spam404.collapse');
  assert.ok(finding, 'no collapse finding');
  assert.equal(finding.status, 'fail');
});

test('a check that could not be answered for our reason is counted, a dead domain is not', () => {
  const report = diagnose(fixture, NOW);
  const ours = report.findings.find((row) => row.id === 'unverified.ours');
  assert.ok(ours);
  assert.equal(ours.status, 'warn');
  assert.equal(ours.measured, 17);
  // 17 of 1371 is 1.2%, under the fail line, and the rule says so.
  assert.match(ours.rule, /5%/);
  assert.ok(17 / 1371 < OUR_FAULT_RATE_FAIL);
  // The content's own share is reported and not judged.
  const content = report.findings.find((row) => row.id === 'unverified.content');
  assert.equal(content?.status, 'ok');
});

test('wallet checks are not counted against the engine', () => {
  // A wallet address has no page to read: "could not verify" is the answer, not
  // a failure. The real snapshot holds 25 of them and none reaches the rate.
  const withWallets = snapshot((copy) => {
    copy.scans.push({ content_type: 'crypto_wallet', verdict: 'unknown', processing_status: 'completed', n: 500 });
  });
  const report = diagnose(withWallets, NOW);
  const ours = report.findings.find((row) => row.id === 'unverified.ours');
  assert.equal(ours?.measured, 17);
});

test('our-fault checks over the line make it critical', () => {
  const heavy = snapshot((copy) => {
    copy.scans = [{ content_type: 'url', verdict: 'unknown', processing_status: 'completed', n: 200 }];
    copy.causes = [{ title: 'FEED_HIT_NOT_CHECKED', content_type: 'url', n: 200 }];
    copy.unanswered = [];
  });
  const report = diagnose(heavy, NOW);
  const ours = report.findings.find((row) => row.id === 'unverified.ours');
  assert.equal(ours?.status, 'fail');
});

test('an unrun self test is not a passed one', () => {
  const report = diagnose(fixture, NOW);
  assert.equal(report.families.self_test, 'unmeasured');
  assert.ok(ids(report).includes('self_test.not_run'));
  // And the whole report does not claim health while a family is unmeasured.
  assert.notEqual(report.state, 'healthy');
});

test('a verdict that moved on a known input is the alarm', () => {
  const drifted = snapshot((copy) => {
    copy.self_test = {
      ran: true,
      at: '2026-12-22T22:40:00Z',
      rows: [
        { input: 'https://example.com', expected: 'safe', actual: 'safe' },
        { input: 'https://www.attijariwafabank.com', expected: 'safe', actual: 'unknown' },
      ],
    };
  });
  const report = diagnose(drifted, NOW);
  assert.equal(report.families.self_test, 'fail');
  const changed = report.findings.filter((row) => row.id.startsWith('self_test.changed.'));
  assert.equal(changed.length, 1);
  assert.match(changed[0].detail_ar, /unknown/);
});

test('a stable self test passes, and says how many inputs it replayed', () => {
  const stable = snapshot((copy) => {
    copy.self_test = {
      ran: true,
      at: '2026-12-22T22:40:00Z',
      rows: [
        { input: 'https://example.com', expected: 'safe', actual: 'safe' },
        { input: 'https://paypal-verification.com', expected: 'dangerous', actual: 'dangerous' },
      ],
    };
  });
  const report = diagnose(stable, NOW);
  assert.equal(report.families.self_test, 'ok');
});

test('no RDAP service for a TLD is not a registry failure', () => {
  const probed = snapshot((copy) => {
    copy.registry = [
      { domain: 'example.com', rdap: 'ok', tls: 'ok' },
      { domain: 'inwi.ma', rdap: 'no-service', tls: 'ok' },
      { domain: 'avito.ma', rdap: 'no-service', tls: 'ok' },
      { domain: 'attijariwafabank.com', rdap: 'ok', tls: 'ok' },
    ];
  });
  const report = diagnose(probed, NOW);
  const rdap = report.findings.find((row) => row.id === 'registry.rdap');
  assert.equal(rdap?.status, 'ok');
  assert.equal(rdap?.measured, 0);
});

test('a registry that fails on a quarter of the sample is an outage', () => {
  const failing = snapshot((copy) => {
    copy.registry = [
      { domain: 'a.com', rdap: 'failed', tls: 'ok' },
      { domain: 'b.com', rdap: 'failed', tls: 'ok' },
      { domain: 'c.com', rdap: 'ok', tls: 'ok' },
      { domain: 'd.com', rdap: 'ok', tls: 'ok' },
    ];
  });
  const report = diagnose(failing, NOW);
  assert.equal(report.findings.find((row) => row.id === 'registry.rdap')?.status, 'fail');
});

test('the registry answering while production says unknown blames our path', () => {
  // The live sample answered; the scans still recorded an unknown age. The
  // registry is innocent, and the report says where the fault is.
  const probed = snapshot((copy) => {
    copy.registry = [
      { domain: 'example.com', rdap: 'ok', tls: 'ok' },
      { domain: 'attijariwafabank.com', rdap: 'ok', tls: 'ok' },
    ];
    copy.causes = [{ title: 'DOMAIN_AGE_UNKNOWN', content_type: 'url', n: 400 }];
  });
  const report = diagnose(probed, NOW);
  assert.ok(ids(report).includes('registry.our_path'));
});

test('a recent scan that never finished is a failure, an old leftover is not', () => {
  const active = snapshot((copy) => {
    copy.stuck = [
      { id: 'aaaaaaaa-1111', content_type: 'url', processing_status: 'processing', created_at: '2026-12-22T22:30:00Z' },
    ];
  });
  assert.equal(diagnose(active, NOW).findings.find((row) => row.id.startsWith('infrastructure.stuck.'))?.status, 'fail');

  const leftover = snapshot((copy) => {
    copy.stuck = [
      { id: 'bbbbbbbb-2222', content_type: 'url', processing_status: 'queued', created_at: '2026-07-22T11:42:55Z' },
    ];
  });
  assert.equal(diagnose(leftover, NOW).findings.find((row) => row.id.startsWith('infrastructure.stuck.'))?.status, 'warn');
});

test('a table nothing ever deletes from is flagged, a table that prunes is not', () => {
  const report = diagnose(fixture, NOW);
  assert.ok(ids(report).includes('infrastructure.growth.audit_logs'));
  assert.ok(ids(report).includes('infrastructure.growth.research_observations'));
  assert.equal(ids(report).includes('infrastructure.growth.threat_entries'), false);
});

test('every family measured and healthy is the only way to say healthy', () => {
  const clean: DoctorSnapshot = {
    generated_at: '2026-12-22T22:45:34Z',
    days: 7,
    feeds: [{ name: 'feed', url: 'https://example.com/list.txt', kind: 'domains', licence: 'MIT', commercial_use: 'allowed', enabled: true }],
    runs: [
      { source: 'feed', started_at: '2026-12-22T05:00:00Z', finished_at: '2026-12-22T05:01:00Z', ok: true, fetched: 1000, written: 1000, error: null, served_from: null },
      { source: 'feed', started_at: '2026-12-21T05:00:00Z', finished_at: '2026-12-21T05:01:00Z', ok: true, fetched: 1000, written: 1000, error: null, served_from: null },
      { source: 'feed', started_at: '2026-12-20T05:00:00Z', finished_at: '2026-12-20T05:01:00Z', ok: true, fetched: 1010, written: 1010, error: null, served_from: null },
      { source: 'feed', started_at: '2026-12-19T05:00:00Z', finished_at: '2026-12-19T05:01:00Z', ok: true, fetched: 990, written: 990, error: null, served_from: null },
    ],
    entry_counts: [{ source: 'feed', entries: 1000, last_seen: '2026-12-22T05:01:00Z' }],
    alerts: [],
    scans: [{ content_type: 'url', verdict: 'safe', processing_status: 'completed', n: 50 }],
    causes: [],
    unanswered: [],
    stuck: [],
    tables: [{ name: 'scan_history', live_rows: 500, inserts: 500, deletes: 3, bytes: 1000 }],
    statements: [{ query: 'select 1', calls: 10, mean_ms: 1, max_ms: 2 }],
    database: { bytes: 1000000, version: '15', now: '2026-12-22T22:45:34Z' },
    db_latency_ms: 40,
    registry: [{ domain: 'example.com', rdap: 'ok', tls: 'ok' }],
    self_test: { ran: true, at: '2026-12-22T22:40:00Z', rows: [{ input: 'https://example.com', expected: 'safe', actual: 'safe' }] },
    replay: null,
  };
  const report = diagnose(clean, NOW);
  assert.equal(report.state, 'healthy');
  assert.equal(report.reasons.length, 0);
});

test('one unmeasured family keeps the whole report from claiming health', () => {
  const noProbe = snapshot((copy) => {
    copy.registry = null;
    copy.self_test = { ran: true, at: '2026-12-22T22:40:00Z', rows: [] };
    copy.feeds = [];
    copy.runs = [];
    copy.entry_counts = [];
    copy.alerts = [];
    copy.scans = [{ content_type: 'url', verdict: 'safe', processing_status: 'completed', n: 10 }];
    copy.causes = [];
    copy.stuck = [];
    copy.tables = [];
    copy.statements = [];
    copy.database = null;
    copy.db_latency_ms = null;
  });
  const report = diagnose(noProbe, NOW);
  assert.equal(report.families.registry, 'unmeasured');
  assert.notEqual(report.state, 'healthy');
});

test('no Arabic in the report is Darija', () => {
  // The report speaks to the person who runs the system, and the project's
  // Arabic is Modern Standard. This reads every string the report produces.
  const report = diagnose(fixture, NOW);
  const strings = [
    report.headline_ar,
    ...report.findings.flatMap((row) => [row.detail_ar, row.action_ar, row.rule]),
  ];
  for (const value of strings) {
    const found = darijaInText(value);
    assert.equal(found.length, 0, `Darija in: ${value} (${found.join(', ')})`);
  }
});
