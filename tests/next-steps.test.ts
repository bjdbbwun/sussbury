// The button under a verdict says what to do now, and does something when it is
// pressed. It used to be a full-width button with no handler: the one control a
// person presses after a scary answer did nothing at all.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { nextStepsFor } from '../src/lib/next-steps.ts';

test('a dangerous verdict carries steps that name the four things a person can do', () => {
  const steps = nextStepsFor('dangerous', 'ar');
  assert.equal(steps.length, 4);
  assert.ok(steps.some((step) => step.includes('لا تفتح')));
  assert.ok(steps.some((step) => step.includes('كلمة المرور')));
  assert.ok(steps.some((step) => step.includes('البنك')));
});

test('a suspicious verdict asks for confirmation, not for a password change', () => {
  const steps = nextStepsFor('suspicious', 'ar');
  assert.ok(steps.length >= 3);
  assert.ok(steps.some((step) => step.includes('بيدك')));
  assert.equal(steps.some((step) => step.includes('بدّل كلمة المرور')), false);
});

test('an unverified check says how to try again and never calls the link safe', () => {
  const steps = nextStepsFor('unknown', 'ar');
  assert.ok(steps.some((step) => step.includes('أعد المحاولة')));
  assert.ok(steps.some((step) => step.includes('لا تقول إن الرابط آمن') || step.includes('لا تدخل معلوماتك')));
});

test('a cleared check has no steps at all, so no button is drawn', () => {
  assert.deepEqual(nextStepsFor('safe', 'ar'), []);
});

test('the steps exist in all six languages', () => {
  for (const language of ['ar', 'en', 'fr', 'es', 'de', 'nl']) {
    for (const verdict of ['dangerous', 'suspicious', 'unknown'] as const) {
      assert.ok(nextStepsFor(verdict, language).length >= 3, `${verdict} in ${language} is thin`);
    }
  }
});

test('the button is wired to the steps and hides itself when there are none', () => {
  const screen = readFileSync(fileURLToPath(new URL('../src/components/ScanNeon.tsx', import.meta.url)), 'utf8');
  assert.match(screen, /onClick=\{\(\) => setStepsOpen\(\(open\) => !open\)\}/);
  assert.match(screen, /steps\.length > 0 \?/);
  assert.match(screen, /nextStepsFor\(verdict, resolveLanguage\(language\)\)/);
  // Numbered, and no "next" control: the steps are the whole answer.
  assert.match(screen, /<ol/);
  assert.equal(/labels\.next\b/.test(screen), false);
});

test('the notification panel has no control that does nothing', () => {
  const panel = readFileSync(fileURLToPath(new URL('../src/components/NotificationSystem.tsx', import.meta.url)), 'utf8');
  const buttons = panel.match(/<button[\s\S]*?>/g) ?? [];
  for (const button of buttons) {
    assert.match(button, /onClick/, `a button with no handler: ${button.slice(0, 80)}`);
  }
});
