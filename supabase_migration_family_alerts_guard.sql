-- ---------------------------------------------------------------------------
-- A family alert belongs to the circle it names.
--
-- Found in the audit of 2026-12-21.
--
-- The insert policy on public.family_alerts only checked the senior's side:
--
--     CREATE POLICY "Seniors raise own alerts" ON public.family_alerts
--         FOR INSERT WITH CHECK (auth.uid() = senior_id);
--
-- guardian_id was not part of the check, and the guardian's policy was FOR ALL
-- on (auth.uid() = guardian_id). So any signed-in account could insert a row
-- with senior_id set to itself and guardian_id set to anybody else's id, and
-- the row would appear in that person's alert list, with whatever text the
-- caller chose in `message`. That is a write into another account's screen:
-- spam, or a convincing fake alert inside an app whose whole promise is that
-- its warnings are real.
--
-- blocked_senders had the same shape on a smaller scale: its guardian policy
-- was FOR ALL on (auth.uid() = blocked_by), so a guardian could add a block
-- row for any senior_id at all.
--
-- The fix keeps every legitimate flow. The client raises SOS by reading its own
-- guardian_id and inserting it (src/components/FamilyShield.tsx), and a guardian
-- marks alerts read by updating rows where guardian_id is their own. Both still
-- work; what stops working is naming somebody else's circle.
--
-- Safe to re-run.
-- ---------------------------------------------------------------------------

-- 1. family_alerts: the guardian's policy, split so INSERT can be checked -----
DROP POLICY IF EXISTS "Guardians manage family alerts" ON public.family_alerts;
DROP POLICY IF EXISTS "Guardians read family alerts" ON public.family_alerts;
DROP POLICY IF EXISTS "Guardians update family alerts" ON public.family_alerts;
DROP POLICY IF EXISTS "Guardians delete family alerts" ON public.family_alerts;

CREATE POLICY "Guardians read family alerts" ON public.family_alerts
    FOR SELECT USING (auth.uid() = guardian_id);

CREATE POLICY "Guardians update family alerts" ON public.family_alerts
    FOR UPDATE USING (auth.uid() = guardian_id) WITH CHECK (auth.uid() = guardian_id);

CREATE POLICY "Guardians delete family alerts" ON public.family_alerts
    FOR DELETE USING (auth.uid() = guardian_id);

-- The senior may raise an alert about themselves, and only to the guardian
-- their own profile names. The subquery reads the caller's own profile, which
-- the caller is already allowed to read.
DROP POLICY IF EXISTS "Seniors raise own alerts" ON public.family_alerts;
CREATE POLICY "Seniors raise own alerts" ON public.family_alerts
    FOR INSERT WITH CHECK (
        auth.uid() = senior_id
        AND guardian_id IS NOT NULL
        AND guardian_id = (SELECT p.guardian_id FROM public.profiles p WHERE p.id = auth.uid())
    );

-- 2. blocked_senders: same shape, same fix -----------------------------------
DROP POLICY IF EXISTS "Guardians manage blocked lists" ON public.blocked_senders;
DROP POLICY IF EXISTS "Guardians read blocked lists" ON public.blocked_senders;
DROP POLICY IF EXISTS "Guardians update blocked lists" ON public.blocked_senders;
DROP POLICY IF EXISTS "Guardians delete blocked lists" ON public.blocked_senders;

CREATE POLICY "Guardians read blocked lists" ON public.blocked_senders
    FOR SELECT USING (auth.uid() = blocked_by);

CREATE POLICY "Guardians update blocked lists" ON public.blocked_senders
    FOR UPDATE USING (auth.uid() = blocked_by) WITH CHECK (auth.uid() = blocked_by);

CREATE POLICY "Guardians delete blocked lists" ON public.blocked_senders
    FOR DELETE USING (auth.uid() = blocked_by);

-- A guardian may block a number for a senior who is linked to them right now.
DROP POLICY IF EXISTS "Guardians add blocked numbers" ON public.blocked_senders;
CREATE POLICY "Guardians add blocked numbers" ON public.blocked_senders
    FOR INSERT WITH CHECK (
        auth.uid() = blocked_by
        AND senior_id IN (SELECT p.id FROM public.profiles p WHERE p.guardian_id = auth.uid())
    );

-- ---------------------------------------------------------------------------
-- Check after running. As one signed-in account, this must fail with a policy
-- violation; the same account inserting its own senior_id and its own
-- guardian_id must succeed:
--
--   insert into public.family_alerts (senior_id, guardian_id, alert_type, message, is_read)
--   values (auth.uid(), '<some other account id>', 'sos_manual', 'probe', false);
--
-- And the policies now on the table:
--
--   select polname, polcmd, pg_get_expr(polwithcheck, polrelid) as with_check
--   from pg_policy where polrelid = 'public.family_alerts'::regclass;
-- ---------------------------------------------------------------------------
