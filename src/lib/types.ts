import type { ChipTone } from '../ui';

export type Verdict = 'safe' | 'suspicious' | 'dangerous' | 'unknown';

export interface ScanRow {
  id: string;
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
}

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
}

export function verdictMeta(
  verdict: Verdict,
  riskLevel: string | null | undefined,
  copy: VerdictWords,
  line: { safe: string; dangerous: string; unknown: string },
  kind: 'url' | 'wallet' | 'message' | 'file' = 'url',
): VerdictMeta {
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
      return { label: copy.unknown, next: copy.nextUnknown, line: line.unknown, tone: 'unknown' };
  }
}
