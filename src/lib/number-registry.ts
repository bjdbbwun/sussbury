import type { Language } from '../i18n/copy.js';
import type { PhoneReportSignal } from './number-decide.js';
import { reportedNumberCopyForCode } from './reported-number-copy.js';
import { normalizeReportedPhone } from './number-normalize.js';

export const REPORTED_NUMBER_HALF_LIFE_DAYS = 30;
export const REPORTED_NUMBER_SPAM_SCORE_THRESHOLD = 0.25;
export const REPORTED_NUMBER_MULTIPLE_MIN_REPORTERS = 2;
export const REPORTED_NUMBER_MULTIPLE_SPACING_HOURS = 24;

export interface ReportedNumberEvent {
  created_at: string;
  category: string;
  source: 'user_report' | 'seed_public_complaints';
  /** Internal reference to an existing money_reports row. */
  report_ref?: string | number | null;
  /** Read through that existing row; never copied into number_reports. */
  reporter_key?: string | null;
}

export interface ReportedNumberSummary {
  number_e164: string;
  report_count: number;
  category: string;
  score: number;
  active: boolean;
  multiple_reports: boolean;
  spoof_risk: boolean;
  first_seen?: string | null;
  last_seen?: string | null;
}

/** Half-life weight for a report. Invalid or future dates contribute zero. */
export function reportedNumberWeight(createdAt: string, now = new Date()): number {
  const timestamp = Date.parse(createdAt);
  if (!Number.isFinite(timestamp) || timestamp > now.getTime()) return 0;
  const ageDays = (now.getTime() - timestamp) / (24 * 60 * 60 * 1000);
  return Math.pow(0.5, ageDays / REPORTED_NUMBER_HALF_LIFE_DAYS);
}

/** Reference implementation of weighted reports and the independent-reporter spacing rule. */
export function summarizeReportedNumberEvents(
  events: ReportedNumberEvent[],
  now = new Date(),
): { report_count: number; category: string | null; score: number; active: boolean; multiple_reports: boolean; first_seen: string | null; last_seen: string | null } {
  const byReport = new Map<string, ReportedNumberEvent>();
  for (const event of events) {
    const timestamp = Date.parse(event.created_at);
    if (!Number.isFinite(timestamp) || timestamp > now.getTime()) continue;
    const key = event.source === 'user_report'
      ? event.report_ref == null ? '' : `report:${String(event.report_ref)}`
      : `seed:${event.created_at}:${event.category}`;
    if (key && !byReport.has(key)) byReport.set(key, event);
  }
  const rows = [...byReport.values()].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  if (rows.length === 0) {
    return { report_count: 0, category: null, score: 0, active: false, multiple_reports: false, first_seen: null, last_seen: null };
  }

  let score = 0;
  const categoryCounts = new Map<string, { count: number; latest: number }>();
  for (const row of rows) {
    const time = Date.parse(row.created_at);
    score += reportedNumberWeight(row.created_at, now);
    const value = categoryCounts.get(row.category) ?? { count: 0, latest: 0 };
    value.count += 1;
    value.latest = Math.max(value.latest, time);
    categoryCounts.set(row.category, value);
  }
  const categories = [...categoryCounts.entries()].sort(
    (a, b) => b[1].count - a[1].count || b[1].latest - a[1].latest,
  );
  const category = categories.length > 1 ? 'multiple' : categories[0]?.[0] ?? null;
  const reporters = rows.filter(
    (row) => row.source === 'user_report' && row.report_ref != null && Boolean(row.reporter_key),
  );
  let multipleReports = false;
  if (reporters.length >= REPORTED_NUMBER_MULTIPLE_MIN_REPORTERS) {
    for (let left = 0; left < reporters.length && !multipleReports; left += 1) {
      for (let right = left + 1; right < reporters.length; right += 1) {
        if (reporters[left].reporter_key !== reporters[right].reporter_key
          && Math.abs(Date.parse(reporters[left].created_at) - Date.parse(reporters[right].created_at)) >= REPORTED_NUMBER_MULTIPLE_SPACING_HOURS * 60 * 60 * 1000) {
          multipleReports = true;
          break;
        }
      }
    }
  }
  return {
    report_count: rows.length,
    category,
    score,
    active: score >= REPORTED_NUMBER_SPAM_SCORE_THRESHOLD,
    multiple_reports: multipleReports,
    first_seen: rows[0].created_at,
    last_seen: rows[rows.length - 1].created_at,
  };
}

export function isCurrentReportedNumber(value: unknown): value is ReportedNumberSummary {
  if (!value || typeof value !== 'object') return false;
  const row = value as Partial<ReportedNumberSummary>;
  return typeof row.number_e164 === 'string'
    && normalizeReportedPhone(row.number_e164) === row.number_e164
    && Number.isInteger(row.report_count)
    && Number(row.report_count) > 0
    && typeof row.category === 'string'
    && row.category.length > 0
    && typeof row.score === 'number'
    && Number.isFinite(row.score)
    && row.score >= 0
    && typeof row.active === 'boolean'
    && typeof row.multiple_reports === 'boolean'
    && typeof row.spoof_risk === 'boolean';
}

/** One signal from the report-score rule. A non-active summary returns no spam signal. */
export function reportedNumberSignal(
  summary: ReportedNumberSummary | null,
  language: Language | string,
): PhoneReportSignal | null {
  if (!summary?.active) return null;
  const copy = reportedNumberCopyForCode(language);
  return {
    code: 'PHONE_REPORTED_SPAM',
    severity: 'medium',
    params: {
      count: copy.spamCount(summary.report_count),
      category: copy.categoryLabel(summary.category),
    },
  };
}

/** The independent-reporter quorum is a separate named signal. */
export function multipleReportsSignal(summary: ReportedNumberSummary | null): PhoneReportSignal | null {
  return summary?.multiple_reports
    ? { code: 'PHONE_MULTIPLE_REPORTS', severity: 'info' }
    : null;
}
