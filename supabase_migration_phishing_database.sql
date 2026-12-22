-- ---------------------------------------------------------------------------
-- Phishing.Database, added 21 December 2026.
--
-- Why: on 20 December the two fastest feeds we had were switched off for their
-- licences (openphish: non-commercial; phishing_army: an aggregator whose list
-- mixes OpenPhish). Measured that evening, the four remaining feeds held 2 of
-- the 273 hosts in OpenPhish's live window, so what left was freshness more
-- than volume. Phishing.Database does not restore the freshness, but it is the
-- largest commercially usable list we have found and almost none of it is
-- already in the table.
--
-- Provenance, read from the project itself rather than assumed:
--   * github.com/Phishing-Database/Phishing.Database, README: an independent,
--     community-driven project. Changes come from its contributors through
--     github.com/Phishing-Database/phishing, reviewed by named "Community
--     Safekeepers" before they are merged. It does not describe itself as an
--     aggregator, and it names no upstream feed.
--   * Every entry is retested for liveness by PyFunceble before it reaches an
--     ACTIVE file, so the list is its own curation, not a copy of someone
--     else's.
--   * Measured 21 Dec 2026 against the feeds we run: of the 300 urls in
--     OpenPhish's live window, 0 appear in Phishing.Database's active links,
--     and only 5,602 of its active domains appear in CERT Polska or
--     destroylist. It is not carrying the data we lost.
--   * It is a data vendor for VirusTotal, which is a claim about volume and
--     upkeep, not about licence. The licence is the one below.
--
-- Licence, as written in the repository's LICENSE file:
--   "MIT License / Copyright (c) 2018-2025 Mitchell Krog - github.com/mitchellkrogza
--    Copyright (c) 2018-2025 Nissar Chababy - github.com/funilrys
--    Copyright (c) 2018-2025 Phishing.Database Contributors"
--   Commercial use is permitted by MIT. We hold them to that line.
--
-- What was read and when:
--   file    https://phish.co.za/latest/phishing-domains-ACTIVE.txt
--   fetched 2026-12-21 19:24 UTC
--   size    11,049,338 bytes, 393,418 lines, Last-Modified 18:30 UTC
--   parsed  through ingest.ts parseFeed('domains'): 393,401 entries (the
--           difference is duplicates and 2 shared-platform entries dropped)
--   already in the live table (measured against the shipped bloom filter,
--   count 275,327): 10,055 of the 393,401, of which about 3,934 are expected
--   bloom false hits at p=0.01, so roughly 6,100 genuinely overlap
--   new: 383,346 by the filter, about 379,400 after those false hits
--
-- Weight: this feed is a LEAD, not a finding. It is read at medium severity, so
-- a hit raises a verdict to suspicious and cannot carry one to dangerous on its
-- own. Reason: it is community-reported and liveness-tested, not page-confirmed
-- per entry, and its own issue tracker carries a steady stream of false-positive
-- reports. signals.ts holds that decision in LEAD_ONLY_FEEDS.
--
-- Two entries in the file are dropped at ingest as shared platforms, because a
-- domain-kind listing for them condemns everyone who uses the platform:
-- sites.google.com and 123formbuilder.com. See SHARED_PLATFORM_HOSTS in
-- ingest.ts. One entry is a real Moroccan site and is NOT dropped:
--   ‎2m.ma  (the television channel) is listed. A hit there reads "suspicious",
--          not "dangerous", because of the weight above. Worth reporting to the
--          project as a false positive rather than filtering it here.
--
-- No Moroccan bank, telecom or government domain collides: checked against
-- every domain in src/lib/verified-brand-domains.ts, government-brands.ts,
-- moroccan-brands.ts, official-senders.ts and BRAND_HOSTS (387 domains, 2
-- collisions, both shared platforms above), and against a hand list of the
-- banks, telcos and ministries by name (0 collisions). No .gov.ma, .gov or
-- institutional .ma domain appears.
--
-- OPERATIONAL ORDER MATTERS. app.ts treats a source with no successful run as
-- stale, and one stale source makes the whole table stale, which makes every
-- scan answer "could not verify". So this row must not go live on its own:
-- apply it, deploy, and call /api/v1/internal/ingest/phishing_database in the
-- same window, before any real traffic. The cron entry in vercel.json is part
-- of this change for the same reason.
--
-- Safe to re-run.
-- ---------------------------------------------------------------------------

INSERT INTO public.threat_sources (name, url, kind, licence, commercial_use, enabled, notes, fallback_url)
VALUES (
    'phishing_database',
    'https://phish.co.za/latest/phishing-domains-ACTIVE.txt',
    'domains',
    'MIT, Copyright (c) 2018-2025 Mitchell Krog, Nissar Chababy and Phishing.Database Contributors. Commercial use permitted. No condition beyond keeping the notice.',
    'allowed',
    TRUE,
    'Community-reported, liveness-tested (PyFunceble). Read at medium weight: a lead, not a finding. Measured 21 Dec 2026 19:24 UTC: 11,049,338 bytes, 393,418 domains, 2 dropped as shared platforms, 383,346 not already in the table. Single origin, no mirror; the host rate-limits downloads, so one pull a day and no retries in a loop.',
    NULL
)
ON CONFLICT (name) DO UPDATE
    SET url = EXCLUDED.url,
        kind = EXCLUDED.kind,
        licence = EXCLUDED.licence,
        commercial_use = EXCLUDED.commercial_use,
        enabled = EXCLUDED.enabled,
        notes = EXCLUDED.notes,
        fallback_url = EXCLUDED.fallback_url;

-- Check after applying, before trusting the feed with anything: no domain in
-- brand_registry may appear in the rows this source wrote.
--
--   SELECT b.domain, e.entry
--   FROM public.brand_registry b
--   JOIN public.threat_entries e ON e.entry = b.domain
--   WHERE e.source = 'phishing_database';
--
-- Expect zero rows. brand_registry is not in this repository, so that check
-- could not be run from here; the code-side lists were checked instead (see
-- the header).
