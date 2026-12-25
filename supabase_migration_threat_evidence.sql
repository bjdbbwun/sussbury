-- How a threat_entries row was established: seen, or only suspected.
--
-- A feed reports a page or a host it saw. A sweep writes down a name because it
-- looks like a brand. Both were stored the same way, so the engine called a
-- lookalike domain that is simply offered for sale a confirmed scam, and the card
-- said it was impersonating a bank.
--
-- The default is 'confirmed' because every row written before this column came
-- from a feed, and adding a column with a default does not rewrite the table.
-- The two hand-built sweeps are the exception, and they are updated below.

ALTER TABLE public.threat_entries
  ADD COLUMN IF NOT EXISTS evidence TEXT NOT NULL DEFAULT 'confirmed';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'threat_entries_evidence_check'
      AND conrelid = 'public.threat_entries'::regclass
  ) THEN
    ALTER TABLE public.threat_entries
      ADD CONSTRAINT threat_entries_evidence_check
      CHECK (evidence IN ('confirmed', 'candidate'));
  END IF;
END;
$$;

-- A name a sweep wrote down is a candidate: a resemblance, not a sighting.
UPDATE public.threat_entries
SET evidence = 'candidate'
WHERE source LIKE 'bank_sweep%' OR source LIKE 'ma_brand_sweep%';

CREATE INDEX IF NOT EXISTS idx_threat_entries_evidence ON public.threat_entries (evidence);
