// The scan screen's back control.
//
// It was an inert button: rendered with no handler, so the only full-screen view
// in the app could not be left with the control that says it can. The fix routes
// it to the tab the person came from. These tests pin that rule, including the
// cases with nothing to go back to.

import test from 'node:test';
import assert from 'node:assert/strict';

import { backTarget } from '../src/lib/back-target.js';

test('back returns to the tab the person came from', () => {
  assert.equal(backTarget('family', 'scan'), 'family');
  assert.equal(backTarget('history', 'scan'), 'history');
  assert.equal(backTarget('settings', 'scan'), 'settings');
  assert.equal(backTarget('scanner', 'scan'), 'scanner');
});

test('with no history, back goes to the overview', () => {
  assert.equal(backTarget(null, 'scan'), 'scanner');
  assert.equal(backTarget(undefined, 'scan'), 'scanner');
  assert.equal(backTarget('', 'scan'), 'scanner');
  assert.equal(backTarget('   ', 'scan'), 'scanner');
});

test('a previous tab that is the current screen is not a place to go', () => {
  assert.equal(backTarget('scan', 'scan'), 'scanner');
});

test('the home tab is a parameter, not a constant', () => {
  assert.equal(backTarget(null, 'scan', 'overview'), 'overview');
});
