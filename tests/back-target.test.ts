// The check screen's back control.
//
// It was drawn with no handler: the one full-screen view in the app could not be
// left with the control that says it can, and the browser's own back leaves the
// app because the screen is a tab and not a route. These tests pin the rule that
// replaced it, including the cases with nothing to go back to.

import test from 'node:test';
import assert from 'node:assert/strict';

import { backTarget } from '../src/lib/back-target.js';

test('back returns to the tab the person came from', () => {
  assert.equal(backTarget('scanner', 'scan'), 'scanner');
  assert.equal(backTarget('history', 'scan'), 'history');
  assert.equal(backTarget('family', 'scan'), 'family');
  assert.equal(backTarget('settings', 'scan'), 'settings');
});

test('with no history, back goes home', () => {
  assert.equal(backTarget(null, 'scan'), 'scanner');
  assert.equal(backTarget(undefined, 'scan'), 'scanner');
  assert.equal(backTarget('', 'scan'), 'scanner');
  assert.equal(backTarget('   ', 'scan'), 'scanner');
});

test('a previous tab that is the check screen is not a place to go', () => {
  assert.equal(backTarget('scan', 'scan'), 'scanner');
});

test('home is a parameter, not a constant', () => {
  assert.equal(backTarget(null, 'scan', 'overview'), 'overview');
});
