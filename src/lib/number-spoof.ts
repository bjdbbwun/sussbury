import type { PhoneReportSignal } from './number-decide.js';
import type { ReportedNumberEvent, ReportedNumberSummary } from './number-registry.js';

export const REPORTED_NUMBER_SPOOF_CLUSTER_HOURS = 48;
export const REPORTED_NUMBER_SPOOF_SILENCE_DAYS = 30;

/** A burst followed by 30 days of silence is context, not a verdict. */
export function hasReportedNumberSpoofRisk(
  events: ReportedNumberEvent[],
  now = new Date(),
): boolean {
  const seen = new Set<string>();
  const timestamps: number[] = [];
  for (const event of events) {
    const timestamp = Date.parse(event.created_at);
    if (!Number.isFinite(timestamp) || timestamp > now.getTime()) continue;
    const key = event.source === 'user_report'
      ? event.report_ref == null ? '' : `report:${String(event.report_ref)}`
      : `seed:${event.created_at}:${event.category}`;
    if (!key || seen.has(key)) continue;
    seen.add(key);
    timestamps.push(timestamp);
  }
  if (timestamps.length < 2) return false;
  const first = Math.min(...timestamps);
  const last = Math.max(...timestamps);
  const clusterMs = REPORTED_NUMBER_SPOOF_CLUSTER_HOURS * 60 * 60 * 1000;
  const silenceMs = REPORTED_NUMBER_SPOOF_SILENCE_DAYS * 24 * 60 * 60 * 1000;
  return last - first <= clusterMs && now.getTime() - last >= silenceMs;
}

/** One named informational signal; it does not affect the decision. */
export function spoofRiskSignal(summary: ReportedNumberSummary | null): PhoneReportSignal | null {
  return summary?.spoof_risk
    ? { code: 'PHONE_SPOOF_RISK', severity: 'info' }
    : null;
}
