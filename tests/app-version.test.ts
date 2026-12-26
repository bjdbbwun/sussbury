// The version a person reads on the about screen has to be the version of the
// app they installed. It drifted once: the screen said 1.1.6, the APK 2.0.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

test('the app version is written once and matches package.json', () => {
  const source = readFileSync(join(ROOT, 'src/lib/version.ts'), 'utf8');
  const version = /APP_VERSION = '([^']+)'/.exec(source)?.[1] ?? '';
  assert.match(version, /^\d+\.\d+\.\d+$/, `a real version: ${version}`);
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.version, version, 'package.json and the app agree');
});

test('no screen types a version number of its own', () => {
  const about = readFileSync(join(ROOT, 'src/components/AboutScreen.tsx'), 'utf8');
  assert.match(about, /APP_VERSION/, 'the about screen reads the version');
  const stripped = about.replace(/APP_VERSION/g, '');
  assert.equal(/\b\d+\.\d+\.\d+\b/.test(stripped), false, 'and does not type one');
});
