// Family trust weighting.
//
// A stranger's report is one report. A report from someone in your own circle
// is a person you know saying "this reached me". The registry already counts
// reports with a half-life; this module says what one family report is worth
// relative to a stranger's, and never pretends it is proof.

/** One family report counts as this many stranger reports. */
export const FAMILY_REPORT_WEIGHT = 12;

export interface WeightedReport {
  fromFamily: boolean;
  /** Time-decayed weight of the report itself, 0 to 1, from the registry. */
  weight: number;
}

/** The score contribution of a set of reports, family reports multiplied. */
export function weightedScore(reports: WeightedReport[]): number {
  let total = 0;
  for (const report of reports) {
    const weight = Number.isFinite(report.weight) ? Math.max(0, Math.min(1, report.weight)) : 0;
    total += weight * (report.fromFamily ? FAMILY_REPORT_WEIGHT : 1);
  }
  return total;
}

/** Whether family reports alone carry a number over the spam threshold. */
export function familyReportsAloneAreEnough(reports: WeightedReport[], threshold: number): boolean {
  return weightedScore(reports.filter((report) => report.fromFamily)) >= threshold;
}
