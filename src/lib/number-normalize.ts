import { readMoneyTarget } from './money-target.js';

/** Normalize only Moroccan mobile targets. Fixed lines and service numbers are not reportable. */
export function normalizeReportedPhone(raw: string): string | null {
  const target = readMoneyTarget(raw);
  return target?.kind === 'phone' && /^\+212[67]\d{8}$/.test(target.value)
    ? target.value
    : null;
}
