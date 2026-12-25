// The invite code is a credential, and these are the properties that make it one.
//
// The rules live in SQL, so this test reads the migration rather than calling a
// function: it is a static guard, and it is the only kind available without
// applying a migration to a database. It fails if the code goes back to a PRNG,
// gets shorter, loses single-use, loses the expiry check, loses the attempt
// bound, or if the phone comparison that proved nothing comes back.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (name: string) =>
  readFileSync(fileURLToPath(new URL(`../${name}`, import.meta.url)), 'utf8');

const hardening = read('supabase_migration_invite_token_hardening.sql');
const original = read('supabase_migration_family_invites.sql');
const reconcile = read('supabase_migration_reconcile_functions.sql');

test('the code is drawn from a cryptographic source, not random()', () => {
  assert.match(hardening, /gen_random_uuid\(\)/, 'the generator must use the server CSPRNG');
  const generator = hardening.slice(hardening.indexOf('FUNCTION public.family_invite_code'), hardening.indexOf('$$;', hardening.indexOf('FUNCTION public.family_invite_code')));
  // Comments are stripped first: the comment above the function names the old
  // generator on purpose, and a test that forbids the word would forbid the
  // explanation too.
  const generatorCode = generator.split('\n').filter((line) => !line.trim().startsWith('--')).join('\n');
  assert.equal(/random\(/.test(generatorCode), false, 'random() is a seeded PRNG and must not generate a credential');
  // The old file is the evidence of what it was.
  assert.match(original, /floor\(random\(\) \* length\(alphabet\)\)/);
});

test('the code carries at least 48 bits from its alphabet and length', () => {
  const alphabet = (hardening.match(/alphabet TEXT := '([^']+)'/) ?? [])[1] ?? '';
  const len = Number((hardening.match(/len CONSTANT INT := (\d+)/) ?? [])[1] ?? 0);
  const bits = len * Math.log2(new Set(alphabet.split('')).size);
  assert.ok(bits >= 48, `the code carries ${bits.toFixed(1)} bits`);
  assert.equal(new Set(alphabet.split('')).size, 31, 'the alphabet keeps its no-look-alike size');
  // What it was: 8 characters from the same 31, 39.6 bits.
  const oldLen = 8;
  assert.ok(oldLen * Math.log2(31) < bits);
});

test('single use, expiry and the attempt bound are all enforced inside the function', () => {
  const accept = hardening.slice(hardening.indexOf('FUNCTION public.accept_family_invite'));
  assert.match(accept, /FOR UPDATE/, 'the row must be locked for the length of the accept');
  assert.match(accept, /IF v_invite\.accepted_at IS NOT NULL THEN/, 'a second accept must fail');
  assert.match(accept, /IF v_invite\.expires_at < now\(\) THEN/, 'expiry must be checked server-side');
  assert.match(accept, /rate_limit_hit\('family-invite:'/, 'guessing must be counted');
  assert.match(accept, /IF v_attempts > 10 THEN/, 'and bounded');
});

test('the phone comparison that proved nothing is gone, and the reason is written down', () => {
  const accept = hardening.slice(hardening.indexOf('FUNCTION public.accept_family_invite'));
  assert.equal(/FROM public\.profiles\s+WHERE id = v_caller/.test(accept), false, 'a self-typed phone is not a verification');
  assert.match(accept, /SMS/);
  assert.match(accept, /provider to send a code to/);
  assert.match(accept, /auth\.users\.phone/, 'the comment must say where the real gate belongs');
  // The old function is the evidence of what it was.
  assert.match(reconcile, /SELECT nullif\(regexp_replace\(coalesce\(phone, ''\)/);
});

// The bound has to hold even if the database's own counter does not run: in
// production it did not (twelve wrong codes left the bucket at one hit), so the
// route counts as well, in the same window table, and refuses past ten.
test('the route counts invite attempts itself and refuses past the bound', () => {
  const app = read('app.ts');
  assert.match(app, /family-invite:\$\{user\.id\}/, 'the route must use the same bucket name as the function');
  assert.match(app, /attemptsSoFar > 10/);
  assert.match(app, /code: "too_many"/);
  assert.match(app, /readRateWindow/, 'reading must not be a hit');
});
