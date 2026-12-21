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
  kind: 'url' | 'wallet' | 'message' | 'file' = 'url',
  basis: 'rules' | 'model' | null = 'rules',
  aiStatus: 'decided' | 'undecided' | 'unavailable' | 'capped' | 'skipped' | null = null,
): VerdictMeta {
  // The word is chosen in one place, outside this component, so the rule that a
  // green card with the word "safe" needs a rule behind it can be tested alone.
  const state = cardStateFor({ verdict, basis, kind, aiStatus });

  if (state.label === 'noKnownSign') {
    return {
      label: copy.noKnownSign,
      next: copy.nextSafe,
      line: line.noKnownSign ?? line.safe,
      // The calm treatment stays: nothing known is wrong. Only the word changes,
      // because the evidence behind it is thinner than a rule's.
      tone: 'safe',
    };
  }

  switch (verdict) {
    case 'safe':
      return { label: copy.safe, next: copy.nextSafe, line: line.safe, tone: 'safe' };
    case 'suspicious':
      return { label: copy.suspicious, next: copy.nextSuspicious, line: '', tone: 'suspicious' };
    case 'dangerous':
      return {
        label: riskLevel === 'critical' ? copy.critical : copy.highRisk,
        next: kind === 'message' ? copy.nextDangerousMessage : copy.nextDangerous,
        line: line.dangerous,
        tone: 'danger',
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
