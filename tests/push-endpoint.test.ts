// A family alert may only be pushed to a push service.
//
// The rule is enforced twice - here at the API edge and by a trigger on the
// table - because the client can write its own subscription row directly. The
// cases below are the ones that were open: an arbitrary https host, a lookalike
// host, a plain-http endpoint, and a real service with a path that is still fine.

import test from 'node:test';
import assert from 'node:assert/strict';
import { isPushEndpoint, PUSH_ENDPOINT_HOSTS } from '../src/lib/push-endpoint.ts';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

test('the real push services are accepted', () => {
  assert.equal(isPushEndpoint('https://fcm.googleapis.com/fcm/send/abc123'), true);
  assert.equal(isPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/xyz'), true);
  assert.equal(isPushEndpoint('https://web.push.apple.com/QGVsbG8'), true);
  assert.equal(isPushEndpoint('https://wns2-par02p.notify.windows.com/w/?token=x'), true);
});

test('an endpoint that is not a push service is refused', () => {
  assert.equal(isPushEndpoint('https://evil.example/collect'), false);
  assert.equal(isPushEndpoint('https://fcm.googleapis.com.evil.example/send'), false);
  assert.equal(isPushEndpoint('https://notfcm.googleapis.com/send'), false);
  assert.equal(isPushEndpoint('http://fcm.googleapis.com/fcm/send/abc'), false);
  assert.equal(isPushEndpoint('https://user:pass@fcm.googleapis.com/send'), false);
  // No host at all. The SQL trigger let this through because a NULL comparison
  // is not false; the API refuses it, and the trigger now refuses it too.
  assert.equal(isPushEndpoint('https:///x'), false);
  assert.equal(isPushEndpoint('https://'), false);
  assert.equal(isPushEndpoint('https://fcm.googleapis.com:8443/send'), false);
  assert.equal(isPushEndpoint(''), false);
  assert.equal(isPushEndpoint(null), false);
  assert.equal(isPushEndpoint(`https://fcm.googleapis.com/${'a'.repeat(1200)}`), false);
});

test('the trigger refuses an endpoint with no host, and says why', () => {
  const sql = readFileSync(fileURLToPath(new URL('../supabase_migration_push_endpoint_guard.sql', import.meta.url)), 'utf8');
  assert.match(sql, /v_host := coalesce\(v_host, ''\)/, 'a NULL host must become an empty string, not skip the allowlist');
  assert.match(sql, /IF v_host = '' THEN/, 'an empty host must raise on its own');
});

test('every allowed host is a name, never a wildcard or a bare suffix', () => {
  for (const host of PUSH_ENDPOINT_HOSTS) {
    assert.match(host, /^[a-z0-9.-]+$/, `${host} is not a plain host`);
    assert.equal(host.startsWith('.'), false);
  }
});
