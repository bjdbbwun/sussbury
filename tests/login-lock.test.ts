// Locking the front door after repeated wrong passwords.
//
// Before this, sign-in happened in the browser and nothing counted a failure, so
// a password could be tried at network speed. The rule is small on purpose: a
// person who mistyped keeps their room, one address grinding many accounts does
// not.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LOGIN_LIMIT_PER_EMAIL,
  LOGIN_LIMIT_PER_IP,
  LOGIN_WINDOW_MINUTES,
  loginLocked,
} from '../src/lib/login-lock.ts';

test('a few wrong passwords do not lock anyone out', () => {
  assert.equal(loginLocked({ email: 0, ip: 0 }), false);
  assert.equal(loginLocked({ email: LOGIN_LIMIT_PER_EMAIL - 1, ip: 0 }), false);
});

test('the address that keeps failing is held, and the network that grinds is held', () => {
  assert.equal(loginLocked({ email: LOGIN_LIMIT_PER_EMAIL, ip: 0 }), true);
  assert.equal(loginLocked({ email: 0, ip: LOGIN_LIMIT_PER_IP }), true);
});

test('the window is short enough to be usable and long enough to matter', () => {
  assert.ok(LOGIN_WINDOW_MINUTES >= 5 && LOGIN_WINDOW_MINUTES <= 60);
  assert.ok(LOGIN_LIMIT_PER_EMAIL >= 3 && LOGIN_LIMIT_PER_EMAIL <= 10);
});
