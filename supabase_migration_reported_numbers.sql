-- Shared Moroccan reported-number registry. Seed data is supplied separately
-- in the private SQL attachment. This migration stores only an internal FK to
-- an existing money_reports row, never a copied account ID or reporter key.

CREATE TABLE IF NOT EXISTS public.number_reports (
    id BIGSERIAL PRIMARY KEY,
    number_e164 TEXT NOT NULL CHECK (number_e164 ~ '^\+212[67][0-9]{8}$'),
    report_ref BIGINT NULL REFERENCES public.money_reports(id) ON DELETE CASCADE,
    source TEXT NOT NULL CHECK (source IN ('user_report', 'seed_public_complaints')),
    category TEXT NOT NULL CHECK (category IN ('bank_information', 'asked_money', 'fake_seller', 'fake_buyer', 'fake_job', 'family_emergency', 'other')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT number_reports_source_reference_check CHECK (
      (source = 'user_report' AND report_ref IS NOT NULL)
      OR (source = 'seed_public_complaints' AND report_ref IS NULL)
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_number_reports_report_ref
  ON public.number_reports (report_ref) WHERE report_ref IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_number_reports_one_seed_per_number
  ON public.number_reports (number_e164, source) WHERE report_ref IS NULL;
CREATE INDEX IF NOT EXISTS idx_number_reports_number_created
  ON public.number_reports (number_e164, created_at DESC);

ALTER TABLE public.number_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.number_reports FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.number_reports TO service_role;

INSERT INTO public.number_reports (number_e164, report_ref, source, category, created_at)
SELECT mr.target_value, mr.id, 'user_report', mr.reason, mr.created_at
  FROM public.money_reports AS mr
 WHERE mr.target_kind = 'phone'
   AND mr.target_value ~ '^\+212[67][0-9]{8}$'
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.record_number_report()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.target_kind <> 'phone' THEN RETURN NEW; END IF;
  IF NEW.target_value !~ '^\+212[67][0-9]{8}$' THEN
    RAISE EXCEPTION 'Phone report is not normalized to Moroccan mobile E.164';
  END IF;
  INSERT INTO public.number_reports (number_e164, report_ref, source, category, created_at)
  VALUES (NEW.target_value, NEW.id, 'user_report', NEW.reason, NEW.created_at)
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.record_number_report() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_number_report() TO service_role;
DROP TRIGGER IF EXISTS money_reports_to_number_reports ON public.money_reports;
CREATE TRIGGER money_reports_to_number_reports
  AFTER INSERT ON public.money_reports
  FOR EACH ROW EXECUTE FUNCTION public.record_number_report();

-- The backend fetches the existing report references and reporter keys, then
-- the separately named number-registry and number-spoof modules compute signals.
-- This RPC is server-only because reporter_key is internal data.
DROP FUNCTION IF EXISTS public.lookup_reported_number(TEXT, TIMESTAMPTZ);
DROP FUNCTION IF EXISTS public.lookup_reported_number(TEXT);
CREATE OR REPLACE FUNCTION public.number_report_events(p_number TEXT)
RETURNS TABLE (
  number_e164 TEXT,
  report_ref BIGINT,
  source TEXT,
  category TEXT,
  created_at TIMESTAMPTZ,
  reporter_key TEXT
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT nr.number_e164, nr.report_ref, nr.source, nr.category, nr.created_at, mr.reporter_key
    FROM public.number_reports AS nr
    LEFT JOIN public.money_reports AS mr ON mr.id = nr.report_ref
   WHERE nr.number_e164 = p_number
     AND nr.created_at <= NOW()
     AND p_number ~ '^\+212[67][0-9]{8}$'
   ORDER BY nr.created_at ASC;
$$;
REVOKE ALL ON FUNCTION public.number_report_events(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.number_report_events(TEXT) TO service_role;
