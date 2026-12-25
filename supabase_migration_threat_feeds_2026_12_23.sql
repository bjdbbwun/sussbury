-- ---------------------------------------------------------------------------
-- Two more sources, and the transport that stops us re-downloading a list that
-- has not changed.
--
-- What is added, and on what terms:
--
--   tweetfeed_domains   CC0 1.0. TweetFeed collects indicators that people post
--                       on Twitter/X and serves its own filtered domain list.
--                       Its own documentation calls the lists "high-signal but
--                       unvetted", so a hit is a lead and the engine treats it
--                       as one (LEAD_ONLY_FEEDS in signals.ts).
--   tweetfeed_urls      same, the URL list.
--   destroy_check       No feed at all: the row that switches on the live
--                       per-scan check against api.destroy.tools/v1/check. It
--                       has no url, so it is never part of the freshness
--                       question, and it is off the moment this row is off.
--
-- Never ingested, at any severity, whatever a row says:
--   TweetFeed /v1/ioc        carries an `external` block that belongs to
--                            abuse.ch, which is not CC0 and never enters our
--                            data (refusedFeedUrl in threat-pull.ts refuses it
--                            in code as well).
--   Destroy community lists  aggregate third-party feeds. Only the project's
--                            own curated `primary` lists are read.
--
-- The two destroylist sources move from the GitHub raw host to the Destroy API.
-- It is the same PhishDestroy list, under the same licence position (its own
-- lists are CC0 1.0, and the API is the copy its documentation tells integrators
-- to use: full feed plus delta, "not git", so appeal removals and corrections
-- propagate). The API answers `ETag` and `Last-Modified`, so the nightly pull
-- becomes a `304` on the days the list did not change.
--
-- The names stay `destroylist` and `destroylist_verified`: the lead-only weight
-- in signals.ts, the labels a person reads, and the entries already stored all
-- key off those names.
--
-- Safe to re-run.
-- ---------------------------------------------------------------------------

-- What a conditional request needs: the validators the last successful pull
-- answered with, so the next pull can say "send it only if it changed".
ALTER TABLE public.threat_sources ADD COLUMN IF NOT EXISTS etag TEXT;
ALTER TABLE public.threat_sources ADD COLUMN IF NOT EXISTS last_modified TEXT;

-- A run that did nothing still has something to say: 304, pruned N entries.
ALTER TABLE public.threat_feed_runs ADD COLUMN IF NOT EXISTS note TEXT;

-- The Destroy API feeds. primary_active is the curated list filtered to the
-- domains that resolve right now (about 129k, the same list the GitHub file
-- carried); primary_content is the subset where the phishing page itself was
-- fetched and confirmed (about 27k).
UPDATE public.threat_sources SET
  url = 'https://api.destroy.tools/v1/feed/primary_active.txt',
  fallback_url = NULL,
  licence = 'CC0 1.0 Universal: PhishDestroy''s own published lists are released with no rights reserved, commercial use included, attribution not required. Community lists are not ours to ingest and are never read.',
  commercial_use = 'allowed',
  enabled = TRUE,
  notes = 'Primary Active: the curated list, filtered to domains that resolve in DNS right now. Read at lead weight: resolving is not a finding. Conditional request, so a list that has not changed costs a 304.'
WHERE name = 'destroylist';

UPDATE public.threat_sources SET
  url = 'https://api.destroy.tools/v1/feed/primary_content.txt',
  fallback_url = NULL,
  licence = 'CC0 1.0 Universal: PhishDestroy''s own published lists are released with no rights reserved, commercial use included, attribution not required. Community lists are not ours to ingest and are never read.',
  commercial_use = 'allowed',
  enabled = TRUE,
  notes = 'Primary Content: the curated list, filtered to domains that currently serve HTTP content, where the page itself was fetched. Keeps the full weight. Conditional request.'
WHERE name = 'destroylist_verified';

INSERT INTO public.threat_sources (name, url, kind, licence, commercial_use, enabled, notes)
VALUES
  (
    'tweetfeed_domains',
    'https://api.tweetfeed.live/v1/blocklist/domains.txt',
    'domains',
    'CC0 1.0 Universal: TweetFeed''s data feeds and API responses are released with no rights reserved. One exception, which we never read: the `external` block inside /v1/ioc belongs to abuse.ch and is not CC0.',
    'allowed',
    TRUE,
    'Domains reported on Twitter/X in the last 30 days, TweetFeed''s own filtered list (about 2.7k entries). A hit is a lead: nobody confirmed the page, so it raises a verdict to suspicious and no further. The list is regenerated every 15 minutes and honours If-None-Match; we poll it once a day from /api/v1/internal/ingest/tweetfeed_domains.'
  ),
  (
    'tweetfeed_urls',
    'https://api.tweetfeed.live/v1/blocklist/urls.txt',
    'urls',
    'CC0 1.0 Universal: TweetFeed''s data feeds and API responses are released with no rights reserved. One exception, which we never read: the `external` block inside /v1/ioc belongs to abuse.ch and is not CC0.',
    'allowed',
    TRUE,
    'Reported URLs, last 30 days (about 3.8k entries). Lead weight, same reason as tweetfeed_domains. Polled once a day from /api/v1/internal/ingest/tweetfeed_urls.'
  ),
  (
    'destroy_check',
    '',
    'domains',
    'CC0 1.0 Universal: PhishDestroy''s own published lists, which is what /v1/check answers from. Community data is never read.',
    'allowed',
    TRUE,
    'No feed: a live per-scan check against api.destroy.tools/v1/check. Only the normalized hostname is sent, only a `primary` listing counts, and a hit is a lead (suspicious, never dangerous on its own). Off the moment this row is disabled. A 429 is honoured with Retry-After and adds no signal.'
  )
ON CONFLICT (name) DO UPDATE SET
  url = EXCLUDED.url,
  kind = EXCLUDED.kind,
  licence = EXCLUDED.licence,
  commercial_use = EXCLUDED.commercial_use,
  enabled = EXCLUDED.enabled,
  notes = EXCLUDED.notes;

-- The prune function the ingest calls after a complete pull. Rows for a source
-- that the source no longer lists are removed, which is what makes an appealed
-- domain stop being flagged here after PhishDestroy clears it.
CREATE OR REPLACE FUNCTION public.prune_threat_entries(
    p_source TEXT,
    p_before TIMESTAMPTZ
)
RETURNS INTEGER AS $$
DECLARE
    removed INTEGER;
BEGIN
    DELETE FROM public.threat_entries
    WHERE source = p_source
      AND last_seen < p_before;
    GET DIAGNOSTICS removed = ROW_COUNT;
    RETURN removed;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

revoke all on function public.prune_threat_entries(text, timestamptz) from public, anon, authenticated;
grant execute on function public.prune_threat_entries(text, timestamptz) to service_role;
