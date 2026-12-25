// A host or a link, written so a line break lands on a dot.
//
// A long host in a narrow row used to be cut wherever the box ended, which put
// the break inside a word («attijariwafa-bank.secur / e-login.ma») and read as a
// typo rather than as a layout. A zero-width space after every dot gives the
// line the only break points a link has, and the stored value never changes:
// this is a display string, made at render time.
const ZWSP = '\u200B';

/** The same link, with a break allowed after each dot and each slash. */
export function linkForDisplay(value: string): string {
  return String(value ?? '').replace(/([./])/g, `$1${ZWSP}`);
}

/** True when the text is an address rather than a sentence. */
export function looksLikeAddress(value: string): boolean {
  const text = String(value ?? '').trim();
  return text.length > 0 && !/\s/.test(text) && /^[^\s/]+\.[^\s/]{2,}/.test(text);
}
