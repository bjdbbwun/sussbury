// The five motion rules, checked as numbers rather than trusted as taste.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { ENTER_MAX_MS, ENTER_MIN_MS, ENTER_STAGGER_MS, COUNT_UP_MS, staggerStyle } from '../src/lib/motion.ts';

const css = readFileSync(new URL('../src/styles/motion.css', import.meta.url), 'utf8');

test('cards enter between 150 and 250 ms', () => {
  assert.equal(ENTER_MIN_MS, 150);
  assert.equal(ENTER_MAX_MS, 250);
  assert.match(css, /--motion-fast:\s*150ms/);
  assert.match(css, /--motion-base:\s*200ms/);
  assert.match(css, /--motion-slow:\s*250ms/);
  const durations = [...css.matchAll(/--motion-[a-z]+:\s*(\d+)ms/g)].map((m) => Number(m[1]));
  assert.ok(durations.length >= 3);
  for (const value of durations) {
    assert.ok(value >= ENTER_MIN_MS && value <= ENTER_MAX_MS, `${value}ms is outside the window`);
  }
});

test('there is no bounce anywhere', () => {
  // Comments say "no bounce"; the rules themselves must not contain one.
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.equal(/cubic-bezier\([^)]*0\.[5-9][^)]*\)/.test(rules), false, 'a spring-like curve was found');
  assert.equal(/bounce|elastic|spring/i.test(rules), false);
});

test('the stagger walks down the list', () => {
  assert.equal(staggerStyle(0).animationDelay, '0ms');
  assert.equal(staggerStyle(3).animationDelay, `${3 * ENTER_STAGGER_MS}ms`);
  assert.ok(ENTER_STAGGER_MS > 0 && ENTER_STAGGER_MS <= 60);
  assert.equal(staggerStyle(-2).animationDelay, '0ms');
});

test('less motion means none, and the count-up has a budget', () => {
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /animation: none !important/);
  assert.ok(COUNT_UP_MS > 0 && COUNT_UP_MS <= 1000);
});

test('the motion is transforms and opacity only', () => {
  const animated = [...css.matchAll(/@keyframes\s+([a-z-]+)\s*\{([\s\S]*?)\n\}/g)].map((m) => m[2]);
  assert.ok(animated.length >= 2);
  for (const block of animated) {
    assert.equal(/^\s*(width|height|top|left|right|bottom|margin|padding):/m.test(block), false, 'a layout property is animated');
  }
});
