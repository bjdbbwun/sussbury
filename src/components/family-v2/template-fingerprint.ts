// Template fingerprint, across the circle.
//
// A scam is not a number and not a domain: it is a shape. "Your parcel is held,
// pay the fee at ..." arrives from a new number every week, and the words stay
// the same. So a message is reduced to a fingerprint of its shape - the letters
// it uses, ignoring digits, links and spacing - and two messages with the same
// fingerprint are the same template.
//
// This module is the fingerprint alone. It reads nothing and writes nothing:
// the caller hands it texts and gets matches back.

/** How many consecutive letters make one shingle. Four survives typos and word swaps. */
export const TEMPLATE_SHINGLE = 4;

/** Two messages match when they share this share of their shingles. */
export const TEMPLATE_MATCH_THRESHOLD = 0.55;

/** Normalise a message down to the letters that carry its shape. */
export function templateShape(text: string): string {
  return text
    .toLowerCase()
    // A link is not the template: the same scam uses a new domain every day.
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/www\.\S+/g, ' ')
    // Numbers change per message (an amount, an order, a phone).
    .replace(/[\d\u0660-\u0669\u06F0-\u06F9]+/g, ' ')
    // Arabic diacritics and tatweel carry no meaning for the shape.
    .replace(/[\u064B-\u0652\u0640]/g, '')
    // Everything that is not a letter of either script.
    .replace(/[^\p{L}]+/gu, ' ')
    .trim();
}

/** The set of shingles the message is made of. */
export function templateShingles(text: string): Set<string> {
  const shape = templateShape(text);
  const letters = shape.replace(/\s+/g, '');
  const out = new Set<string>();
  if (letters.length < TEMPLATE_SHINGLE) {
    if (letters.length > 0) out.add(letters);
    return out;
  }
  for (let i = 0; i + TEMPLATE_SHINGLE <= letters.length; i += 1) {
    out.add(letters.slice(i, i + TEMPLATE_SHINGLE));
  }
  return out;
}

/** Jaccard overlap of two shingle sets, 0 to 1. */
export function templateSimilarity(left: Set<string>, right: Set<string>): number {
  if (left.size === 0 || right.size === 0) return 0;
  let shared = 0;
  for (const shingle of left) if (right.has(shingle)) shared += 1;
  const union = left.size + right.size - shared;
  return union === 0 ? 0 : shared / union;
}

export interface CircleMessage {
  memberId: string;
  text: string;
  at: string;
}

export interface TemplateMatch {
  memberId: string;
  at: string;
  similarity: number;
}

/**
 * The same template, already seen on another member of the circle.
 *
 * A match is evidence of a shared template, not of guilt: the caller decides
 * what to say about it, and this module never claims more than the overlap.
 */
export function matchesInCircle(
  text: string,
  others: CircleMessage[],
  threshold = TEMPLATE_MATCH_THRESHOLD,
): TemplateMatch[] {
  const mine = templateShingles(text);
  const best = new Map<string, TemplateMatch>();
  for (const other of others) {
    if (!other.text || !other.text.trim()) continue;
    const similarity = templateSimilarity(mine, templateShingles(other.text));
    if (similarity < threshold) continue;
    const current = best.get(other.memberId);
    if (!current || similarity > current.similarity) {
      best.set(other.memberId, { memberId: other.memberId, at: other.at, similarity });
    }
  }
  return [...best.values()].sort((left, right) => right.similarity - left.similarity);
}
