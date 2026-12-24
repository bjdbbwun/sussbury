import type { Language } from '../i18n/copy.js';
import type { PhoneReportSignal } from './number-decide.js';
import { reportedNumberCopyForCode } from './reported-number-copy.js';

export type PhonePatternContextCode = 'non_geographic_block' | 'repeated_digits' | 'sequential_digits' | 'foreign_number';

/** Recognize a number pattern for context only; this function never changes a verdict. */
export function phoneNumberPatternContext(raw: string): PhonePatternContextCode | null {
  const value = String(raw ?? '').trim();
  const digits = value.replace(/\D/g, '');
  const explicitInternational = value.startsWith('+') || /^00/.test(value);
  const internationalDigits = digits.startsWith('00') ? digits.slice(2) : digits;
  if (explicitInternational && !internationalDigits.startsWith('212') && internationalDigits.length >= 8 && internationalDigits.length <= 15) {
    return 'foreign_number';
  }
  let national = digits;
  if (national.startsWith('00212')) national = `0${national.slice(5)}`;
  else if (national.startsWith('212') && national.length === 12) national = `0${national.slice(3)}`;
  if (national.length !== 10 || national[0] !== '0') return null;

  // ANRT's 7 Nov 2025 allocation table explicitly identifies 08081 and 08082:
  // https://anrt.ma/sites/default/files/2025-11/Blocs%20de%20num%C3%A9ros%20par%20op%C3%A9rateur%20-%20Site%20Web%20-%20Ver.%20Fr%20-07.11.2025%20-.pdf
  if (/^0808[12]\d{5}$/.test(national)) return 'non_geographic_block';
  if (/^0[67](\d)\1{7}$/.test(national)) return 'repeated_digits';
  const subscriber = national.slice(1);
  if (/(?:01234567|12345678|23456789|98765432|87654321|76543210)/.test(subscriber)) {
    return 'sequential_digits';
  }
  return null;
}

/** Institutional-claim/report gate ensures a pattern alone never appears as a finding. */
export function phonePatternSignal(input: {
  raw: string;
  institutionalClaim: boolean;
  hasSharedReport: boolean;
  language: Language | string;
}): PhoneReportSignal | null {
  if (!input.institutionalClaim && !input.hasSharedReport) return null;
  const pattern = phoneNumberPatternContext(input.raw);
  if (!pattern) return null;
  return {
    code: 'PHONE_NUMBER_PATTERN_CONTEXT',
    severity: 'info',
    params: { pattern: reportedNumberCopyForCode(input.language).phonePatternContext(pattern) },
  };
}
