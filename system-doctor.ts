// ---------------------------------------------------------------------------
// The system doctor: the fourth algorithm.
//
// The three before it judge what a person was sent — the shape of a message, the
// fingerprint of a page, the family a domain belongs to. This one judges the
// system that does the judging: whether the lists it reads are fresh, whether
// the checks it runs actually finish, whether its own verdicts have drifted,
// whether the registry and the certificate lookups answer, and whether the
// database under it is healthy.
//
// Three rules hold everywhere below.
//
// 1. A number that was not measured is never reported as a good one. "Could not
//    measure" is its own state, and it is not "healthy".
// 2. Every threshold comes from something already true in this project: the
//    engine's own freshness rule, the function's own time limit, the daily cron
//    schedule. A threshold invented here would be a second opinion nobody asked
//    for, and the doctor and the engine would disagree.
// 3. A cause is attributed only when the evidence says who owns it. A domain
//    that died is not our failure; a list we could not read is.
// ---------------------------------------------------------------------------

import { THREAT_TABLE_MAX_AGE_HOURS, isThreatTableStale } from './ingest.js';

/* ------------------------------------------------------------------ types */

export type DoctorFamily = 'feeds' | 'unverified' | 'self_test' | 'registry' | 'infrastructure';
export type CheckStatus = 'ok' | 'warn' | 'fail' | 'unmeasured';
export type DoctorState = 'healthy' | 'degraded' | 'critical' | 'unmeasured';

export interface FeedRow {
  name: string;
  url: string | null;
  kind: string;
  licence: string | null;
  commercial_use: string;
  enabled: boolean;
}

export interface FeedRun {
  source: string;
  started_at: string;
  finished_at: string | null;
  ok: boolean;
  fetched: number | null;
  written: number | null;
  error: string | null;
  served_from: string | null;
}

export interface EntryCount {
  source: string;
  entries: number;
  last_seen: string | null;
}

export interface FeedAlert {
  source: string;
  message: string;
  created_at: string;
}

export interface ScanCount {
  content_type: string;
  verdict: string;
  processing_status: string;
  n: number;
}

export interface CauseCount {
  title: string;
  content_type: string;
  n: number;
}

export interface UnansweredScan {
  preview: string | null;
  content_type: string;
  error: string | null;
  at: string;
}

export interface StuckScan {
  id: string;
  content_type: string;
  processing_status: string;
  created_at: string;
}

export interface TableStat {
  name: string;
  live_rows: number;
  inserts: number;
  deletes: number;
  bytes: number;
}

export interface StatementStat {
  query: string;
  calls: number;
  mean_ms: number;
  max_ms: number;
}

/** What the live probe found for one domain. */
export interface RegistryProbeRow {
  domain: string;
  /** ok: the registry answered. no-service: no RDAP service is registered for
   *  the TLD, which is not a failure (`.ma` has none, and WHOIS covers it).
   *  not-registered: the registry answered that the name does not exist, which
   *  is a fact about the domain, not about the registry. */
  rdap: 'ok' | 'no-service' | 'not-registered' | 'failed';
  /** no-host: the name does not resolve, so there is nothing to shake hands
   *  with. That is the domain's state, not a broken certificate path. */
  tls: 'ok' | 'no-host' | 'failed';
}

export interface SelfTestEntry {
  input: string;
  kind: 'url' | 'message';
  /** What the engine answered when the sample was frozen. */
  expected: 'safe' | 'suspicious' | 'dangerous';
  /** Why this input is in the sample. */
  why: string;
}

export interface SelfTestRow {
  input: string;
  expected: string;
  actual: string | null;
  error?: string;
}

export interface DoctorSnapshot {
  generated_at: string;
  days: number;
  feeds: FeedRow[];
  runs: FeedRun[];
  entry_counts: EntryCount[];
  alerts: FeedAlert[];
  scans: ScanCount[];
  causes: CauseCount[];
  unanswered: UnansweredScan[];
  stuck: StuckScan[];
  tables: TableStat[];
  statements: StatementStat[];
  database: { bytes: number; version: string; now: string } | null;
  /** How long the database took to answer the snapshot call, in ms. */
  db_latency_ms: number | null;
  registry: RegistryProbeRow[] | null;
  self_test: { ran: boolean; rows: SelfTestRow[]; at: string | null } | null;
  /** The replay of the unanswered checks: did the host answer this time? */
  replay: { checked: number; answers_now: number; still_dead: number } | null;
}

export interface DoctorFinding {
  id: string;
  family: DoctorFamily;
  status: CheckStatus;
  /** The number that was measured, or null when nothing could be. */
  measured: number | string | null;
  /** The rule applied, and where it comes from. */
  rule: string;
  detail_ar: string;
  action_ar: string;
}

export interface DoctorReport {
  state: DoctorState;
  headline_ar: string;
  families: Record<DoctorFamily, CheckStatus>;
  reasons: DoctorFinding[];
  findings: DoctorFinding[];
  generated_at: string;
  window_days: number;
}

/* --------------------------------------------------------------- thresholds */

/**
 * How much of the window may end unanswered for a reason that is ours.
 *
 * Not the whole unanswered rate: a domain that died, a page behind a login wall
 * and a file we do not read are states of the thing being checked, and calling
 * them our failure would make the doctor cry wolf on every dead lookalike. The
 * rate below counts only the checks that could have answered and did not.
 *
 * 5% is one check in twenty. Under it, the cost is a card that now and then says
 * "could not verify"; over it, the answer stops being an answer often enough
 * that people stop asking, which is the failure this algorithm exists to catch.
 */
export const OUR_FAULT_RATE_FAIL = 0.05;

/** A statement the app runs this slowly is the database, not the scan. */
export const SLOW_STATEMENT_MS = 1000;
export const SLOW_STATEMENT_MIN_CALLS = 50;

/**
 * One database round trip. A scan makes at least six of them (insert, three
 * updates, evidence insert, the process_scan call), so a second each is six
 * seconds of a sixty-second function before any network work starts. The
 * ceiling is vercel.json's maxDuration for api/index.ts.
 */
export const DB_LATENCY_WARN_MS = 1000;
export const DB_LATENCY_FAIL_MS = 3000;

/**
 * A scan row that never left 'queued' or 'processing'. The function that writes
 * it is allowed sixty seconds; ten minutes is ten times that, so nothing that
 * slow is still running.
 */
export const STUCK_WARN_MS = 10 * 60 * 1000;
export const STUCK_FAIL_MS = 24 * 60 * 60 * 1000;

/**
 * A registry that fails on a quarter of a mixed sample is the service, not the
 * domain: four independent registries do not have a bad minute together.
 */
export const REGISTRY_FAIL_RATE = 0.25;

/** A table that has never had a row deleted only grows. */
export const UNBOUNDED_MIN_ROWS = 100;

/** A feed whose entry count drops by half did not change, our parser broke. */
export const FEED_COLLAPSE_RATIO = 0.5;

/* ------------------------------------------------------------------- copy */

const STATE_COPY: Record<DoctorState, string> = {
  healthy: 'النظام سليم: العائلات الخمس قِيست ونجحت.',
  degraded: 'النظام فيه مشكلة واحدة على الأقل، والسبب مذكور.',
  critical: 'النظام فيه مشكلة خطيرة، والسبب مذكور.',
  unmeasured: 'لم نستطع قياس جزء من النظام، فلا نقول إنه سليم.',
};

/* --------------------------------------------------------------- helpers */

const CAUSES_OURS = new Set(['FEED_HIT_NOT_CHECKED', 'FEED_ERROR_BRAND_OWNED']);

function finding(
  id: string,
  family: DoctorFamily,
  status: CheckStatus,
  measured: number | string | null,
  rule: string,
  detail_ar: string,
  action_ar: string,
): DoctorFinding {
  return { id, family, status, measured, rule, detail_ar, action_ar };
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? Math.round((sorted[mid - 1] + sorted[mid]) / 2) : sorted[mid];
}

function completed(snapshot: DoctorSnapshot, contentTypes: string[]): ScanCount[] {
  return snapshot.scans.filter(
    (row) => row.processing_status === 'completed' && contentTypes.includes(row.content_type),
  );
}

function sum(rows: ScanCount[], verdict?: string): number {
  return rows.reduce((total, row) => total + (verdict ? (row.verdict === verdict ? row.n : 0) : row.n), 0);
}

/* ----------------------------------------------------------------- feeds */

function diagnoseFeeds(snapshot: DoctorSnapshot, now: number): DoctorFinding[] {
  const out: DoctorFinding[] = [];
  const entriesOf = (source: string) =>
    snapshot.entry_counts.find((row) => row.source === source)?.entries ?? 0;

  for (const feed of snapshot.feeds) {
    const runs = snapshot.runs
      .filter((run) => run.source === feed.name)
      .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at));
    const okRuns = runs.filter((run) => run.ok && run.finished_at);
    const lastOk = okRuns[0] ?? null;
    const entries = entriesOf(feed.name);
    // A source with no url is not a feed: it is a list this project built
    // itself (a brand sweep, a first-party observation). Nothing fetches it on a
    // schedule, so "no run recorded" says nothing about it; what matters is that
    // it has entries at all.
    const isFeed = /^https?:\/\//i.test(String(feed.url ?? '').trim());

    if (!isFeed) {
      if (entries === 0) {
        out.push(
          finding(
            `feeds.${feed.name}.empty`,
            'feeds',
            'fail',
            0,
            'قائمة يبنيها المشروع بنفسه يجب أن تحتوي مدخلات.',
            `القائمة «${feed.name}» مفعّلة ومرخّصة، وصفر مدخل في الجدول.`,
            'أعد بناء القائمة أو عطّل المصدر. مصدر مفعّل لا يعطي شيئًا يوسّع السطح بلا فائدة.',
          ),
        );
      }
      continue;
    }

    if (runs.length === 0) {
      out.push(
        finding(
          `feeds.${feed.name}.no_run`,
          'feeds',
          'fail',
          0,
          'كل لائحة مفعّلة ومرخّصة يجب أن يكون لها تشغيل مسجّل.',
          `اللائحة «${feed.name}» مفعّلة ومرخّصة، ولا يوجد لها أي تشغيل مسجّل، ولا مدخلات.`,
          'تحقّق من الجدولة التي تُشغّلها، ومن الـsecrets التي تحتاجها. لائحة لا تعمل صامتة أسوأ من لائحة غير موجودة.',
        ),
      );
      continue;
    }

    if (entries === 0) {
      out.push(
        finding(
          `feeds.${feed.name}.empty`,
          'feeds',
          'fail',
          0,
          'لائحة تعمل ولا تُدخل شيئًا ليست لائحة.',
          `اللائحة «${feed.name}» لها تشغيل، وصفر مدخل في الجدول.`,
          'افتح آخر تشغيل واقرأ ما جلبته. صفر مدخل غالبًا تغيّر في صيغة الملف، لا نهاية اللائحة.',
        ),
      );
    }

    if (isThreatTableStale(lastOk?.finished_at ?? null, now)) {
      const ageHours = lastOk?.finished_at
        ? Math.round((now - Date.parse(lastOk.finished_at)) / 3600000)
        : null;
      out.push(
        finding(
          `feeds.${feed.name}.stale`,
          'feeds',
          'fail',
          ageHours ?? 'never',
          `نفس عتبة المحرك: ${THREAT_TABLE_MAX_AGE_HOURS} ساعة منذ آخر تحميل ناجح.`,
          ageHours === null
            ? `اللائحة «${feed.name}» لم تنجح ولا مرة.`
            : `آخر تحميل ناجح للائحة «${feed.name}» مرّ عليه ${ageHours} ساعة، والحد ${THREAT_TABLE_MAX_AGE_HOURS}.`,
          'شغّل السحب يدويًّا واقرأ الخطأ. المحرك يعتبر الجدول قديمًا في هذه الحالة، فكل فحص يجري الآن يفتقد هذه اللائحة.',
        ),
      );
    }

    const lastRun = runs[0];
    if (lastRun && !lastRun.ok) {
      out.push(
        finding(
          `feeds.${feed.name}.last_run_failed`,
          'feeds',
          'warn',
          lastRun.error ?? 'failed',
          'آخر تشغيل فشل، واللائحة السابقة ما زالت تُقرأ.',
          `آخر تشغيل للائحة «${feed.name}» فشل: ${String(lastRun.error ?? 'بلا رسالة').slice(0, 120)}`,
          'اقرأ الخطأ وأصلحه قبل أن تتجاوز اللائحة عتبة القدم.',
        ),
      );
    }

    // A collapse in the entry count: the file parsed, but far less of it did.
    const fetched = okRuns.map((run) => run.fetched).filter((n): n is number => typeof n === 'number' && n > 0);
    if (fetched.length >= 3) {
      const previous = median(fetched.slice(1, 4));
      if (previous !== null && fetched[0] < previous * FEED_COLLAPSE_RATIO) {
        out.push(
          finding(
            `feeds.${feed.name}.collapse`,
            'feeds',
            'fail',
            fetched[0],
            `انخفاض أكثر من النصف عن وسيط آخر ثلاثة تحميلات (${previous}).`,
            `اللائحة «${feed.name}» جلبت ${fetched[0]} مدخلًا، ووسيط ما قبلها ${previous}.`,
            'هذا شكل كسر في القراءة لا شكل لائحة تقلصت. راجع محلّل الصيغة قبل أن يُعتمد الجدول.',
          ),
        );
      }
    }
  }

  for (const alert of snapshot.alerts) {
    out.push(
      finding(
        `feeds.alert.${alert.source}`,
        'feeds',
        'warn',
        alert.created_at,
        'إنذار لائحة غير مُقَرّ يعني فشلًا لم ينظر إليه أحد.',
        `إنذار غير مُقَرّ من «${alert.source}»: ${String(alert.message).slice(0, 120)}`,
        'اقرأه وأقِرّه بعد الإصلاح، أو أصلح السبب وأقِرّه. إنذار مفتوح إلى الأبد يفقد معناه.',
      ),
    );
  }

  return out;
}

/* ------------------------------------------------------------- unverified */

function diagnoseUnverified(snapshot: DoctorSnapshot, now: number): DoctorFinding[] {
  // A wallet address has no page to read, so "could not verify" is the honest
  // answer for it, not a failure. It is excluded from the denominator as well,
  // because it can never be answered.
  const eligible = completed(snapshot, ['url', 'message', 'image']);
  const total = sum(eligible);
  const unanswered = sum(eligible, 'unknown');
  if (total === 0) {
    return [
      finding(
        'unverified.no_window',
        'unverified',
        'unmeasured',
        0,
        'لا نسبة بلا فحوصات في النافذة.',
        'لا توجد فحوصات مكتملة في النافذة، فلا يمكن قياس نسبة «تعذّر التحقق».',
        'وسّع النافذة أو انتظر فحوصات جديدة.',
      ),
    ];
  }

  const feedError = snapshot.causes
    .filter((row) => CAUSES_OURS.has(row.title))
    .reduce((max, row) => Math.max(max, row.n), 0);
  const feedsUnavailable = snapshot.unanswered.filter((row) =>
    String(row.error ?? '').startsWith('Feeds unavailable'),
  ).length;
  const replayed = snapshot.replay?.answers_now ?? 0;
  const ours = Math.min(total, feedError + feedsUnavailable + replayed);
  const oursRate = ours / total;

  const contentCaused = Math.max(0, unanswered - ours);
  const topCauses = snapshot.causes
    .filter((row) => !CAUSES_OURS.has(row.title) && row.content_type !== 'crypto_wallet')
    .slice(0, 3)
    .map((row) => `${row.title} (${row.n})`)
    .join('، ');

  const out: DoctorFinding[] = [];

  out.push(
    finding(
      'unverified.ours',
      'unverified',
      oursRate >= OUR_FAULT_RATE_FAIL ? 'fail' : ours > 0 ? 'warn' : 'ok',
      ours,
      `5% أو أكثر من الفحوصات بلا جواب بسببنا = مشكلة خطيرة (${Math.round(oursRate * 1000) / 10}% هنا).`,
      ours > 0
        ? `${ours} فحصًا من ${total} انتهى بلا جواب لسبب من عندنا: لائحة لم تُقرأ، أو صفحة لم نفتحها مع أن الإدراج قائم.`
        : `لا فحص انتهى بلا جواب لسبب من عندنا، من ${total} فحصًا.`,
      ours > 0
        ? 'هذه فحوصات كان يمكن أن تُجاب. راجع الشاشة التي ذكرتها في الأعلى: كل واحدة منها فحص ضاع.'
        : 'لا إجراء.',
    ),
  );

  out.push(
    finding(
      'unverified.content',
      'unverified',
      'ok',
      contentCaused,
      'حالة المحتوى تُقاس وتُذكر، ولا تُحكم.',
      `${contentCaused} فحصًا بلا جواب بسبب حالة المحتوى نفسه${topCauses ? `: ${topCauses}` : ''}.`,
      'لا إجراء. نطاق ميت أو صفحة خلف جدار ليست عيبًا فينا، ولكن راقب ارتفاعها: قد يعني أن المستخدمين يُفحصون أشياء ميتة.',
    ),
  );

  const rate = unanswered / total;
  out.push(
    finding(
      'unverified.total',
      'unverified',
      'ok',
      Math.round(rate * 1000) / 10,
      'تُقاس كنسبة، وتُقرأ مع تفصيل الأسباب لا وحدها.',
      `الإجمالي: ${unanswered} من ${total} فحصًا مكتملًا انتهى «تعذّر التحقق» (${Math.round(rate * 1000) / 10}%).`,
      'اقرأ السببين أعلاه قبل أن تحكم على هذا الرقم.',
    ),
  );

  return out;
}

/* -------------------------------------------------------------- self test */

function diagnoseSelfTest(snapshot: DoctorSnapshot): DoctorFinding[] {
  const run = snapshot.self_test;
  if (!run || !run.ran) {
    return [
      finding(
        'self_test.not_run',
        'self_test',
        'unmeasured',
        null,
        'بلا اختبار ذاتي لا يمكن الحكم على ثبات الأحكام.',
        'لم يُشغَّل الاختبار الذاتي في هذه الدورة.',
        'شغّله: العينة المجمّدة تعيد فحص مدخلات معروفة وتقارن الحكم بالمخزون.',
      ),
    ];
  }

  const changed = run.rows.filter((row) => row.actual !== row.expected);
  if (changed.length === 0) {
    return [
      finding(
        'self_test.stable',
        'self_test',
        'ok',
        run.rows.length,
        'أي تغيّر في حكم عينة معروفة إنذار، لا عتبة.',
        `${run.rows.length} مدخلًا معروفًا أعادت نفس أحكامها.`,
        'لا إجراء.',
      ),
    ];
  }

  return changed.map((row) =>
    finding(
      `self_test.changed.${row.input.slice(0, 40)}`,
      'self_test',
      'fail',
      `${row.expected} -> ${row.actual ?? row.error ?? 'error'}`,
      'تغيّر حكم مدخل معروف = إنذار.',
      `«${row.input.slice(0, 80)}» كان «${row.expected}» وصار «${row.actual ?? 'خطأ'}».`,
      'قارن الإشارات المسجّلة لهذا المدخل مع ما كان. تغيّر حكم على مدخل ثابت يعني تغيّرًا في القواعد أو في مصدر تُقرأ منه.',
    ),
  );
}

/* --------------------------------------------------------------- registry */

function diagnoseRegistry(snapshot: DoctorSnapshot): DoctorFinding[] {
  const probe = snapshot.registry;
  if (!probe || probe.length === 0) {
    return [
      finding(
        'registry.not_probed',
        'registry',
        'unmeasured',
        null,
        'بلا قياس حيّ لا يُحكم على RDAP ولا على الشهادة.',
        'لم تُقس عيّنة السجل ولا الشهادة في هذه الدورة.',
        'شغّل القياس الحيّ: عيّنة نطاقات حقيقية من فحص المستخدمين، مع RDAP والشهادة.',
      ),
    ];
  }

  const out: DoctorFinding[] = [];
  const rdapFailed = probe.filter((row) => row.rdap === 'failed').length;
  const noService = probe.filter((row) => row.rdap === 'no-service').length;
  const notRegistered = probe.filter((row) => row.rdap === 'not-registered').length;
  const tlsFailed = probe.filter((row) => row.tls === 'failed').length;
  const noHost = probe.filter((row) => row.tls === 'no-host').length;
  const rdapRate = rdapFailed / probe.length;
  const tlsRate = tlsFailed / probe.length;

  out.push(
    finding(
      'registry.rdap',
      'registry',
      rdapRate >= REGISTRY_FAIL_RATE ? 'fail' : rdapFailed > 0 ? 'warn' : 'ok',
      rdapFailed,
      `غياب خدمة RDAP للاحقة ليس فشلًا؛ الفشل أن توجد ولا تجيب. ربع العيّنة فأكثر = انقطاع.`,
      `RDAP: ${probe.length - rdapFailed - noService - notRegistered} أجابت، ${noService} بلا خدمة مسجّلة، ${notRegistered} غير مسجّل، ${rdapFailed} فشلت.`,
      rdapFailed > 0 ? 'افتح النطاقات الفاشلة واقرأ سببها. الفشل المتكرر يعني عمر النطاق مجهولًا في فحوصات حقيقية.' : 'لا إجراء.',
    ),
  );

  out.push(
    finding(
      'registry.tls',
      'registry',
      tlsRate >= REGISTRY_FAIL_RATE ? 'fail' : tlsFailed > 0 ? 'warn' : 'ok',
      tlsFailed,
      'شهادة لا تُقرأ على عيّنة سليمة = مسار الشهادة معطّل، لا المواقع معطّلة.',
      `الشهادة: ${probe.length - tlsFailed - noHost} من ${probe.length} أجابت، ${noHost} بلا اسم يُحلّ، ${tlsFailed} فشلت.`,
      tlsFailed > 0 ? 'راجع النطاقات الفاشلة: اسم غير موجود ليس عطلًا، وانقطاع الاتصال بكل النطاقات عطل.' : 'لا إجراء.',
    ),
  );

  // The sample answered, but production says the age was unknown: the fault is
  // in our path, not in the registry. That distinction is the whole point.
  const ageUnknown = snapshot.causes.find((row) => row.title === 'DOMAIN_AGE_UNKNOWN' && row.content_type === 'url');
  const urlScans = sum(completed(snapshot, ['url']));
  if (rdapFailed === 0 && ageUnknown && urlScans > 0 && ageUnknown.n / urlScans > 0.25) {
    out.push(
      finding(
        'registry.our_path',
        'registry',
        'warn',
        Math.round((ageUnknown.n / urlScans) * 1000) / 10,
        'السجل يجيب في القياس الحيّ، والإنتاج يقول إن العمر مجهول: الخلل في مسارنا.',
        `${ageUnknown.n} فحص رابط من ${urlScans} سجّل عمر نطاق مجهول، والقياس الحيّ لم يفشل.`,
        'راجع مسار RDAP في التطبيق: التخزين المؤقت، والمهلة، والاحقة التي لا خدمة لها. السجل بريء هنا.',
      ),
    );
  }

  return out;
}

/* --------------------------------------------------------- infrastructure */

function diagnoseInfrastructure(snapshot: DoctorSnapshot, now: number): DoctorFinding[] {
  const out: DoctorFinding[] = [];

  if (!snapshot.database) {
    out.push(
      finding(
        'infrastructure.database',
        'infrastructure',
        'unmeasured',
        null,
        'بلا قراءة من القاعدة لا يُحكم على البنية.',
        'لم تُقرأ إحصاءات القاعدة في هذه الدورة.',
        'تحقّق من متغيّرات البيئة ومن الوصول إلى القاعدة.',
      ),
    );
  } else {
    out.push(
      finding(
        'infrastructure.database',
        'infrastructure',
        'ok',
        Math.round((snapshot.database.bytes / 1048576) * 10) / 10,
        'القاعدة تجيب.',
        `القاعدة تجيب، وحجمها ${Math.round((snapshot.database.bytes / 1048576) * 10) / 10} ميغابايت.`,
        'لا إجراء.',
      ),
    );
  }

  if (typeof snapshot.db_latency_ms === 'number') {
    const ms = snapshot.db_latency_ms;
    out.push(
      finding(
        'infrastructure.latency',
        'infrastructure',
        ms >= DB_LATENCY_FAIL_MS ? 'fail' : ms >= DB_LATENCY_WARN_MS ? 'warn' : 'ok',
        ms,
        `ثانية واحدة لكل نداء تخصم ست ثوانٍ من مهلة الدالة (60 ثانية) قبل أي عمل شبكي.`,
        `نداء القاعدة استغرق ${ms} مللي ثانية.`,
        ms >= DB_LATENCY_WARN_MS ? 'قِس الاستعلامات البطيئة أدناه. الفحص ينتظر القاعدة قبل أن يبدأ.' : 'لا إجراء.',
      ),
    );
  }

  for (const statement of snapshot.statements) {
    if (statement.calls >= SLOW_STATEMENT_MIN_CALLS && statement.mean_ms >= SLOW_STATEMENT_MS) {
      out.push(
        finding(
          `infrastructure.statement.${statement.calls}`,
          'infrastructure',
          'warn',
          statement.mean_ms,
          `جملة تتجاوز ثانية في المتوسط على ${SLOW_STATEMENT_MIN_CALLS} نداء فأكثر.`,
          `جملة تُنادى ${statement.calls} مرة، متوسطها ${statement.mean_ms} مللي ثانية وأقصاها ${statement.max_ms}.`,
          'اقرأ الجملة أدناه في التقرير الكامل: إن كانت داخل مسار الفحص، فهي التي تأكل مهلته.',
        ),
      );
    }
  }

  for (const row of snapshot.stuck) {
    const age = now - Date.parse(row.created_at);
    if (age >= STUCK_WARN_MS) {
      out.push(
        finding(
          `infrastructure.stuck.${row.id.slice(0, 8)}`,
          'infrastructure',
          // A row older than a day is a leftover from a pipeline that no longer
      // exists: it lies about the counter, and it is not an incident. Between
      // ten minutes and a day it is a scan that should have finished.
      age >= STUCK_FAIL_MS ? 'warn' : 'fail',
          Math.round(age / 3600000),
          `صف بقي «${row.processing_status}» أطول من عشر دقائق = عشرة أضعاف مهلة الدالة.`,
          `فحص ${row.content_type} بقي «${row.processing_status}» منذ ${row.created_at.slice(0, 16)}.`,
          'الصف لا يضرّ أحدًا، ولكنه يكذّب عدّاد «قيد المعالجة». نظّفه بعد أن تتأكد أن لا أحد يكتبه.',
        ),
      );
    }
  }

  for (const table of snapshot.tables) {
    if (table.live_rows >= UNBOUNDED_MIN_ROWS && table.deletes === 0) {
      out.push(
        finding(
          `infrastructure.growth.${table.name}`,
          'infrastructure',
          'warn',
          table.live_rows,
          'جدول لم يُحذف منه صفّ واحد قطّ لا ينمو إلا للأمام.',
          `الجدول «${table.name}» فيه ${table.live_rows} صفًّا، وأُدخل ${table.inserts}، وحُذف 0.`,
          'حدّد مدة احتفاظ أو سببًا لبقائه. لا يلزم حذف شيء الآن، ولكن لا شيء سيمنع نموّه.',
        ),
      );
    }
  }

  return out;
}

/* ---------------------------------------------------------------- verdict */

function worst(statuses: CheckStatus[]): CheckStatus {
  if (statuses.includes('fail')) return 'fail';
  if (statuses.includes('warn')) return 'warn';
  if (statuses.includes('unmeasured')) return 'unmeasured';
  return 'ok';
}

export function diagnose(snapshot: DoctorSnapshot, now = Date.now()): DoctorReport {
  const findings: DoctorFinding[] = [
    ...diagnoseFeeds(snapshot, now),
    ...diagnoseUnverified(snapshot, now),
    ...diagnoseSelfTest(snapshot),
    ...diagnoseRegistry(snapshot),
    ...diagnoseInfrastructure(snapshot, now),
  ];

  const families: Record<DoctorFamily, CheckStatus> = {
    feeds: worst(findings.filter((f) => f.family === 'feeds').map((f) => f.status)),
    unverified: worst(findings.filter((f) => f.family === 'unverified').map((f) => f.status)),
    self_test: worst(findings.filter((f) => f.family === 'self_test').map((f) => f.status)),
    registry: worst(findings.filter((f) => f.family === 'registry').map((f) => f.status)),
    infrastructure: worst(findings.filter((f) => f.family === 'infrastructure').map((f) => f.status)),
  };

  const overall = worst(Object.values(families));
  const state: DoctorState =
    overall === 'fail' ? 'critical' : overall === 'warn' ? 'degraded' : overall === 'unmeasured' ? 'unmeasured' : 'healthy';

  // What the person reads first: the failures, then the warnings, then what
  // could not be measured. A report that opens with "healthy" while a family is
  // unmeasured is the lie this algorithm exists to prevent.
  const order: Record<CheckStatus, number> = { fail: 0, warn: 1, unmeasured: 2, ok: 3 };
  const reasons = findings
    .filter((f) => f.status !== 'ok')
    .sort((a, b) => order[a.status] - order[b.status]);

  return {
    state,
    headline_ar: STATE_COPY[state],
    families,
    reasons,
    findings,
    generated_at: snapshot.generated_at,
    window_days: snapshot.days,
  };
}

/* --------------------------------------------------------------- collector */

/** The minimum of a supabase client this module needs. */
export interface DoctorStore {
  rpc: (name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;
  from: (table: string) => any;
}

export interface CollectOptions {
  days?: number;
  now?: number;
  /** Live probe of the registry and the certificate path. */
  probeRegistry?: (domains: string[]) => Promise<RegistryProbeRow[]>;
  /** Replay of the unanswered checks: did those hosts answer this time? */
  replay?: (hosts: string[]) => Promise<{ answers_now: number; still_dead: number }>;
  /** The frozen sample, replayed through the live engine. */
  runSelfTest?: () => Promise<SelfTestRow[]>;
}

function hostsOf(rows: UnansweredScan[]): string[] {
  const out: string[] = [];
  for (const row of rows) {
    const value = String(row.preview ?? '').trim();
    if (!value) continue;
    try {
      const host = new URL(value.includes('://') ? value : `https://${value}`).hostname.toLowerCase();
      if (host && !out.includes(host)) out.push(host);
    } catch {
      // A preview that is not a host (a message, a wallet) has nothing to replay.
    }
  }
  return out;
}

/**
 * Reads the database, then measures what only a live call can answer.
 *
 * A failed read is not turned into an empty snapshot: the caller gets the error
 * and the report says "could not measure" for the families that depend on it.
 */
export async function collectDoctorSnapshot(
  store: DoctorStore,
  options: CollectOptions = {},
): Promise<DoctorSnapshot> {
  const days = Math.min(90, Math.max(1, options.days ?? 7));

  // The latency figure is the same read the health endpoint makes: one indexed
  // row out of scan_history. Timing the snapshot call instead would measure this
  // function's own full scans, which is a different question and would fail the
  // threshold every time it ran.
  const probeStart = Date.now();
  const probe = await store.from('scan_history').select('id', { head: true, count: 'exact' }).limit(1);
  const dbLatency = probe?.error ? null : Date.now() - probeStart;

  const { data, error } = await store.rpc('doctor_snapshot', { p_days: days });
  if (error) throw new Error(`doctor_snapshot: ${error.message}`);

  const raw = (Array.isArray(data) ? data[0] : data) as Partial<DoctorSnapshot> | null;
  if (!raw || typeof raw !== 'object') throw new Error('doctor_snapshot returned nothing');

  const snapshot: DoctorSnapshot = {
    generated_at: String(raw.generated_at ?? new Date().toISOString()),
    days,
    feeds: raw.feeds ?? [],
    runs: raw.runs ?? [],
    entry_counts: raw.entry_counts ?? [],
    alerts: raw.alerts ?? [],
    scans: raw.scans ?? [],
    causes: raw.causes ?? [],
    unanswered: raw.unanswered ?? [],
    stuck: raw.stuck ?? [],
    tables: raw.tables ?? [],
    statements: raw.statements ?? [],
    database: raw.database ?? null,
    db_latency_ms: dbLatency,
    registry: null,
    self_test: null,
    replay: null,
  };

  if (options.probeRegistry) {
    const domains = hostsOf(snapshot.unanswered)
      .map((host) => host.replace(/^www\./, ''))
      .filter((host, index, all) => all.indexOf(host) === index)
      .slice(0, 20);
    if (domains.length > 0) snapshot.registry = await options.probeRegistry(domains);
  }

  if (options.replay) {
    const hosts = hostsOf(snapshot.unanswered).slice(0, 10);
    if (hosts.length > 0) {
      const result = await options.replay(hosts);
      snapshot.replay = { checked: hosts.length, ...result };
    }
  }

  if (options.runSelfTest) {
    const rows = await options.runSelfTest();
    snapshot.self_test = { ran: true, rows, at: new Date().toISOString() };
  }

  return snapshot;
}
