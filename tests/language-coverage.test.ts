// Six languages, everywhere, or the build fails.
//
// The app shipped a home screen whose language map knew two languages, so a
// French account read the "could not verify" line in English, and a family
// screen whose copy table had Arabic and English only. Neither was visible from
// the outside until someone read that screen in French.
//
// This walks every screen and component and holds each copy table to the six
// languages. A table that carries a seventh key is fine; one that carries five
// fails with the file and the missing languages named.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SKIP = new Set(['node_modules', 'dist', '.git', '.vercel', 'coverage']);

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (SKIP.has(entry)) continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (/\.(ts|tsx)$/.test(extname(path)) && !path.endsWith('.d.ts')) out.push(path);
  }
  return out;
}

const files = walk(join(ROOT, 'src'));

/** The two ways this project names a language in a table. */
const SHORT = ['ar', 'en', 'fr', 'es', 'de', 'nl'];
const LONG = ['Arabic', 'English', 'French', 'Spanish', 'German', 'Dutch'];

function tableKeys(text: string, names: string[]): Set<string> {
  const pattern = new RegExp(`^ {2,6}(${names.join('|')}): \\{`, 'gm');
  return new Set([...text.matchAll(pattern)].map((match) => match[1]));
}

test('every copy table carries all six languages', () => {
  const offenders: string[] = [];
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    for (const names of [SHORT, LONG]) {
      const found = tableKeys(text, names);
      if (found.size === 0) continue;
      const missing = names.filter((name) => !found.has(name));
      if (missing.length > 0) offenders.push(`${file.slice(ROOT.length)} is missing ${missing.join(', ')}`);
    }
  }
  assert.deepEqual(offenders, [], `a table with fewer than six languages:\n${offenders.join('\n')}`);
});

test('every language map names all six, not two', () => {
  // The map that picks a table's key, e.g. { Arabic: 'ar', English: 'en' }. A map
  // that stops at two silently sends the other four to the fallback. The map is
  // one level deep, so it can be read whole whether it is written on one line or
  // spread over six.
  const offenders: string[] = [];
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    for (const match of text.matchAll(/\{[^{}]*Arabic: 'ar'[^{}]*\}/g)) {
      const body = match[0];
      const named = LONG.filter((name) => body.includes(`${name}:`));
      if (named.length < LONG.length) {
        const line = text.slice(0, match.index).split('\n').length;
        offenders.push(`${file.slice(ROOT.length)}:${line} names only ${named.join(', ')}`);
      }
    }
  }
  assert.deepEqual(offenders, [], `a language map that does not name all six:\n${offenders.join('\n')}`);
});

test('the tables this test is meant to catch are in fact being read', () => {
  // A guard that silently matches nothing is worse than no guard: this proves
  // the walk found real tables, in both naming styles.
  const withShort = files.filter((file) => tableKeys(readFileSync(file, 'utf8'), SHORT).size > 0);
  const withLong = files.filter((file) => tableKeys(readFileSync(file, 'utf8'), LONG).size > 0);
  assert.ok(withShort.length >= 8, `short-code tables found: ${withShort.length}`);
  assert.ok(withLong.length >= 4, `language-id tables found: ${withLong.length}`);
});
