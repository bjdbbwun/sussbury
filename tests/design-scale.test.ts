// The scale, held as numbers: four type steps and one elevation system.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const tokens = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');

test('a screen has four type steps and no more', () => {
  const steps = [...tokens.matchAll(/--type-([a-z]+):\s*([\d.]+)px/g)].map((m) => [m[1], Number(m[2])]);
  assert.deepEqual(steps.map((s) => s[0]), ['caption', 'body', 'title', 'hero']);
  const sizes = steps.map((s) => s[1]);
  for (let i = 1; i < sizes.length; i += 1) {
    assert.ok(sizes[i] > sizes[i - 1], 'the steps must climb');
  }
});

test('there is one elevation system, and dark mode says none', () => {
  assert.match(tokens, /--shadow-card:/);
  assert.match(tokens, /--shadow-pop:/);
  const dark = tokens.split('[data-theme="dark"]')[1] ?? tokens;
  assert.match(dark, /--shadow-card:\s*none/);
});

test('the family screens separate cards by elevation, not by a border everywhere', () => {
  const dir = new URL('../src/components/family-v2/', import.meta.url);
  const files = readdirSync(dir).filter((name) => name.endsWith('.tsx'));
  const withShadow = files.filter((name) => readFileSync(new URL(name, dir), 'utf8').includes('shadow-card'));
  assert.ok(withShadow.length >= 3, `only ${withShadow.join(', ')} use the elevation token`);
});
