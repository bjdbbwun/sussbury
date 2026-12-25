// Two themes, one set of tokens.
//
// The light theme shipped once as a white page with dark cards still on it:
// a dozen screens had the dark palette typed into them as literals, so the
// class on <html> changed the background and nothing else. Reading a colour
// from the token is the only way a screen follows the theme, so a literal that
// belongs to the dark palette is refused here, by file.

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
    else if (extname(path) === '.tsx') out.push(path);
  }
  return out;
}

/** The dark palette, as it used to be typed into screens. */
const DARK_LITERALS = ['#202423', '#2B2E2D', '#F2F5F3', '#AEB7B3', '#939C98'];

test('no screen types a dark-theme colour into its own styles', () => {
  const offenders: string[] = [];
  for (const path of walk(join(ROOT, 'src'))) {
    const text = readFileSync(path, 'utf8').toLowerCase();
    for (const literal of DARK_LITERALS) {
      if (text.includes(literal.toLowerCase())) {
        offenders.push(`${path.replace(ROOT, '')} uses ${literal}; read var(--surface), var(--ink) or var(--muted) instead`);
      }
    }
  }
  assert.deepEqual(offenders, []);
});

test('both themes define the colours a screen is allowed to read', () => {
  const css = readFileSync(join(ROOT, 'src/styles/tokens.css'), 'utf8');
  const light = css.slice(0, css.indexOf('.dark {'));
  const dark = css.slice(css.indexOf('.dark {'));
  for (const token of ['--bg', '--surface', '--surface-2', '--line', '--ink', '--muted', '--accent']) {
    assert.ok(light.includes(`${token}:`), `the light theme never defines ${token}`);
    assert.ok(dark.includes(`${token}:`), `the dark theme never defines ${token}`);
  }
});
