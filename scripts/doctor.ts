// The system doctor, from the command line.
//
//   npm run doctor                 the report, in words
//   npm run doctor -- --json       the same report, as JSON
//   npm run doctor -- --days 30    a wider window
//   npm run doctor -- --no-live    skip the live probes (registry, replay, sample)
//
// It reads the same two variables the server reads (SUPABASE_URL and
// SUPABASE_SERVICE_ROLE_KEY) and nothing else. It writes nothing: every call it
// makes is a read.

import { createClient } from '@supabase/supabase-js';
import { connect } from 'node:tls';
import { lookup } from 'node:dns/promises';

import { analyzeUrlSignals } from '../signals.js';
import {
  collectDoctorSnapshot,
  diagnose,
  type DoctorReport,
  type DoctorSnapshot,
  type RegistryProbeRow,
  type SelfTestEntry,
  type SelfTestRow,
} from '../system-doctor.js';
import sample from '../tests/fixtures/doctor-sample.json' with { type: 'json' };

const RDAP_TIMEOUT_MS = 6000;
const TLS_TIMEOUT_MS = 5000;

function arg(name: string, fallback: string | null = null): string | null {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return fallback;
  const value = process.argv[index + 1];
  return value && !value.startsWith('--') ? value : 'true';
}

const asJson = process.argv.includes('--json');
const live = !process.argv.includes('--no-live');
const days = Number(arg('days', '7'));

/** The RDAP bootstrap: which registry answers for which TLD. */
async function rdapServices(): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  try {
    const response = await fetch('https://data.iana.org/rdap/dns.json', { signal: AbortSignal.timeout(8000) });
    const payload = (await response.json()) as { services?: Array<[string[], string[]]> };
    for (const [tlds, urls] of payload.services ?? []) {
      for (const tld of tlds) map.set(String(tld).toLowerCase(), String(urls[0]));
    }
  } catch {
    // An empty map means every TLD reads as "no service", which the diagnosis
    // treats as unknown rather than as a registry failure.
  }
  return map;
}

function resolves(host: string): Promise<boolean> {
  return lookup(host).then(
    () => true,
    () => false,
  );
}

function tlsProbe(host: string): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect({ host, port: 443, servername: host, timeout: TLS_TIMEOUT_MS }, () => {
      socket.destroy();
      resolve(true);
    });
    socket.on('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.on('error', () => resolve(false));
  });
}

/**
 * One domain: does the registry answer, and does the certificate path work.
 *
 * "No service for this TLD" is not a failure: .ma has no RDAP service at all,
 * and the app answers it through WHOIS. Counting it as a failure would blame
 * the registry for a TLD it never offered.
 */
async function probeRegistry(domains: string[]): Promise<RegistryProbeRow[]> {
  const services = await rdapServices();
  const rows: RegistryProbeRow[] = [];
  for (const domain of domains) {
    const tld = domain.split('.').pop() ?? '';
    const base = services.get(tld);
    let rdap: RegistryProbeRow['rdap'] = 'no-service';
    if (base) {
      try {
        const response = await fetch(`${base}domain/${encodeURIComponent(domain)}`, {
          headers: { Accept: 'application/rdap+json' },
          redirect: 'follow',
          signal: AbortSignal.timeout(RDAP_TIMEOUT_MS),
        });
        rdap = response.ok ? 'ok' : response.status === 404 ? 'not-registered' : 'failed';
      } catch {
        rdap = 'failed';
      }
    }
    // A name that does not resolve has no certificate to read. Counting that as
    // a broken certificate path would blame us for a domain that is gone.
    const tls = (await resolves(domain)) ? ((await tlsProbe(domain)) ? 'ok' : 'failed') : 'no-host';
    rows.push({ domain, rdap, tls });
  }
  return rows;
}

/** Did the host that answered "could not be verified" answer this time? */
async function replay(hosts: string[]): Promise<{ answers_now: number; still_dead: number }> {
  let answers = 0;
  let dead = 0;
  for (const host of hosts) {
    try {
      const response = await fetch(`https://${host}/`, {
        method: 'HEAD',
        redirect: 'follow',
        signal: AbortSignal.timeout(4000),
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; sussbury-doctor/1.0; +https://sussbury.vercel.app)' },
      });
      if (response.status < 500) answers += 1;
      else dead += 1;
    } catch {
      dead += 1;
    }
  }
  return { answers_now: answers, still_dead: dead };
}

/** The frozen sample, replayed through the engine as it stands now. */
async function runSelfTest(store: { from: (table: string) => any }): Promise<SelfTestRow[]> {
  // Ownership from the registry, the same source the server reads.
  try {
    const { data } = await store.from('brand_registry').select('brand_id, official_domains').eq('confidence', 'own-page');
    const rows: Array<{ brand: string; domain: string }> = [];
    for (const row of (data ?? []) as Array<{ brand_id?: unknown; official_domains?: unknown }>) {
      for (const domain of Array.isArray(row.official_domains) ? row.official_domains : []) {
        rows.push({ brand: String(row.brand_id ?? ''), domain: String(domain) });
      }
    }
    // `setRegistryOwnedDomains` arrives with the brand-ownership fix. Until that
    // branch is merged the engine decides ownership from its static list, so the
    // sample's ownership entries are judged on what main can do today, and the
    // doctor reports the difference instead of hiding it.
    const engine = (await import('../signals.js')) as unknown as {
      setRegistryOwnedDomains?: (rows: Array<{ brand: string; domain: string }>) => void;
    };
    if (rows.length > 0) engine.setRegistryOwnedDomains?.(rows);
  } catch {
    // Without the registry the sample still runs, on the static list.
  }

  const rows: SelfTestRow[] = [];
  for (const entry of sample as SelfTestEntry[]) {
    const threatTable = String((entry as { threat_table?: string }).threat_table ?? 'clean');
    const hit = threatTable.startsWith('hit:');
    try {
      const report = await analyzeUrlSignals(entry.input, {
        domainAgeDays: null,
        threatTable: hit
          ? { status: 'hit', source: threatTable.slice(4), evidence: 'confirmed' }
          : { status: 'clean' },
        dns: 'resolves',
      });
      rows.push({ input: entry.input, expected: entry.expected, actual: report.verdict });
    } catch (error: any) {
      rows.push({ input: entry.input, expected: entry.expected, actual: null, error: error?.message || 'error' });
    }
  }
  return rows;
}

function print(report: DoctorReport, snapshot: DoctorSnapshot): void {
  const familyNames: Record<string, string> = {
    feeds: 'اللوائح',
    unverified: 'تعذّر التحقق',
    self_test: 'الاختبار الذاتي',
    registry: 'السجل والشهادة',
    infrastructure: 'البنية',
  };
  const stateNames: Record<string, string> = {
    ok: 'سليم',
    warn: 'مشكلة',
    fail: 'خطيرة',
    unmeasured: 'لم يُقس',
    healthy: 'سليمة',
    degraded: 'فيها مشكلة',
    critical: 'فيها مشكلة خطيرة',
  };

  console.log('');
  console.log(`  ${report.headline_ar}`);
  console.log('');
  console.log(`  الحالة: ${stateNames[report.state] ?? report.state}`);
  for (const [family, status] of Object.entries(report.families)) {
    console.log(`    ${familyNames[family] ?? family}: ${stateNames[status]}`);
  }
  console.log('');
  if (report.reasons.length === 0) {
    console.log('  لا سبب للقلق: العائلات الخمس قِيست ونجحت.');
  } else {
    for (const reason of report.reasons) {
      const label = stateNames[reason.status];
      console.log(`  [${label}] ${reason.detail_ar}`);
      console.log(`      القاعدة: ${reason.rule}`);
      console.log(`      ما ينبغي عمله: ${reason.action_ar}`);
      console.log('');
    }
  }
  console.log(`  القياس: ${snapshot.generated_at.slice(0, 19)} UTC · نافذة ${snapshot.days} أيام · ${snapshot.feeds.length} لائحة · ${snapshot.tables.length} جدول`);
}

async function main(): Promise<void> {
  const url = String(process.env.SUPABASE_URL ?? '').trim();
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim();
  if (!url || !key) {
    console.error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set. The doctor reads and writes nothing else.');
    process.exit(2);
  }

  const store = createClient(url, key, { auth: { persistSession: false } });
  const snapshot = await collectDoctorSnapshot(store as never, {
    days: Number.isFinite(days) ? days : 7,
    ...(live
      ? {
          probeRegistry,
          replay,
          runSelfTest: () => runSelfTest(store as never),
        }
      : {}),
  });

  const report = diagnose(snapshot);
  if (asJson) {
    console.log(JSON.stringify({ report, snapshot }, null, 2));
  } else {
    print(report, snapshot);
  }

  // The exit code is the state, so a cron or a CI step can act on it:
  // 0 healthy, 1 degraded, 2 critical, 3 could not measure.
  process.exit(report.state === 'healthy' ? 0 : report.state === 'degraded' ? 1 : report.state === 'critical' ? 2 : 3);
}

main().catch((error) => {
  console.error(`لم نستطع القياس: ${error?.message || error}`);
  process.exit(3);
});
