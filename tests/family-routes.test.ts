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
  // guardian_id never arrives from the body.
  assert.equal(/req\.body\?\.(guardian_id|guardianId)/.test(app), false);
  // The only place the guardian is written onto a profile is the invite the
  // database itself accepted: the id comes from what accept_family_invite
  // returned, never from anything the caller sent. Without this row an accepted
  // invite left an empty circle - no alerts for the guardian, and no guardian
  // for the person who joined.
  const writes = app.match(/from\("profiles"\)\s*\n?\s*\.update\(\{[^}]*guardian_id[^}]*\}\)/g) ?? [];
  assert.equal(writes.length, 1, 'one write, and it is the accepted invite');
  assert.match(app, /const guardianId = row\?\.guardian_id \?\? null;/, 'the guardian comes from the invite the database accepted');
  assert.match(app, /\.update\(\{ guardian_id: guardianId \}\)/, 'and that is the value written');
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
  // No SOS call from the screen: the red button is gone (decision of 20 Dec
  // 2026), and the alert goes out on the server when a check is dangerous. What
  // the screen may not do is write the table itself.
  assert.equal(/fetch\('\/api\/v1\/sos'/.test(screen), false, 'the screen still sends an SOS');
});

test('marking an alert read goes through the server, not the table', () => {
  assert.ok(app.includes('/api/v1/family/alerts/read'), 'the read route is missing');
  assert.match(app, /app\.post\("\/api\/v1\/family\/alerts\/read", async \(req, res\) => \{\s*const user = await authenticateUser/);
  // The row a person may touch is the row about them or the row about someone
  // they guard, and that filter is built from the token.
  assert.match(app, /const mine = `senior_id\.eq\.\$\{user\.id\},guardian_id\.eq\.\$\{user\.id\}`/);
  assert.match(app, /code: "not_found"/);
});

test('no screen reads or writes family_alerts any more', () => {
  // Only the realtime channel still names the table, because a change stream is
  // an event and not a row: it carries what the server wrote, not a query.
  const files = ['../src/components/NotificationSystem.tsx', '../src/components/NotificationsScreen.tsx', '../src/components/FamilyShield.tsx', '../src/App.tsx'];
  for (const file of files) {
    const source = readFileSync(fileURLToPath(new URL(file, import.meta.url)), 'utf8');
    assert.equal(/from\(['"]family_alerts['"]\)/.test(source), false, `${file} still queries family_alerts`);
  }
});

test('the heartbeat is written by the server, because the browser cannot write it', () => {
  // Measured 23 Dec 2026 with a real account: PATCH profiles { last_seen }
  // answers 403 from the browser, so the circle's "online now" never moved.
  assert.ok(app.includes('/api/v1/family/seen'));
  assert.match(app, /app\.post\("\/api\/v1\/family\/seen", async \(req, res\) => \{\s*const user = await authenticateUser/);
  assert.match(app, /\.update\(\{ last_seen: new Date\(\)\.toISOString\(\) \}\)\s*\.eq\("id", user\.id\)/);
  assert.equal(/from\('profiles'\)\.update\(\{ last_seen/.test(screen), false);
});
