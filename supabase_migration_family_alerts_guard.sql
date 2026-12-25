-- ---------------------------------------------------------------------------
-- A family alert belongs to the circle it names.
--
-- Found in the audit of 2026-12-21, and written against the live shape read
-- from pg_policy that day, not against the migration files:
--
--   public.family_alerts
--     Guardians read own alerts        SELECT
--     Guardians update own alerts      UPDATE   WITH CHECK (guardian_id = auth.uid())
--     Seniors raise own alerts         INSERT   WITH CHECK (auth.uid() = senior_id)
--     Seniors read own alerts          SELECT
--
--   public.blocked_senders
--     Guardians read linked seniors blocked senders   SELECT
--     Seniors read own blocked senders                SELECT
--
-- The insert policy checks only the senior's side. guardian_id is not in the
-- check at all, and there is no guardian insert policy to fall back on, so any
-- signed-in account can write a row with senior_id set to itself and
-- guardian_id set to anybody else's id, with whatever text it likes in
-- `message`. The row lands in that account's alert list as unread, wearing the
-- app's own design, inside an app whose whole promise is that its warnings are
-- real. That is the app delivering a fake warning for whoever wrote it.
--
-- One policy changes and nothing else:
--   * the guardian policies are left exactly as they are;
--   * blocked_senders is not touched. It has no insert policy at all, so it
--     already denies by default and the smaller version of this hole does not
--     exist there. Adding a policy to it would open one, not close one.
--
-- Safe to re-run.
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS "Seniors raise own alerts" ON public.family_alerts;

CREATE POLICY "Seniors raise own alerts" ON public.family_alerts
    FOR INSERT WITH CHECK (
        -- The row is the caller's own alert,
        auth.uid() = senior_id
        -- and it goes to the guardian this caller's own profile names. A caller
        -- cannot name somebody else's account, because the subquery reads the
        -- caller's own profile row, which is the only one they can read here.
        AND guardian_id IS NOT NULL
        AND guardian_id = (SELECT p.guardian_id FROM public.profiles p WHERE p.id = auth.uid())
    );

-- ---------------------------------------------------------------------------
-- Proof, in three steps, in the SQL editor. Each one is self-contained and
-- ends in rollback, so nothing is written.
--
-- 0. Pick two real accounts: one that has a guardian, and one that is not that
--    guardian. Run as the owner, no role change:
--
--      select a.id as attacker_id, a.guardian_id as attacker_guardian, b.id as victim_id
--      from public.profiles a
--      join public.profiles b on b.id <> a.id and b.id is distinct from a.guardian_id
--      where a.guardian_id is not null
--      limit 3;
--
-- 1. The attack. Expect: new row violates row-level security policy for table
--    "family_alerts". Before this file it returned INSERT 0 1.
--
--      begin;
--      set local role authenticated;
--      select set_config('request.jwt.claims', '{"sub":"<attacker_id>"}', true);
--      insert into public.family_alerts (senior_id, guardian_id, alert_type, message, is_read)
--      values ('<attacker_id>', '<victim_id>', 'sos_manual', 'probe', false);
--      rollback;
--
-- 2. The real SOS flow. Expect: INSERT 0 1.
--
--      begin;
--      set local role authenticated;
--      select set_config('request.jwt.claims', '{"sub":"<attacker_id>"}', true);
--      insert into public.family_alerts (senior_id, guardian_id, alert_type, message, is_read)
--      values ('<attacker_id>', '<attacker_guardian>', 'sos_manual', 'probe', false);
--      rollback;
--
-- And the policy itself, after:
--
--   select polname, polcmd, pg_get_expr(polwithcheck, polrelid) as with_check
--   from pg_policy where polrelid = 'public.family_alerts'::regclass
--   order by polname;
-- ---------------------------------------------------------------------------
