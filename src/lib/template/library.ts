// The template library, and how it gets its first entries.
//
// An empty library is a product that can only warn. This file builds the library
// from messages we actually hold: the Moroccan corpus captured from public
// sources, and any message a person submitted with their consent. Each entry is
// the fingerprint of a real text, never of a description of a scam, so a match
// means "this is the same message shape as one we have seen", not "this sounds
// like something bad".
//
// A message that fingerprints the same as an entry is the same campaign and is
// not stored twice. That is what makes the family circle work: one sighting
// protects everyone, and the second sighting only confirms the first.

import { fingerprintOf, readSlots, type TemplateEntry } from './fingerprint.js';

export interface SeedMessage {
  text: string;
  /** Where it came from, kept so an entry can be traced back. */
  source: TemplateEntry['source'];
  /** The kind of scam the source says it is, when it says. */
  category?: string | null;
  /** When it was first seen, as the source records it. */
  at: string;
}

/** A library from seed messages: one entry per distinct fingerprint. */
export function buildLibrary(messages: SeedMessage[]): TemplateEntry[] {
  const library: TemplateEntry[] = [];
  const seen = new Set<string>();
  for (const message of messages) {
    if (!message.text || message.text.trim().length === 0) continue;
    const shape = readSlots(message.text);
    // A fingerprint with fewer than three filled slots is not a campaign: it is
    // a short message that happens to have a link in it.
    if (shape.filled < 3) continue;
    const fingerprint = fingerprintOf(shape);
    if (seen.has(fingerprint)) continue;
    seen.add(fingerprint);
    library.push({
      fingerprint,
      shape,
      source: message.source,
      category: message.category ?? null,
      firstSeen: message.at,
    });
  }
  return library;
}

/** How many distinct campaigns a library holds. */
export function librarySize(library: TemplateEntry[]): number {
  return new Set(library.map((entry) => entry.fingerprint)).size;
}
