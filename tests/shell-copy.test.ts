// The shell speaks six languages, and none of them is a fallback.
//
// The app has shipped before with a screen that only spoke two of its six
// languages, and with a count written as a bare number in front of a singular
// noun. Both are invisible from the outside until a reader meets them, so both
// fail here instead.

import test from 'node:test';
import assert from 'node:assert/strict';
import { SHELL, countLabel, withCount } from '../src/components/shell/copy';

const LANGS = ['Arabic', 'English', 'French', 'German', 'Spanish', 'Dutch'] as const;

/** Every leaf path in the table, so a missing key is a diff and not a guess. */
function paths(value: unknown, prefix = ''): string[] {
  if (typeof value === 'string') return [prefix];
  if (Array.isArray(value)) return value.flatMap((item, index) => paths(item, `${prefix}[${index}]`));
  if (value && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) => paths(child, prefix ? `${prefix}.${key}` : key));
  }
  return [prefix];
}

function leaves(value: unknown, prefix = ''): { path: string; text: string }[] {
  if (typeof value === 'string') return [{ path: prefix, text: value }];
  if (Array.isArray(value)) return value.flatMap((item, index) => leaves(item, `${prefix}[${index}]`));
  if (value && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) => leaves(child, prefix ? `${prefix}.${key}` : key));
  }
  return [];
}

test('the shell table is six languages of the same keys', () => {
  const reference = paths(SHELL.English).sort();
  for (const lang of LANGS) {
    assert.deepEqual(paths(SHELL[lang]).sort(), reference, `${lang} does not have the same keys as English`);
  }
});

test('no string in the shell is empty in any language', () => {
  for (const lang of LANGS) {
    for (const leaf of leaves(SHELL[lang])) {
      assert.ok(leaf.text.trim().length > 0, `${lang}.${leaf.path} is empty`);
    }
  }
});

test('the rail has five destinations in every language', () => {
  for (const lang of LANGS) {
    const labels = Object.values(SHELL[lang].nav);
    assert.equal(labels.length, 5, `${lang} has ${labels.length} rail labels`);
    for (const label of labels) assert.ok(label.trim().length > 0, `${lang} has an empty rail label`);
  }
});

test('an Arabic count carries its own plural form', () => {
  assert.equal(withCount(1, 'Arabic', 'checks'), '1 فحص');
  assert.equal(withCount(3, 'Arabic', 'checks'), '3 فحوصات');
  assert.equal(withCount(11, 'Arabic', 'checks'), '11 فحصاً');
  assert.equal(withCount(2, 'Arabic', 'alerts'), '2 تنبيهان');
  assert.equal(countLabel(1, 'English', 'checks'), 'check');
  assert.equal(countLabel(0, 'English', 'checks'), 'checks');
  assert.equal(countLabel(1, 'French', 'alerts'), 'alerte');
});
