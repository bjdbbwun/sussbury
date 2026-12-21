// ---------------------------------------------------------------------------
// A control's accessible name is copy. A screen-reader user in Arabic should
// hear «اللغة», not "language".
//
// The Darija guard only looks at Arabic text, so an English string inside an
// Arabic screen is invisible to it. This is the other half: every aria-label in
// the app has to come from the copy table for the reader's language, not from a
// literal.
//
// The prototype page (proto.html) is exempt: it is a design reference that is
// never shipped to a person, and its controls are for the eye.
// ---------------------------------------------------------------------------

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.join(process.cwd(), 'src');
const EXEMPT: Record<string, string> = {
  'src/components/HistoryNeon.tsx': 'The prototype page (proto.html), not the app.',
  'src/components/RadarNeon.tsx': 'The prototype page (proto.html), not the app.',
};

const LATIN_LABEL = /aria-label="[^"]*[A-Za-z][^"]*"/;

function filesUnder(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...filesUnder(full));
    else if (/\.tsx$/.test(entry.name)) out.push(full);
  }
  return out;
}

test('no control is named in English inside another language', () => {
  const hits: string[] = [];
  for (const file of filesUnder(ROOT)) {
    const relative = path.relative(process.cwd(), file).split(path.sep).join('/');
    if (EXEMPT[relative]) continue;
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, index) => {
      if (LATIN_LABEL.test(line)) hits.push(`${relative}:${index + 1} ${line.trim().slice(0, 100)}`);
    });
  }
  assert.equal(hits.length, 0, `an aria-label is a literal instead of copy:\n${hits.join('\n')}`);
});

test('the language pill is named in the reader\'s language', () => {
  const source = fs.readFileSync(path.join(process.cwd(), 'src/components/login-v3/shared.tsx'), 'utf8');
  assert.ok(source.includes("aria-label={AUTH[language].language}"), 'the language pill should take its name from the copy table');
  assert.ok(!source.includes('aria-label="language"'), 'the language pill still carries the English literal');
});

test('every exemption names a file that exists', () => {
  for (const relative of Object.keys(EXEMPT)) {
    assert.ok(fs.existsSync(path.join(process.cwd(), relative)), `${relative} is exempt but missing; drop the exemption`);
  }
});
