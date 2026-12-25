// The serverless bundle carries the server graph. A module under src/components
// is not part of it, and an import that reaches one fails at import time, which
// takes every route down at once while the static page still looks alive.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

function resolveImport(from: string, spec: string): string | null {
  if (!spec.startsWith('.')) return null;
  const base = resolve(dirname(from), spec);
  const candidates = [base, base.replace(/\.js$/, '.ts'), base.replace(/\.js$/, '.tsx'), `${base}.ts`, `${base}.tsx`];
  return candidates.find((candidate) => existsSync(candidate) && !candidate.endsWith('/')) ?? null;
}

function graph(entry: string, seen = new Set<string>()): Set<string> {
  if (seen.has(entry)) return seen;
  seen.add(entry);
  const source = readFileSync(entry, 'utf8');
  for (const match of source.matchAll(/^\s*import\s+(?:type\s+)?[^'"]*['"]([^'"]+)['"]/gm)) {
    const next = resolveImport(entry, match[1]);
    if (next) graph(next, seen);
  }
  return seen;
}

test('nothing the API imports reaches into src/components', () => {
  const files = [...graph(resolve(ROOT, 'app.ts'))];
  assert.ok(files.length > 5, 'the graph should be more than a couple of files');
  const components = files.filter((file) => file.includes('/src/components/'));
  assert.deepEqual(components.map((file) => file.replace(ROOT, '')), []);
});
