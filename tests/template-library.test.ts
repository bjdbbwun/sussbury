// The seed library: built from real messages, one entry per campaign.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { buildLibrary, librarySize } from '../src/lib/template/library.ts';
import { matchLibrary } from '../src/lib/template/fingerprint.ts';

const corpus = JSON.parse(readFileSync(new URL('./fixtures/ma-scam-corpus.json', import.meta.url), 'utf8')) as {
  items: Array<{ id: string; text: string; theme: string; source: string; source_date: string }>;
};

const seeds = corpus.items.map((item) => ({
  text: item.text,
  source: 'radar' as const,
  category: item.theme,
  at: item.source_date,
}));

test('the corpus builds a library of distinct campaigns', () => {
  const library = buildLibrary(seeds);
  assert.ok(library.length > 0);
  assert.equal(library.length, librarySize(library));
  for (const entry of library) {
    assert.ok(entry.shape.filled >= 3, `${entry.fingerprint} has too few slots`);
  }
});

test('the same message twice is one entry', () => {
  const twice = buildLibrary([seeds[0], seeds[0]]);
  assert.equal(twice.length, 1);
});

test('a new bank scam matches the bank campaigns in the library', () => {
  const library = buildLibrary(seeds);
  const fresh = "CIH Bank : une connexion suspecte a été détectée sur votre compte. Sécurisez votre compte immédiatement : cih-securite.xyz/verif";
  const match = matchLibrary(fresh, library);
  assert.ok(match, 'a fresh CIH message should match a CIH campaign');
  assert.ok(match.similarity >= 0.65, `similarity was ${match.similarity}`);
});

test('an ordinary message matches nothing in the library', () => {
  const library = buildLibrary(seeds);
  assert.equal(matchLibrary('salam mama, ghada nji 3andek f 7 w njib lhout', library), null);
  assert.equal(matchLibrary("Bonjour, rappel de votre rendez-vous chez le docteur demain à 16h30", library), null);
});
