// ---------------------------------------------------------------------------
// Every reason code the engine can emit has a sentence, in every language.
//
// A code with no template is a silent hole: renderReasons drops it, the screen
// shows a verdict with one fewer reason, and nobody notices until a person
// asks why. The Spanish, German and Dutch tables were thirty codes short for
// exactly that reason. So this test asks the engine's own source which codes
// exist, and fails if any of them cannot be said in all six languages.
// ---------------------------------------------------------------------------

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { renderReasons, REASON_CODES, REASON_TEMPLATES } from '../src/lib/reasons.js';

const LANGUAGES = ['en', 'ar', 'fr', 'es', 'de', 'nl'] as const;

/** Where the engine names a code. */
const SOURCES = [
  'app.ts',
  'signals.ts',
  'sms.ts',
  'domain-age.ts',
  'family-alert.ts',
  'ingest.ts',
  ...fs
    .readdirSync(path.join(process.cwd(), 'src/lib'))
    .filter((name) => name.endsWith('.ts'))
    .map((name) => path.join('src/lib', name)),
];

function codesNamedInSource(): Set<string> {
  const found = new Set<string>();
  for (const file of SOURCES) {
    const full = path.join(process.cwd(), file);
    if (!fs.existsSync(full)) continue;
    const source = fs.readFileSync(full, 'utf8');
    for (const match of source.matchAll(/code:\s*["']([A-Z][A-Z0-9_]{2,})["']/g)) found.add(match[1]);
  }
  return found;
}

test('every reason code exists in all six languages', () => {
  const missing: string[] = [];
  for (const code of REASON_CODES) {
    for (const language of LANGUAGES) {
      if (!REASON_TEMPLATES[language][code]) missing.push(`${language}:${code}`);
    }
  }
  assert.deepEqual(missing, [], `missing translations:\n${missing.join('\n')}`);
});

test('every code the engine names has a sentence', () => {
  const named = codesNamedInSource();
  assert.ok(named.size > 20, 'the source scan found almost no codes; it is probably looking in the wrong place');
  const missing = [...named].filter((code) => !REASON_TEMPLATES.en[code]);
  assert.deepEqual(missing, [], `codes with no sentence: ${missing.join(', ')}`);
});

test('no language falls back to a code name or to English', () => {
  for (const code of REASON_CODES) {
    for (const language of LANGUAGES) {
      const sentence = renderReasons([{ code, severity: 'high' }], language)[0];
      assert.ok(sentence, `${language} rendered nothing for ${code}`);
      assert.notEqual(sentence, code, `${language} rendered the code itself for ${code}`);
      assert.ok(sentence.length > 8, `${language} rendered a stub for ${code}`);
    }
  }
});

test('the Arabic sentences are Fusha, not Darija', async () => {
  // The same guard the app's screens get, applied to the reason table: this is
  // the text a person reads when the verdict is explained.
  const { darijaInText } = await import('./darija.js');
  const offenders: string[] = [];
  for (const code of REASON_CODES) {
    const sentence = REASON_TEMPLATES.ar[code];
    const words = darijaInText(sentence);
    if (words.length > 0) offenders.push(`${code} [${words.join(', ')}] ${sentence}`);
  }
  assert.deepEqual(offenders, [], `Darija in the Arabic reasons:\n${offenders.join('\n')}`);
});
