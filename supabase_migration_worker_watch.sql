-- ---------------------------------------------------------------------------
-- The 24/7 watch: what a Cloudflare Worker (worker/sussbury-watch) writes.
--
-- The daily Vercel crons pull whole feeds once a day. This migration adds what
-- the Worker needs to keep the same table fresh every few minutes, and records
-- the one source it is not allowed to read.
--
--   1. threat_entries.brand — the Moroccan brand a host impersonates, filled
--      when the Worker inserts the row. Null means "not matched", not "clean".
--   2. urlscan_brand — the discovery source that would sweep urlscan.io for
--      lookalike pages. It is registered OFF: urlscan's Terms of Service say
--      "Commercial use of any part of our service requires express written
--      permission", and Sussbury is a commercial product. The Worker reads this
--      row before every sweep, so turning the source on is one UPDATE once the
--      permission exists — no redeploy.
--
-- Safe to re-run.
-- ---------------------------------------------------------------------------

ALTER TABLE public.threat_entries ADD COLUMN IF NOT EXISTS brand TEXT;

CREATE INDEX IF NOT EXISTS idx_threat_entries_brand
    ON public.threat_entries (brand) WHERE brand IS NOT NULL;

INSERT INTO public.threat_sources (name, url, kind, licence, commercial_use, enabled, notes)
VALUES (
    'urlscan_brand',
    'https://urlscan.io/api/v1/search/',
    'domains',
    'urlscan.io Terms of Service (urlscan.io/terms): "The Site may not be used in connection with any commercial endeavors" and "Commercial use of any part of our service requires express written permission." No written permission held.',
    'forbidden',
    FALSE,
    'Brand-lookalike discovery by page title. Off until urlscan.io grants written commercial permission or a commercial plan is bought; the Worker will not query it while commercial_use is not allowed/conditional.'
)
ON CONFLICT (name) DO NOTHING;

-- The Certificate Transparency source the Worker sweeps every fifth cycle.
-- CT logs are public by design (RFC 6962) and place no commercial condition on
-- the names they publish, so this one is enabled; crt.sh is only the query
-- service in front of them.
INSERT INTO public.threat_sources (name, url, kind, licence, commercial_use, enabled, notes)
VALUES (
    'ct_brand',
    'https://crt.sh/',
    'domains',
    'Certificate Transparency logs (RFC 6962) are public, append-only records; certificate names are public data and carry no commercial-use condition. crt.sh is the public query service in front of them.',
    'allowed',
    TRUE,
    'Brand-lookalike discovery from certificate names only; no host is ever fetched. One brand alias per sweep, and only a registrable domain that carries both the brand and a lure word is stored.'
)
ON CONFLICT (name) DO NOTHING;
