-- ---------------------------------------------------------------------------
-- The scam radar's intake.
--
-- radar_candidates is where the daily collector (scripts/radar/collect.mjs,
-- .github/workflows/radar-daily.yml) puts what it found on public Moroccan
-- sources: a title, a short excerpt, the type of technique, the steps a person
-- should take, and the link to where it came from. Nothing in this table is
-- shown to anyone by itself. `status` starts at 'candidate'; only a person
-- moves a row to 'approved', and the radar screen reads approved rows only.
--
-- Two things the schema enforces instead of trusting the collector:
--   * dedupe_key is UNIQUE. A feed read again tomorrow, or two outlets carrying
--     the same story, cannot become two entries. The collector inserts with
--     resolution=ignore-duplicates, so the database decides what is new and the
--     run log reports what it actually kept.
--   * a row cannot reach 'approved' or 'published' without reviewed_at, so
--     nothing lands in the app through a default value.
--
-- radar_runs is one row per collector run: the same facts as the run log the
-- workflow commits, so the owner dashboard can show whether the radar is still
-- being fed without opening the repository.
--
-- Service role only. Safe to re-run.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.radar_candidates (
    id BIGSERIAL PRIMARY KEY,

    -- sha256 of the normalised title plus the scam type. The unique index below
    -- is the only dedupe that counts.
    dedupe_key TEXT NOT NULL,

    status TEXT NOT NULL DEFAULT 'candidate',
    -- 'high' when the source text describes a technique; 'low' when it is only
    -- a report (an arrest, a hearing) that may still be the first trace of one.
    confidence TEXT NOT NULL DEFAULT 'low',

    lang TEXT NOT NULL DEFAULT 'ar',
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    warning_signs TEXT[] NOT NULL DEFAULT '{}',
    what_to_do TEXT[] NOT NULL DEFAULT '{}',
    scam_type TEXT NOT NULL DEFAULT 'phishing',

    source_name TEXT NOT NULL,
    source_url TEXT NOT NULL,
    source_kind TEXT NOT NULL,
    source_published_at TIMESTAMPTZ,

    -- The source's own words, trimmed and scrubbed of phone numbers, handles
    -- and links, so a reviewer can check the extractor without leaving the app.
    raw_excerpt TEXT,
    extractor TEXT NOT NULL DEFAULT 'rules-v1',
    notes TEXT,

    fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reviewed_at TIMESTAMPTZ,
    reviewed_by TEXT,

    CONSTRAINT radar_candidates_status_check
        CHECK (status IN ('candidate', 'approved', 'rejected', 'published')),
    CONSTRAINT radar_candidates_confidence_check
        CHECK (confidence IN ('high', 'low')),
    CONSTRAINT radar_candidates_lang_check
        CHECK (lang IN ('ar', 'fr', 'en')),
    CONSTRAINT radar_candidates_kind_check
        CHECK (source_kind IN ('news', 'regulator', 'bank', 'telegram', 'manual')),
    CONSTRAINT radar_candidates_scam_type_check
        CHECK (scam_type IN (
            'bank_impersonation', 'whatsapp_takeover', 'investment_fraud',
            'pyramid_scheme', 'gov_impersonation', 'delivery_scam',
            'prize_scam', 'job_scam', 'sextortion', 'phishing'
        )),
    -- The review gate: nothing is shown before a person has seen it.
    CONSTRAINT radar_candidates_reviewed_before_shown
        CHECK (status IN ('candidate', 'rejected') OR reviewed_at IS NOT NULL),
    CONSTRAINT radar_candidates_source_url_check
        CHECK (source_url ~ '^https?://')
);

-- The conflict target the collector inserts against.
CREATE UNIQUE INDEX IF NOT EXISTS radar_candidates_dedupe_key
    ON public.radar_candidates (dedupe_key);

-- The reviewer's queue: newest first, unreviewed first.
CREATE INDEX IF NOT EXISTS idx_radar_candidates_queue
    ON public.radar_candidates (status, source_published_at DESC NULLS LAST, id DESC);

-- What the radar screen reads.
CREATE INDEX IF NOT EXISTS idx_radar_candidates_approved
    ON public.radar_candidates (status, source_published_at DESC NULLS LAST)
    WHERE status IN ('approved', 'published');

CREATE INDEX IF NOT EXISTS idx_radar_candidates_type
    ON public.radar_candidates (scam_type, status);

CREATE TABLE IF NOT EXISTS public.radar_runs (
    id BIGSERIAL PRIMARY KEY,
    started_at TIMESTAMPTZ NOT NULL,
    finished_at TIMESTAMPTZ NOT NULL,
    status TEXT NOT NULL,
    sources_ok INTEGER NOT NULL DEFAULT 0,
    sources_failed INTEGER NOT NULL DEFAULT 0,
    items_seen INTEGER NOT NULL DEFAULT 0,
    candidates INTEGER NOT NULL DEFAULT 0,
    inserted INTEGER NOT NULL DEFAULT 0,
    error TEXT,
    run_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT radar_runs_status_check
        CHECK (status IN ('ok', 'partial', 'failed'))
);

CREATE INDEX IF NOT EXISTS idx_radar_runs_recent
    ON public.radar_runs (started_at DESC);

COMMENT ON TABLE public.radar_candidates IS
    'Unreviewed scam techniques found by the daily collector. status=''candidate'' until a person approves.';
COMMENT ON COLUMN public.radar_candidates.dedupe_key IS
    'sha256(normalised title | scam_type). UNIQUE: the collector inserts with resolution=ignore-duplicates.';
COMMENT ON COLUMN public.radar_candidates.confidence IS
    'high = the source text describes a technique; low = a report (arrest, hearing) that may still be the first trace of one.';
COMMENT ON COLUMN public.radar_candidates.raw_excerpt IS
    'The source''s own words, scrubbed of phone numbers, handles and links before storage.';
COMMENT ON TABLE public.radar_runs IS
    'One row per collector run, written by scripts/radar/collect.mjs. Mirrors the run log committed by the workflow.';

-- Service role only: the app reads the radar through the server, and no
-- browser should ever be able to write a candidate or read the queue.
ALTER TABLE public.radar_candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.radar_runs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.radar_candidates FROM anon, authenticated;
REVOKE ALL ON public.radar_runs FROM anon, authenticated;
