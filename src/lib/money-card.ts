// ---------------------------------------------------------------------------
// The money card, built from the response rather than by hand at each call site.
//
// The card is filled in three places: the deep link that opens a report page,
// the scan box when a person types a number or an account, and the report sheet.
// Each of them used to copy the fields it remembered, and one of them forgot
// `official` — so the registry line reached the API and never reached the
// screen. One mapping, used by all three, is the fix for that class of mistake.
// ---------------------------------------------------------------------------

import type { MoneyTarget } from './money-target.js';

/** A number an institution publishes for its customers. */
export interface OfficialNumber {
  institution: string;
  institutionAr: string;
  purpose: string;
  purposeAr: string;
  category?: string;
  source?: string;
}

export interface ReportedNumber {
  report_count: number;
  category: string;
  score: number;
  active: boolean;
  multiple_reports: boolean;
  spoof_risk: boolean;
}

export interface MoneyCardState {
  target: MoneyTarget;
  display: string;
  count: number;
  firstAt: string | null;
  lastAt: string | null;
  reasons: Record<string, number>;
  reportedNumber: ReportedNumber | null;
  spoofRisk: boolean;
  spoofNote: string | null;
  official: OfficialNumber | null;
}

/** What the money/check route answers. Every field is optional: the card is a
 *  report, and a missing field must never stop it from drawing. */
export interface MoneyCheckResponse {
  kind?: string;
  value?: string;
  display?: string;
  reports?: { count?: number; firstAt?: string | null; lastAt?: string | null; reasons?: Record<string, number> } | null;
  reportedNumber?: ReportedNumber | null;
  spoofRisk?: boolean;
  spoofNote?: string | null;
  official?: OfficialNumber | null;
}

/**
 * Read a money/check response into the card's state.
 *
 * `official` is carried through exactly as the server sent it, including its
 * absence: a card that says "official" when the registry has nothing is worse
 * than a card that says nothing at all.
 */
export function moneyCardFromResponse(
  data: MoneyCheckResponse | null | undefined,
  target: MoneyTarget,
  fallbackDisplay: string,
): MoneyCardState {
  const official = data?.official ?? null;
  return {
    target,
    display: data?.display ?? fallbackDisplay,
    count: Number(data?.reports?.count ?? 0),
    firstAt: data?.reports?.firstAt ?? null,
    lastAt: data?.reports?.lastAt ?? null,
    reasons: data?.reports?.reasons ?? {},
    reportedNumber: data?.reportedNumber ?? null,
    spoofRisk: Boolean(data?.spoofRisk ?? data?.reportedNumber?.spoof_risk),
    spoofNote: data?.spoofNote ?? (data?.reportedNumber?.spoof_risk ? 'PHONE_SPOOF_RISK' : null),
    official: official && official.institution ? official : null,
  };
}
