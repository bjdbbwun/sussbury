import type { Language } from '../i18n/copy.js';
import {
  multipleReportsSignal,
  reportedNumberSignal,
  type ReportedNumberSummary,
} from './number-registry.js';
import { phonePatternSignal } from './number-pattern.js';
import { spoofRiskSignal } from './number-spoof.js';

export type ReportVerdict = 'dangerous' | 'suspicious' | 'safe' | 'unknown';
export type PhoneReportSignalCode =
  | 'PHONE_REPORTED_SPAM'
  | 'PHONE_MULTIPLE_REPORTS'
  | 'PHONE_NUMBER_PATTERN_CONTEXT'
  | 'PHONE_SPOOF_RISK';

export interface PhoneReportSignal {
  code: PhoneReportSignalCode;
  severity: 'medium' | 'info';
  params?: Record<string, string | number>;
}

export interface NumberDecisionInput {
  baseVerdict: ReportVerdict;
  summary: ReportedNumberSummary | null;
  rawNumber: string;
  institutionalClaim: boolean;
  lookupUnavailable: boolean;
  language: Language | string;
}

export interface NumberDecision {
  verdict: ReportVerdict;
  signals: PhoneReportSignal[];
  riskScore: number;
  shouldRunAi: boolean;
}

/** Registry evidence can move a result to suspicious, never to dangerous. */
export function verdictWithReportedNumber(verdict: ReportVerdict, active: boolean): ReportVerdict {
  if (!active) return verdict;
  return verdict === 'dangerous' ? 'dangerous' : 'suspicious';
}

/** Combine named phone signals without letting context or spoof-risk alter severity. */
export function decideReportedNumber(input: NumberDecisionInput): NumberDecision {
  const signals = [
    reportedNumberSignal(input.summary, input.language),
    multipleReportsSignal(input.summary),
    phonePatternSignal({
      raw: input.rawNumber,
      institutionalClaim: input.institutionalClaim,
      hasSharedReport: Boolean(input.summary),
      language: input.language,
    }),
    spoofRiskSignal(input.summary),
  ].filter((signal): signal is PhoneReportSignal => signal !== null);

  const verdict = input.summary?.active
    ? verdictWithReportedNumber(input.baseVerdict, true)
    : input.lookupUnavailable && input.baseVerdict === 'safe'
      ? 'unknown'
      : input.baseVerdict;
  return {
    verdict,
    signals,
    riskScore: input.summary?.active ? 40 : 0,
    shouldRunAi: !input.summary?.active && !(input.lookupUnavailable && input.baseVerdict === 'safe'),
  };
}
