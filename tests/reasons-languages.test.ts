import test from 'node:test';
import assert from 'node:assert/strict';

import { TEMPLATES, renderReasons } from '../src/lib/reasons.ts';

// A code missing in a language is not a crash: renderReasons falls back to the
// English sentence, so a Spanish or German reader gets a verdict with an English
// reason under it and nothing complains. These tests walk all six languages and
// fail on the gap itself, and on a translation that lost or renamed a
// placeholder the engine fills.

const LANGUAGE_KEYS = ['ar', 'fr', 'es', 'de', 'nl'] as const;
const LANGUAGE_NAMES = ['Arabic', 'French', 'Spanish', 'German', 'Dutch'] as const;

const EN = TEMPLATES.en;
const CODES = Object.keys(EN).sort();

const PLACEHOLDER = /\{(\w+)\}/g;
const placeholders = (template: string): string[] =>
  [...template.matchAll(PLACEHOLDER)].map((match) => match[1]).sort();

test('the English table is the reference and is not empty', () => {
  assert.ok(CODES.length > 0);
  for (const code of CODES) assert.ok(EN[code].trim().length > 0, `${code} is empty in English`);
});

test('every language carries every code the engine can return', () => {
  for (const [index, key] of LANGUAGE_KEYS.entries()) {
    const name = LANGUAGE_NAMES[index];
    const table = TEMPLATES[key];
    const missing = CODES.filter((code) => !(code in table));
    assert.deepEqual(missing, [], `${name} is missing ${missing.length} codes: ${missing.join(', ')}`);
    const extra = Object.keys(table).filter((code) => !(code in EN));
    assert.deepEqual(extra, [], `${name} has codes English does not: ${extra.join(', ')}`);
  }
});

test('every sentence is written in its own language, never left in English', () => {
  for (const [index, key] of LANGUAGE_KEYS.entries()) {
    const name = LANGUAGE_NAMES[index];
    const same = CODES.filter((code) => TEMPLATES[key][code] === EN[code]);
    assert.deepEqual(same, [], `${name} still holds the English sentence for: ${same.join(', ')}`);
    const blank = CODES.filter((code) => !TEMPLATES[key][code].trim());
    assert.deepEqual(blank, [], `${name} has an empty sentence for: ${blank.join(', ')}`);
  }
});

test('each translation fills the same placeholders as its English original', () => {
  for (const [index, key] of LANGUAGE_KEYS.entries()) {
    const name = LANGUAGE_NAMES[index];
    for (const code of CODES) {
      assert.deepEqual(
        placeholders(TEMPLATES[key][code]),
        placeholders(EN[code]),
        `${name} ${code} has different placeholders from the English`,
      );
    }
  }
});

test('every code renders in every language without falling back to English', () => {
  for (const [index, key] of LANGUAGE_KEYS.entries()) {
    const name = LANGUAGE_NAMES[index];
    for (const code of CODES) {
      const english = renderReasons([{ code, severity: 'info' }], 'English');
      assert.equal(english.length, 1, `${code} does not render in English`);
      const rendered = renderReasons([{ code, severity: 'info' }], name);
      assert.equal(rendered.length, 1, `${code} renders nothing in ${name}`);
      assert.notEqual(rendered[0], english[0], `${code} falls back to English in ${name}`);
    }
  }
});

test('a message verdict carries a Spanish, German and Dutch reason', () => {
  // The message-level codes are the ones that used to land on English: a check
  // that matched a message rule had no sentence in these three languages.
  const params = { number: '+212522000000', institution: 'Attijariwafa Bank', purpose: 'the official line' };
  assert.match(renderReasons([{ code: 'MSG_CREDENTIAL_ASK', severity: 'high' }], 'Spanish')[0], /contraseña/);
  assert.match(renderReasons([{ code: 'MSG_CREDENTIAL_ASK', severity: 'high' }], 'German')[0], /Passwort/);
  assert.match(renderReasons([{ code: 'MSG_CREDENTIAL_ASK', severity: 'high' }], 'Dutch')[0], /wachtwoord/);
  assert.match(
    renderReasons([{ code: 'PHONE_OFFICIAL_CHANNEL', severity: 'info', params }], 'German')[0],
    /\+212522000000/,
  );
});
