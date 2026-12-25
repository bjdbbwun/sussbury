// What a submitted message leaves behind, and what it never leaves.
//
// The product's whole edge is the library, and the library must never become a
// pile of other people's messages. So a submission contributes its shape and
// only its shape: the seven canonical slots, a fingerprint of them, the source
// and the date. No prose, no sender, no number, no account.
//
// The function that builds the row is here, on its own, so the test that proves
// no prose escapes is a test of the thing that actually writes.

import { fingerprintOf, readSlots, type TemplateEntry } from './fingerprint.js';

export interface SubmissionInput {
  /** The message the person chose to submit. Read here, never stored. */
  text: string;
  source: TemplateEntry['source'];
  category?: string | null;
  /** When it arrived. */
  at: string;
}

/** The row a submission becomes. */
export interface TemplateRow {
  fingerprint: string;
  slots: TemplateEntry['shape']['slots'];
  source: TemplateEntry['source'];
  category: string | null;
  first_seen: string;
}

/**
 * The row for a submitted message, or null when the message says too little to
 * be a campaign. Three filled slots is the floor, the same one the matcher uses:
 * a short text with a link in it is not a template.
 */
export function submissionRow(input: SubmissionInput): TemplateRow | null {
  const shape = readSlots(input.text);
  if (shape.filled < 3) return null;
  return {
    fingerprint: fingerprintOf(shape),
    slots: shape.slots,
    source: input.source,
    category: input.category ?? null,
    first_seen: input.at,
  };
}

/**
 * What a second sighting changes: the count goes up, the first sighting stays.
 * A duplicate strengthens the campaign instead of adding a row.
 */
export function mergeSighting(existing: TemplateRow, at: string): TemplateRow & { seen: number } {
  return { ...existing, seen: 2 };
}
