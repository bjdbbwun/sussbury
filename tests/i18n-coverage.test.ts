// Six languages, and nothing less in any of them.
//
// The app shipped with the verdict explanations missing in Spanish, German and
// Dutch (48 of 78 sentences each, the rest falling back to English), and with a
// sign-in screen that only spoke Arabic and English. Both were invisible from
// the outside until a reader in one of those languages met them. This test makes
// the next gap fail here instead.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const LANGS = ['Arabic', 'English', 'French', 'German', 'Spanish', 'Dutch'];

function read(path: string): string {
  return readFileSync(new URL(path, import.meta.url), 'utf8');
}

test('every language carries every verdict sentence', () => {
  const source = read('../src/lib/reasons.ts');
  const start = source.indexOf('const TEMPLATES');
  const end = source.indexOf('const SEVERITY_ORDER');
  assert.ok(start > 0 && end > start, 'the template table is where this test expects it');
  const block = source.slice(start, end);

  const parts = block.split(/\n  (en|ar|fr|es|de|nl): \{/);
  const codes: Record<string, Set<string>> = {};
  for (let i = 1; i < parts.length; i += 2) {
    const found = new Set<string>();
    for (const match of parts[i + 1].matchAll(/^\s{4}([A-Z][A-Z0-9_]+):/gm)) found.add(match[1]);
    codes[parts[i]] = found;
  }

  assert.equal(Object.keys(codes).length, 6, 'six languages of templates');
  const english = codes.en;
  assert.ok(english.size >= 78, `the English table is the reference; it has ${english.size}`);
  for (const lang of ['ar', 'fr', 'es', 'de', 'nl']) {
    const missing = [...english].filter((code) => !codes[lang].has(code));
    assert.deepEqual(missing, [], `${lang} is missing ${missing.length} sentences: ${missing.slice(0, 5).join(', ')}`);
  }
});

test('the sign-in and reset screens speak all six languages', () => {
  // The sign-in screen's words moved into their own table so the screen file
  // stays a screen; both are held to the same rule.
  for (const file of ['../src/components/auth/copy.ts', '../src/components/ResetPasswordPage.tsx']) {
    const source = read(file);
    for (const lang of LANGS) {
      assert.ok(new RegExp(`^  ${lang}: \\{`, 'm').test(source), `${file} has no ${lang}`);
    }
  }
});

test('the copy table is six languages of the same keys', () => {
  const source = read('../src/i18n/copy.ts');
  const counts: Record<string, number> = {};
  for (const lang of LANGS) {
    const start = source.indexOf(`  ${lang}: {`);
    assert.ok(start > 0, `copy.ts has no ${lang}`);
    const end = source.indexOf('\n  },', start);
    counts[lang] = (source.slice(start, end).match(/^    "[a-zA-Z]+":/gm) ?? []).length;
  }
  const values = Object.values(counts);
  assert.equal(new Set(values).size, 1, `languages disagree on how many strings they carry: ${JSON.stringify(counts)}`);
  assert.ok(values[0] > 80, `the table carries ${values[0]} strings`);
});
