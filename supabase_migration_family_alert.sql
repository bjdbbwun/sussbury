-- Family alerts: one per scan, and the facts the guardian's screen needs.
--
-- Run after supabase_migration.sql. Idempotent: safe to run twice.
--
-- Why it exists. A dangerous scan now raises the alert on the server, in the
-- analyze path, and the person is told that it did. Two things were missing for
-- that to be honest: a guarantee that one scan cannot ring someone's family
-- twice, and enough on the row for the guardian's screen to say what happened
-- in the guardian's own language instead of only in the English line.

-- ---------------------------------------------------------------------------
-- 1. The facts, next to the English line
-- ---------------------------------------------------------------------------
-- message stays as it is: the one-line English summary that is already shown.
-- These three are what a screen reads to write its own sentence.
ALTER TABLE public.family_alerts ADD COLUMN IF NOT EXISTS content_type TEXT;
ALTER TABLE public.family_alerts ADD COLUMN IF NOT EXISTS verdict TEXT;
ALTER TABLE public.family_alerts ADD COLUMN IF NOT EXISTS risk_level TEXT;

DO $$
BEGIN
    ALTER TABLE public.family_alerts DROP CONSTRAINT IF EXISTS family_alerts_content_type_check;
    ALTER TABLE public.family_alerts ADD CONSTRAINT family_alerts_content_type_check
        CHECK (content_type IS NULL OR content_type IN ('url', 'message', 'crypto_wallet', 'image', 'qr', 'text', 'sms', 'email', 'phone'));
EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'family_alerts.content_type kept without its CHECK: existing rows hold values outside the list.';
END;
$$;

DO $$
BEGIN
    ALTER TABLE public.family_alerts DROP CONSTRAINT IF EXISTS family_alerts_verdict_check;
    ALTER TABLE public.family_alerts ADD CONSTRAINT family_alerts_verdict_check
        CHECK (verdict IS NULL OR verdict IN ('safe', 'suspicious', 'dangerous', 'unknown'));
EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'family_alerts.verdict kept without its CHECK: existing rows hold values outside the list.';
END;
$$;

DO $$
BEGIN
    ALTER TABLE public.family_alerts DROP CONSTRAINT IF EXISTS family_alerts_risk_level_check;
    ALTER TABLE public.family_alerts ADD CONSTRAINT family_alerts_risk_level_check
        CHECK (risk_level IS NULL OR risk_level IN ('low', 'medium', 'high', 'critical'));
EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'family_alerts.risk_level kept without its CHECK: existing rows hold values outside the list.';
END;
$$;

-- ---------------------------------------------------------------------------
-- 2. One alert per scan
-- ---------------------------------------------------------------------------
-- threat_id is the scan id. A genuine re-check writes a new scan row and
-- deserves a new alert; the same scan fired twice must not ring the family
-- twice. The index is partial because the rows that are not about a scan
-- (sos_manual, weekly_report, family_link_established) carry a null threat_id.
--
-- The delete below can only touch exact duplicates of one scan, and it keeps
-- the earliest of them. It is here so the index can be created on a database
-- that already has one.
DELETE FROM public.family_alerts a
USING public.family_alerts b
WHERE a.threat_id IS NOT NULL
  AND a.threat_id = b.threat_id
  AND (a.created_at, a.id) > (b.created_at, b.id);

CREATE UNIQUE INDEX IF NOT EXISTS family_alerts_one_per_scan
    ON public.family_alerts (threat_id)
    WHERE threat_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 3. The person's own history says what was shared
-- ---------------------------------------------------------------------------
-- The result screen says the circle was told; a week later the history row has
-- to say the same thing. Who was told is the guardian on the alert row itself,
-- which is reachable through threat_id = the scan id.
ALTER TABLE public.scan_history ADD COLUMN IF NOT EXISTS family_notified BOOLEAN DEFAULT FALSE;
