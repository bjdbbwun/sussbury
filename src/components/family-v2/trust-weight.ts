// Family trust weighting, as the family screen uses it.
//
// The implementation moved to src/lib/block/family-weight.ts, because the API
// imports it and the serverless bundle carries the server graph only. This file
// stays so the screen's imports do not change, and it re-exports the one
// implementation rather than keeping a second copy.

export {
  FAMILY_REPORT_WEIGHT,
  familyReportsAloneAreEnough,
  weightedScore,
  type WeightedReport,
} from '../../lib/block/family-weight.js';
