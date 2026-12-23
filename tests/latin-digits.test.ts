// Every number in this app is written in Western digits.
//
// Arabic-Indic digits (٢٤) are a different numbering system, and the screens do
// not use them: a score, a time, a phone number and a count have to read the
// same wherever they appear, in every language. This is a guard, not a style
// preference: one formatter that forgets the -u-nu-latn tag is enough to bring
// them back.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { formatDay, formatWhen } from '../src/lib/when.ts';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

function sources(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue;
    const path = `${dir}${entry.name}`;
    if (entry.isDirectory()) sources(`${path}/`, out);
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(path);
  }
  return out;
}

const ARABIC_INDIC = /[\u0660-\u0669\u06F0-\u06F9]/;

// The one file allowed to hold the characters: it is the normaliser that turns
// them into Western digits, so its patterns have to name them.
const MAY_HOLD_THE_RANGE = new Set(['src/lib/host-skeleton.ts']);

test('no source string carries an Arabic-Indic digit', () => {
  const offenders: string[] = [];
  for (const file of sources(`${ROOT}src/`)) {
    const relative = file.replace(ROOT, '');
    if (MAY_HOLD_THE_RANGE.has(relative)) continue;
    if (ARABIC_INDIC.test(readFileSync(file, 'utf8'))) offenders.push(relative);
  }
  assert.deepEqual(offenders, []);
});

test('every Arabic formatter asks for Latin digits', () => {
  const offenders: string[] = [];
  const call = /(?:Intl\.DateTimeFormat|Intl\.NumberFormat|toLocaleString|toLocaleDateString)\(\s*'ar[^']*'/g;
  for (const file of sources(`${ROOT}src/`)) {
    const text = readFileSync(file, 'utf8');
    for (const match of text.matchAll(call)) {
      // 'ar' and 'ar-MA' hand the formatter the Arabic numbering system.
      if (!match[0].includes('-u-nu-latn')) offenders.push(`${file.replace(ROOT, '')}: ${match[0]}`);
    }
  }
  assert.deepEqual(offenders, []);
});

test('a formatted time and date come out in Western digits', () => {
  const at = new Date('2026-12-18T20:37:41Z');
  for (const value of [formatWhen(at, 'Arabic'), formatDay(at, 'Arabic'), formatWhen(at, 'English')]) {
    assert.equal(ARABIC_INDIC.test(value), false, value);
  }
  assert.match(formatWhen(at, 'Arabic'), /[0-9]/);
});
