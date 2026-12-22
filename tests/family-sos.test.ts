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
  assert.match(app, /app\.post\("\/api\/v1\/sos",[\s\S]{0,300}?authenticateUser/);
  assert.match(app, /rpc\("raise_sos"/);
  assert.match(app, /kind: "sos"/);
  // The browser cannot name the guardian, the senior or the alert type.
  assert.equal(/raise_sos[\s\S]{0,200}?guardian_id/.test(app), false);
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
