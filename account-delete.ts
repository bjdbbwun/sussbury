// Deleting an account, and being able to say what happened.
//
// The first version walked a list of tables and deleted rows by a user_id
// column. Two of those columns do not exist: money_reports has no user_id (it
// keeps a salted reporter_key, because a report carries no identity), and
// app_settings is not a table at all. The code swallowed every "does not
// exist" error on purpose, to survive a deployment that lacks a table, so the
// endpoint answered success while the reports someone filed stayed behind, and
// the screen told them their account and its data were gone.
//
// This module is the one owner of that work. It deletes what actually exists,
// in an order where a retry can finish the job, and it names the step that
// stopped it instead of pretending.

import { createHash } from 'node:crypto';
import { deleteLearningRows } from './src/lib/learning.js';

export interface AccountDeleteStore {
  from: (table: string) => any;
  rpc: (
    name: string,
    args: Record<string, unknown>,
  ) => Promise<{ data: unknown; error: { message: string; code?: string } | null }>;
  auth: { admin: { deleteUser: (id: string) => Promise<{ error: { message: string } | null }> } };
}

export interface AccountDeleteInput {
  userId: string;
  /**
   * The salt the money reports were filed under. Empty when the deployment
   * never set it: nothing can be keyed to a salt that does not exist, so the
   * step has nothing to find and is skipped rather than refusing the delete.
   */
  moneyPepper: string;
  /** The salt the learning rows were written under, on the same terms. */
  feedbackPepper: string;
}

export interface AccountDeleteResult {
  ok: boolean;
  /** The step that stopped the deletion, in words a screen can show. */
  failed: string | null;
}

/**
 * A table this deployment never created: nothing to delete, not a failure.
 *
 * Two codes mean that, and only two. Postgres says 42P01 ("relation does not
 * exist"); PostgREST, which sits in front of it, answers PGRST205 ("could not
 * find the table in the schema cache") and never reaches Postgres at all. The
 * deletion only knew the first, so on 20 Dec 2026 every account stopped at
 * ai_judge_usage, a table this deployment does not have, and the profile and the
 * sign-in survived a deletion the screen said had failed.
 *
 * PGRST204 (a missing column) is not in this list on purpose: a table that is
 * there but missing a column is a schema drift the operator has to see.
 */
const MISSING_TABLE = new Set(['42P01', 'PGRST205']);

/**
 * The reporter key a person's money reports are filed under. The same
 * derivation as the report endpoint, so the rows can be found by the account
 * that filed them and by nobody else.
 */
export function reporterKeyFor(userId: string, pepper: string): string {
  return createHash('sha256').update(`${userId}:${pepper}`).digest('hex').slice(0, 32);
}

/** Tables that carry the account id in a column that exists. */
export const ACCOUNT_ROWS: Array<{ table: string; column: string; label: string }> = [
  { table: 'incident_cases', column: 'user_id', label: 'your cases' },
  { table: 'notifications', column: 'user_id', label: 'your notifications' },
  { table: 'family_alerts', column: 'senior_id', label: 'your family alerts' },
  { table: 'family_alerts', column: 'guardian_id', label: 'the family alerts you received' },
  { table: 'trusted_contacts', column: 'owner_id', label: 'your trusted contacts' },
  // blocked_senders has no guardian_id: the column is blocked_by, and its
  // foreign key is ON DELETE SET NULL on purpose. A block a guardian set for
  // someone else is that person's protection, so it stays and loses the
  // attribution. The old loop aimed at blocked_senders.guardian_id, which is
  // the same kind of phantom column as money_reports.user_id.
  { table: 'blocked_senders', column: 'senior_id', label: 'your blocked numbers' },
  { table: 'scan_history', column: 'user_id', label: 'your checks' },
  // The contact page stores what a person wrote to the operator, and the row
  // carries their id. Its foreign key is ON DELETE SET NULL, so nothing else
  // would ever remove it: without this line a deleted account left its messages
  // behind, addressed by an email address that was supposed to be gone.
  { table: 'contact_messages', column: 'user_id', label: 'the messages you sent us' },
  // The devices a person's notifications go to, and the invites they sent to
  // bring family members in. Both cascade from the profile row in the schema,
  // and both are deleted here as well: a promise that depends on a cascade
  // ordering is a promise that breaks the day the schema changes.
  { table: 'push_subscriptions', column: 'user_id', label: 'the devices your notifications go to' },
  { table: 'family_invites', column: 'guardian_id', label: 'the family invites you sent' },
];

/**
 * What the deletion covers, in full, so the list can be checked against the
 * schema (every table in `supabase_migration*.sql` was walked on 23 Dec 2026):
 *
 *   profiles            id             deleted here
 *   scan_history        user_id        deleted here
 *   scan_evidence       scan_id        deleted here, through the scans above
 *   incident_cases      user_id        deleted here
 *   notifications       user_id        deleted here
 *   family_alerts       senior_id      deleted here
 *   family_alerts       guardian_id    deleted here
 *   trusted_contacts    owner_id       deleted here
 *   blocked_senders     senior_id      deleted here (blocked_by is nulled by FK)
 *   contact_messages    user_id        deleted here
 *   push_subscriptions  user_id        deleted here
 *   family_invites      guardian_id    deleted here
 *   money_reports       reporter_key   deleted here, by the recomputed salted key
 *   learning_feedback   subject_key    deleted here, by the RPC that recomputes it
 *   ai_judge_usage      scope          deleted here, scope `user:<id>`
 *   rate_limit_windows  bucket         deleted here, every bucket ending `:<id>`
 *   auth.users          id             deleted last, by the admin API
 *
 * And the tables that hold nobody's rows: ai_judge_cache, brand_templates,
 * feed_alerts, radar_candidates, radar_runs, threat_entries, threat_feed_runs,
 * threat_sources. One exception is deliberate: enterprise_api_keys.created_by
 * is ON DELETE SET NULL, so a key the person created for a company stays and
 * loses the attribution. The key belongs to the company, not to the account.
 */

export async function deleteAccountData(
  store: AccountDeleteStore,
  input: AccountDeleteInput,
): Promise<AccountDeleteResult> {
  const { userId, moneyPepper, feedbackPepper } = input;

  // Two kinds of rows carry no id of their own: the reports a person filed and
  // the messages they chose to share. Both are found by recomputing a salted
  // key, so both need their salt. A salt the deployment never set is not a
  // reason to refuse the deletion: nothing can have been written under a key
  // that could never be computed, because both write paths refuse without it
  // (see /api/v1/money/report and /api/v1/feedback). The step that needs that
  // salt therefore has nothing to match, and the deletion goes on and finishes.
  // Refusing here broke the promise the settings screen makes to every account.
  const hasMoneyPepper = Boolean(moneyPepper.trim());
  const hasFeedbackPepper = Boolean(feedbackPepper.trim());
  if (!hasMoneyPepper || !hasFeedbackPepper) {
    console.warn(
      '[Sussbury Account Delete] no salt for',
      [!hasMoneyPepper ? 'money reports' : null, !hasFeedbackPepper ? 'shared messages' : null]
        .filter(Boolean)
        .join(' and '),
      '— those rows cannot exist, so their step is skipped.',
    );
  }

  const step = async (
    label: string,
    run: () => Promise<{ error: { message: string; code?: string } | null } | null>,
  ): Promise<string | null> => {
    try {
      const result = await run();
      const error = result?.error ?? null;
      if (!error) return null;
      if (error.code && MISSING_TABLE.has(error.code)) return null;
      console.error(`[Sussbury Account Delete] ${label} failed:`, error.message);
      return label;
    } catch (error: any) {
      console.error(`[Sussbury Account Delete] ${label} threw:`, error?.message || error);
      return label;
    }
  };

  // The evidence rows hang off the scans, so they go first while the scans are
  // still there to be found.
  try {
    const { data: scans } = await store.from('scan_history').select('id').eq('user_id', userId);
    const scanIds = ((scans ?? []) as Array<{ id: string }>).map((row) => row.id);
    if (scanIds.length > 0) {
      const failed = await step('the evidence behind your checks', () =>
        store.from('scan_evidence').delete().in('scan_id', scanIds),
      );
      if (failed) return { ok: false, failed };
    }
  } catch (error: any) {
    console.error('[Sussbury Account Delete] could not list scans:', error?.message || error);
    return { ok: false, failed: 'your checks' };
  }

  for (const row of ACCOUNT_ROWS) {
    const failed = await step(row.label, () => store.from(row.table).delete().eq(row.column, userId));
    if (failed) return { ok: false, failed };
  }

  // The reports this person filed. They carry no user id, only the salted key
  // they were filed under, so they are found by recomputing it.
  if (hasMoneyPepper) {
    const failedReports = await step('the reports you filed', () =>
      store.from('money_reports').delete().eq('reporter_key', reporterKeyFor(userId, moneyPepper)),
    );
    if (failedReports) return { ok: false, failed: failedReports };
  }

  // The model allowance rows are keyed by scope, and one of those scopes is
  // this account.
  const failedUsage = await step('your check allowance', () =>
    store.from('ai_judge_usage').delete().eq('scope', `user:${userId}`),
  );
  if (failedUsage) return { ok: false, failed: failedUsage };

  // The rate-limit windows are keyed by bucket, and the scan bucket is the
  // account id: `scan:<uuid>`. It is the one table where the id sits inside a
  // text key rather than in a column, so the deletion that walked columns left
  // it behind - the account was gone and its identifier was still in the
  // database, under a screen that had just said the account and its data were
  // deleted.
  // Every bucket that names this account, whatever it is called: the scan
  // budget and the contact budget both end in the id, and a future bucket will
  // too. Matching the suffix means a new bucket cannot quietly outlive the
  // account again.
  const failedLimit = await step('your check limits', () =>
    store.from('rate_limit_windows').delete().like('bucket', `%:${userId}`),
  );
  if (failedLimit) return { ok: false, failed: failedLimit };

  // The messages this person chose to share, keyed by the same kind of salted
  // hash and found by recomputing it.
  if (hasFeedbackPepper) {
    try {
      await deleteLearningRows(store as any, userId, feedbackPepper);
    } catch (error: any) {
      console.error('[Sussbury Account Delete] learning rows failed:', error?.message || error);
      return { ok: false, failed: 'the messages you shared to improve the checks' };
    }
  }

  // Anyone this person was the guardian of loses the link, not their account.
  const failedUnlink = await step('the family links you set', () =>
    store.from('profiles').update({ guardian_id: null }).eq('guardian_id', userId),
  );
  if (failedUnlink) return { ok: false, failed: failedUnlink };

  const failedProfile = await step('your profile', () => store.from('profiles').delete().eq('id', userId));
  if (failedProfile) return { ok: false, failed: failedProfile };

  // Last, and only once everything else is gone: the sign-in itself.
  try {
    const { error } = await store.auth.admin.deleteUser(userId);
    if (error) {
      console.error('[Sussbury Account Delete] auth user failed:', error.message);
      return { ok: false, failed: 'your sign-in' };
    }
  } catch (error: any) {
    console.error('[Sussbury Account Delete] auth user threw:', error?.message || error);
    return { ok: false, failed: 'your sign-in' };
  }

  return { ok: true, failed: null };
}
