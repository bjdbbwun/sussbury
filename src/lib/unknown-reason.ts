// Why a check came back without a verdict.
//
// «تعذّر التحقق» is an honest answer, but on its own it leaves the person with
// no idea whether the app failed or the day ran out. The scan stores the reason
// codes it used; when the reason is that the automated verification set aside
// for today is used up, the screen says so in one sentence, in the app's
// Arabic, and never hints that the check was clean.

import { renderStoredExplanation } from './reasons';

/** The code the model layer records when today's automated reads are spent. */
export const DAILY_CAP_CODE = 'AI_DAILY_CAP';

/** The codes in a stored explanation, e.g. "MSG_LINK; AI_DAILY_CAP". */
export function storedCodes(explanation: string | null | undefined): string[] {
  if (typeof explanation !== 'string' || !explanation.trim()) return [];
  return explanation
    .split(';')
    .map((part) => part.trim().split(/\s+/)[0])
    .filter(Boolean);
}

export function ranOutOfAutomatedChecks(explanation: string | null | undefined): boolean {
  return storedCodes(explanation).includes(DAILY_CAP_CODE);
}

/**
 * The sentence under an unknown verdict, or null when the reason is something
 * else. Only the day's spent budget gets a sentence here: the other unknown
 * reasons already carry their own line through the reasons table.
 */
export function unknownReasonLine(explanation: string | null | undefined, language: string): string | null {
  if (!ranOutOfAutomatedChecks(explanation)) return null;
  const sentence = renderStoredExplanation(DAILY_CAP_CODE, language, 1);
  return sentence || null;
}
