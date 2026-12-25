// Family trust weighting, where the server can reach it.
//
// This file lives under src/lib because the API imports it: the serverless
// bundle carries the server graph only, and a module under src/components is not
// part of it. The component path re-exports these, so the screen and the server
// use one implementation and not two.

export interface WeightedReport {
  fromFamily: boolean;
  /** Time-decayed weight of the report itself, 0 to 1, from the registry. */
  weight: number;
}

/** One family report counts as this many stranger reports. */
export const FAMILY_REPORT_WEIGHT = 12;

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
