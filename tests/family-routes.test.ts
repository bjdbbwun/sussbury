// The family circle, from the server.
//
// profiles.guardian_id is what every family feature reads, and nothing in the
// browser could write it: the scan alert always answered "no-circle", and the
// SOS answered 503 because the database function it calls decides the guardian
// from auth.uid() and was being called with the service key. These tests pin
// the shape of the fix rather than the wording of it: the routes exist, the
// person comes from the token, and the database's own rules stay the decider.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const app = readFileSync(fileURLToPath(new URL('../app.ts', import.meta.url)), 'utf8');
const screen = readFileSync(fileURLToPath(new URL('../src/components/FamilyShield.tsx', import.meta.url)), 'utf8');

test('the three family routes exist and identify the person by their token', () => {
  for (const route of ['/api/v1/family/link', '/api/v1/family/sos', '/api/v1/family/alerts']) {
    assert.ok(app.includes(route), `${route} is missing`);
  }
  // Every one of them authenticates before it does anything.
  assert.match(app, /app\.post\("\/api\/v1\/family\/link", async \(req, res\) => \{\s*const user = await authenticateUser\(req, res\);/);
  assert.match(app, /app\.get\("\/api\/v1\/family\/alerts", async \(req, res\) => \{\s*const user = await authenticateUser\(req, res\);/);
});

test('a family write can never name the person it is for', () => {
  // The two ways a link can be asked for, and neither is an account the caller
  // chooses to be: a code the invite bound to an address, or a senior id the
  // database checks against the caller's own role.
  assert.match(app, /accept_family_invite", \{ p_token: code \}/);
  assert.match(app, /link_senior_to_me", \{ p_senior_id: seniorId \}/);
  // guardian_id never arrives from the body, and is never written directly.
  assert.equal(/req\.body\?\.(guardian_id|guardianId)/.test(app), false);
  assert.equal(/from\("profiles"\)\s*\.update\(\{[^}]*guardian_id/.test(app), false);
});

test('linking is refused for the cases a person can actually hit', () => {
  // The person's own mistake gets its sentence here, not a failed check.
  assert.match(app, /code: "self_link"/);
  assert.match(app, /already linked to another guardian[\s\S]{0,80}code: "already_linked"/);
  assert.match(app, /code: "invalid_invite"/);
  assert.match(app, /code: "missing_target"/);
  assert.match(app, /code: "two_targets"/);
});

test('the SOS calls the database function as the person, not as the service role', () => {
  assert.match(app, /userScopedClient\(bearerToken\(req\)\)\.rpc\("raise_sos"/);
  // The service key still exists, and is still only the server's.
  assert.equal(/anonKey[\s\S]{0,120}?service/i.test(app), false);
});

test('the screen asks the server instead of writing the table itself', () => {
  assert.equal(/from\('family_alerts'\)\s*\.insert/.test(screen), false, 'the screen still inserts an alert');
  assert.equal(/\.from\('family_alerts'\)/.test(screen), false, 'the screen still reads family_alerts directly');
  assert.match(screen, /fetch\('\/api\/v1\/family\/alerts'/);
  assert.match(screen, /fetch\('\/api\/v1\/family\/link'/);
  assert.match(screen, /fetch\('\/api\/v1\/sos'/);
});
