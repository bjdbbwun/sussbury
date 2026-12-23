// The emergency button, pinned.
//
// An SOS is the one alert that cannot wait for someone to open an app, so what
// is tested here is not the screen: it is that the row and the push are one act
// on the server, that the database decides who the alert is about, and that a
// location is a bonus rather than a condition.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { pushPayloadFor } from '../push.ts';

const app = readFileSync(fileURLToPath(new URL('../app.ts', import.meta.url)), 'utf8');
const migration = readFileSync(
  fileURLToPath(new URL('../supabase_migration_family_sos.sql', import.meta.url)),
  'utf8',
);

test('the SOS is written and pushed in one act, on the server', () => {
  // One handler, two paths: the older /sos the app shipped with and the family
  // path, so a family write has one place to come from.
  assert.match(app, /const sosHandler = async \(req: any, res: any\) => \{[\s\S]{0,120}?authenticateUser/);
  assert.match(app, /app\.post\("\/api\/v1\/sos", sosHandler\)/);
  assert.match(app, /app\.post\("\/api\/v1\/family\/sos", sosHandler\)/);
  assert.match(app, /rpc\("raise_sos"/);
  assert.match(app, /kind: "sos"/);
  // The browser cannot name the guardian, the senior or the alert type.
  assert.equal(/raise_sos[\s\S]{0,200}?guardian_id/.test(app), false);
  // raise_sos reads the guardian from auth.uid(): called with the service key
  // it refuses, which is what left the button answering 503.
  assert.match(app, /userScopedClient\(bearerToken\(req\)\)\.rpc\("raise_sos"/);
});

test('a repeated press is one SOS, not a stream of them', () => {
  assert.match(app, /sos:\$\{user\.id\}/);
  assert.match(app, /data > 3/);
});

test('the database decides who the alert is about, and locks its own search path', () => {
  assert.match(migration, /create or replace function public\.raise_sos/);
  assert.match(migration, /security definer/);
  assert.match(migration, /set search_path = ''/);
  assert.match(migration, /auth\.uid\(\)/);
  // Additive only: a migration that drops or rewrites a column is not this one.
  assert.equal(/drop column/i.test(migration), false);
  assert.equal(/delete from/i.test(migration), false);
});

test('a location that never arrives does not stop the alert', () => {
  // The function takes the location as optional, and the row is written either
  // way: an SOS without a fix is still an SOS.
  assert.match(migration, /p_lat double precision default null/);
  assert.match(migration, /case when v_has_location then p_lat end/);
  assert.match(app, /hasLocation \? lat : null/);
});

test('the SOS notification says to call, and lands on the alert', () => {
  for (const language of ['ar', 'en', 'fr', 'es', 'de', 'nl']) {
    const payload = pushPayloadFor(language, { alertId: 'alert-1', kind: 'sos', name: 'Yassin' });
    assert.ok(payload.title.length > 0, language);
    assert.ok(payload.body.includes('Yassin'), `${language} does not name the person`);
    assert.equal(payload.url, '/family?alert=alert-1');
  }
  // The threat notification is a different sentence, and it also lands on the
  // alert rather than on the first screen.
  const threat = pushPayloadFor('ar', { alertId: 'alert-2', kind: 'threat', name: 'Yassin' });
  const sos = pushPayloadFor('ar', { alertId: 'alert-2', kind: 'sos', name: 'Yassin' });
  assert.notEqual(threat.body, sos.body);
  assert.equal(threat.url, '/family?alert=alert-2');
});

test('the location is thrown away after a day', () => {
  assert.match(app, /app\.all\("\/api\/v1\/internal\/purge-sos-locations"/);
  assert.match(app, /24 \* 60 \* 60 \* 1000/);
  assert.match(app, /location_lat: null/);
  const vercel = readFileSync(fileURLToPath(new URL('../vercel.json', import.meta.url)), 'utf8');
  assert.match(vercel, /purge-sos-locations/);
});

test('the level decides what the server does, not only what a screen says', () => {
  // 'checks' rings no device: the push is skipped before it is built.
  assert.match(app, /share_level"\)\) \?\? "checks"|share_level\?: string \} \| null\)\?\.share_level \?\? "checks"/);
  assert.match(app, /if \(level === "checks"\) return;/);
  // The location is recorded only at the level that shares it.
  const levels = readFileSync(
    fileURLToPath(new URL('../supabase_migration_family_levels.sql', import.meta.url)),
    'utf8',
  );
  assert.match(levels, /v_has_location := v_level = 'location'/);
  assert.match(levels, /share_level in \('checks', 'alerts', 'location'\)/);
});

test('the circle can be invited by number, not only by address', () => {
  const levels = readFileSync(
    fileURLToPath(new URL('../supabase_migration_family_levels.sql', import.meta.url)),
    'utf8',
  );
  assert.match(levels, /create or replace function public\.create_family_invite_by_phone/);
  assert.match(levels, /invitee_phone text/);
  // Additive only: the email invite keeps its signature.
  assert.equal(/drop function if exists public\.create_family_invite\b/.test(levels), false);
});

test('the last time an account was seen is written on every check', () => {
  assert.match(app, /update\(\{ last_seen: new Date\(\)\.toISOString\(\) \}\)/);
});

test('both ends of the circle can let go, and only of their own', () => {
  const privacy = readFileSync(
    fileURLToPath(new URL('../supabase_migration_family_privacy.sql', import.meta.url)),
    'utf8',
  );
  for (const fn of ['set_share_level', 'leave_circle', 'remove_member']) {
    assert.match(privacy, new RegExp(`create or replace function public\\.${fn}`));
  }
  assert.equal((privacy.match(/security definer/g) ?? []).length, 3);
  assert.equal((privacy.match(/set search_path = ''/g) ?? []).length, 3);
  assert.equal((privacy.match(/auth\.uid\(\)/g) ?? []).length, 3);
  assert.match(privacy, /where id = p_senior_id and guardian_id = v_uid/);
  assert.equal(/drop table|drop column|delete from/i.test(privacy), false);
});
