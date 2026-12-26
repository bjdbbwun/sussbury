import { localeFor } from './ago.js';

// A timestamp belongs to the reader's language. In Arabic the date is written
// in the Moroccan order with Western digits (the digits Morocco uses) and the
// Arabic morning/evening marker, so a row never mixes an Arabic sentence with
// an English date.
export function formatWhen(value: Date | string, language: string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(localeFor(language), {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

// A day without a clock, for the copy that only names the date.
export function formatDay(value: Date | string, language: string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(localeFor(language), { year: 'numeric', month: '2-digit', day: '2-digit' });
}
