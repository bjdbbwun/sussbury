import type { ChipTone } from '../ui';

export type Verdict = 'safe' | 'suspicious' | 'dangerous' | 'unknown';

export interface ScanRow {
  id: string;
  /** What was checked: 'url', 'message', 'image' or 'crypto_wallet'. */
  content_type: string | null;
  /** True when this scan told the person's family circle by itself. */
  family_notified: boolean | null;
  content_preview: string | null;
  verdict: Verdict;
  risk_level: string | null;
  threat_type: string | null;
  processing_status: string | null;
  risk_score: number | null;
  explanation: string | null;
  /** Marked by the person to keep. */
  saved: boolean | null;
  created_at: string;
  timestamp: Date;
  risk: 'Low' | 'Medium' | 'High';
}

export type { ScanSignal } from './reasons';
import type { ScanSignal } from './reasons';

export interface CheckResult {
  verdict: Verdict;
  riskScore: number | null;
  /** The engine's own level, when it sent one. "Critical" is only ever shown
      when the engine said critical; the screen does not upgrade a verdict. */
  riskLevel?: string | null;
  reasons: string[];
  notes: string[];
  checkedAt: Date;
  url: string;
  signals?: ScanSignal[];
  kind?: 'url' | 'wallet' | 'message' | 'file';
  phone?: { code: string; params: Record<string, string> } | null;
  /** A shared, recent report about the sender number. The number itself is not retained in scan history. */
  reportedNumber?: { report_count: number; category: string; score: number; active: boolean; multiple_reports: boolean; spoof_risk: boolean } | null;
  redirects?: string[];
  /**
   * Who decided a safe verdict. 'model' means the rules were undecided and only
   * the model found nothing, which may not use the word "safe".
   */
  basis?: 'rules' | 'model' | null;
  /** The model that answered, when one did. Null means the rules alone. */
  aiModel?: string | null;
  /** What the model layer did, so the card can say whether the check ran. */
  aiStatus?: 'decided' | 'undecided' | 'unavailable' | 'capped' | 'skipped' | null;
  /** True when a dangerous scan told the person's family circle by itself. */
  familyNotified?: boolean;
}

import { cardStateFor } from './verdict-card';

export function rowRisk(riskLevel: string | null): 'Low' | 'Medium' | 'High' {
  if (riskLevel === 'high' || riskLevel === 'critical') return 'High';
  if (riskLevel === 'medium') return 'Medium';
  return 'Low';
}

export interface VerdictMeta {
  label: string;
  line: string;
  next: string;
  tone: ChipTone;
  /** Set when a model, not a rule, produced the finding: the card says so. */
  estimate?: string;
}

/**
 * The four levels the brief asks for, mapped onto what the engine actually
 * returns: critical only when the engine says critical, high risk for a
 * dangerous verdict, and "could not verify" when nothing was verified. The
 * label is always a word, never a colour alone.
 */
export interface VerdictWords {
  safe: string;
  suspicious: string;
  dangerous: string;
  unknown: string;
  highRisk: string;
  critical: string;
  nextSafe: string;
  nextSuspicious: string;
  nextDangerous: string;
  nextDangerousMessage: string;
  nextUnknown: string;
  /** The calm green card when only a model found nothing, never the word safe. */
  noKnownSign: string;
  /** The green word: the domain is proven to belong to the name it carries. */
  verified: string;
  /** The grey word: the rules read it and found no evidence either way. */
  nothingFound: string;
  /** Said next to a finding a model produced, not a rule. */
  estimate: string;
  /** A message the engine read and found nothing in. */
  nothingSuspicious: string;
  /** A message nobody could confirm. */
  unsure: string;
  nextUnsure: string;
}

export function verdictMeta(
  verdict: Verdict,
  riskLevel: string | null | undefined,
  copy: VerdictWords,
  line: { safe: string; dangerous: string; unknown: string; unsure?: string; noKnownSign?: string },
  kind: 'url' | 'wallet' | 'message' | 'file' | 'image' | 'phone' = 'url',
  basis: 'rules' | 'model' | null = 'rules',
  aiStatus: 'decided' | 'undecided' | 'unavailable' | 'capped' | 'skipped' | null = null,
  verified = false,
): VerdictMeta {
  // The word is chosen in one place, outside this component, so the rule that a
  // green card needs a proven domain behind it can be tested alone.
  const state = cardStateFor({ verdict, basis, kind, aiStatus, verified });
  // A finding a model produced is an estimate, and the card says the word next
  // to it. A sentence that came from a measurement and a sentence that came
  // from a reading must not look the same on the screen.
  const estimate = basis === 'model' ? copy.estimate : undefined;

  if (state.label === 'verified') {
    return { label: copy.verified, next: copy.nextSafe, line: line.safe, tone: 'safe', estimate };
  }
  if (state.label === 'nothingFound') {
    // Grey, and it says what was actually established: our search found nothing,
    // which is not the same claim as the site being clear.
    return { label: copy.nothingFound, next: copy.nextUnsure, line: '', tone: 'unknown', estimate };
  }

  switch (verdict) {
    case 'safe':
      // Only a proven domain reaches here, and it left above as «verified».
      return { label: copy.verified, next: copy.nextSafe, line: line.safe, tone: 'safe', estimate };
    case 'suspicious':
      return { label: copy.suspicious, next: copy.nextSuspicious, line: '', tone: 'suspicious', estimate };
    case 'dangerous':
      return {
        label: riskLevel === 'critical' ? copy.critical : copy.highRisk,
        next: kind === 'message' ? copy.nextDangerousMessage : copy.nextDangerous,
        line: line.dangerous,
        tone: 'danger',
        estimate,
      };
    default:
      if (state.label === 'nothingSuspicious') {
        return {
          label: copy.nothingSuspicious,
          next: copy.nextUnsure,
          line: '',
          tone: 'unknown',
        };
      }
      if (state.label === 'unsure') {
        return {
          label: copy.unsure,
          next: copy.nextUnsure,
          line: line.unsure ?? line.unknown,
          tone: 'unknown',
        };
      }
      return { label: copy.unknown, next: copy.nextUnknown, line: line.unknown, tone: 'unknown' };
  }
}
