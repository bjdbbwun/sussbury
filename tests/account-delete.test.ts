import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { ACCOUNT_ROWS, deleteAccountData, reporterKeyFor } from '../account-delete.ts';
import { subjectKeyFor } from '../src/lib/learning.ts';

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
    // Case-insensitive: one migration writes its CREATE TABLE in lower case, and
    // the table it creates is no less real for it.
    const tableBlock = sql.match(new RegExp(`CREATE TABLE IF NOT EXISTS public\\.${row.table} \\(([\\s\\S]*?)\\n\\);`, 'i'));
    assert.ok(tableBlock, `${row.table} has no CREATE TABLE`);
    const added = new RegExp(`ALTER TABLE public\\.${row.table} ADD COLUMN IF NOT EXISTS ${row.column}\\b`, 'i').test(sql);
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

// ---------------------------------------------------------------------------
// The promise the privacy policy makes: a deleted account leaves nothing behind.
//
// The tests above check that the deletion *asks* for each row. This one runs it
// against a database that actually holds rows - one account's, another
// account's, and a signed-out visitor's - and then looks for anything left.
// ---------------------------------------------------------------------------


const OTHER = '99999999-8888-7777-6666-555555555555';

/** `%` and `_` are the only wildcards a bucket pattern uses. */
function likeToRegExp(pattern: string): RegExp {
  const body = pattern
    .split('')
    .map((character) => {
      if (character === '%') return '.*';
      if (character === '_') return '.';
      return character.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    })
    .join('');
  return new RegExp(`^${body}$`);
}

/**
 * A stand-in for the database that keeps rows: a delete really removes them, a
 * like really matches, and a table that was never seeded stays empty. If the
 * deletion stops asking for a table, the rows stay and the test finds them.
 */
function makeDatabase(seed: Record<string, Array<Record<string, unknown>>>) {
  const tables: Record<string, Array<Record<string, unknown>>> = {};
  for (const [name, rows] of Object.entries(seed)) tables[name] = rows.map((row) => ({ ...row }));
  let userDeleted = false;

  const rowsOf = (table: string) => (tables[table] ??= []);
  const drop = (table: string, matches: (row: Record<string, unknown>) => boolean) => {
    tables[table] = rowsOf(table).filter((row) => !matches(row));
  };

  return {
    tables,
    userDeleted: () => userDeleted,
    from(table: string) {
      return {
        select: (_columns: string) => ({
          eq: async (column: string, value: string) => ({
            data: rowsOf(table).filter((row) => row[column] === value).map((row) => ({ id: row.id })),
            error: null,
          }),
        }),
        delete: () => ({
          eq: async (column: string, value: string) => {
            drop(table, (row) => row[column] === value);
            return { data: null, error: null };
          },
          in: async (column: string, values: string[]) => {
            drop(table, (row) => values.includes(String(row[column])));
            return { data: null, error: null };
          },
          like: async (column: string, pattern: string) => {
            const shape = likeToRegExp(pattern);
            drop(table, (row) => typeof row[column] === 'string' && shape.test(String(row[column])));
            return { data: null, error: null };
          },
        }),
        update: (patch: Record<string, unknown>) => ({
          eq: async (column: string, value: string) => {
            for (const row of rowsOf(table)) if (row[column] === value) Object.assign(row, patch);
            return { data: null, error: null };
          },
        }),
      };
    },
    rpc: async (name: string, args: Record<string, unknown>) => {
      if (name === 'learning_feedback_delete') {
        drop('learning_feedback', (row) => row.subject_key === args.p_subject_key);
        return { data: 1, error: null };
      }
      return { data: 1, error: null };
    },
    auth: {
      admin: {
        deleteUser: async (_id: string) => {
          userDeleted = true;
          return { error: null };
        },
      },
    },
  };
}

test('after a deletion no row for that account survives in any table', async () => {
  const moneyKey = reporterKeyFor(USER, MONEY_PEPPER);
  const learningKey = subjectKeyFor(USER, FEEDBACK_PEPPER);
  const store = makeDatabase({
    profiles: [{ id: USER }, { id: OTHER }],
    scan_history: [
      { id: 'scan-1', user_id: USER },
      { id: 'scan-2', user_id: OTHER },
    ],
    scan_evidence: [{ scan_id: 'scan-1' }, { scan_id: 'scan-2' }],
    incident_cases: [{ id: 'case-1', user_id: USER }, { id: 'case-2', user_id: OTHER }],
    notifications: [{ id: 'n-1', user_id: USER }],
    family_alerts: [
      { id: 'fa-1', senior_id: USER, guardian_id: OTHER },
      { id: 'fa-2', senior_id: OTHER, guardian_id: USER },
      { id: 'fa-3', senior_id: OTHER, guardian_id: OTHER },
    ],
    trusted_contacts: [{ id: 'tc-1', owner_id: USER }],
    blocked_senders: [{ id: 'bs-1', senior_id: USER, blocked_by: OTHER }, { id: 'bs-2', senior_id: OTHER, blocked_by: OTHER }],
    contact_messages: [
      { id: 'cm-1', user_id: USER, from_email: 'them@example.com' },
      { id: 'cm-2', user_id: null, from_email: 'visitor@example.com' },
    ],
    push_subscriptions: [{ id: 'ps-1', user_id: USER }],
    family_invites: [{ id: 'fi-1', guardian_id: USER, invitee_email: 'a@example.com' }],
    money_reports: [{ id: 'mr-1', reporter_key: moneyKey }, { id: 'mr-2', reporter_key: 'someone-else' }],
    ai_judge_usage: [{ scope: `user:${USER}` }, { scope: `user:${OTHER}` }],
    learning_feedback: [{ subject_key: learningKey }, { subject_key: 'someone-else' }],
    rate_limit_windows: [
      { bucket: `scan:${USER}`, window_start: 'w' },
      { bucket: `contact:${USER}`, window_start: 'w' },
      { bucket: `scan:${OTHER}`, window_start: 'w' },
      // A signed-out visitor's window names an address, not an account.
      { bucket: 'contact-ip:203.0.113.9', window_start: 'w' },
    ],
  });

  const result = await deleteAccountData(store, { userId: USER, moneyPepper: MONEY_PEPPER, feedbackPepper: FEEDBACK_PEPPER });
  assert.equal(result.ok, true);
  assert.equal(result.failed, null);
  assert.equal(store.userDeleted(), true);

  // Every column-targeted table: nothing left that names the account.
  for (const row of ACCOUNT_ROWS) {
    const survivors = store.tables[row.table].filter((entry) => entry[row.column] === USER);
    assert.deepEqual(survivors, [], `${row.table}.${row.column} still holds a row for the deleted account`);
  }

  // The rows that carry no id of their own.
  assert.deepEqual(store.tables.scan_evidence, [{ scan_id: 'scan-2' }], 'the evidence behind the deleted account is gone, and only that');
  assert.deepEqual(store.tables.money_reports.map((row) => row.id), ['mr-2'], 'the reports filed by the account are gone');
  assert.deepEqual(store.tables.learning_feedback.map((row) => row.subject_key), ['someone-else'], 'the shared messages are gone');
  assert.deepEqual(store.tables.ai_judge_usage.map((row) => row.scope), [`user:${OTHER}`], 'the model allowance is gone');
  assert.deepEqual(store.tables.profiles.map((row) => row.id), [OTHER], 'the profile is gone');

  // The bucket that carried the id inside a text key: both of them.
  assert.deepEqual(
    store.tables.rate_limit_windows.map((row) => row.bucket),
    [`scan:${OTHER}`, 'contact-ip:203.0.113.9'],
    'no rate-limit bucket may still name the deleted account',
  );

  // Nothing else was taken with it: the other account keeps its rows, and the
  // message a signed-out visitor wrote is not this account's to delete.
  assert.deepEqual(store.tables.scan_history.map((row) => row.id), ['scan-2']);
  assert.deepEqual(store.tables.family_alerts.map((row) => row.id), ['fa-3']);
  assert.deepEqual(store.tables.contact_messages.map((row) => row.id), ['cm-2']);
  assert.deepEqual(store.tables.blocked_senders.map((row) => row.id), ['bs-2']);
  assert.deepEqual(store.tables.family_invites, []);
});
