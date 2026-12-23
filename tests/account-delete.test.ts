import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { ACCOUNT_ROWS, deleteAccountData, reporterKeyFor } from '../account-delete.ts';

// Deleting an account used to leave the reports someone filed behind, because
// the delete targeted a money_reports.user_id column that does not exist and the
// error was swallowed. These tests hold the two halves of the fix: delete what
// exists, and never report success for a step that failed.

const USER = '11111111-2222-3333-4444-555555555555';
const MONEY_PEPPER = 'money-pepper';
const FEEDBACK_PEPPER = 'feedback-pepper';

interface Failure {
  table: string;
  verb: 'delete' | 'update' | 'select';
  error: { message: string; code?: string };
}

function makeStore(options: { failure?: Failure; scanIds?: string[] } = {}) {
  const calls: string[] = [];
  let userDeleted = false;

  const result = (table: string, verb: 'delete' | 'update' | 'select') => {
    const failure = options.failure;
    if (failure && failure.table === table && failure.verb === verb) {
      return { data: null, error: failure.error };
    }
    return { data: null, error: null };
  };

  const store = {
    calls,
    userDeleted: () => userDeleted,
    from(table: string) {
      return {
        select: (_columns: string) => ({
          eq: async (column: string, value: string) => {
            calls.push(`${table}.select.${column}`);
            return {
              data: table === 'scan_history' ? (options.scanIds ?? ['scan-1']).map((id) => ({ id })) : [],
              error: null,
            };
          },
        }),
        delete: () => ({
          eq: async (column: string, value: string) => {
            calls.push(`${table}.delete.${column}=${value}`);
            return result(table, 'delete');
          },
          in: async (column: string, values: string[]) => {
            calls.push(`${table}.delete.${column}[${values.length}]`);
            return result(table, 'delete');
          },
          // A bucket that carries the account id inside its text value is
          // matched by pattern, not by column.
          like: async (column: string, pattern: string) => {
            calls.push(`${table}.delete.${column}~${pattern}`);
            return result(table, 'delete');
          },
        }),
        update: (patch: Record<string, unknown>) => ({
          eq: async (column: string, value: string) => {
            calls.push(`${table}.update.${column}=${value}:${JSON.stringify(patch)}`);
            return result(table, 'update');
          },
        }),
      };
    },
    rpc: async (name: string, args: Record<string, unknown>) => {
      calls.push(`rpc.${name}`);
      return { data: 1, error: null };
    },
    auth: {
      admin: {
        deleteUser: async (id: string) => {
          calls.push(`auth.deleteUser=${id}`);
          userDeleted = true;
          return { error: null };
        },
      },
    },
  };
  return store;
}

test('every row that exists for the account is deleted, in an order a retry can finish', async () => {
  const store = makeStore();
  const result = await deleteAccountData(store, { userId: USER, moneyPepper: MONEY_PEPPER, feedbackPepper: FEEDBACK_PEPPER });

  assert.equal(result.ok, true);
  assert.equal(result.failed, null);

  for (const row of ACCOUNT_ROWS) {
    assert.ok(
      store.calls.includes(`${row.table}.delete.${row.column}=${USER}`),
      `${row.table}.${row.column} was not deleted`,
    );
  }

  // The reports are found by the salted key they were filed under, never by a
  // user id column that does not exist.
  const expectedKey = createHash('sha256').update(`${USER}:${MONEY_PEPPER}`).digest('hex').slice(0, 32);
  assert.equal(reporterKeyFor(USER, MONEY_PEPPER), expectedKey);
  assert.ok(store.calls.includes(`money_reports.delete.reporter_key=${expectedKey}`));
  assert.equal(store.calls.some((call) => call.startsWith('money_reports.delete.user_id')), false);

  // The model allowance rows are keyed by scope.
  assert.ok(store.calls.includes(`ai_judge_usage.delete.scope=user:${USER}`));

  // The shared messages are found through the RPC that recomputes the hash.
  assert.ok(store.calls.includes('rpc.learning_feedback_delete'));

  // The sign-in goes last, after everything else.
  assert.equal(store.calls.at(-1), `auth.deleteUser=${USER}`);
  assert.equal(store.userDeleted(), true);
});

test('a step that fails stops the deletion and is named, and the account survives', async () => {
  const store = makeStore({
    failure: { table: 'money_reports', verb: 'delete', error: { message: 'permission denied' } },
  });
  const result = await deleteAccountData(store, { userId: USER, moneyPepper: MONEY_PEPPER, feedbackPepper: FEEDBACK_PEPPER });

  assert.equal(result.ok, false);
  assert.equal(result.failed, 'the reports you filed');
  // The sign-in and the profile are untouched, so the person can retry.
  assert.equal(store.userDeleted(), false);
  assert.equal(store.calls.some((call) => call.startsWith('profiles.delete')), false);
});

test('a table PostgREST cannot find is skipped too, not treated as a failure', async () => {
  // PostgREST answers PGRST205 without ever reaching Postgres, so the 42P01
  // check alone let ai_judge_usage stop every deletion in production.
  const store = makeStore({
    failure: {
      table: 'ai_judge_usage',
      verb: 'delete',
      error: { message: "Could not find the table 'public.ai_judge_usage' in the schema cache", code: 'PGRST205' },
    },
  });
  const result = await deleteAccountData(store, { userId: USER, moneyPepper: MONEY_PEPPER, feedbackPepper: FEEDBACK_PEPPER });
  assert.equal(result.ok, true);
  assert.equal(store.userDeleted(), true);
  assert.equal(store.calls.some((call) => call.startsWith('profiles.delete')), true);
});

test('a table this deployment never created is skipped, not treated as a failure', async () => {
  const store = makeStore({
    failure: { table: 'notifications', verb: 'delete', error: { message: 'relation does not exist', code: '42P01' } },
  });
  const result = await deleteAccountData(store, { userId: USER, moneyPepper: MONEY_PEPPER, feedbackPepper: FEEDBACK_PEPPER });
  assert.equal(result.ok, true);
  assert.equal(store.userDeleted(), true);
});

test('a salt this deployment never set skips its own step, and the account is still deleted', async () => {
  // The write paths for both salted tables refuse without their salt, so no row
  // can exist under a key that was never computable. Refusing the deletion on
  // that basis broke the promise the settings screen makes to every account.
  for (const input of [
    { userId: USER, moneyPepper: '', feedbackPepper: FEEDBACK_PEPPER },
    { userId: USER, moneyPepper: MONEY_PEPPER, feedbackPepper: '' },
    { userId: USER, moneyPepper: '', feedbackPepper: '' },
  ]) {
    const store = makeStore();
    const result = await deleteAccountData(store, input);
    assert.equal(result.ok, true);
    assert.equal(result.failed, null);
    assert.equal(store.userDeleted(), true);

    // Only the step whose salt is missing is skipped; the other one still runs.
    const moneyRan = store.calls.some((call) => call.startsWith('money_reports.delete.reporter_key'));
    assert.equal(moneyRan, Boolean(input.moneyPepper.trim()));
    const learningRan = store.calls.includes('rpc.learning_feedback_delete');
    assert.equal(learningRan, Boolean(input.feedbackPepper.trim()));

    // Everything that carries the account id is deleted either way.
    for (const row of ACCOUNT_ROWS) {
      assert.ok(store.calls.includes(`${row.table}.delete.${row.column}=${USER}`), `${row.table}.${row.column} was not deleted`);
    }
  }
});

test('every column the deletion targets exists in the schema', () => {
  // The bug this file was written for: a delete aimed at a column that is not
  // there, whose error was swallowed. Read the schema and check each pair.
  const root = fileURLToPath(new URL('..', import.meta.url));
  const sql = readdirSync(root)
    .filter((name) => name.startsWith('supabase_migration') && name.endsWith('.sql'))
    .map((name) => readFileSync(`${root}${name}`, 'utf8'))
    .join('\n');

  for (const row of ACCOUNT_ROWS) {
    const tableBlock = sql.match(new RegExp(`CREATE TABLE IF NOT EXISTS public\\.${row.table} \\(([\\s\\S]*?)\\n\\);`));
    assert.ok(tableBlock, `${row.table} has no CREATE TABLE`);
    const added = new RegExp(`ALTER TABLE public\\.${row.table} ADD COLUMN IF NOT EXISTS ${row.column}\\b`).test(sql);
    const inTable = new RegExp(`\\n\\s+${row.column}\\s+`).test(tableBlock[1]);
    assert.ok(inTable || added, `${row.table}.${row.column} does not exist in the schema`);
  }
});

test('the app_settings table and the user_id delete are gone for good', () => {
  // app_settings is not a table in any migration; a delete aimed at it is one
  // more silent no-op. blocked_senders.guardian_id is the other phantom column
  // the old loop carried.
  assert.equal(ACCOUNT_ROWS.some((row) => row.table === 'app_settings'), false);
  assert.equal(ACCOUNT_ROWS.some((row) => row.column === 'guardian_id' && row.table === 'blocked_senders'), false);
  const app = readFileSync(fileURLToPath(new URL('../app.ts', import.meta.url)), 'utf8');
  // One owner for the deletion. The route never refuses up front for a missing
  // salt any more: it passes what it has and the delete reports a real failure.
  assert.equal((app.match(/deleteAccountData\(/g) ?? []).length, 1);
  // The rate-limit rows carry the account id inside a text bucket, so no column
  // walk would ever have found them. They are deleted by the key itself, and a
  // deletion that leaves the id behind contradicts what the screen promises.
  const deletion = readFileSync(fileURLToPath(new URL('../account-delete.ts', import.meta.url)), 'utf8');
  assert.match(deletion, /from\('rate_limit_windows'\)[\s\S]{0,160}?like\('bucket', `%:\$\{userId\}`\)/);
  assert.equal(/code: "not_configured"\s*,\s*\n\s*message: "Account deletion/.test(app), false);
  assert.match(app, /code: "incomplete"/);
});
