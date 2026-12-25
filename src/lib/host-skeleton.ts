// ---------------------------------------------------------------------------
// Reading a host the way a person sees it.
//
// A domain is ASCII on the wire. "аpple.com" with a Cyrillic а is sent as
// xn--pple-43d.com, and "attijari-secure.com" with a zero-width space in it is
// a different string from the one a reader sees. No rule that compares Latin
// letters to a host will find the brand in either of them, so a scammer changes
// one character and the lookalike test stops seeing anything.
//
// This file answers two questions about a host:
//   - which characters can a reader not see at all? (stripInvisible)
//   - what does this host look like once punycode is decoded and the letters
//     that only look different are read as the Latin letter they imitate?
//     (hostSkeleton)
//
// The skeleton is deliberately small. It covers the scripts that are actually
// used to imitate the Latin names this engine knows: Cyrillic, Greek, a few
// Latin letters outside ASCII, and the Arabic-Indic digits. No Arabic letter is
// mapped onto a Latin one: the shapes are not close enough for a reliable
// match, and a wrong match there would condemn a real Arabic domain. Arabic
// spelling variants are normalised instead, so two spellings of the same name
// compare equal.
//
// Punycode is decoded here rather than through node:url, because this module is
// reachable from the browser bundle and a node: import would break that build.
// The decoder is RFC 3492, the same one the browser and the resolver use; the
// tests check it against node's own domainToUnicode.
// ---------------------------------------------------------------------------

/**
 * Characters that take up no room on the screen: soft hyphen, zero-width
 * space/non-joiner/joiner, the bidi controls, the word joiner and its
 * neighbours, variation selectors, and the tag characters. A URL carrying one
 * of these is a URL a person reads as something else, so they are removed
 * before anything is compared.
 */
const INVISIBLE =
  /[\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\u206A-\u206F\u3164\uFE00-\uFE0F\uFEFF\uFFF9-\uFFFB\u{E0000}-\u{E007F}]/gu;

export function stripInvisible(text: string): string {
  return (text ?? '').replace(INVISIBLE, '');
}

// --- RFC 3492 -------------------------------------------------------------

const BASE = 36;
const TMIN = 1;
const TMAX = 26;
const SKEW = 38;
const DAMP = 700;
const INITIAL_BIAS = 72;
const INITIAL_N = 0x80;

function adapt(delta: number, numPoints: number, firstTime: boolean): number {
  let value = firstTime ? Math.floor(delta / DAMP) : delta >> 1;
  value += Math.floor(value / numPoints);
  let offset = 0;
  while (value > ((BASE - TMIN) * TMAX) >> 1) {
    value = Math.floor(value / (BASE - TMIN));
    offset += BASE;
  }
  return Math.floor(offset + ((BASE - TMIN + 1) * value) / (value + SKEW));
}

function digitValue(code: number): number {
  if (code >= 0x30 && code <= 0x39) return code - 22; // 0-9 -> 26-35
  if (code >= 0x41 && code <= 0x5a) return code - 0x41; // A-Z -> 0-25
  if (code >= 0x61 && code <= 0x7a) return code - 0x61; // a-z -> 0-25
  return BASE;
}

/** One punycode label, without its xn-- prefix, as the text it stands for. */
function decodePunycodeLabel(label: string): string | null {
  const output: number[] = [];
  let index = 0;
  let n = INITIAL_N;
  let bias = INITIAL_BIAS;
  let basic = label.lastIndexOf('-');
  if (basic < 0) basic = 0;
  for (let position = 0; position < basic; position += 1) {
    const code = label.charCodeAt(position);
    if (code >= 0x80) return null;
    output.push(code);
  }
  for (let position = basic > 0 ? basic + 1 : 0; position < label.length; ) {
    const previous = index;
    let weight = 1;
    for (let k = BASE; ; k += BASE) {
      if (position >= label.length) return null;
      const digit = digitValue(label.charCodeAt(position));
      position += 1;
      if (digit >= BASE) return null;
      index += digit * weight;
      const threshold = k <= bias ? TMIN : k >= bias + TMAX ? TMAX : k - bias;
      if (digit < threshold) break;
      weight *= BASE - threshold;
      if (!Number.isSafeInteger(index) || !Number.isSafeInteger(weight)) return null;
    }
    const count = output.length + 1;
    bias = adapt(index - previous, count, previous === 0);
    n += Math.floor(index / count);
    index %= count;
    if (n > 0x10ffff) return null;
    output.splice(index, 0, n);
    index += 1;
  }
  try {
    return String.fromCodePoint(...output);
  } catch {
    return null;
  }
}

/** Every xn-- label in a host, decoded. A label that does not decode is kept. */
export function decodeHostPunycode(host: string): string {
  if (!host.includes('xn--')) return host;
  return host
    .split('.')
    .map((label) => {
      if (!label.startsWith('xn--')) return label;
      const decoded = decodePunycodeLabel(label.slice(4));
      return decoded ?? label;
    })
    .join('.');
}

/**
 * Letters that are drawn the same as a Latin letter. Each entry is
 * [looks-like, read-as], written in lowercase because the skeleton lowercases
 * first. Built by hand from the Unicode confusables data for the scripts that
 * appear in lookalike domains; anything not listed is left alone.
 */
const CONFUSABLES: ReadonlyArray<readonly [string, string]> = [
  // Cyrillic
  ['а', 'a'], ['в', 'b'], ['е', 'e'], ['ё', 'e'], ['к', 'k'], ['м', 'm'], ['н', 'h'],
  ['о', 'o'], ['р', 'p'], ['с', 'c'], ['т', 't'], ['у', 'y'], ['х', 'x'], ['ѕ', 's'],
  ['і', 'i'], ['ї', 'i'], ['ј', 'j'], ['һ', 'h'], ['ԁ', 'd'], ['ԛ', 'q'], ['ԝ', 'w'],
  ['ӏ', 'l'], ['ү', 'y'], ['ұ', 'y'], ['ѵ', 'v'], ['ԍ', 'g'],
  // Greek
  ['α', 'a'], ['β', 'b'], ['γ', 'y'], ['ε', 'e'], ['ι', 'i'], ['κ', 'k'], ['ν', 'v'],
  ['ο', 'o'], ['ρ', 'p'], ['σ', 'o'], ['τ', 't'], ['υ', 'u'], ['χ', 'x'], ['ω', 'w'],
  ['ϲ', 'c'], ['ϵ', 'e'], ['ϳ', 'j'], ['ϱ', 'p'],
  // Latin letters that are not the letter they are read as
  ['ı', 'i'], ['ȷ', 'j'], ['ɑ', 'a'], ['ſ', 's'], ['ʟ', 'l'], ['ʏ', 'y'], ['ɡ', 'g'],
  ['ᴏ', 'o'], ['ᴜ', 'u'], ['ᴠ', 'v'], ['ᴡ', 'w'], ['ᴢ', 'z'], ['ᴍ', 'm'], ['ᴋ', 'k'],
  ['ᴄ', 'c'], ['ᴅ', 'd'], ['ᴇ', 'e'], ['ʜ', 'h'], ['ɪ', 'i'], ['ɴ', 'n'], ['ʀ', 'r'],
  ['ᴛ', 't'],
  // Arabic-Indic and Eastern Arabic-Indic digits
  ['٠', '0'], ['١', '1'], ['٢', '2'], ['٣', '3'], ['٤', '4'],
  ['٥', '5'], ['٦', '6'], ['٧', '7'], ['٨', '8'], ['٩', '9'],
  ['۰', '0'], ['۱', '1'], ['۲', '2'], ['۳', '3'], ['۴', '4'],
  ['۵', '5'], ['۶', '6'], ['۷', '7'], ['۸', '8'], ['۹', '9'],
  // Arabic spelling variants, so two spellings of one name compare equal.
  // Letters only: no Arabic letter is read as a Latin one. The hamza and maddah
  // forms need no entry: NFKD splits them into the bare letter plus a mark, and
  // the mark is dropped.
  ['ى', 'ي'], ['ئ', 'ي'], ['ؤ', 'و'], ['ة', 'ه'], ['ە', 'ه'], ['ک', 'ك'], ['ی', 'ي'],
];

const CONFUSABLE_MAP = new Map<string, string>(
  CONFUSABLES.map(([from, to]) => [from.normalize('NFKD'), to] as [string, string]),
);

const COMBINING_MARKS = /\p{Mn}/gu;

/**
 * The host as a person reads it: punycode decoded, accents and marks dropped,
 * and every letter that only looks different written as the letter it imitates.
 * Punctuation and dots are left in place, so a caller can still split labels.
 */
export function hostSkeleton(host: string): string {
  let value = stripInvisible(host ?? '').trim().toLowerCase().replace(/\.$/, '');
  if (!value) return '';
  // A label the wire carries as xn--pple-43d is аpple to the reader.
  value = decodeHostPunycode(value);
  // NFKD turns fullwidth letters and presentation forms into their plain
  // equivalents; the marks that follow are decoration on a letter, not a
  // different letter.
  value = value.normalize('NFKD').replace(COMBINING_MARKS, '');
  let out = '';
  for (const character of value) {
    out += CONFUSABLE_MAP.get(character) ?? character;
  }
  return out;
}

/** The same reading, for a title or any other short string of words. */
export function textSkeleton(text: string): string {
  return hostSkeleton(text);
}
